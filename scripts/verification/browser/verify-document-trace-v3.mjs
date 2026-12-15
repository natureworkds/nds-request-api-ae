import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { execFileSync } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { nativeIframeReporter } from '../host/native-iframe-browser-v3.mjs';
import { fixtureStatic } from './fixture-static-v3.mjs';

assert.equal(process.version, 'v22.22.2');
const output = process.argv[2];
assert.match(output, /^\.workbuddy\/[a-z0-9-]+\/calibration(?:-[a-z0-9-]+)?$/u);
await mkdir(output);
await mkdir(output + '/assets');
await writeFile(output + '/assets/ok.js', 'window.moduleCount=(window.moduleCount||0)+1;');
await writeFile(output + '/assets/ok.css', ':root{--nds-calibration:ready}');
await writeFile(
  output + '/index.html',
  `<!doctype html><html><head><title>Document observer calibration</title></head><body>
<script type="module" src="/assets/ok.js"></script><script type="module" src="/assets/missing.js"></script>
<link rel="modulepreload" href="/assets/missing-preload.js">
<link rel="stylesheet" href="/assets/ok.css"><link rel="stylesheet" href="/assets/missing.css">
<script type="module">
await new Promise(resolve=>setTimeout(resolve,200));await window.__ndsDocumentTrace.flush();
await fetch('/native-result',{method:'POST',body:JSON.stringify({completed:true,userAgent:navigator.userAgent,moduleCount:window.moduleCount,cssValue:getComputedStyle(document.documentElement).getPropertyValue('--nds-calibration').trim(),documentTrace:{...window.__ndsDocumentTrace.identity,stats:window.__ndsDocumentTrace.stats}})});
</script></body></html>`
);
const files = fixtureStatic(
  { traceStaticRequests: true, traceRequestContext: true, traceDocuments: true, staticStage: 'test' },
  path.resolve(output)
);
const reporter = nativeIframeReporter();
let origin, timer, result;
const server = createServer(async (req, res) => {
  const url = new URL(req.url, origin);
  if (url.pathname === '/native-result' && req.headers.origin !== origin) return res.writeHead(403).end();
  if (await reporter.handle(req, res, url)) return;
  if (await files.handleDocument(req, res, url)) return;
  if (url.pathname === '/favicon.ico') return res.writeHead(204).end();
  await files.serve(req, res, url);
});
server.listen(0, '127.0.0.1');
await once(server, 'listening');
origin = 'http://127.0.0.1:' + server.address().port;
try {
  execFileSync('/usr/bin/open', ['-a', '/Applications/Safari.app', origin]);
  result = await Promise.race([
    reporter.done,
    new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error('Document observer timed out')), 15000);
    })
  ]);
  const network = files.summary();
  await writeFile(output + '/result.json', JSON.stringify({ ...result, origin, network }, null, 2) + '\n', {
    flag: 'wx'
  });
  assert.equal(result.moduleCount, 1);
  assert.equal(result.cssValue, 'ready');
  assert.match(result.userAgent, /Version\/27\.2.+Safari\//u);
  assert.deepEqual(result.documentTrace.stats, {
    dropped: 0,
    postFailures: 0,
    sent: network.documentTrace.observations.length
  });
  const correlations = [];
  for (const name of ['ok.js', 'missing.js', 'missing-preload.js', 'ok.css', 'missing.css']) {
    const response = network.staticResponses.find(row => row.path === '/assets/' + name);
    const matches = network.documentTrace.observations.filter(row =>
      row.requestIds?.includes(response.request.requestId)
    );
    assert.equal(matches.length, 1, 'One exact server response identity must match ' + name);
    assert.equal(matches[0].documentId, result.documentTrace.documentId);
    correlations.push({
      path: response.path,
      status: response.status,
      requestId: response.request.requestId,
      documentId: matches[0].documentId
    });
  }
  console.log(
    JSON.stringify({
      correlations,
      errors: network.documentTrace.observations.filter(row => row.kind === 'resource-error')
    })
  );
} finally {
  clearTimeout(timer);
  server.closeAllConnections();
  await new Promise(resolve => server.close(resolve));
  await writeFile(
    output + '/lifecycle.json',
    JSON.stringify({ serverClosed: !server.listening, completed: !!result?.completed }) + '\n',
    { flag: 'wx' }
  );
}
