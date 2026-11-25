import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir, cp, copyFile, symlink, realpath } from 'node:fs/promises';
import { createWriteStream } from 'node:fs';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { spawn } from 'node:child_process';
import http from 'node:http';
import path from 'node:path';
import { root, stop, waitReady } from './distribution/process.mjs';
import { command } from './distribution/rebuild-process.mjs';
import { launchProfileChrome, pause } from './cdp-profile-v3.mjs';
assert.equal(process.versions.node, '22.22.2');
const preparedIndex = process.argv.indexOf('--prepared');
const parent =
  preparedIndex >= 0
    ? path.dirname(path.resolve(process.argv[preparedIndex + 1]))
    : path.join(root, '.workbuddy/platform-alpha8-20261116');
assert.ok(parent.startsWith(path.join(root, '.workbuddy') + path.sep), 'Use an existing workspace preparation');
const prep = JSON.parse(await readFile(path.join(parent, 'prepare.json'), 'utf8'));
const source = process.argv.includes('--source');
const runIndex = process.argv.indexOf('--run');
const date = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Shanghai' }).format(new Date());
const suffix = runIndex < 0 ? '20261116' : process.argv[runIndex + 1];
assert.match(suffix, /^[a-z0-9-]+$/u);
const browserIndex = process.argv.indexOf('--chrome');
const executable = browserIndex < 0 ? undefined : await realpath(process.argv[browserIndex + 1]);
const candidateTag = source ? 'source' : 'alpha' + prep.artifact.version.split('.').at(-1);
const base = path.join(root, '.workbuddy', 'platform-' + candidateTag + '-capabilities-' + suffix);
await mkdir(base);
await cp(path.join(prep.host, 'src/api'), path.join(base, 'src/api'), { recursive: true });
await symlink(path.join(prep.host, 'node_modules'), path.join(base, 'node_modules'), 'dir');
await copyFile(path.join(root, 'tests/fixtures/platform-capability-client-v3.ts.txt'), path.join(base, 'probe.ts'));
await writeFile(path.join(base, 'package.json'), '{"type":"module"}\n');
const types = await command(
  base,
  [
    'exec',
    'tsc',
    '--noEmit',
    '--strict',
    '--skipLibCheck',
    '--target',
    'ES2022',
    '--module',
    'ESNext',
    '--moduleResolution',
    'Bundler',
    '--lib',
    'ES2022,DOM,DOM.Iterable',
    'probe.ts'
  ],
  path.join(base, 'logs')
);
const q = await realpath(path.join(prep.host, 'node_modules/@quasar/app-vite/package.json'));
const { build } = await import(pathToFileURL(createRequire(q).resolve('vite')).href);
const alias = source
  ? [
      { find: /^quasar-app-extension-nds-request-api$/u, replacement: path.join(root, 'ae/dist/client/index.js') },
      ...['auth', 'sse', 'ws'].map(x => ({
        find: 'quasar-app-extension-nds-request-api/' + x,
        replacement: path.join(root, 'ae/dist/client', x + '.js')
      }))
    ]
  : [];
