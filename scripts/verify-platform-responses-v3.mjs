import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, writeFile, realpath } from 'node:fs/promises';
import path from 'node:path';
import { responseProtocol, responseBytes } from './verification/host/platform-response-server-v3.mjs';
import {
  nativeIframeReporter,
  runSafariIframe,
  runNativeIframe,
  runReportedChrome
} from './verification/host/native-iframe-browser-v3.mjs';
import { auditClientTarball } from './distribution/audit.mjs';

assert.equal(process.version, 'v22.22.2');
const prepared = JSON.parse(await readFile(process.argv[2], 'utf8'));
assert.ok(prepared.completed && !prepared.failure);
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const archive = await auditClientTarball(path.join(prepared.installedHost, 'vendor/request.tgz'));
assert.equal(archive.sha256, prepared.archiveSha256);
for (const [file, sha] of Object.entries(archive.hashes))
  assert.equal(
    hash(await readFile(path.join(prepared.host, 'node_modules/quasar-app-extension-nds-request-api', file))),
    sha
  );
const bundle = await readFile(path.join(prepared.host, 'dist/probe.js'));
assert.equal(hash(bundle), prepared.bundleSha256);
for (const [file, sha] of Object.entries(prepared.generated))
  assert.equal(hash(await readFile(path.join(prepared.host, file))), sha);
const base = await mkdtemp(path.resolve('.workbuddy/browser-responses-'));
console.log(base);
const native = nativeIframeReporter();
const requests = [];
const protocol = responseProtocol(requests);
const server = createServer(async (req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1');
  if (await native.handle(req, res, url)) return;
  if (protocol.handle(req, res, url)) return;
  if (url.pathname === '/probe.js') {
    res.setHeader('content-type', 'text/javascript');
    return res.end(bundle);
  }
  if (url.pathname !== '/') return res.writeHead(404).end();
  res.setHeader('content-type', 'text/html');
  res.end(`<!doctype html><body><script type="module">
    const report={userAgent:navigator.userAgent};
    try{report.result=await (await import('/probe.js')).run();report.completed=true;}
    catch(error){report.failure=String(error)+' '+String(error.stack||'');}
    await fetch('/native-result',{method:'POST',body:JSON.stringify(report)});
  </script></body>`);
});
const record = {
  version: '1.0',
  date: new Date().toISOString().slice(0, 10),
  platform: process.platform,
  arch: process.arch,
  archiveSha256: archive.sha256,
  bundleSha256: prepared.bundleSha256,
  specSha256: prepared.specSha256,
  generated: prepared.generated,
  expectedFileSha256: hash(responseBytes)
};
try {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const url = 'http://127.0.0.1:' + server.address().port;
  const result =
    process.argv[3] === '--safari'
      ? await runSafariIframe(url, native, true)
      : process.argv[3] === '--firefox'
        ? await runNativeIframe(await realpath(process.argv[4]), base, url, native)
        : await runReportedChrome(base, url, native, process.argv[4]);
  Object.assign(record, result);
  assert.ok(!record.failure, record.failure);
  assert.equal(requests.length, 11);
  assert.ok(requests.every(r => r.method === 'GET'));
  assert.deepEqual(
    requests.filter(r => r.path === '/api/items').map(r => Object.fromEntries(r.query)),
    [
      { page: '1', pageSize: '2' },
      { page: '2', pageSize: '1' },
      { page: '1', pageSize: '2' }
    ]
  );
  assert.equal(requests.filter(r => decodeURIComponent(r.path) === '/api/files/résumé 01').length, 2);
  assert.equal(hash(Buffer.from(record.result.objectBytes)), record.expectedFileSha256);
  assert.equal(protocol.active, 0);
} catch (error) {
  record.failure = String(error);
  throw error;
} finally {
  record.requests = requests;
  record.active = protocol.active;
  server.closeAllConnections();
  if (server.listening) await new Promise(resolve => server.close(resolve));
  await writeFile(path.join(base, 'result.json'), JSON.stringify(record, null, 2) + '\n');
}
console.log(record.browser, requests.length, 'response calls');
