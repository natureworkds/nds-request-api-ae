import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir, copyFile } from 'node:fs/promises';
import { spawn, execFile } from 'node:child_process';
import { promisify } from 'node:util';
import path from 'node:path';
import { root, pnpm } from './distribution/process.mjs';
import { launchProfileChrome, pause } from './cdp-profile-v3.mjs';
import { auditTarball } from './distribution/audit.mjs';

assert.equal(process.versions.node, '22.22.2');
const args = process.argv.slice(2).filter(arg => arg !== '--');
const templ = path.resolve(args[0] ?? '../nds-web-templ');
const profile = args[1]
  ? JSON.parse(await readFile(path.resolve(args[1]), 'utf8'))
  : {
      date: '2026-11-15',
      templBuildDirectory: '.workbuddy/alpha8-20261115',
      pointer: '.workbuddy/alpha8-browser-result.json',
      templOnly: false
    };
assert.ok(
  !path.isAbsolute(profile.templBuildDirectory) &&
    profile.templBuildDirectory.startsWith('.workbuddy/') &&
    !profile.templBuildDirectory.split('/').includes('..')
);
assert.ok(profile.pointer.startsWith('.workbuddy/') && !profile.pointer.split('/').includes('..'));
const state = profile.templOnly
  ? undefined
  : JSON.parse(await readFile(path.join(root, '.workbuddy/install-v3/session.json'), 'utf8'));
if (state) assert.equal(state.phase, 'prepared');
const prepared = profile.templOnly
  ? JSON.parse(await readFile(path.join(templ, profile.templBuildDirectory, 'prepare.json'), 'utf8'))
  : undefined;
if (prepared) assert.equal(prepared.completed, true);
const version = profile.templOnly ? prepared.version : state.version;
const expectedHash = profile.templOnly ? prepared.sha256 : state.artifact.sha256;
if (profile.version) assert.equal(version, profile.version);
if (profile.sha256) assert.equal(expectedHash, profile.sha256);
const archive = await auditTarball(path.join(templ, 'vendor/nds-request-api-' + version + '.tgz'));
assert.equal(archive.version, version);
assert.equal(archive.sha256, expectedHash);
if (state) assert.equal((await auditTarball(state.artifact.file)).sha256, archive.sha256);
const base = path.join(root, '.workbuddy/candidate-browser', version, 'run-' + Date.now());
await mkdir(base, { recursive: true });
const owned = [],
  record = {
    date: profile.date,
    version,
    sha256: archive.sha256,
    independent: [],
    templ: [],
    completed: false
  };
