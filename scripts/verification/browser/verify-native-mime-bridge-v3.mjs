import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { execFileSync } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { nativeIframeReporter } from '../host/native-iframe-browser-v3.mjs';
assert.equal(process.version, 'v22.22.2');
assert.equal(process.platform, 'darwin');
const output = process.argv[2];
assert.match(output, /^\.workbuddy\/[a-z0-9-]+\/mime-calibration(?:-[a-z0-9-]+)?$/u);
await mkdir(output);
const roles = ['parent', 'a', 'b'];
const documents = Object.fromEntries(roles.map(role => [role, randomUUID()]));
const requests = [],
  reporter = nativeIframeReporter();
let origin, result, timer;
const startedAt = new Date().toISOString();
async function requestInDocument(role, documentId) {
  window.__nativeFrameIdentity = { role, documentId };
  const path = '/data/' + role + '.json';
  const response = await fetch(path, { cache: 'no-store' });
  const data = await response.json();
  const resource = performance.getEntriesByName(location.origin + path).at(-1);
  return {
    role,
    documentId,
    data,
    status: response.status,
    contentType: response.headers.get('content-type'),
    resourceIds: Array.from(resource?.serverTiming || [])
      .filter(row => row.name === 'nds')
      .map(row => row.description)
  };
}
const html = role => {
  const invoke = `(${requestInDocument.toString()})(${JSON.stringify(role)},${JSON.stringify(documents[role])})`;
  const script =
    role === 'parent'
      ? `
const rows=[await ${invoke}], frames=[];
await Promise.all(['a','b'].map(role=>new Promise((resolve,reject)=>{
 const frame=document.createElement('iframe');frames.push(frame);
 const timer=setTimeout(()=>{cleanup();reject(new Error('Frame report timeout'));},8000);
 function cleanup(){clearTimeout(timer);removeEventListener('message',receive);}
 function receive(event){if(event.origin!==location.origin||event.source!==frame.contentWindow)return;
  if(event.data?.role!==role)return;
  if(frame.contentWindow.__nativeFrameIdentity.documentId!==event.data.documentId)return;
  rows.push(event.data);cleanup();resolve();
 }
 addEventListener('message',receive);frame.src='/frame-'+role+'.html';document.body.append(frame);
})));
for(const frame of frames)frame.remove();
await fetch('/native-result',{method:'POST',body:JSON.stringify({completed:true,userAgent:navigator.userAgent,rows})});
`
      : `parent.postMessage(await ${invoke},location.origin);`;
  return (
    '<!doctype html><html><head><title>Native response identity bridge</title></head><body><script type="module">' +
    script +
    '</script></body></html>'
  );
};
const server = createServer(async (req, res) => {
  const url = new URL(req.url, origin);
  if (url.pathname === '/native-result' && req.headers.origin !== origin) return res.writeHead(403).end();
  if (await reporter.handle(req, res, url)) return;
  if (url.pathname === '/favicon.ico') return res.writeHead(204).end();
  if (url.pathname === '/')
    return res.writeHead(200, { 'content-type': 'text/html', 'cache-control': 'no-store' }).end(html('parent'));
  const frame = /^\/frame-([ab])\.html$/u.exec(url.pathname);
  if (frame)
    return res.writeHead(200, { 'content-type': 'text/html', 'cache-control': 'no-store' }).end(html(frame[1]));
  const data = /^\/data\/(parent|a|b)\.json$/u.exec(url.pathname);
  if (!data) return res.writeHead(404).end();
  const role = data[1],
    marker = randomUUID(),
    responseId = marker + '-' + (requests.length + 1),
    status = role === 'b' ? 404 : 200;
  const row = {
    role,
    documentId: documents[role],
    marker,
    responseId,
    status,
    path: url.pathname,
    utc: new Date().toISOString()
  };
  requests.push(row);
  res
    .writeHead(status, {
      'content-type': 'application/x-nds-' + marker,
      'server-timing': 'nds;desc="' + responseId + '"',
      'cache-control': 'no-store'
    })
    .end(JSON.stringify(row));
});
server.listen(0, '127.0.0.1');
await once(server, 'listening');
origin = 'http://127.0.0.1:' + server.address().port;
try {
  execFileSync('/usr/bin/open', ['-a', '/Applications/Safari.app', origin]);
  result = await Promise.race([
    reporter.done,
    new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error('Native MIME bridge timeout')), 20000);
    })
  ]);
  assert.equal(result.completed, true);
  assert.equal(result.rows.length, 3);
  assert.equal(requests.length, 3);
  for (const row of requests) {
    const seen = result.rows.find(candidate => candidate.role === row.role);
    assert.equal(seen.documentId, row.documentId);
    assert.deepEqual(seen.data, row);
    assert.equal(seen.status, row.status);
    assert.equal(seen.contentType, 'application/x-nds-' + row.marker);
    assert.deepEqual(seen.resourceIds, [row.responseId]);
  }
} finally {
  clearTimeout(timer);
  server.closeAllConnections();
  await new Promise(resolve => server.close(resolve));
  await writeFile(
    output + '/result.json',
    JSON.stringify(
      {
        startedAt,
        endedAt: new Date().toISOString(),
        origin,
        documents,
        requests,
        result,
        serverClosed: !server.listening
      },
      null,
      2
    ) + '\n',
    { flag: 'wx' }
  );
}
console.log(JSON.stringify({ requests: requests.length, completed: result.completed }));
