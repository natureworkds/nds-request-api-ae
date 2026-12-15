import { stopAcceptanceServer } from './verification/browser/native-browser-process-v3.mjs';
import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { root } from './distribution/process.mjs';
import { launchProfileChrome, pause } from './cdp-profile-v3.mjs';

assert.equal(process.version, 'v22.22.2');
const profile = JSON.parse((await readFile(process.argv[2], 'utf8')).replace(/^\uFEFF/u, ''));
assert.match(profile.output, /^\.workbuddy\/[a-z0-9-]+$/u);
const base = path.resolve(root, profile.output);
await mkdir(base);
const pointer = path.join(root, '.workbuddy/install-v3/session.json');
const state = JSON.parse(await readFile(pointer, 'utf8'));
assert.equal(state.version, profile.version);
assert.equal(state.artifact.sha256, profile.sha256);
assert.equal(state.phase, 'prepared');
assert.equal(state.hosts.length, 2);
const server = spawn(process.execPath, ['scripts/serve-install-v3.mjs'], {
  cwd: root,
  stdio: ['ignore', 'pipe', 'pipe', 'ipc']
});
const ended = new Promise(resolve => server.once('close', resolve));
const result = {
  date: profile.date,
  candidate: { version: profile.version, sha256: profile.sha256 },
  completed: false,
  hosts: [],
  exceptions: [],
  log: [],
  requests: []
};
let stdout = '',
  stderr = '',
  chrome;
server.stdout.on('data', b => {
  stdout += b;
});
server.stderr.on('data', b => {
  stderr += b;
});
async function until(test) {
  const end = Date.now() + 30000;
  while (!(await test())) {
    assert.ok(Date.now() < end, 'Boot browser condition timed out');
    await pause(100);
  }
}
try {
  await until(() =>
    stdout.split('\n').some(line => {
      try {
        return JSON.parse(line).phase === 'serving';
      } catch {
        return false;
      }
    })
  );
  chrome = await launchProfileChrome(base, profile.browser);
  result.browser = chrome.version;
  const c = chrome.client;
  for (const host of state.hosts) {
    const { targetId } = await c.send('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await c.send('Target.attachToTarget', { targetId, flatten: true });
    const observe = e => {
      if (e.sessionId !== sessionId) return;
      if (e.method === 'Runtime.exceptionThrown') result.exceptions.push(e.params);
      if (e.method === 'Log.entryAdded') result.log.push(e.params.entry);
    };
    c.listeners.add(observe);
    for (const domain of ['Runtime', 'Page', 'Log']) await c.send(domain + '.enable', {}, sessionId);
    const text = id =>
      c.evaluate(
        sessionId,
        'document.querySelector(' + JSON.stringify('[data-testid="' + id + '"]') + ')?.textContent'
      );
    await c.send('Page.navigate', { url: host.url }, sessionId);
    await until(async () => (await text('state')) === 'ready');
    const instanceId = await text('instance');
    assert.match(instanceId, /^nds-/u);
    await c.evaluate(
      sessionId,
      '[...document.querySelectorAll("button")].find(b=>b.textContent.trim()==="Read generated API").click();true'
    );
    await until(async () => (await text('result')) === 'v1');
    await c.evaluate(
      sessionId,
      '[...document.querySelectorAll("button")].find(b=>b.textContent.trim()==="Create isolated instance").click();true'
    );
    await until(async () => (await text('isolated')) === 'isolated');
    assert.equal(await text('instance'), instanceId);
    result.hosts.push({
      language: host.ts ? 'TS' : 'JS',
      state: 'ready',
      generated: 'v1',
      factory: 'isolated',
      defaultInstanceUnchanged: true
    });
    c.listeners.delete(observe);
    await c.send('Target.closeTarget', { targetId });
  }
  result.requests = (await (await fetch('http://127.0.0.1:' + state.backendPort + '/fixture-stats')).json()).requests;
  assert.deepEqual(
    result.requests.map(x => [x.method, x.path]),
    [
      ['GET', '/v1/read'],
      ['GET', '/isolated/read'],
      ['GET', '/v1/read'],
      ['GET', '/isolated/read']
    ]
  );
  assert.equal(result.exceptions.length, 0);
  result.completed = true;
} catch (error) {
  result.failure = { name: error.name, message: error.message };
  throw error;
} finally {
  try {
    await chrome?.stop();
  } finally {
    await stopAcceptanceServer(server, ended, 'finish-install');
  }
  const stopped = JSON.parse(await readFile(pointer, 'utf8'));
  result.servicePhase = stopped.phase;
  if (result.completed) assert.equal(stopped.phase, 'stopped');
  result.stopped = true;
  await writeFile(path.join(base, 'result.json'), JSON.stringify(result, null, 2) + '\n');
  await writeFile(path.join(base, 'server.txt'), (stdout + stderr).trimEnd() + '\n');
}
console.log(
  JSON.stringify({
    completed: result.completed,
    hosts: result.hosts.length,
    http: result.requests.length,
    stopped: result.stopped
  })
);
