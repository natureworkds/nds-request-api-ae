import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { execFileSync } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { nativeIframeReporter } from '../host/native-iframe-browser-v3.mjs';
import { fixtureStatic } from './fixture-static-v3.mjs';
import { prepareStableAssets } from './rl30-stable-assets-v3.mjs';
import { runStaticStageRepro } from './static-stage-repro-v3.mjs';

assert.equal(process.version, 'v22.22.2');
const [output, mode] = process.argv.slice(2);
assert.match(output, /^\.workbuddy\/[a-z0-9-]+\/chain-[a-z0-9-]+$/u);
assert.ok(['switching-entry', 'switching-dependency', 'switching-preload', 'stable', 'stable-preload'].includes(mode));
await mkdir(output);
for (const ui of ['naive', 'antd']) {
  await mkdir(output + '/' + ui + '/assets', { recursive: true });
  await writeFile(output + '/' + ui + '/rl30-naive.html', '<!doctype html><title>Known frame</title><body>');
}
const entry = "import {value} from './chain-dep.js';window.stageValue=value;";
await writeFile(output + '/naive/assets/chain-entry.js', entry);
await writeFile(output + '/naive/assets/chain-dep.js', 'export const value=42;');
if (mode !== 'switching-entry') await writeFile(output + '/antd/assets/chain-entry.js', entry);
const stable = mode.startsWith('stable')
  ? await prepareStableAssets([output + '/naive', output + '/antd'], output + '/antd')
  : undefined;
const phases = Object.fromEntries(
  ['naive', 'antd'].map(ui => [
    ui,
    fixtureStatic({ traceStaticRequests: true, traceRequestContext: true, staticStage: ui }, path.resolve(output, ui))
  ])
);
const reporter = nativeIframeReporter();
let stage = 'naive',
  origin,
  timer,
  result;
const transitions = [];
const server = createServer(async (req, res) => {
  const url = new URL(req.url, origin);
  if (url.pathname === '/native-result' && req.headers.origin !== origin) return res.writeHead(403).end();
  if (await reporter.handle(req, res, url)) return;
  if (url.pathname === '/favicon.ico') return res.writeHead(204).end();
  if (/^\/stage\/(naive|antd)$/u.test(url.pathname) && req.method === 'POST' && req.headers.origin === origin) {
    stage = url.pathname.split('/')[2];
    transitions.push(stage);
    return res.end();
  }
  if (url.pathname === '/')
    return res.writeHead(200, { 'content-type': 'text/html', 'cache-control': 'no-store' }).end(
      `<!doctype html><title>Known request chain</title><script type="module">
const report={userAgent:navigator.userAgent};try{report.result=await (${runStaticStageRepro.toString()})(${mode.endsWith('preload')});report.framesAfter=document.querySelectorAll('iframe').length;report.completed=true;}
catch(error){report.failure=String(error);}await fetch('/native-result',{method:'POST',body:JSON.stringify(report)});
</script>`
    );
  await phases[stage].serve(req, res, url);
});
server.listen(0, '127.0.0.1');
await once(server, 'listening');
origin = 'http://127.0.0.1:' + server.address().port;
try {
  execFileSync('/usr/bin/open', ['-a', '/Applications/Safari.app', origin]);
  result = await Promise.race([
    reporter.done,
    new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error('Known chain timed out')), 30000);
    })
  ]);
  const trace = Object.fromEntries(Object.entries(phases).map(([ui, value]) => [ui, value.summary()]));
  await writeFile(
    output + '/result.json',
    JSON.stringify({ mode, origin, ...result, transitions, trace, stable }, null, 2) + '\n',
    { flag: 'wx' }
  );
  assert.equal(result.failure, undefined);
  assert.match(result.userAgent, /Version\/27\.2.+Safari\//u);
  const rows = trace.antd.staticResponses;
  const first = rows.find(row => row.path === '/assets/chain-entry.js');
  assert.equal(first.request.referer.navigationTag, result.result.oldTag);
  assert.equal(first.request.destination, 'script');
  assert.equal(result.result.initial, mode.startsWith('stable') ? 'fulfilled' : 'rejected');
  const failure = rows.find(row => row.status === 404);
  if (mode.startsWith('stable')) assert.equal(failure, undefined);
  else assert.equal(failure.path, mode === 'switching-entry' ? '/assets/chain-entry.js' : '/assets/chain-dep.js');
  if (mode === 'switching-dependency' || mode === 'switching-preload')
    assert.equal(failure.request.referer.navigationTag, result.result.oldTag);
  assert.equal(result.framesAfter, 0);
  console.log(
    JSON.stringify({ mode, knownOldTagMatched: true, initial: result.result.initial, recovery: result.result.recovery })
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
