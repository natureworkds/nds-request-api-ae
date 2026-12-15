import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { execFileSync } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { nativeIframeReporter, runReportedChrome } from '../host/native-iframe-browser-v3.mjs';
import { minimalModuleFiles, runMinimalModuleCases } from './browser-module-repro-fixture-v3.mjs';
import { observeRl30Module } from './rl30-module-diagnostics-v3.mjs';

assert.equal(process.version, 'v22.22.2');
const [output, requestedPort = '0', mode = 'fault', browser = 'safari', faultTarget = 'dependency'] =
  process.argv.slice(2);
assert.match(output, /^\.workbuddy\/[a-z0-9-]+\/minimal-[a-z0-9-]+$/u);
assert.ok(['0', '9560'].includes(requestedPort));
assert.ok(['fault', 'healthy'].includes(mode));
assert.ok(['safari', 'chrome'].includes(browser));
assert.ok(['entry', 'dependency'].includes(faultTarget));
await mkdir(output);
const reporter = nativeIframeReporter(),
  files = minimalModuleFiles(),
  requests = [];
let repaired = mode === 'healthy',
  origin,
  timer;
files.set(
  '/',
  `<!doctype html><title>NDS minimal module comparison</title><p id="state">running</p><script type="module">
const report={userAgent:navigator.userAgent};
try {report.cases=await (${runMinimalModuleCases.toString()})(${observeRl30Module.toString()});report.completed=true;}
catch(error){report.failure=String(error);}
await fetch('/native-result',{method:'POST',body:JSON.stringify(report)});document.querySelector('#state').textContent='Completed';
</script>`
);
const server = createServer(async (req, res) => {
  const url = new URL(req.url, origin);
  if (url.pathname === '/native-result' && req.headers.origin !== origin) return res.writeHead(403).end();
  if (await reporter.handle(req, res, url)) return;
  if (url.pathname === '/repair' && req.method === 'POST') {
    repaired = true;
    res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
    return res.end('{"repaired":true}');
  }
  const missing =
    url.pathname === (faultTarget === 'entry' ? '/assets/repair-entry.js' : '/assets/repair-dep.js') && !repaired;
  const body = missing ? 'Deliberately missing dependency' : files.get(url.pathname);
  const status = missing || body === undefined ? 404 : 200;
  if (requests.length < 128) requests.push({ path: url.pathname, status, repaired });
  res.writeHead(status, {
    'content-type': missing
      ? 'text/plain'
      : url.pathname.endsWith('.js')
        ? 'text/javascript; charset=utf-8'
        : 'text/html; charset=utf-8',
    'cache-control': 'no-store'
  });
  res.end(body ?? 'Not found');
});
server.listen(Number(requestedPort), '127.0.0.1');
await once(server, 'listening');
origin = 'http://127.0.0.1:' + server.address().port;
let result;
try {
  if (browser === 'safari') execFileSync('/usr/bin/open', ['-a', '/Applications/Safari.app', origin]);
  result =
    browser === 'chrome'
      ? await runReportedChrome(output, origin, reporter)
      : await Promise.race([
          reporter.done,
          new Promise((_, reject) => {
            timer = setTimeout(() => reject(new Error('Minimal module comparison timed out')), 45000);
          })
        ]);
  await writeFile(
    output + '/result.json',
    JSON.stringify(
      {
        ...result,
        origin,
        mode,
        browser,
        faultTarget,
        requests,
        files: Object.fromEntries(
          [...files].map(([file, text]) => [
            file,
            { bytes: Buffer.byteLength(text), sha256: createHash('sha256').update(text).digest('hex') }
          ])
        )
      },
      null,
      2
    ) + '\n',
    { flag: 'wx' }
  );
  assert.equal(result.failure, undefined);
  assert.match(result.userAgent, browser === 'safari' ? /Version\/27\.2.+Safari\//u : /Chrome\//u);
  for (const [name, value] of [
    ['acyclic', 2],
    ['cycle', 12],
    ['backref', 21]
  ]) {
    assert.equal(result.cases[name].status, 'fulfilled');
    assert.equal(result.cases[name].value, value);
    assert.equal(result.cases[name].executions, 1);
  }
  if (mode === 'fault') {
    assert.equal(result.cases.repair.initial.status, 'rejected');
    assert.equal(result.cases.repair.initial.entryFetch.status, faultTarget === 'entry' ? 404 : 200);
    if (faultTarget === 'dependency')
      assert.equal(result.cases.repair.initial.dependencyProbes[0].entryFetch.status, 404);
  }
  console.log(
    JSON.stringify({
      mode,
      browser,
      faultTarget,
      origin,
      ordinaryControls: 3,
      initialDependencyFailure: result.cases.repair.initial.status,
      sameRealmAfterRepair: result.cases.repair.sameRealmAfterRepair.status,
      freshRealmAfterRepair: result.cases.repair.freshRealmAfterRepair.status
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
