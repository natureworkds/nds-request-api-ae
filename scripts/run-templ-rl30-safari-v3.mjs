import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { once } from 'node:events';
import { cp, mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { auditClientTarball } from './distribution/audit.mjs';
import { alpha11, hash } from './resource-matrix-candidate-v3.mjs';

assert.equal(process.version, 'v22.22.2');
const source = '.workbuddy/dev16-alpha11-rl30-joint';
const out = await mkdtemp('.workbuddy/dev16-rl30-safari-');
console.log(out);
const json = async file => JSON.parse(await readFile(file, 'utf8'));
const save = (file, data) => writeFile(file, JSON.stringify(data, null, 2) + '\n', { flag: 'wx' });
const history = await json('docs/verification/dev16-alpha11-templ-rl30-20261124.json');
const pkg = 'quasar-app-extension-nds-request-api';
const archive = await auditClientTarball('../nds-web-templ/vendor/nds-request-api-3.0.0-alpha.11.tgz');
assert.equal(archive.sha256, alpha11.sha256);
assert.deepEqual(await json(source + '/candidate.json'), history.candidate);
assert.equal(history.candidate.sha256, archive.sha256);
assert.equal(Object.keys(archive.hashes).length, 69);
for (const [file, expected] of Object.entries(archive.hashes))
  assert.equal(hash(await readFile(path.join(source, 'host/node_modules', pkg, file))), expected);
const record = {
  driver: execFileSync('/usr/bin/safaridriver', ['--version'], { encoding: 'utf8' }).trim(),
  candidate: history.candidate,
  runs: {}
};
// The local page exercises only its own embedded production application. No privileged browser API.
const safari = '/Applications/Safari.app';
record.appVersion = execFileSync(
  '/usr/libexec/PlistBuddy',
  ['-c', 'Print :CFBundleShortVersionString', safari + '/Contents/Info.plist'],
  { encoding: 'utf8' }
).trim();
assert.equal(record.appVersion, '27.2');
async function run(ui) {
  const result = (record.runs[ui] = {});
  const dir = path.join(out, ui);
  await mkdir(dir);
  const dist = path.resolve(source, ui, 'dist');
  result.indexHtmlSha256 = hash(await readFile(path.join(dist, 'index.html')));
  assert.equal(result.indexHtmlSha256, history.runs[ui].indexHtmlSha256);
  await cp(dist, path.join(dir, 'dist'), { recursive: true });
  const profile = path.join(dir, 'profile.json');
  await save(profile, { output: dir, controlPort: 9561, streamPressure: true });
  const fixture = spawn(process.execPath, ['scripts/serve-entry-runtime-v3.mjs', profile], {
    stdio: ['ignore', 'pipe', 'inherit']
  });
  const stopped = once(fixture, 'close');
  const origin = 'http://127.0.0.1:9560',
    key = '/' + randomUUID();
  const reply = Promise.withResolvers();
  const collector = createServer(async (req, res) => {
    if (req.url !== key || req.method !== 'POST' || req.headers.origin !== origin) {
      res.writeHead(403).end();
      return;
    }
    try {
      let text = '';
      for await (const chunk of req) {
        text += chunk;
        if (text.length > 131072) throw new Error('Oversized observation');
      }
      const data = JSON.parse(text);
      res.setHeader('access-control-allow-origin', origin);
      res.writeHead(200).end();
      reply.resolve({ data, agent: req.headers['user-agent'] });
    } catch (error) {
      res.writeHead(400).end();
      reply.reject(error);
    }
  });
  let timer;
  try {
    await Promise.race([
      once(fixture.stdout, 'data'),
      stopped.then(() => {
        throw new Error('Fixture stopped before ready');
      })
    ]);
    collector.listen(0, '127.0.0.1');
    await once(collector, 'listening');
    const endpoint = 'http://127.0.0.1:' + collector.address().port + key;
    const page = 'rl30-' + ui + '.html';
    await writeFile(
      path.join(dir, 'dist', page),
      `<!doctype html><meta charset="utf-8"><title>RL30 · ${ui}</title>
<p id="status">正在运行 ${ui} 压力验证</p><iframe src="/" style="width:95vw;height:80vh"></iframe>
<script type="module">
const frame=document.querySelector('iframe'),status=document.querySelector('#status');
let message;
try {
  for(let i=0;i<150 && typeof frame.contentWindow.runChecks!=='function';i++) await new Promise(r=>setTimeout(r,100));
  message={value:await frame.contentWindow.runChecks()};
} catch(e){message={failure:String(e),stack:String(e.stack)};}
await fetch(${JSON.stringify(endpoint)},{method:'POST',body:JSON.stringify(message)});
status.textContent=message.failure||'验证已完成，可关闭本页';
</script>`
    );
    execFileSync('/usr/bin/open', ['-a', safari, origin + '/' + page]);
    timer = setTimeout(() => reply.reject(new Error('No native Safari result within 100 s')), 100000);
    const { data, agent } = await reply.promise;
    result.userAgent = agent;
    assert.match(agent, /Version\/.+Safari\//u);
    if (data.failure) throw new Error(data.failure + ' ' + data.stack);
    result.result = data.value;
    assert.equal(result.result.uiLibrary, ui);
    const net = await (await fetch('http://127.0.0.1:9561/control/state')).json();
    result.network = {
      http: net.requests.length,
      ws: net.upgrades,
      active: [net.activeHttp, net.activeSse, net.activeWs]
    };
    assert.deepEqual(result.network.active, [0, 0, 0]);
  } finally {
    clearTimeout(timer);
    if (collector.listening) {
      collector.closeAllConnections();
      await new Promise(resolve => collector.close(resolve));
    }
    fixture.kill('SIGTERM');
    await stopped;
  }
}
for (const ui of ['naive', 'antd']) {
  try {
    await run(ui);
    console.log(ui, 'passed');
  } catch (error) {
    record.runs[ui].failure = error.message;
    console.error(ui, error.message);
    process.exitCode = 1;
  }
}
await save(path.join(out, 'summary.json'), record);
