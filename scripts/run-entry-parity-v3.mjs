import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { launchProfileChrome, pause } from './cdp-profile-v3.mjs';
import { finishFixture } from './finish-fixture-v3.mjs';
assert.equal(process.version, 'v22.22.2');
const profileFile = process.argv[2];
const profile = JSON.parse(await readFile(profileFile, 'utf8'));
const base = path.resolve(profile.output);
assert.ok(base.startsWith(path.resolve('.workbuddy') + path.sep));
const server = spawn(process.execPath, ['scripts/serve-entry-runtime-v3.mjs', profileFile], {
  stdio: ['ignore', 'pipe', 'pipe', 'ipc']
});
const closed = new Promise(resolve => server.once('close', resolve));
let stderr = '',
  chrome;
server.stderr.on('data', b => (stderr += b));
const capture = { date: profile.date, completed: false, exceptions: [], log: [] };
try {
  await new Promise((resolve, reject) => {
    server.stdout.once('data', resolve);
    server.once('error', reject);
    server.once('exit', c => {
      if (c) reject(new Error(stderr));
    });
  });
  chrome = await launchProfileChrome(base);
  const c = chrome.client;
  capture.browser = chrome.version;
  const { targetId } = await c.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await c.send('Target.attachToTarget', { targetId, flatten: true });
  c.listeners.add(e => {
    if (e.sessionId !== sessionId) return;
    if (e.method === 'Runtime.exceptionThrown') capture.exceptions.push(e.params);
    if (e.method === 'Log.entryAdded') capture.log.push(e.params.entry);
  });
  for (const domain of ['Runtime', 'Page', 'Log']) await c.send(domain + '.enable', {}, sessionId);
  await c.send('Page.navigate', { url: 'http://127.0.0.1:9560' }, sessionId);
  let ready = false;
  for (let i = 0; i < 100; i++) {
    ready = await c.evaluate(sessionId, 'document.getElementById("status")?.textContent === "ready"');
    if (ready) break;
    await pause(100);
  }
  assert.ok(ready);
  capture.result = await c.evaluate(sessionId, 'window.runChecks()');
  if (profile.failureHeap) {
    await c.send('HeapProfiler.enable', {}, sessionId);
    capture.snapshots = [];
    for (const stage of ['held', 'released', 'destroyed']) {
      if (stage !== 'held') await c.evaluate(sessionId, 'window.rl44Stage("' + stage + '")');
      await c.clearAndMeasure(sessionId);
      capture.snapshots.push(await c.snapshot(sessionId, base, stage));
    }
  }
  assert.equal(capture.exceptions.length, 0);
  capture.completed = true;
} catch (error) {
  capture.failure = { name: error.name, message: error.message };
  throw error;
} finally {
  await chrome?.stop();
  await finishFixture(server);
  await closed;
  capture.stopped = true;
  await writeFile(path.join(base, 'capture.json'), JSON.stringify(capture, null, 2) + '\n');
  await writeFile(path.join(base, 'server.stderr.txt'), stderr);
}
if (profile.reportResultOnly) console.log(JSON.stringify(capture.result));
else
  console.log(
    JSON.stringify({ completed: capture.completed, rows: capture.result.rows, admissions: capture.result.admissions })
  );