let chrome;
async function start(args, cwd, label) {
  const child = spawn(process.execPath, args, { cwd, env: process.env, stdio: ['ignore', 'pipe', 'pipe'] });
  let out = '',
    err = '';
  const done = new Promise(resolve => child.once('close', resolve));
  owned.push({ child, done, label, logs: () => out + err });
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Server not ready: ' + label)), 90000);
    child.stdout.on('data', chunk => {
      out += String(chunk);
      for (const line of out.split('\n')) {
        try {
          const data = JSON.parse(line);
          clearTimeout(timer);
          resolve(data);
        } catch {
          /* wait for a complete JSON line */
        }
      }
    });
    child.stderr.on('data', chunk => {
      err = (err + chunk).slice(-65536);
    });
    child.once('error', error => {
      clearTimeout(timer);
      reject(error);
    });
    child.once('close', code => {
      clearTimeout(timer);
      reject(new Error(label + ' exited ' + code + ': ' + err));
    });
  });
}
async function until(test) {
  const deadline = Date.now() + 30000;
  while (!(await test())) {
    assert.ok(Date.now() < deadline, 'Browser condition timed out');
    await pause(100);
  }
}
try {
  if (!profile.templOnly) {
    const boot = await start(['scripts/serve-install-v3.mjs'], root, 'independent');
    assert.equal(boot.sha256, archive.sha256);
  }
  chrome = await launchProfileChrome(base);
  record.browser = chrome.version;
  const c = chrome.client;
  const open = async url => {
    const { targetId } = await c.send('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await c.send('Target.attachToTarget', { targetId, flatten: true });
    await c.send('Page.enable', {}, sessionId);
    await c.send('Runtime.enable', {}, sessionId);
    await c.send('Log.enable', {}, sessionId);
    await c.send('Page.navigate', { url }, sessionId);
    return { targetId, sessionId };
  };
  const text = (s, id) =>
    c.evaluate(s, 'document.querySelector(' + JSON.stringify('[data-testid="' + id + '"]') + ')?.textContent?.trim()');
  const click = (s, id) =>
    c.evaluate(s, 'document.querySelector(' + JSON.stringify('[data-testid="' + id + '"]') + ')?.click(); true');
  for (const host of profile.templOnly ? [] : state.hosts) {
    const { targetId, sessionId: s } = await open(host.url);
    await until(async () => (await text(s, 'state')) === 'ready');
    const instanceId = await text(s, 'instance');
    assert.match(instanceId, /^nds-/u);
    const buttons = await c.evaluate(s, '[...document.querySelectorAll("button")].map(node=>node.textContent.trim())');
    assert.ok(buttons.includes('Read generated API') && buttons.includes('Create isolated instance'));
    await c.evaluate(
      s,
      '[...document.querySelectorAll("button")].find(node=>node.textContent.trim()==="Read generated API").click(); true'
    );
    await until(async () => (await text(s, 'result')) === 'v1');
    await c.evaluate(
      s,
      '[...document.querySelectorAll("button")].find(node=>node.textContent.trim()==="Create isolated instance").click(); true'
    );
    await until(async () => (await text(s, 'isolated')) === 'isolated');
    assert.equal(await text(s, 'instance'), instanceId);
    record.independent.push({
      language: host.ts ? 'TS' : 'JS',
      state: await text(s, 'state'),
      result: 'v1',
      isolated: 'isolated',
      instanceId,
      buttons
    });
    await c.send('Target.closeTarget', { targetId });
  }
  record.independentNetwork = [];
  if (!profile.templOnly) {
    record.independentNetwork = (
      await (await fetch('http://127.0.0.1:' + state.backendPort + '/fixture-stats')).json()
    ).requests;
    assert.deepEqual(
      record.independentNetwork.map(row => row.path),
      ['/v1/read', '/isolated/read', '/v1/read', '/isolated/read']
    );
  }
  for (const ui of ['naive', 'antd']) {
    const networkFile = path.join(base, ui + '-network.json');
    const server = await start(
      [
        'scripts/request-demo-server.mjs',
        '--ui',
        ui,
        '--static',
        path.join(templ, profile.templBuildDirectory + '/dist-' + ui),
        '--log',
        networkFile
      ],
      templ,
      ui
    );
    const args = ['test:ui:' + ui, '--url=' + server.url];
    const suite = await promisify(execFile)(process.execPath, [pnpm, ...args], {
      cwd: templ,
      env: process.env,
      timeout: 180000,
      maxBuffer: 4 * 1024 * 1024
    });
    await writeFile(path.join(base, ui + '-suite.log'), suite.stdout + suite.stderr);
    const suiteFile = path.join(templ, '.workbuddy/verification/browser-' + ui + '.json');
    const stats = JSON.parse(await readFile(suiteFile, 'utf8')).stats;
    assert.equal(stats.expected, 8);
    assert.equal(stats.unexpected, 0);
    assert.equal(stats.skipped, 0);
    await copyFile(suiteFile, path.join(base, ui + '-suite.json'));
    const before = JSON.parse(await readFile(networkFile, 'utf8')).records.length;
    const { targetId, sessionId: s } = await open(server.url);
    await until(async () => (await text(s, 'request-ui')) === ui);
    const observed = await c.evaluate(
      s,
      '[...document.querySelectorAll("[data-testid^=request-]")].map(node=>({testId:node.dataset.testid,text:node.tagName==="BUTTON"?node.textContent.trim():undefined}))'
    );
    const results = [];
    for (const mode of ['data', 'full', 'error', 'file']) {
      assert.ok(observed.some(node => node.testId === 'request-' + mode));
      await click(s, 'request-' + mode);
      let result;
      await until(async () => {
        try {
          result = JSON.parse(await text(s, 'request-result'));
          return result.mode === mode;
        } catch {
          return false;
        }
      });
      results.push(result);
    }
    const [data, full, error, file] = results;
    assert.equal(data.body.code, 200);
    assert.equal(data.body.data.label, 'templ');
    assert.deepEqual(full.body, full.data);
    assert.equal(full.status, 200);
    assert.equal(full.header, 'templ-v3');
    assert.equal(error.code, 'API_HTTP_FAILED');
    assert.equal(error.status, 422);
    assert.deepEqual(error.fields, ['label']);
    assert.equal(file.size, 29);
    assert.equal(file.type, 'application/octet-stream');
    assert.match(file.disposition, /example\.txt/u);
    const network = JSON.parse(await readFile(networkFile, 'utf8')).records.slice(before);
    assert.deepEqual(
      network.map(row => [row.path, row.status]),
      [
        ['/api/echo', 200],
        ['/api/echo', 200],
        ['/api/failure', 422],
        ['/api/file', 200]
      ]
    );
    assert.ok(network.every(row => row.method === 'GET' && !row.authorizationPresent));
    record.templ.push({ ui, suite: { passed: 8, failed: 0 }, observed, results, network });
    await c.send('Target.closeTarget', { targetId });
  }
  record.completed = true;
} finally {
  await chrome?.stop();
  for (const server of owned.reverse()) {
    server.child.kill('SIGTERM');
    await server.done;
    await writeFile(path.join(base, server.label + '-server.log'), server.logs());
  }
  record.stopped = true;
  await writeFile(path.join(base, 'result.json'), JSON.stringify(record, null, 2) + '\n');
}
await writeFile(
  path.join(root, profile.pointer),
  JSON.stringify({ base, result: path.join(base, 'result.json') }, null, 2) + '\n'
);
console.log(
  JSON.stringify({
    version,
    sha256: archive.sha256,
    base,
    independent: record.independent.length,
    templ: record.templ.length,
    completed: record.completed
  })
);
