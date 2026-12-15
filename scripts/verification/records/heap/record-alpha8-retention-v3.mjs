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
const profileFile = process.argv[2] ?? 'tests/fixtures/resources/profiles/entry-alpha8-retention-profile-v3.json';
const profile = await json(profileFile),
  base = path.join(root, profile.output);
const capture = await json(path.join(base, 'capture.json')),
  prepare = await json(path.join(base, 'prepare.json'));
assert.ok(capture.completed && capture.stopped);
assert.equal(capture.cycles.length, 3);
const session = await json('.workbuddy/install-v3/session.json');
const archive = await auditTarball(session.artifact.file, [
  'dist/client/streams/resources.js',
  'dist/client/streams/consumers.js',
  'dist/client/streams/sse-reader.js',
  'dist/client/streams/ws-messages.js'
]);
assert.equal(archive.sha256, profile.candidate.sha256);
assert.equal(prepare.sha256, archive.sha256);
assert.equal(prepare.node, 'v22.22.2');
assert.ok(prepare.logs.every(l => l.exitCode === 0));
for (const [file, hash] of Object.entries(archive.hashes))
  assert.equal(await digest(path.join(prepare.candidate.installed, file)), hash);
for (const [file, hash] of Object.entries(prepare.fixtures)) assert.equal(await digest('tests/fixtures/resources/cases/' + file), hash);
for (const [id, hash] of Object.entries(prepare.generated))
  assert.equal(await digest(path.join(base, 'src/api', id, id + '.ts')), hash);
assert.equal(await digest(path.join(base, 'spec.json')), prepare.source);
for (const [index, c] of capture.cycles.entries()) {
  assert.deepEqual(c.result.budget, {
    defaultInstanceBytes: 33554432,
    explicitConsumerBytes: 67108864,
    queuedFrames: 128,
    frameBytes: 262144,
    atLimitOpen: true,
    excessBytesRejected: 262144,
    affectedHandleClosed: true,
    sameInstancePeerAlive: true,
    otherInstanceAlive: true,
    capacityReused: true
  });
  const s = c.result.stall;
  assert.equal(s.configuredOverride, false);
  assert.equal(s.defaultLimitMs, 30000);
  assert.ok(s.elapsedMs >= 29900 && s.elapsedMs <= 40000);
  assert.ok(s.checkpoints.some(row => row.elapsedMs >= 29000 && row.blocked === 'open'));
  assert.ok(s.checkpoints.every(row => row.idle === 'open'));
  assert.ok(s.blockedClosed && s.idleStayedOpenAndDelivered && s.gapPossible);
  assert.equal(s.sourceId, 'sample');
  assert.equal(s.operation, 'events');
  const n = c.network;
  assert.equal(n.requests.length, 6);
  assert.equal(n.upgrades, (index + 1) * 4);
  assert.equal(n.requests.filter(r => r.path === '/runtime/ticket').length, 4);
  assert.equal(n.requests.filter(r => r.path === '/runtime/events').length, 2);
  assert.equal(n.pressure.sentFrames, (index + 1) * 130);
  assert.equal(n.pressure.sseEmissions, (index + 1) * 2);
  assert.equal(n.activeHttp + n.activeWs + n.activeSse, 0);
}
const finalNetwork = await json(path.join(base, 'network.json'));
assert.equal(finalNetwork.totalProtocolHttp, 18);
assert.equal(finalNetwork.upgrades, 12);
assert.equal(finalNetwork.requests.length, 0);
assert.equal(finalNetwork.activeHttp + finalNetwork.activeWs + finalNetwork.activeSse, 0);
const files = [
  profileFile,
  'scripts/verification/records/heap/record-alpha8-retention-v3.mjs',
  'scripts/verification/resources/run-alpha8-total-v3.mjs',
  'scripts/cdp-profile-v3.mjs',
  'scripts/serve-entry-runtime-v3.mjs',
  'scripts/verification/resources/stream-profile-server-v3.mjs',
  'scripts/prepare-entry-runtime-v3.mjs',
  ...Object.values(profile.fixtures).map(f => 'tests/fixtures/resources/cases/' + f)
];
const record = {
  version: 1,
  date: '2026-11-16',
  candidate: { ...prepare.candidate, resourceHashes: archive.hashes },
  node: prepare.node,
  prepare: { logs: prepare.logs, source: prepare.source, generated: prepare.generated, fixtures: prepare.fixtures },
  capture,
  finalNetwork,
  pending: [
    '32MiB instance receive budget isolated using explicit64MiB/256-message consumer limits; not an all-default workload',
    'Default30s stall measured foreground with idle control; background/suspend and timer universality unverified',
    'Explicit-GC before/after observations are not precise peak, process RSS, heap-owner or overnight stability evidence',
    'Full same-candidate production profile/platform matrix and real backend protocols remain pending; host scenarios have separate evidence'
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
  profile.recordOutput ?? 'docs/verification/dev16-alpha8-retention-20261116.json',
  JSON.stringify(sanitize(record), null, 2) + '\n'
);
console.log(
  JSON.stringify({
    cycles: 3,
    http: 18,
    ws: 12,
    stallMs: capture.cycles.map(c => c.result.stall.elapsedMs),
    heapDelta: capture.cycles.map(c => c.heap.usedSize - capture.before.usedSize)
  })
);
