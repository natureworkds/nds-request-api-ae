import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { execFileSync } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { nativeIframeReporter } from '../host/native-iframe-browser-v3.mjs';

assert.equal(process.version, 'v22.22.2');
const output = process.argv[2];
assert.match(output, /^\.workbuddy\/[a-z0-9-]+\/parser-calibration(?:-[a-z0-9-]+)?$/u);
await mkdir(output);
const reporter = nativeIframeReporter(),
  requests = [];
const cases = ['module-and-preload', 'module-only', 'preload-only', 'metadata-only'];
let origin, timer, result;
const source = `<!doctype html><title>DOMParser network calibration</title><script type="module">
const cases=${JSON.stringify(cases)},documents=[],report={userAgent:navigator.userAgent,cases:[]};
for(const name of cases){
 const script=name==='module-and-preload'||name==='module-only'?'<script type="module" src="/assets/'+name+'.js"><'+'/script>':'';
 const link=name==='module-and-preload'||name==='preload-only'?'<link rel="modulepreload" href="/assets/'+name+'-preload.js">':'';
 const html='<html><head><meta name="buildTime" content="fixed">'+script+link+'</head><body></body></html>';
 const doc=new DOMParser().parseFromString(html,'text/html');documents.push(doc);
 const row={name,defaultViewNull:doc.defaultView===null,buildTime:doc.querySelector('meta').content,errors:[]};
 doc.addEventListener('error',event=>{const target=event.target;row.errors.push({tag:target.tagName,path:new URL(target.src||target.href,location.href).pathname});},true);
 await new Promise(resolve=>setTimeout(resolve,300));report.cases.push(row);
}
report.executions=window.parserExecutions||0;report.completed=true;
await fetch('/native-result',{method:'POST',body:JSON.stringify(report)});
</script>`;
const server = createServer(async (req, res) => {
  const url = new URL(req.url, origin);
  if (url.pathname === '/native-result' && req.headers.origin !== origin) return res.writeHead(403).end();
  if (await reporter.handle(req, res, url)) return;
  if (url.pathname.startsWith('/assets/')) {
    requests.push({ path: url.pathname, destination: req.headers['sec-fetch-dest'], referer: req.headers.referer });
    return res
      .writeHead(200, { 'content-type': 'text/javascript', 'cache-control': 'no-store' })
      .end('window.parserExecutions=(window.parserExecutions||0)+1;');
  }
  if (url.pathname === '/favicon.ico') return res.writeHead(204).end();
  res.writeHead(200, { 'content-type': 'text/html', 'cache-control': 'no-store' }).end(source);
});
server.listen(0, '127.0.0.1');
await once(server, 'listening');
origin = 'http://127.0.0.1:' + server.address().port;
try {
  execFileSync('/usr/bin/open', ['-a', '/Applications/Safari.app', origin]);
  result = await Promise.race([
    reporter.done,
    new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error('Parser calibration timed out')), 15000);
    })
  ]);
  await writeFile(output + '/result.json', JSON.stringify({ origin, ...result, requests }, null, 2) + '\n', {
    flag: 'wx'
  });
  assert.equal(result.executions, 0);
  assert.equal(result.cases.length, 4);
  assert.ok(result.cases.every(row => row.defaultViewNull && row.buildTime === 'fixed'));
  console.log(JSON.stringify({ requests, cases: result.cases }));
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
