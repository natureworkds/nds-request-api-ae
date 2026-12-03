import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir, cp, readdir, access, realpath } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { auditTarball } from './distribution/audit.mjs';
import { launchProfileChrome, pause } from './cdp-profile-v3.mjs';
import { longProfileBudget, plateau, repeatWindows } from './long-profile-window-v3.mjs';
import { finishFixture } from './finish-fixture-v3.mjs';

assert.equal(process.versions.node, '22.22.2');
const root = path.resolve(import.meta.dirname, '..');
const profileFile = path.resolve(process.argv[2] ?? 'tests/fixtures/entry-long-profile-v3.json');
const profile = JSON.parse(await readFile(profileFile, 'utf8'));
const base = path.resolve(root, profile.output);
assert.ok(base.startsWith(path.join(root, '.workbuddy') + path.sep));
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
let previous;
if (profile.candidate) {
  const prepared = JSON.parse(await readFile(path.join(base, 'prepare.json'), 'utf8'));
  assert.equal(prepared.sha256, profile.candidate.sha256);
  assert.ok(prepared.logs.every(l => l.exitCode === 0));
  const host = path.dirname(await realpath(path.join(base, 'node_modules')));
  const audit = await auditTarball(
    path.join(host, profile.candidate.tarball),
    Object.keys(prepared.candidate.criticalHashes)
  );
  assert.equal(audit.sha256, profile.candidate.sha256);
  for (const [f, h] of Object.entries(audit.hashes))
    assert.equal(hash(await readFile(path.join(prepared.candidate.installed, f))), h);
  await assert.rejects(access(path.join(base, 'run.json')), { code: 'ENOENT' });
  const dist = {};
  async function visit(folder = '') {
    for (const entry of await readdir(path.join(base, 'dist', folder), { withFileTypes: true })) {
      const f = path.join(folder, entry.name);
      if (entry.isDirectory()) await visit(f);
      else dist[f] = hash(await readFile(path.join(base, 'dist', f)));
    }
  }
  await visit();
  previous = { sha256: audit.sha256, dist };
} else {
  previous = JSON.parse(await readFile(path.join(root, 'docs/verification/dev16-heap-20261109.json'), 'utf8'));
  assert.equal(
    hash(await readFile(path.join(root, '../nds-web-templ/vendor/nds-request-api-3.0.0-alpha.7.tgz'))),
    previous.sha256
  );
  await mkdir(base);
  await cp(path.join(root, '.workbuddy/dev16-stream-20261109/dist'), path.join(base, 'dist'), { recursive: true });
}
for (const [file, expected] of Object.entries(previous.dist))
  assert.equal(hash(await readFile(path.join(base, 'dist', file))), expected);
