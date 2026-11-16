import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir, cp, copyFile, symlink, realpath } from 'node:fs/promises';
import { createWriteStream } from 'node:fs';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { spawn } from 'node:child_process';
import http from 'node:http';
import path from 'node:path';
import { root, stop, waitReady } from './distribution/process.mjs';
import { command } from './distribution/rebuild-process.mjs';
import { launchProfileChrome, pause } from './cdp-profile-v3.mjs';
assert.equal(process.versions.node, '22.22.2');
const parent = path.join(root, '.workbuddy/platform-alpha8-20261116');
const prep = JSON.parse(await readFile(path.join(parent, 'prepare.json'), 'utf8'));
const base = path.join(parent, 'bundles');
await mkdir(base);
const q = await realpath(path.join(prep.host, 'node_modules/@quasar/app-vite/package.json'));
const { build } = await import(pathToFileURL(createRequire(q).resolve('vite')).href);
const record = { version: 1, date: '2026-11-16', sha256: prep.artifact.sha256, builds: [], completed: false };
for (const name of ['child-a', 'child-b', 'shell']) {
  const folder = path.join(base, name);
  await mkdir(path.join(folder, 'src'), { recursive: true });
  await symlink(path.join(prep.host, 'node_modules'), path.join(folder, 'node_modules'), 'dir');
  await writeFile(path.join(folder, 'package.json'), '{"type":"module"}\n');
  await cp(path.join(prep.host, 'src/api'), path.join(folder, 'src/api'), { recursive: true });
  const source = name === 'shell' ? 'platform-shell-v3.ts.txt' : 'platform-child-v3.ts.txt';
  await copyFile(path.join(root, 'tests/fixtures', source), path.join(folder, 'src/main.ts'));
  if (name !== 'shell') await copyFile(path.join(folder, 'src/main.ts'), path.join(folder, 'src/child.ts'));
  await writeFile(
    path.join(folder, 'tsconfig.json'),
    JSON.stringify(
      {
        compilerOptions: {
          target: 'ES2022',
          module: 'ESNext',
          moduleResolution: 'Bundler',
          strict: true,
          noEmit: true,
          skipLibCheck: true,
          lib: ['ES2022', 'DOM', 'DOM.Iterable'],
          paths: { 'child-a': ['../child-a/src/child.ts'], 'child-b': ['../child-b/src/child.ts'] }
        },
        include: ['src']
      },
      null,
      2
    )
  );
  const types = await command(folder, ['exec', 'tsc', '-p', 'tsconfig.json'], path.join(base, 'logs'));
  await build({
    root: folder,
    configFile: false,
    logLevel: 'warn',
    build: {
      target: 'es2022',
      minify: true,
      lib: { entry: path.join(folder, 'src/main.ts'), formats: ['es'], fileName: () => name + '.js' },
      rollupOptions: {
        external: name === 'shell' ? ['child-a', 'child-b'] : [],
        output: { inlineDynamicImports: true, paths: { 'child-a': '/child-a.js', 'child-b': '/child-b.js' } }
      }
    }
  });
  const file = path.join(folder, 'dist', name + '.js'),
    bytes = await readFile(file);
  assert.ok(bytes.includes(Buffer.from('nds-api.instance-state/1')), 'SDK must be inside each independent bundle');
  record.builds.push({
    name,
    bytes: bytes.length,
    sha256: createHash('sha256').update(bytes).digest('hex'),
    types: { code: types.code, log: types.file }
  });
}
const available = new Map();
for (const b of record.builds)
  available.set('/' + b.name + '.js', await readFile(path.join(base, b.name, 'dist', b.name + '.js')));
const server = http.createServer((req, res) => {
  if (req.url === '/') {
    res.setHeader('content-type', 'text/html');
    res.end(
      '<!doctype html><title>Independent bundles</title><p id="status">loading</p><script type="module" src="/shell.js"></script>'
    );
    return;
  }
  const bytes = available.get(req.url);
  if (!bytes) return res.writeHead(404).end();
  res.setHeader('content-type', 'text/javascript');
  res.end(bytes);
});
await new Promise(resolve => server.listen(9570, '127.0.0.1', resolve));
const log = createWriteStream(path.join(base, 'protocol.log'));
const protocol = spawn(process.execPath, ['scripts/serve-entry-runtime-v3.mjs', path.join(parent, 'protocol.json')], {
  cwd: root,
  env: process.env,
  detached: true,
  stdio: ['ignore', 'pipe', 'pipe']
});
protocol.stdout.pipe(log);
protocol.stderr.pipe(log);
let chrome;
try {
  await waitReady('http://127.0.0.1:9561/control/state', protocol);
  chrome = await launchProfileChrome(base);
  record.browser = chrome.version;
  const c = chrome.client;
  const { targetId } = await c.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await c.send('Target.attachToTarget', { targetId, flatten: true });
  record.exceptions = [];
  const listen = data => {
    if (data.sessionId === sessionId && data.method === 'Runtime.exceptionThrown')
      record.exceptions.push(data.params.exceptionDetails.text);
  };
  c.listeners.add(listen);
  await c.send('Runtime.enable', {}, sessionId);
  await c.send('Page.enable', {}, sessionId);
  await c.send('Page.navigate', { url: 'http://127.0.0.1:9570' }, sessionId);
  let ready = false;
  for (let i = 0; i < 100; i++) {
    ready = await c.evaluate(sessionId, 'typeof window.platformRun === "function"');
    if (ready) break;
    await pause(100);
  }
  assert.ok(ready, 'Independent modules not loaded');
  record.result = await c.evaluate(sessionId, 'window.platformRun()');
  assert.deepEqual(record.exceptions, []);
  for (const [k, v] of Object.entries(record.result)) if (k !== 'reads' && k !== 'ids') assert.equal(v, true, k);
  assert.equal(new Set(record.result.ids).size, 4);
  for (let i = 0; i < 100; i++) {
    record.network = await fetch('http://127.0.0.1:9561/control/state').then(r => r.json());
    if (['activeHttp', 'activeSse', 'activeWs'].every(k => record.network[k] === 0)) break;
    await pause(20);
  }
  for (const k of ['activeHttp', 'activeSse', 'activeWs']) assert.equal(record.network[k], 0);
  await c.send('Target.closeTarget', { targetId });
  record.completed = true;
} catch (error) {
  record.failure = { message: error.message, stack: error.stack };
  throw error;
} finally {
  await chrome?.stop();
  await stop(protocol);
  server.closeAllConnections();
  await new Promise(resolve => server.close(resolve));
  log.end();
  record.stopped = true;
  await writeFile(path.join(base, 'result.json'), JSON.stringify(record, null, 2) + '\n');
}
console.log(
  JSON.stringify({
    completed: record.completed,
    builds: record.builds,
    http: record.network.requests.length,
    result: record.result
  })
);
