import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { loadHeap, findHeapCandidates } from './heap-graph-v3.mjs';

assert.equal(process.versions.node, '22.22.2');
const profileFile = 'tests/fixtures/resources/profiles/entry-late-positive-profile-v3.json';
const profile = JSON.parse(await readFile(profileFile, 'utf8'));
const base = path.resolve(profile.output);
assert.ok(base.startsWith(path.resolve('.workbuddy') + path.sep));
const capture = JSON.parse(await readFile(path.join(base, 'capture.json'), 'utf8'));
const prepare = JSON.parse(await readFile(path.join(base, 'prepare.json'), 'utf8'));
assert.ok(capture.completed && capture.stopped);
assert.equal(capture.date, profile.date);
assert.ok(prepare.logs.every(log => log.exitCode === 0));
const fields = {
  state: ['recoveryTasks', 'operationContexts', 'streams', 'disposables'],
  queue: ['active', 'waiting', 'concurrency', 'maxWait'],
  call: ['signal', 'context', 'elapsed', 'sent'],
  task: ['promise', 'invalidate', 'current', 'retain', 'contextReadBlocked', 'retainInvalidContext'],
  record: ['key', 'source', 'snapshot', 'highWater', 'valid']
};
const graphs = [],
  phases = [];
for (const meta of capture.captures) {
  const input = await loadHeap(path.join(base, meta.name + '.heapsnapshot'));
  assert.equal(input.sha256, meta.sha256);
  assert.equal(input.bytes, meta.bytes);
  graphs.push(input.graph);
  const candidates = findHeapCandidates(input.graph, fields);
  const hits = Object.fromEntries(
    Object.entries(candidates).map(([key, list]) => [key, list.filter(hit => !hit.viaAllocationSite)])
  );
  for (const list of Object.values(hits)) assert.ok(list.every(hit => hit.path));
  assert.deepEqual(
    Object.values(candidates).map(list => list.length),
    Object.values(hits).map(list => list.length)
  );
  phases.push({ ...meta, candidates, hits });
}
assert.deepEqual(
  phases.map(phase => phase.name),
  profile.phases
);
const counts = phase => Object.values(phase.hits).map(list => list.length);
assert.deepEqual(phases.map(counts), [
  [0, 0, 0, 0, 0],
  [1, 1, 1, 0, 0],
  [1, 1, 1, 0, 0],
  [1, 1, 0, 0, 0],
  [1, 1, 1, 0, 0],
  [1, 1, 1, 0, 0],
  [1, 1, 0, 0, 0],
  [1, 1, 0, 0, 0],
  [1, 1, 0, 0, 0],
  [0, 0, 0, 0, 0]
]);
for (const kind of ['state', 'queue'])
  for (const phase of phases.slice(2, 9)) assert.equal(phase.hits[kind][0].node.id, phases[1].hits[kind][0].node.id);
for (const [from, held, gone] of [
  [1, 2, 3],
  [4, 5, 6]
]) {
  const id = phases[from].hits.call[0].node.id;
  assert.equal(phases[held].hits.call[0].node.id, id);
  assert.ok(!graphs[0].ids.has(id));
  for (const graph of graphs.slice(gone)) assert.ok(!graph.ids.has(id));
}
for (const kind of ['state', 'queue']) assert.ok(!graphs[9].ids.has(phases[1].hits[kind][0].node.id));
const probes = phases.map(phase => phase.probe);
assert.deepEqual(
  probes.map(probe => probe.headersSeen),
  [0, 0, 0, 1, 2, 2, 2, 2, 2, 2]
);
assert.deepEqual(
  probes.map(probe => probe.settled),
  [0, 0, 0, 1, 1, 1, 2, 2, 2, 2]
);
assert.deepEqual(
  probes.map(probe => probe.policyCalls),
  [0, 0, 0, 0, 0, 0, 1, 1, 1, 1]
);
assert.deepEqual(
  probes.map(probe => probe.policyBodies),
  [0, 0, 0, 0, 0, 0, 1, 1, 1, 1]
);
assert.ok(probes.every(probe => probe.delivered === 0 && probe.refreshes === 0 && probe.listeners === 0));
for (const probe of probes.slice(1)) assert.equal(probe.instanceId, probes[1].instanceId);
for (const probe of probes.slice(1, 8)) assert.equal(probe.instance, 'ready');
assert.equal(probes[8].instance, 'destroyed');
assert.equal(probes[9].held, false);
assert.deepEqual(probes[3].results, ['AUTH_RECOVERY_FAILED:stale']);
assert.deepEqual(probes[6].results, ['AUTH_RECOVERY_FAILED:stale', 'AUTH_RECOVERY_FAILED:stale']);
assert.equal(probes[7].aliveCalls, 1);
const network = JSON.parse(await readFile(path.join(base, 'network.json'), 'utf8'));
assert.deepEqual(
  network.requests.map(row => [row.path, row.batch, row.credential]),
  [
    ['/recovery/hold', 'headers-late', 'fresh'],
    ['/recovery/hold', 'body-late', 'fresh'],
    ['/recovery/anonymous', null, 'none']
  ]
);
assert.equal(network.peakHttp, 1);
assert.equal(network.activeHttp + network.activeSse + network.activeWs + network.upgrades, 0);
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const hashes = async files =>
  Object.fromEntries(await Promise.all(files.map(async file => [file, hash(await readFile(file))])));
