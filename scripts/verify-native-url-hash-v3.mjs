import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { execFileSync } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { nativeIframeReporter } from './native-iframe-browser-v3.mjs';

assert.equal(process.version, 'v22.22.2');
assert.equal(process.platform, 'darwin');
const output = process.argv[2];
assert.match(output, /^\.workbuddy\/[a-z0-9-]+\/native-url-calibration$/u);
await mkdir(output);
const origin = 'http://127.0.0.1:9560';
const target = '/assets/index-DVXiga1L.js';
const paths = [target, '/assets/index-Dq5UrK7z.js', target, '/native-url-control.json', target];
const requests = [],
  reporter = nativeIframeReporter();
let timer, result;
const startedAt = new Date().toISOString();
const source = `<!doctype html><title>Native URL identity calibration</title><script type="module">
const rows=[];
for(const path of ${JSON.stringify(paths)}){
 const response=await fetch(path,{cache:'no-store'});rows.push(await response.json());
 await new Promise(resolve=>setTimeout(resolve,200));
}
await fetch('/native-result',{method:'POST',body:JSON.stringify({completed:true,rows,userAgent:navigator.userAgent})});
</script>`;
const server = createServer(async (req, res) => {
  const url = new URL(req.url, origin);
  if (url.pathname === '/native-result' && req.headers.origin !== origin) return res.writeHead(403).end();
  if (await reporter.handle(req, res, url)) return;
  if (url.pathname === '/native-url-calibration.html')
    return res.writeHead(200, { 'content-type': 'text/html', 'cache-control': 'no-store' }).end(source);
  if (url.pathname === '/favicon.ico') return res.writeHead(204).end();
  if (!paths.includes(url.pathname)) return res.writeHead(404).end();
  const row = {
    sequence: requests.length,
    path: url.pathname,
    id: randomUUID(),
    utc: new Date().toISOString(),
    elapsedMs: performance.now()
  };
  requests.push(row);
  res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' }).end(JSON.stringify(row));
});
try {
  server.listen(9560, '127.0.0.1');
  await once(server, 'listening');
  execFileSync('/usr/bin/open', ['-a', '/Applications/Safari.app', origin + '/native-url-calibration.html']);
  result = await Promise.race([
    reporter.done,
    new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error('Native URL calibration timeout')), 15000);
    })
  ]);
  assert.equal(result.completed, true);
  assert.deepEqual(
    requests.map(x => x.path),
    paths
  );
  assert.deepEqual(result.rows, requests);
} finally {
  clearTimeout(timer);
  server.closeAllConnections();
  if (server.listening) await new Promise(resolve => server.close(resolve));
  await writeFile(
    output + '/result.json',
    JSON.stringify(
      { startedAt, endedAt: new Date().toISOString(), origin, result, requests, serverClosed: !server.listening },
      null,
      2
    ) + '\n',
    { flag: 'wx' }
  );
}
console.log(JSON.stringify({ completed: true, requests: requests.length }));