await build({
  root: base,
  configFile: false,
  resolve: { alias },
  logLevel: 'warn',
  build: {
    target: 'es2022',
    minify: true,
    lib: { entry: path.join(base, 'probe.ts'), formats: ['es'], fileName: () => 'probe.js' },
    rollupOptions: { output: { inlineDynamicImports: true } }
  }
});
const bytes = await readFile(path.join(base, 'dist/probe.js'));
const rows = [];
const cases = [
  { mask: null, mode: 'all', positive: true },
  ...[
    'fetch',
    'Request',
    'Response',
    'Headers',
    'URL',
    'URLSearchParams',
    'AbortController',
    'AbortSignal',
    'TextEncoder',
    'structuredClone',
    'Blob',
    'FormData',
    'crypto',
    'crypto.randomUUID'
  ].map(mask => ({ mask, mode: 'http', positive: false })),
  ...['ReadableStream', 'ReadableStream.prototype.getReader', 'TextDecoder', 'TextDecoder.prototype.decode'].map(
    mask => ({ mask, mode: 'sse', positive: false })
  ),
  { mask: 'WebSocket', mode: 'ws', positive: false },
  ...['EventSource', 'AbortSignal.any', 'Promise.withResolvers'].map(mask => ({ mask, mode: 'all', positive: true }))
];
const server = http.createServer((req, res) => {
  if (req.url.startsWith('/probe.js')) {
    res.setHeader('content-type', 'text/javascript');
    res.end(bytes);
  } else {
    res.setHeader('content-type', 'text/html');
    res.end('<!doctype html><title>Capability diagnostics</title><p id="ready">ready</p>');
  }
});
await new Promise(r => server.listen(9570, '127.0.0.1', r));
const log = createWriteStream(path.join(base, 'protocol.log'));
const protocolFile = path.join(base, 'protocol.json');
const protocolConfig = JSON.parse(await readFile(path.join(parent, 'protocol.json'), 'utf8'));
await writeFile(protocolFile, JSON.stringify({ ...protocolConfig, output: path.relative(root, base) }));
const protocol = spawn(process.execPath, ['scripts/serve-entry-runtime-v3.mjs', protocolFile], {
  cwd: root,
  env: process.env,
  detached: true,
  stdio: ['ignore', 'pipe', 'pipe']
});
protocol.stdout.pipe(log);
protocol.stderr.pipe(log);
let chrome;
const record = {
  version: 1,
  date,
  scope: source ? 'built source, not installed candidate' : `installed ${prep.artifact.version}`,
  sha256: source ? null : prep.artifact.sha256,
  types: { code: types.code, file: types.file },
  production: { sha256: createHash('sha256').update(bytes).digest('hex'), bytes: bytes.length },
  cases: rows,
  completed: false
};
try {
  await waitReady('http://127.0.0.1:9561/control/state', protocol);
  chrome = await launchProfileChrome(base, executable);
  record.browser = chrome.version;
  const c = chrome.client;
  for (const spec of cases) {
    const { targetId } = await c.send('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await c.send('Target.attachToTarget', { targetId, flatten: true });
    await c.send('Runtime.enable', {}, sessionId);
    await c.send('Page.enable', {}, sessionId);
    await c.send('Page.navigate', { url: 'http://127.0.0.1:9570' }, sessionId);
    for (let i = 0; i < 100; i++) {
      if (await c.evaluate(sessionId, 'document.getElementById("ready")?.textContent === "ready"')) break;
      await pause(30);
    }
    const observation = await c.evaluate(
      sessionId,
      `(async()=>{const spec=${JSON.stringify(spec)};const saved=[];const fetch0=window.fetch.bind(window),ws0=window.WebSocket;window.capMetrics={credentials:0,fetches:0,sockets:0};window.capEmit=()=>fetch0('http://127.0.0.1:9561/control/emit?mode=marker&scenario=capability').then(r=>r.json());function change(object,key,value){saved.push([object,key,Object.getOwnPropertyDescriptor(object,key)]);Object.defineProperty(object,key,{configurable:true,writable:true,value});}try{change(window,'fetch',(...args)=>{window.capMetrics.fetches++;return fetch0(...args)});change(window,'WebSocket',new Proxy(ws0,{construct(t,args){window.capMetrics.sockets++;return Reflect.construct(t,args,t)}}));if(spec.mask){const parts=spec.mask.split('.');let object=window;for(const part of parts.slice(0,-1))object=object[part];change(object,parts.at(-1),undefined);}const m=await import('/probe.js');return await m.runCase(spec.mode);}catch(error){return {ok:false,phase:'import',healthyHttp:false,metrics:{...window.capMetrics},error:{api:false,name:error.name,message:error.message}};}finally{for(const [object,key,descriptor] of saved.reverse()){if(descriptor)Object.defineProperty(object,key,descriptor);else delete object[key];}}})()`
    );
    const expectedPhase = spec.mode === 'http' ? 'init' : spec.mode === 'sse' ? 'sse-create' : 'ws-create';
    const passed = spec.positive
      ? observation.ok
      : !observation.ok &&
        observation.phase === expectedPhase &&
        observation.error?.api &&
        observation.error.kind === 'config' &&
        observation.error.code === 'API_CAPABILITY_MISSING' &&
        observation.metrics.credentials === 0 &&
        observation.metrics.fetches === 0 &&
        observation.metrics.sockets === 0 &&
        (spec.mode === 'http' || observation.healthyHttp);
    rows.push({ ...spec, observation, passed: Boolean(passed) });
    await c.send('Target.closeTarget', { targetId });
  }
  record.completed = true;
} catch (error) {
  record.failure = { message: error.message, stack: error.stack };
  throw error;
} finally {
  await chrome?.stop();
  await stop(protocol);
  server.closeAllConnections();
  await new Promise(r => server.close(r));
  log.end();
  record.stopped = true;
  record.network = JSON.parse(await readFile(path.join(base, 'network.json'), 'utf8'));
  await writeFile(path.join(base, 'result.json'), JSON.stringify(record, null, 2) + '\n');
}
console.log(
  JSON.stringify({
    scope: record.scope,
    cases: rows.length,
    passed: rows.filter(x => x.passed).length,
    failures: rows
      .filter(x => !x.passed)
      .map(x => ({
        mask: x.mask,
        phase: x.observation.phase,
        code: x.observation.error?.code,
        metrics: x.observation.metrics
      }))
  })
);
if (source || process.argv.includes('--strict'))
  assert.ok(
    rows.every(x => x.passed),
    'Capability protection cases failed'
  );
