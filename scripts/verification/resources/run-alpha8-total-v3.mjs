import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { launchProfileChrome, pause } from '../../cdp-profile-v3.mjs';

assert.equal(process.versions.node, '22.22.2');
const profileFile = process.argv[2] ?? 'tests/fixtures/resources/profiles/entry-alpha8-total-profile-v3.json';
const iterations = Number(process.argv[3] ?? 3);
assert.ok(Number.isSafeInteger(iterations) && iterations > 0 && iterations <= 5);
const profile = JSON.parse(await readFile(profileFile, 'utf8'));
const base = path.resolve(profile.output);
assert.ok(base.startsWith(path.resolve('.workbuddy') + path.sep));
const server = spawn(process.execPath, ['scripts/serve-entry-runtime-v3.mjs', profileFile], {
  stdio: ['ignore', 'pipe', 'pipe']
});
const closed = new Promise(resolve => server.once('close', resolve));
let stderr = '',
  chrome;
server.stderr.on('data', chunk => {
  stderr += chunk;
});
const record = { date: profile.date ?? '2026-11-16', cycles: [], completed: false, exceptions: [] };
try {
  await new Promise((resolve, reject) => {
    server.stdout.once('data', resolve);
    server.once('error', reject);
    server.once('exit', code => {
      if (code) reject(new Error(stderr));
    });
  });
  chrome = await launchProfileChrome(base);
  record.browser = chrome.version;
  const c = chrome.client;
  const { targetId } = await c.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId: s } = await c.send('Target.attachToTarget', { targetId, flatten: true });
  c.listeners.add(e => {
    if (e.sessionId === s && e.method === 'Runtime.exceptionThrown') record.exceptions.push(e.params);
  });
  for (const domain of ['Runtime', 'Page', 'HeapProfiler', 'Log']) await c.send(domain + '.enable', {}, s);
  await c.send('Page.navigate', { url: 'http://127.0.0.1:9560' }, s);
  let ready = false;
  for (let i = 0; i < 100; i++) {
    ready = await c.evaluate(s, 'document.getElementById("status")?.textContent === "ready"');
    if (ready) break;
    await pause(100);
  }
  assert.ok(ready);
  record.before = await c.clearAndMeasure(s);
  if (profile.heapSnapshots) record.captures = [await c.snapshot(s, base, 'baseline')];
  for (let index = 0; index < iterations; index++) {
    const result = await c.evaluate(s, 'window.runChecks()');
    const network = await (await fetch('http://127.0.0.1:9561/control/state')).json();
    assert.equal(network.activeHttp + network.activeSse + network.activeWs, 0);
    record.cycles.push({ index, result, network, heap: await c.clearAndMeasure(s) });
    if (profile.heapSnapshots) record.captures.push(await c.snapshot(s, base, 'cycle-' + (index + 1)));
    const reset = await (await fetch('http://127.0.0.1:9561/control/reset-history', { method: 'POST' })).json();
    assert.equal(reset.reset, true);
  }
  await c.send('Target.closeTarget', { targetId });
  assert.deepEqual(record.exceptions, []);
  record.completed = true;
} catch (error) {
  record.failure = { message: error.message, stack: error.stack };
  throw error;
} finally {
  await chrome?.stop();
  server.kill('SIGTERM');
  await closed;
  record.stopped = true;
  await writeFile(path.join(base, 'capture.json'), JSON.stringify(record, null, 2) + '\n');
  await writeFile(path.join(base, 'server.stderr.txt'), stderr);
}
console.log(
  JSON.stringify({
    completed: record.completed,
    cycles: record.cycles.length,
    http: record.cycles.map(c => c.network.requests.length)
  })
);
