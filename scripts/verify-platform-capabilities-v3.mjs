import { stopAcceptanceServer } from './verification/browser/native-browser-process-v3.mjs';
import assert from 'node:assert/strict';
import { capabilityCases as cases, capabilityPassed } from './verification/host/platform-capability-cases-v3.mjs';
import { readFile, writeFile, mkdir, cp, copyFile, symlink, realpath } from 'node:fs/promises';
import { createWriteStream } from 'node:fs';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { spawn } from 'node:child_process';
import http from 'node:http';
import path from 'node:path';
import { root, waitReady } from './distribution/process.mjs';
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
await symlink(
  path.join(prep.host, 'node_modules'),
  path.join(base, 'node_modules'),
  process.platform === 'win32' ? 'junction' : 'dir'
);
await copyFile(path.join(root, 'tests/fixtures/platform/platform-capability-client-v3.ts.txt'), path.join(base, 'probe.ts'));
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
const mask = await readFile(path.join(root, 'tests/fixtures/platform/platform-capability-mask-v3.mjs'));
const server = http.createServer((req, res) => {
  if (req.url.startsWith('/mask.js')) {
    res.setHeader('content-type', 'text/javascript');
    res.end(mask);
  } else if (req.url.startsWith('/probe.js')) {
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
  detached: false,
  stdio: ['ignore', 'pipe', 'pipe', 'ipc']
});
const protocolClosed = new Promise(resolve => protocol.once('close', resolve));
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
      `import('/mask.js').then(module => module.runMaskedCase(${JSON.stringify(spec)}))`
    );
    const passed = capabilityPassed(spec, observation);
    rows.push({ ...spec, observation, passed: Boolean(passed) });
    await c.send('Target.closeTarget', { targetId });
  }
  record.completed = true;
} catch (error) {
  record.failure = { message: error.message, stack: error.stack };
  throw error;
} finally {
  try {
    await chrome?.stop();
  } finally {
    await stopAcceptanceServer(protocol, protocolClosed, 'finish-rl30');
  }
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
