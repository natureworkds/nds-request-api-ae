import { stopAcceptanceServer } from './verification/browser/native-browser-process-v3.mjs';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { createWriteStream } from 'node:fs';
import { readFile, writeFile, mkdtemp, realpath } from 'node:fs/promises';
import path from 'node:path';
import { capabilityCases, capabilityPassed } from './verification/host/platform-capability-cases-v3.mjs';
import {
  nativeIframeReporter,
  runSafariIframe,
  runNativeIframe,
  runReportedChrome
} from './verification/host/native-iframe-browser-v3.mjs';
import { auditClientTarball } from './distribution/audit.mjs';

async function waitReady(url, child) {
  const timeout = Date.now() + 60000;
  while (Date.now() < timeout) {
    if (child.exitCode !== null) throw new Error('Owned dev process exited early');
    try {
      if ((await fetch(url)).ok) return;
    } catch {}
    await new Promise(resolve => setTimeout(resolve, 300));
  }
  throw new Error('Dev server did not become ready');
}

assert.equal(process.version, 'v22.22.2');
assert.ok(
  [undefined, '--firefox', '--chromium', '--safari'].includes(process.argv[4]),
  'Use --firefox, --chromium or --safari'
);
if (['--firefox', '--chromium'].includes(process.argv[4])) assert.ok(process.argv[5], 'Browser path is required');
if (!process.argv[4] || process.argv[4] === '--safari')
  assert.equal(process.platform, 'darwin', 'Choose --firefox or --chromium on Windows');
const prepared = JSON.parse(await readFile(process.argv[2], 'utf8'));
const source = path.resolve(process.argv[3]);
const previous = JSON.parse(await readFile(path.join(source, 'result.json'), 'utf8'));
const archive = await auditClientTarball(path.join(prepared.host, 'vendor/request.tgz'));
assert.equal(
  archive.sha256,
  process.env.NDS_EXPECTED_SHA256 ?? 'f612f3387fc3ec71e0f019d378a65e4eb35a06ca20f58908b4354fd931826590'
);
assert.equal(previous.sha256, archive.sha256);
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
for (const [file, sha] of Object.entries(archive.hashes))
  assert.equal(hash(await readFile(path.join(prepared.installed, file))), sha);
const bundle = await readFile(path.join(source, 'dist/probe.js'));
assert.equal(hash(bundle), previous.production.sha256);
const base = await mkdtemp(path.resolve('.workbuddy/alpha12-native-capabilities-'));
console.log(base);
const mask = await readFile('tests/fixtures/platform/platform-capability-mask-v3.mjs');
const native = nativeIframeReporter();
const server = createServer(async (req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1');
  if (await native.handle(req, res, url)) return;
  if (url.pathname === '/probe.js' || url.pathname === '/mask.js') {
    res.setHeader('content-type', 'text/javascript');
    return res.end(url.pathname === '/probe.js' ? bundle : mask);
  }
  res.setHeader('content-type', 'text/html');
  if (url.pathname === '/case') {
    const index = Number(url.searchParams.get('index'));
    if (!Number.isInteger(index) || !capabilityCases[index]) return res.writeHead(400).end();
    return res.end(`<!doctype html><script type="module">
      import {runMaskedCase} from '/mask.js';
      const observation=await runMaskedCase(${JSON.stringify(capabilityCases[index])});
      parent.capabilityDone(${index},observation);
    </script>`);
  }
  if (url.pathname !== '/') return res.writeHead(404).end();
  res.end(`<!doctype html><body><script type="module">
    const report={userAgent:navigator.userAgent,cases:[]};
    try {
      for(let index=0;index<${capabilityCases.length};index++){
        const frame=document.createElement('iframe');
        let timer;
        try {
          const observation=await new Promise((resolve,reject)=>{
            window.capabilityDone=(id,result)=>{if(id===index)resolve(result);};
            timer=setTimeout(()=>reject(new Error('case '+index+' timeout')),15000);
            frame.src='/case?index='+index;document.body.append(frame);
          });
          report.cases.push(observation);
        } finally {clearTimeout(timer);frame.remove();delete window.capabilityDone;}
      }
      report.completed=true;
    } catch(error){report.failure=String(error)+' '+String(error.stack||'');}
    await fetch('/native-result',{method:'POST',body:JSON.stringify(report)});
  </script></body>`);
});
const record = {
  version: '1.0',
  date: new Date().toISOString().slice(0, 10),
  platform: process.platform,
  arch: process.arch,
  archiveSha256: archive.sha256,
  modules: Object.keys(archive.hashes).length,
  bundleSha256: hash(bundle),
  maskSha256: hash(mask)
};
const profile = path.join(base, 'protocol.json');
await writeFile(
  profile,
  JSON.stringify({
    output: path.relative(process.cwd(), base),
    controlPort: 9561,
    streamPressure: true,
    initialSseByte: true,
    clientOrigin: 'http://127.0.0.1:9570'
  })
);
const log = createWriteStream(path.join(base, 'protocol.log'));
let protocol, protocolClosed;
try {
  await new Promise(resolve => server.listen(9570, '127.0.0.1', resolve));
  protocol = spawn(process.execPath, ['scripts/serve-entry-runtime-v3.mjs', profile], {
    detached: false,
    stdio: ['ignore', 'pipe', 'pipe', 'ipc']
  });
  protocolClosed = new Promise(resolve => protocol.once('close', resolve));
  protocol.stdout.pipe(log);
  protocol.stderr.pipe(log);
  await waitReady('http://127.0.0.1:9561/control/state', protocol);
  Object.assign(
    record,
    process.argv[4] === '--firefox'
      ? await runNativeIframe(await realpath(process.argv[5]), base, 'http://127.0.0.1:9570', native)
      : process.argv[4] === '--chromium'
        ? await runReportedChrome(base, 'http://127.0.0.1:9570', native, process.argv[5])
        : await runSafariIframe('http://127.0.0.1:9570', native, true)
  );
  assert.ok(!record.failure, record.failure);
  record.cases = record.cases.map((observation, index) => ({
    ...capabilityCases[index],
    observation,
    passed: capabilityPassed(capabilityCases[index], observation)
  }));
  assert.equal(record.cases.length, 23);
  for (let i = 0; i < 100; i++) {
    record.network = await fetch('http://127.0.0.1:9561/control/state').then(r => r.json());
    if (['activeHttp', 'activeSse', 'activeWs'].every(key => record.network[key] === 0)) break;
    await new Promise(resolve => setTimeout(resolve, 20));
  }
  for (const key of ['activeHttp', 'activeSse', 'activeWs']) assert.equal(record.network[key], 0);
  assert.equal(record.network.requests.length, 17);
  assert.equal(record.network.upgrades, 4);
  assert.ok(
    record.cases.every(c => c.passed),
    JSON.stringify(record.cases.filter(c => !c.passed))
  );
} catch (error) {
  record.failure = String(error);
  throw error;
} finally {
  if (protocol) await stopAcceptanceServer(protocol, protocolClosed, 'finish-rl30');
  server.closeAllConnections();
  if (server.listening) await new Promise(resolve => server.close(resolve));
  log.end();
  await writeFile(path.join(base, 'result.json'), JSON.stringify(record, null, 2) + '\n');
}
console.log(record.browser, record.cases.length, 'passed');
