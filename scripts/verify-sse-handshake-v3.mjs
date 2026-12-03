import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, realpath, symlink, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import { auditClientTarball } from './distribution/audit.mjs';
import { nativeIframeReporter, runNativeIframe, runReportedChrome } from './native-iframe-browser-v3.mjs';

// Use an independently installed candidate; never rewrite or rebuild its archive.
const [hostArg, family, executable] = process.argv.slice(2);
assert.ok(['chrome', 'edge', 'firefox'].includes(family));
const host = await realpath(hostArg);
const archive = await auditClientTarball(path.join(host, 'vendor/request.tgz'));
const installed = await realpath(path.join(host, 'node_modules/quasar-app-extension-nds-request-api'));
assert.ok(installed.startsWith(host + path.sep));
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
for (const [file, expected] of Object.entries(archive.hashes))
  assert.equal(hash(await readFile(path.join(installed, file))), expected);
const base = await mkdtemp(path.resolve('.workbuddy/sse-handshake-candidate-'));
console.log(base);
await writeFile(path.join(base, 'package.json'), '{"type":"module"}\n');
await symlink(
  path.join(host, 'node_modules'),
  path.join(base, 'node_modules'),
  process.platform === 'win32' ? 'junction' : 'dir'
);
await writeFile(path.join(base, 'probe.ts'), await readFile('tests/fixtures/sse-handshake-client-v3.ts.txt'));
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
const reporter = nativeIframeReporter();
const responses = new Set();
const wire = [];
const server = createServer(async (req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1');
  if (await reporter.handle(req, res, url)) return;
  if (url.pathname === '/probe.js') {
    res.setHeader('content-type', 'text/javascript');
    return res.end(bundle);
  }
  if (url.pathname.startsWith('/sse/')) {
    const mode = url.pathname.slice(5);
    if (!['headers-only', 'immediate', 'delayed'].includes(mode)) return res.writeHead(404).end();
    wire.push({ mode, headersFlushed: true });
    responses.add(res);
    res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' });
    res.flushHeaders();
    let first, business;
    const ready = () => {
      res.write(': ready\n\n');
      // Allow the consumer to subscribe after connect; readiness itself is not an event.
      business = setTimeout(() => res.write('data: business\n\n'), 100);
    };
    if (mode === 'immediate') ready();
    else if (mode === 'delayed') first = setTimeout(ready, 300);
    res.once('close', () => {
      clearTimeout(first);
      clearTimeout(business);
      responses.delete(res);
    });
    return;
  }
  res.setHeader('content-type', 'text/html');
  res.end(
    `<script type="module">const result={userAgent:navigator.userAgent};try{result.cases=await(await import('/probe.js')).run();result.completed=true;}catch(e){result.failure=String(e);}await fetch('/native-result',{method:'POST',body:JSON.stringify(result)});</script>`
  );
});
const record = {
  version: '1.0',
  date: new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Shanghai' }).format(new Date()),
  candidate: archive.version,
  archiveSha256: archive.sha256,
  bundleSha256: hash(bundle)
};
try {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const browserDir = path.join(base, 'browser');
  await mkdir(browserDir);
  const url = 'http://127.0.0.1:' + server.address().port;
  Object.assign(
    record,
    family === 'firefox'
      ? await runNativeIframe(await realpath(executable), browserDir, url, reporter)
      : await runReportedChrome(browserDir, url, reporter, executable)
  );
  assert.ok(record.completed && !record.failure, record.failure);
  assert.equal(record.cases.length, 3);
  const [headers, immediate, delayed] = record.cases;
  if (family === 'firefox') {
    assert.equal(headers.errorCode, 'API_TIMEOUT');
    assert.ok(headers.failedMs >= 1000 && headers.failedMs < 5000);
  } else assert.equal(headers.state, 'open');
  for (const scenario of [immediate, delayed]) {
    assert.equal(scenario.state, 'open');
    assert.equal(scenario.business, 'business');
  }
  if (family === 'firefox') assert.ok(delayed.connectedMs >= 250);
  for (let i = 0; i < 100 && responses.size; i++) await new Promise(resolve => setTimeout(resolve, 10));
  assert.equal(responses.size, 0);
  assert.deepEqual(
    wire.map(row => row.mode),
    ['headers-only', 'immediate', 'delayed']
  );
  record.passed = true;
} catch (error) {
  record.failure = String(error);
  throw error;
} finally {
  record.activeSse = responses.size;
  record.wire = wire;
  server.closeAllConnections();
  await new Promise(resolve => server.close(resolve));
  await writeFile(path.join(base, 'result.json'), JSON.stringify(record, null, 2) + '\n');
}
console.log(record.browser, 'SSE ready/comment/timeout contract passed');
