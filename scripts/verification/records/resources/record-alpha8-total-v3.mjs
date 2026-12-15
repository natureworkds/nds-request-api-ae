import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { auditTarball } from '../../../distribution/audit.mjs';

assert.equal(process.versions.node, '22.22.2');
const root = path.resolve(import.meta.dirname, '../../../..');
const json = async file => JSON.parse(await readFile(file, 'utf8'));
const digest = async file =>
  createHash('sha256')
    .update(await readFile(file))
    .digest('hex');
const profileFile = process.argv[2] ?? 'tests/fixtures/resources/profiles/entry-alpha8-total-profile-v3.json';
const profile = await json(profileFile),
  base = path.join(root, profile.output);
const capture = await json(path.join(base, 'capture.json')),
  prepare = await json(path.join(base, 'prepare.json'));
assert.ok(capture.completed && capture.stopped);
assert.equal(capture.cycles.length, 3);
assert.equal(prepare.node, 'v22.22.2');
assert.equal(prepare.sha256, profile.candidate.sha256);
assert.ok(prepare.logs.every(l => l.exitCode === 0));
assert.equal(Object.keys(prepare.generated).length, 5);
assert.equal(await digest(path.join(base, 'spec.json')), prepare.source);
const session = await json('.workbuddy/install-v3/session.json');
const archive = await auditTarball(session.artifact.file, [
  'dist/client/core/state.js',
  'dist/client/core/control-work.js',
  'dist/client/core/recovery-context.js',
  'dist/client/core/recovery-task.js'
]);
assert.equal(archive.sha256, profile.candidate.sha256);
for (const [file, hash] of Object.entries(archive.hashes))
  assert.equal(await digest(path.join(prepare.candidate.installed, file)), hash);
for (const [file, hash] of Object.entries(prepare.fixtures)) assert.equal(await digest('tests/fixtures/resources/cases/' + file), hash);
for (const [id, hash] of Object.entries(prepare.generated))
  assert.equal(await digest(path.join(base, 'src/api', id, id + '.ts')), hash);
for (const c of capture.cycles) {
  const { total, recovery } = c.result;
  assert.deepEqual(total, {
    origins: 5,
    attemptsPerOrigin: 110,
    attempted: 550,
    acceptedAtOnce: 512,
    rejectedInitially: 38,
    cancelledInitiallyAccepted: 512,
    oneReleasedSlotReused: true,
    secondExcessRejected: true,
    originReuse: 5,
    instanceIsolation: true
  });
  assert.deepEqual(recovery.capacity, {
    defaultLimit: 8,
    refreshStarts: 9,
    hostCallbackPeak: 8,
    cancelledWaiters: 8,
    expiredStillRunning: 8,
    overCapacityRejectedBeforeAndAfterTimeout: true,
    oneActualSettlementEnabledReuse: true,
    completed: 9,
    publications: 1
  });
  assert.deepEqual(recovery.singleFlight, { waiters: 2, refreshes: 1, oneCancelledOneReplayed: true });
  assert.deepEqual(recovery.contexts, {
    defaultLimit: 64,
    failedRecords: 64,
    rejected65th: true,
    stickyFailurePreserved: true,
    explicitInvalidationEnabledReuse: true,
    refreshes: 65,
    listenersAfterDestroy: 0
  });
  assert.deepEqual(recovery.destroy, {
    runningAfterDestroy: 1,
    completedAfterLateSettlement: 1,
    latePublicationPrevented: true,
    listenersAfterDestroy: 0
  });
  const n = c.network,
    rows = n.requests,
    denied = rows.filter(r => r.path === '/recovery/denied');
  assert.equal(n.activeHttp + n.activeSse + n.activeWs + n.upgrades, 0);
  assert.equal(denied.length, 81);
  assert.equal(denied.filter(r => r.credential === 'old').length, 79);
  assert.equal(denied.filter(r => r.credential === 'fresh').length, 2);
  for (const [scenario, count] of Object.entries({
    capacity: 8,
    'reused-work': 2,
    'single-flight-a': 1,
    'single-flight-b': 2,
    'context-record': 67,
    'destroy-work': 1
  }))
    assert.equal(denied.filter(r => r.scenario === scenario).length, count);
  assert.ok(
    !rows.some(
      r => ['blocked-before-timeout', 'blocked-after-timeout'].includes(r.scenario) || r.batch === 'must-not-arrive'
    )
  );
  assert.equal(rows.filter(r => r.path.endsWith('/echo')).length, 7);
  const holds = rows.filter(r => r.path.endsWith('/hold'));
  assert.ok(holds.length >= 1 && holds.length <= 41);
  assert.equal(rows.length, holds.length + 88);
}
const finalNetwork = await json(path.join(base, 'network.json'));
assert.equal(finalNetwork.requests.length, 0);
assert.equal(
  finalNetwork.totalProtocolHttp,
  capture.cycles.reduce((sum, c) => sum + c.network.requests.length, 0)
);
const files = [
  profileFile,
  'scripts/verification/resources/run-alpha8-total-v3.mjs',
  'scripts/verification/records/resources/record-alpha8-total-v3.mjs',
  'scripts/cdp-profile-v3.mjs',
  'scripts/serve-entry-runtime-v3.mjs',
  'scripts/prepare-entry-runtime-v3.mjs',
  ...Object.values(profile.fixtures).map(f => 'tests/fixtures/resources/cases/' + f)
];
const record = {
  version: 1,
  date: '2026-11-16',
  candidate: {
    ...prepare.candidate,
    ...(profile.candidate.auditAllClientModules
      ? { resourceHashes: archive.hashes }
      : { criticalHashes: archive.hashes })
  },
  node: prepare.node,
  prepare: { logs: prepare.logs, fixtures: prepare.fixtures, generated: prepare.generated },
  capture,
  finalNetwork,
  pending: [
    'Per-instance512/shared8/context64 public behavior only; explicit recovery deadlines 1/2/3s, not default refresh timeout calibration',
    'Five logical origins share HTTP1 authority; logical retained calls are not simultaneous network sends',
    'Finite three cycles and explicit-GC readings, not overnight/natural GC/RSS or heap-owner proof',
    'Full same-candidate stream/control/profile, minimum/stable browsers/Windows and real backend remain pending; other host scenarios have separate evidence'
  ],
  hashes: Object.fromEntries(await Promise.all(files.map(async f => [f, await digest(f)])))
};
function sanitize(v) {
  if (typeof v === 'string') return v.replaceAll(root, '<AE>');
  if (Array.isArray(v)) return v.map(sanitize);
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, sanitize(x)]));
  return v;
}
await writeFile(
  profile.recordOutput ?? 'docs/verification/dev16-alpha8-total-20261116.json',
  JSON.stringify(sanitize(record), null, 2) + '\n'
);
console.log(
  JSON.stringify({ cycles: 3, http: finalNetwork.totalProtocolHttp, retained: 512, shared: 8, contexts: 64 })
);
