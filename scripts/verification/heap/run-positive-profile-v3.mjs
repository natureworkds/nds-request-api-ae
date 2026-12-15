import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { launchProfileChrome, pause } from '../../cdp-profile-v3.mjs';

assert.equal(process.versions.node, '22.22.2');
const root = path.resolve(import.meta.dirname, '../../..');
const profileFile = path.resolve(process.argv[2] ?? path.join(root, 'tests/fixtures/resources/profiles/entry-positive-profile-v3.json'));
const profile = JSON.parse(await readFile(profileFile, 'utf8'));
const base = path.resolve(root, profile.output);
assert.ok(base.startsWith(path.join(root, '.workbuddy') + path.sep));
const server = spawn(process.execPath, ['scripts/serve-entry-runtime-v3.mjs', profileFile], {
  cwd: root,
  stdio: ['ignore', 'pipe', 'pipe']
});
const closed = new Promise(resolve => server.once('close', resolve));
let stderr = '',
  chrome;
server.stderr.on('data', chunk => {
  stderr += chunk;
});
const lifecycle = ['http-recovery', 'auth-lifecycle', 'helper-contexts'].includes(profile.protocol);
const phases =
  profile.phases ??
  (lifecycle
    ? [
        'baseline',
        'http-live',
        'http-closed',
        'http-released',
        'recovery-live',
        'recovery-destroyed',
        'recovery-settled',
        'released'
      ]
    : ['baseline', 'live', 'closed-held', 'released']);
assert.ok(Array.isArray(phases) && phases.length > 0 && phases.length <= 24);
assert.equal(new Set(phases).size, phases.length);
for (const phase of phases) assert.match(phase, /^[a-z0-9-]+$/u);
const r = { date: profile.date ?? '2026-11-12', captures: [], completed: false };
const state = async () => (await fetch('http://127.0.0.1:9561/control/state')).json();
try {
  await new Promise((resolve, reject) => {
    server.stdout.once('data', resolve);
    server.once('error', reject);
    server.once('exit', code => {
      if (code) reject(new Error(stderr));
    });
  });
  chrome = await launchProfileChrome(base);
  r.browser = chrome.version;
  const c = chrome.client;
  const { targetId } = await c.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId: s } = await c.send('Target.attachToTarget', { targetId, flatten: true });
  for (const domain of ['Runtime', 'Page', 'HeapProfiler', 'Log']) await c.send(domain + '.enable', {}, s);
  await c.send('Page.navigate', { url: 'http://127.0.0.1:9560' }, s);
  let ready = false;
  for (let i = 0; i < 100; i++) {
    ready = await c.evaluate(s, 'document.getElementById("status")?.textContent === "ready"');
    if (ready) break;
    await pause(100);
  }
  assert.ok(ready);
  for (const name of phases) {
    if (lifecycle) {
      await c.evaluate(s, 'window.stepProbe(' + JSON.stringify(name) + ')');
      await pause(300);
    } else if (name === 'live') {
      await c.evaluate(s, 'window.createProbe()');
      await pause(300);
    }
    if (name === 'closed-held') {
      await c.evaluate(s, 'window.closeProbe()');
      await pause(300);
    }
    if (!lifecycle && name === 'released') await c.evaluate(s, 'window.releaseProbe()');
    const ownership = await c.evaluate(
      s,
      '({held:!!window.heapProbe,instance:window.heapProbe?.instance.state,channel:(window.heapProbe?.stream??window.heapProbe?.socket)?.state})'
    );
    const heap = await c.clearAndMeasure(s);
    const capture = await c.snapshot(s, base, name);
    const counts = await state();
    const probe = lifecycle ? await c.evaluate(s, 'window.inspectProbe()') : undefined;
    if (lifecycle) {
      const active =
        profile.activeHttp?.[name] ??
        (['http-live', 'headers-live', 'headers-revoked', 'body-live', 'body-revoked'].includes(name) ? 1 : 0);
      assert.equal(counts.activeHttp, active);
      assert.equal(counts.activeSse + counts.activeWs, 0);
    } else {
      const activeKey = profile.protocol === 'sse' ? 'activeSse' : 'activeWs';
      assert.equal(counts[activeKey], name === 'live' ? 1 : 0);
      assert.equal(ownership.held, name === 'live' || name === 'closed-held');
    }
    r.captures.push({
      ...capture,
      heap,
      ownership,
      ...(probe ? { probe } : {}),
      activeHttp: counts.activeHttp,
      activeWs: counts.activeWs,
      activeSse: counts.activeSse
    });
  }
  await c.send('Target.closeTarget', { targetId });
  r.completed = true;
} finally {
  await chrome?.stop();
  server.kill('SIGTERM');
  await closed;
  r.stopped = true;
  await writeFile(path.join(base, 'capture.json'), JSON.stringify(r, null, 2) + '\n');
  await writeFile(path.join(base, 'server.stderr.txt'), stderr);
}
console.log(JSON.stringify(r));
