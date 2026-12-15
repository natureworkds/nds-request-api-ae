import { stopAcceptanceServer } from './verification/browser/native-browser-process-v3.mjs';
import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { spawn, execFile } from 'node:child_process';
import { promisify } from 'node:util';
import path from 'node:path';
import { root } from './distribution/process.mjs';
import { auditClientTarball } from './distribution/audit.mjs';
import { command } from './distribution/rebuild-process.mjs';
import { launchProfileChrome } from './cdp-profile-v3.mjs';
import { lifecycleBrowser } from './verification/browser/lifecycle-browser-v3.mjs';

assert.equal(process.versions.node, '22.22.2');
const json = async file => JSON.parse((await readFile(file, 'utf8')).replace(/^\uFEFF/u, ''));
const state = await json(path.join(root, '.workbuddy/install-v3/session.json'));
assert.ok(state.phase === 'prepared' || state.phase === 'stopped', 'Unexpected session phase: ' + state.phase);
assert.equal(state.version, JSON.parse(await readFile(path.join(root, 'ae/package.json'), 'utf8')).version);
const archive = await auditClientTarball(state.artifact.file, ['src/uninstall.js', 'src/index.js']);
assert.equal(archive.sha256, state.artifact.sha256);
const base = path.join(state.directory, 'lifecycle-' + Date.now());
await mkdir(base);
const args = process.argv.slice(2).filter(arg => arg !== '--');
const profile = args[0] ? await json(path.resolve(args[0])) : { date: new Date().toISOString().slice(0, 10) };
if (profile.version) assert.equal(profile.version, state.version);
if (profile.sha256) assert.equal(profile.sha256, archive.sha256);
const record = { date: profile.date, candidate: archive, hosts: [], completed: false };
const { createHash } = await import('node:crypto');
for (const host of state.hosts) {
  for (const [file, hash] of Object.entries(archive.hashes))
    assert.equal(
      createHash('sha256')
        .update(await readFile(path.join(host.installed, file)))
        .digest('hex'),
      hash
    );
  record.hosts.push({
    kind: host.ts ? 'ts' : 'js',
    root: host.root,
    installed: host.installed,
    criticalHashes: archive.hashes
  });
}
const child = spawn(process.execPath, ['scripts/serve-install-v3.mjs'], {
  cwd: root,
  env: process.env,
  stdio: ['ignore', 'pipe', 'pipe', 'ipc']
});
const closed = new Promise(resolve => child.once('close', resolve));
let stdout = '',
  stderr = '',
  chrome;
child.stderr.on('data', chunk => {
  stderr += chunk;
});
const ready = new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error('Lifecycle dev servers did not start')), 90000);
  child.stdout.on('data', chunk => {
    stdout += chunk;
    for (const line of stdout.split('\n')) {
      try {
        const data = JSON.parse(line);
        if (data.phase === 'serving') {
          clearTimeout(timer);
          resolve(data);
        }
      } catch {}
    }
  });
  child.once('error', error => {
    clearTimeout(timer);
    reject(error);
  });
  child.once('close', code => {
    clearTimeout(timer);
    reject(new Error('Dev servers exited ' + code + ': ' + stderr));
  });
});
try {
  const serving = await ready;
  assert.equal(serving.sha256, archive.sha256);
  chrome = await launchProfileChrome(base, profile.browser);
  record.browser = chrome.version;
  const change = async (kind, mode) => {
    const result = await promisify(execFile)(process.execPath, ['scripts/change-install-v3.mjs', kind, mode], {
      cwd: root,
      env: process.env,
      timeout: 30000
    });
    await writeFile(path.join(base, kind + '-' + mode + '.log'), result.stdout + result.stderr);
  };
  record.observations = await lifecycleBrowser(chrome, state, change);
  const rows = (await (await fetch('http://127.0.0.1:' + state.backendPort + '/fixture-stats')).json()).requests;
  const expected = [
    '/v1/read',
    '/isolated/read',
    '/v2/read',
    '/v3/read',
    '/v3/read',
    '/isolated/read',
    '/manual/read',
    '/manual/read'
  ];
  assert.deepEqual(
    rows.map(r => r.path),
    [...expected, ...expected]
  );
  assert.ok(rows.every(r => r.method === 'GET'));
  record.requests = rows;
  record.completed = true;
} finally {
  try {
    await chrome?.stop();
  } finally {
    await stopAcceptanceServer(child, closed, 'finish-install');
  }
  record.stopped = true;
  await writeFile(path.join(base, 'browser.json'), JSON.stringify(record, null, 2) + '\n');
  await writeFile(path.join(base, 'server.log'), stdout + stderr);
}
assert.equal((await json(path.join(root, '.workbuddy/install-v3/session.json'))).phase, 'stopped');
const finish = await command(root, ['finish:install'], path.join(base, 'finish'));
record.finish = { log: finish.file, code: finish.code };
record.session = await json(path.join(root, '.workbuddy/install-v3/session.json'));
assert.equal(record.session.phase, 'finished');
for (const host of record.session.hosts)
  for (const key of ['uninvokePreserves', 'removePreserves', 'postRemoveBuild']) assert.equal(host.checks[key], true);
await writeFile(path.join(base, 'result.json'), JSON.stringify(record, null, 2) + '\n');
await writeFile(
  path.join(root, `.workbuddy/alpha${state.version.split('.').at(-1)}-lifecycle-result.json`),
  JSON.stringify({ base, result: path.join(base, 'result.json') }, null, 2) + '\n'
);
console.log(
  JSON.stringify({
    completed: true,
    version: state.version,
    sha256: archive.sha256,
    base,
    http: record.requests.length,
    removedHosts: 2
  })
);
