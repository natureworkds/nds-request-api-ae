import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { copyFile, cp, mkdtemp, readFile, realpath, symlink, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { nativeIframeReporter, runNativeIframe, runSafariIframe } from './verification/host/native-iframe-browser-v3.mjs';
import { launchProfileChrome } from './cdp-profile-v3.mjs';
import { createStreamFixture } from './verification/host/iframe-stream-server-v3.mjs';
import { auditClientTarball } from './distribution/audit.mjs';

assert.equal(process.version, 'v22.22.2');
const EXPECTED_SHA =
  process.env.NDS_EXPECTED_SHA256 ?? 'f612f3387fc3ec71e0f019d378a65e4eb35a06ca20f58908b4354fd931826590';
const host = await realpath(process.argv[2]);
const firefox = process.argv[3] === '--firefox' && (await realpath(process.argv[4]));
const safari = ['--safari', '--safari-direct'].includes(process.argv[3]);
const chromeArg = process.argv[3] === '--chromium' ? process.argv[4] : process.argv[3];
const chromePath = !firefox && !safari && chromeArg ? await realpath(chromeArg) : undefined;
const cancelOnly = process.argv.includes('--cancel-only');
const native = nativeIframeReporter(cancelOnly);
const hash = bytes => createHash('sha256').update(bytes).digest('hex');

const archive = await auditClientTarball(path.join(host, 'vendor/request.tgz'));
assert.equal(archive.sha256, EXPECTED_SHA);
const installed = await realpath(path.join(host, 'node_modules/quasar-app-extension-nds-request-api'));
assert.ok(installed.startsWith(path.join(host, 'node_modules') + path.sep));
for (const [file, expected] of Object.entries(archive.hashes))
  assert.equal(hash(await readFile(path.join(installed, file))), expected);

const base = await mkdtemp(path.resolve('.workbuddy/iframe-alpha12-'));
console.log(base);
await symlink(
  path.join(host, 'node_modules'),
  path.join(base, 'node_modules'),
  process.platform === 'win32' ? 'junction' : 'dir'
);
await cp(path.join(host, 'src/api'), path.join(base, 'src/api'), { recursive: true });
await copyFile('tests/fixtures/platform/platform-realm-client-v3.ts.txt', path.join(base, 'probe.ts'));
await writeFile(path.join(base, 'package.json'), '{"type":"module"}\n');

execFileSync(
  process.execPath,
  [
    path.join(host, 'node_modules/typescript/bin/tsc'),
    '--noEmit',
    '--strict',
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
  { cwd: base, stdio: 'inherit' }
);

const require = createRequire(await realpath(path.join(host, 'node_modules/@quasar/app-vite/package.json')));
const { build } = await import(pathToFileURL(require.resolve('vite')).href);
await build({
  root: base,
  configFile: false,
  logLevel: 'error',
  build: {
    target: 'es2022',
    lib: { entry: path.join(base, 'probe.ts'), formats: ['es'], fileName: () => 'probe.js' },
    rollupOptions: { output: { inlineDynamicImports: true } }
  }
});

const bundle = await readFile(path.join(base, 'dist/probe.js'));
const page = await readFile('tests/fixtures/platform/platform-realm-page-v3.mjs');
const streamPage = await readFile('tests/fixtures/platform/platform-realm-stream-page-v3.mjs');
const httpDomPage = await readFile('tests/fixtures/platform/platform-realm-http-dom-v3.mjs');
const reconnectPage = await readFile('tests/fixtures/platform/platform-realm-reconnect-v3.mjs');
const cancelPage = await readFile('tests/fixtures/platform/platform-safari-cancel-v3.mjs');
const streams = createStreamFixture();
const requests = [];
const held = new Map();
const counts = () => ({ requests: [...requests], active: [...held.keys()] });

const server = createServer(async (req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1');
  if ((firefox || safari) && (await native.handle(req, res, url))) return;
  if (streams.handle(req, res, url)) return;
  if (url.pathname === '/cancel.js') {
    res.setHeader('content-type', 'text/javascript');
    return res.end(cancelPage);
  }
  if (url.pathname === '/reconnect.js') {
    res.setHeader('content-type', 'text/javascript');
    return res.end(reconnectPage);
  }
  if (url.pathname === '/http-dom.js') {
    res.setHeader('content-type', 'text/javascript');
    return res.end(httpDomPage);
  }
  if (url.pathname === '/streams.js') {
    res.setHeader('content-type', 'text/javascript');
    return res.end(streamPage);
  }
  const json = data => {
    res.setHeader('content-type', 'application/json');
    res.end(JSON.stringify(data));
  };
  if (url.pathname === '/counts') return json(counts());
  if (url.pathname === '/finish-hold' && req.method === 'POST') {
    const batch = url.searchParams.get('batch');
    const response = held.get(batch);
    if (!response) return res.writeHead(404).end();
    response.end(JSON.stringify({ code: 200, data: { value: batch } }));
    return json(true);
  }
  if (url.pathname === '/finish-b' && req.method === 'POST' && held.has('b')) {
    held.get('b').end(JSON.stringify({ code: 200, data: { value: 'b' } }));
    return json(true);
  }
  const route = /^\/api\/(parent|a|b|fresh)\/(echo|hold)$/u.exec(url.pathname);
  if (route) {
    const label = url.searchParams.get('label') ?? url.searchParams.get('batch');
    requests.push({ path: url.pathname, method: req.method, label });
    if (route[2] === 'echo') return json({ code: 200, data: { value: label }, authorized: true });
    held.set(label, res);
    res.setHeader('content-type', 'application/json');
    res.on('close', () => held.delete(label));
    return;
  }
  if (url.pathname === '/probe.js' || url.pathname === '/page.js') {
    res.setHeader('content-type', 'text/javascript');
    return res.end(url.pathname === '/probe.js' ? bundle : page);
  }
  if (!['/', '/child'].includes(url.pathname)) return res.writeHead(404).end();
  res.setHeader('content-type', 'text/html');
  res.end(
    '<!doctype html><body><script type="module">import * as sdk from "/probe.js";window.sdk=sdk;' +
      ((firefox || safari) && url.pathname === '/' ? native.script : '') +
      '</script></body>'
  );
});
server.on('upgrade', streams.upgrade);

const record = {
  version: '1.0',
  date: new Date().toISOString().slice(0, 10),
  platform: process.platform,
  arch: process.arch,
  node: process.version,
  archiveSha256: archive.sha256,
  modules: Object.keys(archive.hashes).length,
  bundleSha256: hash(bundle),
  strictTypes: true,
  diagnosticSignalOverride: process.argv.includes('--direct-owner-signal')
};

let chrome;
try {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const url =
    'http://127.0.0.1:' + server.address().port + (record.diagnosticSignalOverride ? '/?direct-owner-signal=1' : '');
  if (firefox || safari) {
    Object.assign(
      record,
      safari
        ? await runSafariIframe(url, native, process.argv[3] === '--safari-direct')
        : await runNativeIframe(firefox, base, url, native)
    );
    assert.ok(!record.failure, record.failure);
  } else {
    chrome = await launchProfileChrome(base, chromePath);
    record.browser = chrome.version.product;
    const c = chrome.client;
    const { targetId } = await c.send('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await c.send('Target.attachToTarget', { targetId, flatten: true });
    await c.send('Page.enable', {}, sessionId);
    await c.send('Page.navigate', { url }, sessionId);
    let ready = false;
    for (let i = 0; i < 200 && !ready; i++) {
      try {
        ready = await c.evaluate(sessionId, 'location.pathname === "/" && Boolean(window.sdk)');
      } catch (error) {
        if (!/Execution context was destroyed|Cannot find context/u.test(error.message)) throw error;
      }
      if (!ready) await new Promise(resolve => setTimeout(resolve, 25));
    }
    assert.ok(ready, 'parent fixture did not load');
    record.result = await c.evaluate(sessionId, `import('/page.js').then(page => page.run())`);
    record.streams = await c.evaluate(sessionId, `import('/streams.js').then(page => page.run())`);
    record.httpDom = await c.evaluate(sessionId, `import('/http-dom.js').then(page => page.run())`);
    record.reconnect = await c.evaluate(sessionId, `import('/reconnect.js').then(page => page.run())`);
  }
  if (!cancelOnly) {
    assert.deepEqual(record.result.final.active, []);
    const expected = {
      'child-uses-parent': 'parent/echo',
      'parent-uses-child': 'a/echo',
      a: 'parent/hold',
      owned: 'a/hold',
      b: 'parent/hold',
      'sibling-after-unmount': 'parent/echo',
      remounted: 'fresh/echo',
      'private-survives-parent': 'b/echo'
    };
    assert.equal(record.result.final.requests.length, Object.keys(expected).length);
    assert.deepEqual(
      Object.fromEntries(record.result.final.requests.map(req => [req.label, req.path])),
      Object.fromEntries(Object.entries(expected).map(([label, route]) => [label, '/api/' + route]))
    );
    assert.ok(record.result.final.requests.every(req => req.method === 'GET'));
  }
} catch (error) {
  record.failure = record.failure ?? String(error.message);
  throw error;
} finally {
  record.wire = counts();
  record.streamWire = streams.snapshot();
  streams.close();
  await chrome?.stop();
  server.closeAllConnections();
  if (server.listening) await new Promise(resolve => server.close(resolve));
  await writeFile(path.join(base, 'result.json'), JSON.stringify(record, null, 2) + '\n');
}
console.log(record.browser, record.wire.requests.length, 'requests');