const server = spawn(process.execPath, [path.join(root, 'scripts/serve-entry-runtime-v3.mjs'), profileFile], {
  cwd: root,
  stdio: ['ignore', 'pipe', 'pipe', 'ipc']
});
const serverClosed = new Promise(resolve => server.once('close', resolve));
let serverError = '';
server.stderr.on('data', chunk => {
  serverError += chunk;
});
const record = {
  version: 1,
  startedAt: new Date().toISOString(),
  sha256: previous.sha256,
  dist: previous.dist,
  budget: longProfileBudget,
  mode:
    'Exclusive direct CDP / independent Chrome profile; installed ' +
    (profile.candidate?.version ?? 'alpha.7') +
    ' production bundle',
  phases: [],
  snapshots: [],
  controls: [],
  diagnostics: [],
  completed: false
};
const save = () => writeFile(path.join(base, 'run.json'), JSON.stringify(record, null, 2) + '\n');
let chrome, client, session;
let networkEvents = 0;
const state = async () => (await fetch('http://127.0.0.1:9561/control/state')).json();
async function cycle() {
  const reset = await fetch('http://127.0.0.1:9561/control/reset-history', { method: 'POST' });
  assert.ok(reset.ok && (await reset.json()).reset, 'Cannot reset an active fixture');
  const observed = await client.evaluate(
    session,
    'window.runChecks().then(result=>({ok:true,result}),error=>({ok:false,error:error.toJSON?.()??{name:error.name,message:error.message}}))'
  );
  assert.ok(observed.ok, JSON.stringify(observed.error));
  const r = observed.result;
  assert.ok(r.quota.rejected17thBeforeTicket && r.quota.limit === 16);
  assert.ok(r.consumers.localAndInstanceRejected && r.ws.oversizedReceiveClosed);
  assert.ok(r.sse.atLimitDataPreserved && r.sse.overLimitRejected && r.sse.stalledClosedWithoutReconnect);
  assert.ok(r.send.oversizeNotSent && r.send.reusedAfterDrain);
  assert.equal(r.send.accepted + r.send.refused, 24);
  assert.equal(r.send.serverBinaryFrames, r.send.accepted);
  assert.equal(r.cross.refreshes, 1);
  assert.ok(r.cross.generatedHttpAndSseRecovered);
  const counts = await state();
  assert.equal(counts.requests.length, 38);
  for (const key of ['activeHttp', 'activeSse', 'activeWs']) assert.equal(counts[key], 0);
  return { run: r.run, acceptedFrames: r.send.accepted, refusedFrames: r.send.refused };
}
async function target(enableNetwork) {
  const { targetId } = await client.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await client.send('Target.attachToTarget', { targetId, flatten: true });
  session = sessionId;
  await client.send('Runtime.enable', {}, session);
  await client.send('Page.enable', {}, session);
  await client.send('HeapProfiler.enable', {}, session);
  await client.send('Log.enable', {}, session);
  if (enableNetwork) await client.send('Network.enable', {}, session);
  await client.send('Page.navigate', { url: 'http://127.0.0.1:9560' }, session);
  let ready = false;
  for (let i = 0; i < 100; i++) {
    ready = await client.evaluate(session, 'document.getElementById("status")?.textContent === "ready"');
    if (ready) break;
    await pause(100);
  }
  assert.ok(ready, 'Production page not ready');
  record.controls.push({ action: 'target', enableNetwork, targetId, sessionId });
  return targetId;
}
async function snapshot(name) {
  const usage = await client.clearAndMeasure(session);
  const capture = await client.snapshot(session, base, name);
  record.snapshots.push({ ...capture, usage, takenAt: new Date().toISOString() });
  await save();
}
async function phase(name, warmup) {
  console.log('Starting ' + name + ', warmup=' + warmup);
  const warming = performance.now();
  let warmupCycles = 0,
    lastWarmSave = 0;
  while (warmupCycles < warmup || performance.now() - warming < (profile.warmupMs ?? 0)) {
    await cycle();
    warmupCycles++;
    const elapsed = performance.now() - warming;
    if (elapsed - lastWarmSave >= 30000) {
      record.warming = { name, cycles: warmupCycles, elapsedMs: elapsed };
      await save();
      lastWarmSave = elapsed;
    }
  }
  const warmupElapsedMs = performance.now() - warming;
  await snapshot(name + '-start');
  const before = await state();
  const eventsBefore = networkEvents;
  const entry = {
    name,
    warmup: warmupCycles,
    warmupElapsedMs,
    startedAt: new Date().toISOString(),
    samples: [],
    cycles: 0,
    acceptedFrames: 0,
    refusedFrames: 0
  };
  record.phases.push(entry);
  const start = performance.now();
  let capturedMiddle = false,
    lastWindow = -1;
  while (performance.now() - start < (profile.observationMs ?? longProfileBudget.phaseMs)) {
    const result = await cycle();
    entry.cycles++;
    entry.acceptedFrames += result.acceptedFrames;
    entry.refusedFrames += result.refusedFrames;
    const heap = await client.clearAndMeasure(session);
    const elapsedMs = performance.now() - start;
    entry.samples.push({ elapsedMs, ...heap });
    const window = Math.min(4, Math.floor(elapsedMs / longProfileBudget.windowMs));
    if (window !== lastWindow) {
      lastWindow = window;
      console.log(
        JSON.stringify({ phase: name, elapsedMs: Math.round(elapsedMs), cycles: entry.cycles, usedSize: heap.usedSize })
      );
    }
    if (!capturedMiddle && elapsedMs >= longProfileBudget.phaseMs / 2) {
      await snapshot(name + '-middle');
      capturedMiddle = true;
    }
    entry.elapsedMs = performance.now() - start;
    await save();
  }
  if (profile.extended) {
    entry.evaluations = repeatWindows(entry.samples, entry.elapsedMs);
    const statuses = entry.evaluations.map(x => x.result.status);
    entry.plateau = {
      status: statuses.includes('insufficient-observation') ? 'insufficient-observation'
        : statuses.every(status => status === 'observed-window-plateau')
          ? 'observed-window-plateau' : 'not-stable-in-window'
    };
  } else entry.plateau = plateau(entry.samples, entry.elapsedMs);
  entry.networkEvents = networkEvents - eventsBefore;
  const after = await state();
  entry.protocolHttp = after.totalProtocolHttp - before.totalProtocolHttp;
  entry.wsUpgrades = after.upgrades - before.upgrades;
  assert.equal(entry.protocolHttp, entry.cycles * 38);
  assert.equal(entry.wsUpgrades, entry.cycles * 26);
  if (name !== 'enabled') assert.equal(entry.networkEvents, 0);
  else assert.ok(entry.networkEvents > 0);
  await snapshot(name + '-end');
  console.log(JSON.stringify({ phase: name, finished: true, cycles: entry.cycles, plateau: entry.plateau.status }));
}
try {
  await new Promise((resolve, reject) => {
    server.stdout.once('data', resolve);
    server.once('error', reject);
    server.once('exit', code => {
      if (code) reject(new Error(serverError));
    });
  });
  chrome = await launchProfileChrome(base, profile.browserExecutable);
  client = chrome.client;
  record.browser = chrome.version;
  client.listeners.add(data => {
    if (data.sessionId === session && data.method.startsWith('Network.')) networkEvents++;
    if (data.sessionId !== session) return;
    const text =
      data.method === 'Network.webSocketFrameError' || data.method === 'Network.loadingFailed'
        ? (data.params.errorMessage ?? data.params.errorText)
        : data.method === 'Log.entryAdded' && data.params.entry.level === 'error'
          ? data.params.entry.text
          : undefined;
    if (text)
      record.diagnostics.push({
        method: data.method,
        text: text.replace(/(?:https?|wss?):\/\/[^\s'"<>]+/gu, '<endpoint>')
      });
    if (record.diagnostics.length > 32) record.diagnostics.shift();
  });
  if (profile.extended) {
    const groups = profile.groups ?? [true, false];
    assert.ok(
      Array.isArray(groups) &&
        groups.length > 0 &&
        groups.length <= 2 &&
        groups.every(x => typeof x === 'boolean') &&
        new Set(groups).size === groups.length
    );
    for (const enabled of groups) {
      const id = await target(enabled);
      await phase(enabled ? 'enabled' : 'never-enabled', 10);
      await client.send('Target.closeTarget', { targetId: id });
    }
  } else {
    const first = await target(true);
    await phase('enabled', 10);
    const foreign = await client.send('Target.attachToTarget', { targetId: first, flatten: true });
    await client.send('Network.disable', {}, foreign.sessionId);
    record.controls.push({ action: 'disable-foreign', owner: session, foreign: foreign.sessionId, result: 'success' });
    await snapshot('foreign-disabled');
    await client.send('Target.detachFromTarget', { sessionId: foreign.sessionId });
    await client.send('Network.disable', {}, session);
    record.controls.push({ action: 'disable-owner', owner: session, result: 'success' });
    await phase('disabled', 0);
    await client.send('Target.closeTarget', { targetId: first });
    const second = await target(false);
    await phase('never-enabled', 10);
    await client.send('Target.closeTarget', { targetId: second });
  }
  record.completed = true;
  record.finishedAt = new Date().toISOString();
} catch (error) {
  record.failure = { name: error.name, message: error.message };
  throw error;
} finally {
  await chrome?.stop();
  await finishFixture(server);
  await serverClosed;
  record.serviceStopped = true;
  record.browserStopped = Boolean(chrome);
  await writeFile(path.join(base, 'server.stderr.txt'), serverError);
  await save();
}
console.log(
  JSON.stringify({
    completed: true,
    phases: record.phases.map(x => ({
      name: x.name,
      cycles: x.cycles,
      elapsedMs: x.elapsedMs,
      status: x.plateau.status
    }))
  })
);
