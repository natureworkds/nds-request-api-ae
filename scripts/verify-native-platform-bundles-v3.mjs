import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { readFile, writeFile, mkdtemp } from 'node:fs/promises';
import path from 'node:path';
import {
  nativeIframeReporter,
  runSafariIframe,
  runNativeIframe,
  runReportedChrome
} from './native-iframe-browser-v3.mjs';
import { auditClientTarball } from './distribution/audit.mjs';
import { stop, waitReady } from './distribution/process.mjs';

assert.equal(process.version, 'v22.22.2');
const source = path.resolve(process.argv[2]);
const prepared = JSON.parse(await readFile(path.join(source, 'result.json'), 'utf8'));
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const out = await mkdtemp(path.resolve('.workbuddy/safari-bundles-'));
console.log(out);
const archive = await auditClientTarball(path.join(source, 'child-a/vendor/request.tgz'));
assert.match(archive.version, /^3\.0\.0-alpha\.\d+$/u);
assert.equal(prepared.sha256, archive.sha256);
const files = new Map();
for (const build of prepared.builds) {
  const bytes = await readFile(path.join(source, build.name, 'dist', build.name + '.js'));
  assert.equal(hash(bytes), build.sha256);
  files.set('/' + build.name + '.js', bytes);
}
for (const name of ['shell', 'child-a', 'child-b']) {
  for (const [file, sha] of Object.entries(archive.hashes))
    assert.equal(
      hash(await readFile(path.join(source, name, 'node_modules/quasar-app-extension-nds-request-api', file))),
      sha
    );
}
const native = nativeIframeReporter();
const diagnoseConnect = process.argv.includes('--diagnose-connect');
const forceSseNoStore = process.argv.includes('--sse-no-store');
const server = createServer(async (req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1');
  if (await native.handle(req, res, url)) return;
  if (url.pathname === '/') {
    res.setHeader('content-type', 'text/html');
    return res.end(`<!doctype html><body><script type="module">
      const traces=[];
      if (${diagnoseConnect || forceSseNoStore}) {
        const nativeFetch=window.fetch.bind(window);
        let started=false;
        window.fetch=function(input,options) {
          const watch=input instanceof Request && new URL(input.url).pathname==='/runtime/events';
          if(!watch)return nativeFetch(input,options);
          const row={label:'sdk',scenario:input.headers.get('x-profile-case'),cache:input.cache,mode:input.mode,credentials:input.credentials,redirect:input.redirect,headers:[...input.headers.keys()],state:'pending'};
          traces.push(row);
          const actual=${forceSseNoStore} ? new Request(input,{cache:'no-store'}) : input;
          row.actualCache=actual.cache;
          const promise=nativeFetch(actual,options);
          promise.then(response=>Object.assign(row,{state:'response',status:response.status,type:response.type}),
            error=>Object.assign(row,{state:'error',error:String(error),aborted:input.signal.aborted}));
          if(${diagnoseConnect} && !started){
            started=true;
            for(const spec of [
              {label:'manual-default',redirect:'manual',cache:'default'},
              {label:'manual-no-store',redirect:'manual',cache:'no-store'},
              {label:'follow-default',redirect:'follow',cache:'default'},
              {label:'unique-default',redirect:'manual',cache:'default',unique:true}
            ]){
              const control=new AbortController();
              const target=spec.unique ? new Request(input.url+'?nativeProbe=1',input) : input;
              const request=new Request(target,{signal:control.signal,redirect:spec.redirect,cache:spec.cache});
              const item={label:'native-'+spec.label,state:'pending'};traces.push(item);
              nativeFetch(request).then(response=>{
                Object.assign(item,{state:'response',status:response.status,type:response.type});
                return response.body?.cancel();
              },error=>Object.assign(item,{state:'error',error:String(error)})).catch(error=>{item.cancelError=String(error);});
              setTimeout(()=>control.abort(),2000);
            }
          }
          return promise;
        };
      }
      await import('/shell.js');
      const report={userAgent:navigator.userAgent};
      try {
        report.result=await window.platformRun();
        report.diagnostics=window.platformDiagnostics;
        report.completed=true;
      } catch(error) {report.failure=String(error)+' '+String(error.stack||'');}
      report.fetchTraces=traces;
      await fetch('/native-result',{method:'POST',body:JSON.stringify(report)});
    </script></body>`);
  }
  if (files.has(url.pathname)) {
    res.setHeader('content-type', 'text/javascript');
    return res.end(files.get(url.pathname));
  }
  res.writeHead(404).end();
});
const record = {
  version: '1.0',
  date: '2026-11-26',
  archiveSha256: archive.sha256,
  candidate: archive.version,
  builds: prepared.builds,
  diagnoseConnect,
  forceSseNoStore,
  modules: Object.keys(archive.hashes).length
};
if (prepared.omittedLegacy) record.omittedLegacy = prepared.omittedLegacy;
const profile = path.join(out, 'protocol.json');
await writeFile(
  profile,
  JSON.stringify({
    output: path.relative(process.cwd(), out),
    controlPort: 9561,
    streamPressure: true,
    initialSseByte: true,
    sseWarmupComment: process.argv.includes('--sse-warmup'),
    clientOrigin: 'http://127.0.0.1:9570'
  })
);
record.protocolOptions = JSON.parse(await readFile(profile, 'utf8'));
let protocol;
try {
  await new Promise(resolve => server.listen(9570, '127.0.0.1', resolve));
  protocol = spawn(process.execPath, ['scripts/serve-entry-runtime-v3.mjs', profile], {
    stdio: 'ignore',
    detached: true
  });
  await waitReady('http://127.0.0.1:9561/control/state', protocol);
  Object.assign(
    record,
    process.argv[3] === '--firefox'
      ? await runNativeIframe(path.resolve(process.argv[4]), out, 'http://127.0.0.1:9570', native)
      : process.argv[3] === '--chrome'
        ? await runReportedChrome(out, 'http://127.0.0.1:9570', native, process.argv[4])
        : await runSafariIframe('http://127.0.0.1:9570', native, true)
  );
  assert.ok(!record.failure, record.failure);
  for (const [key, value] of Object.entries(record.result))
    if (!['reads', 'ids'].includes(key)) assert.equal(value, true, key);
  assert.equal(new Set(record.result.ids).size, 4);
  for (let i = 0; i < 200; i++) {
    record.network = await fetch('http://127.0.0.1:9561/control/state').then(r => r.json());
    if (['activeHttp', 'activeSse', 'activeWs'].every(key => record.network[key] === 0)) break;
    await new Promise(resolve => setTimeout(resolve, 20));
  }
  for (const key of ['activeHttp', 'activeSse', 'activeWs']) assert.equal(record.network[key], 0, key);
} catch (error) {
  record.failure = String(error);
  throw error;
} finally {
  if (protocol) await stop(protocol);
  if (!record.network) {
    try {
      record.network = JSON.parse(await readFile(path.join(out, 'network.json'), 'utf8'));
    } catch (error) {
      record.networkCollectionError = String(error);
    }
  }
  server.closeAllConnections();
  await new Promise(resolve => server.close(resolve));
  await writeFile(path.join(out, 'result.json'), JSON.stringify(record, null, 2) + '\n');
}
console.log(record.browser, record.network.requests.length, 'HTTP');
