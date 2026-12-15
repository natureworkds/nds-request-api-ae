import assert from 'node:assert/strict';
import { createServer, request } from 'node:http';
import { connect } from 'node:net';
import { spawn, execFileSync } from 'node:child_process';
import { createWriteStream } from 'node:fs';
import { mkdir, mkdtemp, readFile, writeFile, realpath } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { auditClientTarball } from './distribution/audit.mjs';
import {
  nativeIframeReporter,
  runSafariIframe,
  runNativeIframe,
  runReportedChrome
} from './verification/host/native-iframe-browser-v3.mjs';
import { stop, waitReady } from './distribution/process.mjs';

assert.equal(process.version, 'v22.22.2');
const prepared = JSON.parse(await readFile(process.argv[2], 'utf8'));
const host = await realpath(prepared.host);
const base = await mkdtemp(path.resolve('.workbuddy/safari-ssr-'));
console.log(base);
const archive = await auditClientTarball(path.join(host, 'vendor/request.tgz'));
assert.match(archive.version, /^3\.0\.0-(alpha\.\d+|rc\.\d+)$/u);
assert.equal(archive.sha256, prepared.artifact.sha256);
assert.equal(archive.version, prepared.artifact.version);
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
for (const [file, sha] of Object.entries(archive.hashes))
  assert.equal(hash(await readFile(path.join(prepared.installed, file))), sha);
