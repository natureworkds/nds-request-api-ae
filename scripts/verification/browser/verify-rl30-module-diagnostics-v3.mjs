import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { execFileSync } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { nativeIframeReporter } from '../host/native-iframe-browser-v3.mjs';
import { observeRl30Module } from './rl30-module-diagnostics-v3.mjs';

assert.equal(process.version, 'v22.22.2');
const output = process.argv[2];
assert.match(output, /^\.workbuddy\/[a-z0-9-]+\/calibration(?:-[a-z0-9-]+)?$/u);
await mkdir(output);
const reporter = nativeIframeReporter();
const files = new Map();
for (const name of ['fulfilled', 'rejected', 'pending']) {
  files.set('/' + name + '.html', '<script type="module" src="/assets/' + name + '.js"></script>');
  files.set(
    '/assets/' + name + '.js',
    'window.evaluations=(window.evaluations||0)+1;window.calibrationReady=true;' +
      (name === 'fulfilled'
        ? 'export const value=1;'
        : name === 'rejected'
          ? 'throw new Error("NDS_MODULE_NEGATIVE_CALIBRATION");'
          : 'await new Promise(()=>{});')
  );
}
files.set(
  '/',
  `<!doctype html><title>NDS module observer calibration</title><p id="state">running</p>
<script type="module">
const report={userAgent:navigator.userAgent,cases:{}};
try {
 for(const name of ['fulfilled','rejected','pending']) {
  const frame=document.createElement('iframe');frame.src='/'+name+'.html';document.body.append(frame);
  try {
   for(let i=0;i<100&&!frame.contentWindow.calibrationReady;i++)await new Promise(r=>setTimeout(r,50));
   if(!frame.contentWindow.calibrationReady)throw new Error(name+' did not execute');
   report.cases[name]=await (${observeRl30Module.toString()})(frame);
   report.cases[name].evaluations=frame.contentWindow.evaluations;
  } finally {frame.remove();}
 }
 report.completed=true;
} catch(error){report.failure=String(error);}
await fetch('/native-result',{method:'POST',body:JSON.stringify(report)});
document.querySelector('#state').textContent='Calibration completed';
</script>`
);
const server = createServer(async (req, res) => {
  const url = new URL(req.url, origin);
  if (url.pathname === '/native-result' && req.headers.origin !== origin) return res.writeHead(403).end();
  if (await reporter.handle(req, res, url)) return;
  const body = files.get(url.pathname);
  res.writeHead(body === undefined ? 404 : 200, {
    'content-type': url.pathname.endsWith('.js') ? 'text/javascript' : 'text/html',
    'cache-control': 'no-store'
  });
  res.end(body ?? 'Not found');
});
let origin, timer;
server.listen(0, '127.0.0.1');
await once(server, 'listening');
origin = 'http://127.0.0.1:' + server.address().port;
try {
  execFileSync('/usr/bin/open', ['-a', '/Applications/Safari.app', origin]);
  const result = await Promise.race([
    reporter.done,
    new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error('Calibration timed out')), 20000);
    })
  ]);
  await writeFile(output + '/result.json', JSON.stringify(result, null, 2) + '\n', { flag: 'wx' });
  assert.equal(result.failure, undefined);
  assert.match(result.userAgent, /Version\/27\.2.+Safari\//u);
  assert.equal(result.cases.fulfilled.status, 'fulfilled');
  assert.equal(result.cases.rejected.status, 'rejected');
  assert.match(result.cases.rejected.error, /NDS_MODULE_NEGATIVE_CALIBRATION/u);
  assert.equal(result.cases.pending.status, 'pending-after-3000ms');
  for (const row of Object.values(result.cases)) assert.equal(row.evaluations, 1);
  console.log('Safari module observer: fulfilled/rejected/pending calibration passed; evaluations remain1.');
} finally {
  clearTimeout(timer);
  server.closeAllConnections();
  await new Promise(resolve => server.close(resolve));
}