async function stats(file) {
  const log = await readFile(file, 'utf8');
  const result = Object.fromEntries(
    ['tests', 'pass', 'fail'].map(key => {
      const matches = [...log.matchAll(new RegExp('^# ' + key + ' (\\d+)$', 'gm'))];
      assert.ok(matches.length, 'Missing TAP summary: ' + file);
      return [key, Number(matches.at(-1)[1])];
    })
  );
  return { path: file, ...result, sha256: hash(log) };
}
const early = await stats('.workbuddy/recovery-response-before-authorized-20261115.log');
const before = await stats('.workbuddy/recovery-response-before-body-read-20261115.log');
const after = await stats('.workbuddy/recovery-response-after-20261115.log');
const rebuild = await stats('.workbuddy/rebuild-late-response-20261115.log');
const sandboxFile = '.workbuddy/recovery-response-before-20261115.log';
const sandboxLog = await readFile(sandboxFile, 'utf8');
assert.ok(sandboxLog.includes('listen EPERM'));
assert.equal(early.pass, 3);
assert.equal(before.fail, 2);
assert.equal(before.pass, 1);
assert.equal(after.tests, 45);
assert.equal(after.fail, 0);
assert.equal(rebuild.fail, 0);
const inputs = [
  'scripts/verification/heap/run-positive-profile-v3.mjs',
  'scripts/verification/heap/analyze-late-positive-profile-v3.mjs',
  'scripts/serve-entry-runtime-v3.mjs',
  'scripts/prepare-entry-runtime-v3.mjs',
  'scripts/cdp-profile-v3.mjs',
  'scripts/verification/heap/heap-graph-v3.mjs',
  'tests/fixtures/resources/cases/entry-runtime-spec-v3.mjs',
  profileFile,
  ...Object.values(profile.fixtures).map(file => 'tests/fixtures/resources/cases/' + file)
];
const record = {
  version: 1,
  date: capture.date,
  browser: capture.browser,
  sha256: prepare.sha256,
  prepare: {
    metadataDate: prepare.date,
    node: prepare.node,
    logs: prepare.logs,
    generated: prepare.generated,
    fixtures: prepare.fixtures
  },
  fields,
  phases,
  network,
  exactIdsAbsent: true,
  installedObservation: {
    version: '3.0.0-alpha.7',
    consumerDeliveries: 0,
    staleErrors: 2,
    staleBodyPolicyCalls: 1,
    issue: 'Post-body auth guard occurs after host policy'
  },
  sourceFix: {
    candidatePacked: false,
    installedFixVerified: false,
    description:
      'Recheck cancellation/deadline and auth snapshot after decoding, before response copies and host policy',
    earlyFixture: early,
    sandboxAttempt: { path: sandboxFile, errorCode: 'EPERM', protocolExecuted: false, sha256: hash(sandboxLog) },
    before,
    after,
    rebuild,
    hashes: await hashes([
      'ae/src/client/core/http/request.ts',
      'ae/src/client/core/http/response.ts',
      'tests/runtime/recovery-v3-response.test.mjs',
      'package.json'
    ])
  },
  method:
    'Real installed generated calls, native Fetch/Response header observation without body replacement; exact IDs over explicit-GC snapshots',
  limitations: [
    'Frozen alpha.7 remains unfixed; new-source candidate/browser/templ acceptance pending',
    'One HTTP pair and one observer wrapper; not natural GC/RSS/overnight/default-profile calibration',
    'No idempotency/dedupe heap positive control or platform matrix'
  ],
  hashes: await hashes(inputs)
};
if (!process.argv.includes('--verify-only'))
  await writeFile('docs/verification/dev16-late-positive-20261115.json', JSON.stringify(record, null, 2) + '\n');
console.log(
  JSON.stringify({
    counts: phases.map(phase => ({ phase: phase.name, counts: counts(phase) })),
    consumerDeliveries: 0,
    staleBodyPolicyCalls: 1,
    sourceRecoveryPass: after.pass,
    rebuildPass: rebuild.pass
  })
);