const probe = path.join(host, 'server-probe.mjs');
const require = createRequire(path.join(host, 'node_modules/@quasar/app-vite/package.json'));
const serverProbe = JSON.parse(
  execFileSync(process.execPath, ['--import', pathToFileURL(require.resolve('tsx/esm')).href, probe], {
    cwd: host,
    encoding: 'utf8'
  })
);
const record = {
  version: '1.0',
  date: new Date().toISOString().slice(0, 10),
  archiveSha256: archive.sha256,
  candidate: archive.version,
  modules: Object.keys(archive.hashes).length,
  serverProbe,
  phases: [],
  serverProbeSha256: hash(await readFile(probe)),
  productionEntrySha256: hash(await readFile(path.join(host, 'dist/ssr/index.js')))
};
const logs = [];
function launch(file, args, cwd, name, env = process.env) {
  const log = createWriteStream(path.join(base, name + '.log'));
  logs.push(log);
  const proc = spawn(process.execPath, [file, ...args], {
    cwd,
    env,
    detached: process.platform !== 'win32',
    windowsHide: true,
    stdio: ['ignore', 'pipe', 'pipe']
  });
  proc.stdout.pipe(log);
  proc.stderr.pipe(log);
  return proc;
}
let reporter;
const monitor = `
window.ssrObservation={errors:[],warnings:[]};
window.addEventListener('error',e=>{if(e.message)window.ssrObservation.errors.push(e.message);});
window.addEventListener('unhandledrejection',e=>window.ssrObservation.errors.push(String(e.reason)));
for(const method of ['warn','error']){
  const original=console[method];
  console[method]=function(...args){window.ssrObservation.warnings.push(args.map(String).join(' '));return original.apply(this,args);};
}
window.addEventListener('DOMContentLoaded',async()=>{
  const report={userAgent:navigator.userAgent};
  try {
    for(let i=0;i<600;i++){
      report.state=document.getElementById('ssr-state')?.textContent;
      if(['client-complete','failed'].includes(report.state))break;
      await new Promise(r=>setTimeout(r,100));
    }
    report.text=document.getElementById('ssr-result')?.textContent;
    report.observation=window.ssrObservation;
    if(report.state==='client-complete'){report.result=JSON.parse(report.text);report.completed=true;}
    else report.failure=report.state+' '+report.text;
  }catch(error){report.failure=String(error);}
  await fetch('/native-result',{method:'POST',body:JSON.stringify(report)});
});
`;
const proxy = createServer(async (req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1');
  if (reporter && (await reporter.handle(req, res, url))) return;
  if (url.pathname === '/__nds-monitor.js') {
    res.setHeader('content-type', 'text/javascript');
    res.setHeader('cache-control', 'no-store');
    return res.end(monitor);
  }
  const upstream = request(
    {
      hostname: '127.0.0.1',
      port: 9572,
      path: req.url,
      method: req.method,
      headers: { ...req.headers, host: '127.0.0.1:9572', 'accept-encoding': 'identity' }
    },
    response => {
      const html = response.headers['content-type']?.includes('text/html');
      const headers = { ...response.headers };
      delete headers['content-length'];
      if (html) {
        delete headers.etag;
        headers['cache-control'] = 'no-store';
      }
      res.writeHead(response.statusCode, headers);
      if (!html) return response.pipe(res);
      const chunks = [];
      response.on('data', chunk => chunks.push(chunk));
      response.on('end', () =>
        res.end(Buffer.concat(chunks).toString().replace('</head>', '<script src="/__nds-monitor.js"></script></head>'))
      );
    }
  );
  upstream.on('error', error => {
    res.writeHead(502);
    res.end(error.message);
  });
  req.pipe(upstream);
});
proxy.on('upgrade', (req, socket, head) => {
  const upstream = connect(9572, '127.0.0.1', () => {
    upstream.write(
      req.method +
        ' ' +
        req.url +
        ' HTTP/' +
        req.httpVersion +
        '\r\n' +
        Object.entries(req.headers)
          .map(([k, v]) => k + ': ' + v)
          .join('\r\n') +
        '\r\n\r\n'
    );
    if (head.length) upstream.write(head);
    socket.pipe(upstream).pipe(socket);
  });
  upstream.on('error', () => socket.destroy());
  socket.on('error', () => upstream.destroy());
  socket.on('close', () => upstream.destroy());
});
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
let protocol, web;
const stats = () => fetch('http://127.0.0.1:9561/control/state').then(r => r.json());
try {
  protocol = launch('scripts/serve-entry-runtime-v3.mjs', [profile], process.cwd(), 'protocol');
  await waitReady('http://127.0.0.1:9561/control/state', protocol);
  await new Promise(resolve => proxy.listen(9570, '127.0.0.1', resolve));
  for (const mode of ['dev', 'production']) {
    reporter = nativeIframeReporter();
    const before = await stats();
    web =
      mode === 'dev'
        ? launch(
            path.join(host, 'node_modules/@quasar/app-vite/bin/quasar.js'),
            ['dev', '-m', 'ssr', '-p', '9572'],
            host,
            'dev'
          )
        : launch('index.js', [], path.join(host, 'dist/ssr'), 'production', { ...process.env, PORT: '9572' });
    await waitReady('http://127.0.0.1:9572', web);
    const response = await fetch('http://127.0.0.1:9572');
    const html = await response.text();
    await writeFile(path.join(base, mode + '.html'), html);
    assert.equal(response.status, 200);
    assert.match(html, />uninitialized</u);
    assert.match(html, />server-rendered</u);
    assert.ok(!html.includes('synthetic-global') && !/nds-[0-9a-f]{8}-[0-9a-f-]{27}/u.test(html));
    assert.equal((await stats()).requests.length, before.requests.length);
    const phase = {
      mode,
      htmlStatus: response.status,
      htmlSha256: hash(html),
      csp: response.headers.get('content-security-policy'),
      serverProtocolCalls: 0
    };
    record.phases.push(phase);
    await mkdir(path.join(base, mode + '-browser'));
    Object.assign(
      phase,
      process.argv[3] === '--chrome'
        ? await runReportedChrome(
            path.join(base, mode + '-browser'),
            'http://127.0.0.1:9570',
            reporter,
            process.argv[4]
          )
        : process.argv[3] === '--firefox'
          ? await runNativeIframe(
              await realpath(process.argv[4]),
              path.join(base, mode + '-browser'),
              'http://127.0.0.1:9570',
              reporter
            )
          : await runSafariIframe('http://127.0.0.1:9570', reporter, true)
    );
    assert.ok(!phase.failure, phase.failure);
    for (const key of ['body', 'full', 'http', 'error', 'sse', 'ws']) assert.equal(phase.result[key], true, key);
    assert.equal(phase.result.state, 'ready');
    assert.equal(phase.result.configure, 1);
    assert.ok(phase.result.credentials > 0);
    assert.deepEqual(phase.observation.errors, []);
    assert.deepEqual(phase.observation.warnings, []);
    for (let i = 0; i < 200; i++) {
      phase.network = await stats();
      if (['activeHttp', 'activeSse', 'activeWs'].every(key => phase.network[key] === 0)) break;
      await new Promise(r => setTimeout(r, 20));
    }
    for (const key of ['activeHttp', 'activeSse', 'activeWs']) assert.equal(phase.network[key], 0);
    phase.protocolHttp = phase.network.requests.length - before.requests.length;
    await stop(web);
    web = undefined;
  }
  record.completed = true;
} catch (error) {
  record.failure = String(error);
  throw error;
} finally {
  if (web) await stop(web);
  if (protocol) await stop(protocol);
  proxy.closeAllConnections();
  if (proxy.listening) await new Promise(resolve => proxy.close(resolve));
  for (const log of logs) log.end();
  await writeFile(path.join(base, 'result.json'), JSON.stringify(record, null, 2) + '\n');
}
console.log('Native SSR', record.phases.map(p => p.mode + ':' + p.protocolHttp).join(','));
