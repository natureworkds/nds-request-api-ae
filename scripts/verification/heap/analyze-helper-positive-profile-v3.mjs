import { authHeapFields } from './heap-auth-fields-v3.mjs';
import assert from 'node:assert/strict';
import { readFile, realpath, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { auditTarball } from '../../distribution/audit.mjs';
import { loadHeap, findHeapCandidates, heapProperty, heapMapContains, heapSetContains } from './heap-graph-v3.mjs';

assert.equal(process.versions.node, '22.22.2');
const root = path.resolve(import.meta.dirname, '../../..');
const profileIndex = process.argv.indexOf('--profile');
const profileFile =
  profileIndex < 0 ? 'tests/fixtures/resources/profiles/entry-helper-positive-profile-v3.json' : process.argv[profileIndex + 1];
const json = async file => JSON.parse(await readFile(file, 'utf8'));
const digest = async file =>
  createHash('sha256')
    .update(await readFile(file))
    .digest('hex');
const profile = await json(path.join(root, profileFile)),
  base = path.join(root, profile.output);
const capture = await json(path.join(base, 'capture.json')),
  prepare = await json(path.join(base, 'prepare.json'));
assert.ok(capture.completed && capture.stopped);
assert.equal(prepare.sha256, profile.candidate.sha256);
assert.equal(prepare.node, 'v22.22.2');
assert.ok(prepare.logs.every(log => log.exitCode === 0));
const installed = prepare.candidate.installed;
// Audit the original installed host, independently of the latest installation session.
const host = path.dirname(await realpath(path.join(base, 'node_modules')));
const critical = ['dist/client/core/idempotency.js', 'dist/client/core/dedupe.js'];
const archive = await auditTarball(path.join(host, profile.candidate.tarball), critical);
assert.equal(archive.sha256, profile.candidate.sha256);
for (const [file, hash] of Object.entries(archive.hashes)) assert.equal(await digest(path.join(installed, file)), hash);
const fields = {
  state: authHeapFields.state,
  queue: authHeapFields.queue,
  flight: ['fingerprint', 'controller', 'promise', 'waiters', 'settled'],
  context: [
    'key',
    'identity',
    'bytes',
    'subject',
    'target',
    'snapshot',
    'prepare',
    'expected',
    'session',
    'source',
    'expiresAt',
    'current',
    'active',
    'uncertain',
    'released'
  ]
};
const graphs = [],
  phases = [];
for (const meta of capture.captures) {
  const input = await loadHeap(path.join(base, meta.name + '.heapsnapshot'));
  assert.equal(input.sha256, meta.sha256);
  assert.equal(input.bytes, meta.bytes);
  const g = input.graph;
  graphs.push(g);
  const candidates = findHeapCandidates(g, fields);
  const hits = Object.fromEntries(
    Object.entries(candidates).map(([key, list]) => [key, list.filter(hit => !hit.viaAllocationSite)])
  );
  for (const list of Object.values(hits)) assert.ok(list.every(hit => hit.path));
  const state = hits.state[0];
  const flights = hits.flight.map(hit => ({
    id: hit.node.id,
    inDedupe: heapMapContains(g, heapProperty(g, state.node.id, 'dedupe'), hit.node.id)
  }));
  const contexts = hits.context.map(hit => ({
    id: hit.node.id,
    inOperationContexts: heapSetContains(g, heapProperty(g, state.node.id, 'operationContexts'), hit.node.id),
    snapshot: heapProperty(g, hit.node.id, 'snapshot'),
    source: heapProperty(g, hit.node.id, 'source'),
    session: heapProperty(g, hit.node.id, 'session'),
    released: heapProperty(g, hit.node.id, 'released')
  }));
  phases.push({ ...meta, candidates, hits, flights, contexts });
}
assert.deepEqual(
  phases.map(p => p.name),
  profile.phases
);
const counts = phases.map(p => Object.values(p.hits).map(list => list.length));
const network = await json(path.join(base, 'network.json'));

assert.deepEqual(counts, [
  [0, 0, 0, 0],
  [1, 1, 1, 0],
  [1, 1, 1, 0],
  [1, 1, 0, 0],
  [1, 1, 1, 0],
  [1, 1, 0, 0],
  [1, 1, 0, 0],
  [1, 1, 0, 1],
  [1, 1, 0, 1],
  [1, 1, 0, 1],
  [1, 1, 0, 1],
  [1, 1, 0, 0],
  [1, 1, 0, 1],
  [1, 1, 0, 1],
  [1, 1, 0, 1],
  [0, 0, 0, 0]
]);
for (const kind of ['state', 'queue']) {
  const id = phases[1].hits[kind][0].node.id;
  for (const p of phases.slice(1, 15)) assert.equal(p.hits[kind][0].node.id, id);
  assert.ok(!graphs[0].ids.has(id) && !graphs[15].ids.has(id));
}
const firstFlight = phases[1].flights[0].id,
  nextFlight = phases[4].flights[0].id;
assert.equal(phases[2].flights[0].id, firstFlight);
assert.notEqual(firstFlight, nextFlight);
for (const p of [1, 2, 4]) assert.ok(phases[p].flights[0].inDedupe);
for (const [id, from] of [
  [firstFlight, 3],
  [nextFlight, 5]
])
  for (const g of graphs.slice(from)) assert.ok(!g.ids.has(id));
const firstContext = phases[7].contexts[0].id,
  nextContext = phases[12].contexts[0].id;
assert.notEqual(firstContext, nextContext);
for (const i of [7, 8, 9, 10]) assert.equal(phases[i].contexts[0].id, firstContext);
for (const i of [12, 13, 14]) assert.equal(phases[i].contexts[0].id, nextContext);
for (const i of [7, 8, 12, 13]) assert.ok(phases[i].contexts[0].inOperationContexts);
for (const i of [9, 10, 14]) {
  const entry = phases[i].contexts[0];
  assert.equal(entry.inOperationContexts, false);
  assert.equal(entry.released.name, 'true');
  assert.equal(entry.snapshot.name, 'undefined');
}
assert.equal(phases[8].contexts[0].snapshot.id, phases[7].contexts[0].snapshot.id);
assert.equal(phases[13].contexts[0].snapshot.id, phases[12].contexts[0].snapshot.id);
for (const [id, from] of [
  [firstContext, 11],
  [nextContext, 15],
  [phases[7].contexts[0].snapshot.id, 9],
  [phases[12].contexts[0].snapshot.id, 14]
])
  for (const g of graphs.slice(from)) assert.ok(!g.ids.has(id));
for (const key of ['source', 'session']) {
  assert.equal(phases[8].contexts[0][key].id, phases[9].contexts[0][key].id);
  for (const i of [10, 14]) assert.equal(phases[i].contexts[0][key].name, 'undefined');
}
assert.deepEqual(phases[3].probe.results, ['API_ABORTED', 'raw', 'raw']);
assert.deepEqual(phases[5].probe.results, ['API_ABORTED', 'API_ABORTED']);
assert.equal(phases[6].probe.reused, 1);
assert.equal(phases[2].probe.conflicts, 3);
assert.equal(phases[12].probe.contextState, 'unknown');
assert.equal(phases[13].probe.contextState, 'succeeded');
for (const p of phases.slice(1, 15)) assert.equal(p.probe.instanceId, phases[1].probe.instanceId);
assert.equal(phases[14].probe.instance, 'destroyed');
assert.equal(phases[15].probe.held, false);
for (const p of phases) {
  assert.equal(p.activeHttp, profile.activeHttp[p.name] ?? 0);
  assert.equal(p.activeWs + p.activeSse, 0);
}
assert.deepEqual(
  network.requests.map(r => [r.method, r.path, r.batch]),
  [
    ['GET', '/runtime/hold', 'joined'],
    ['GET', '/runtime/hold', 'all-cancelled'],
    ['GET', '/runtime/hold', 'reused'],
    ...Array(3).fill(['POST', '/runtime/write', null])
  ]
);
assert.equal(network.helpers.executions, 2);
assert.deepEqual(
  network.helpers.writes.map(r => [r.key, r.replayed, r.lost]),
  [
    ['positive-held', false, false],
    ['positive-lost', false, true],
    ['positive-lost', true, false]
  ]
);
assert.equal(network.helpers.writes[1].digest, network.helpers.writes[2].digest);
assert.equal(network.activeHttp + network.activeSse + network.activeWs + network.upgrades + network.helpers.active, 0);
for (const [file, hash] of Object.entries(prepare.fixtures))
  assert.equal(await digest(path.join(root, 'tests/fixtures/resources/cases', file)), hash);
for (const [id, hash] of Object.entries(prepare.generated))
  assert.equal(await digest(path.join(base, 'src/api', id, id + '.ts')), hash);
assert.equal(await digest(path.join(base, 'spec.json')), prepare.source);
const failedBase = path.join(root, '.workbuddy/dev16-helper-positive-20261115');
const legacyFailure = profile.legacyFailureEvidence !== false;
let failedCapture, failedNetwork;
if (legacyFailure) {
  failedCapture = await json(path.join(failedBase, 'capture.json'));
  failedNetwork = await json(path.join(failedBase, 'network.json'));
  assert.equal(failedCapture.completed, false);
  assert.equal(failedCapture.stopped, true);
  assert.equal(failedCapture.captures.length, 12);
  assert.deepEqual(
    failedNetwork.helpers.writes.map(r => r.replayed),
    [false, false, true]
  );
}
// Retain allocation-template candidates separately; they are not active flights.
const template = phases[4].candidates.flight.find(hit => hit.viaAllocationSite);
assert.ok(template);
for (const p of phases.slice(5)) {
  assert.equal(p.candidates.flight.length, 1);
  assert.equal(p.candidates.flight[0].node.id, template.node.id);
  assert.equal(p.candidates.flight[0].viaAllocationSite, true);
}
assert.ok(phases[1].hits.flight[0].path.some(step => step.via?.name === 'dedupe'));
for (const i of [7, 9, 10, 12, 14])
  assert.ok(phases[i].hits.context[0].path.some(step => step.via?.name === 'context'));
for (const meta of failedCapture?.captures ?? [])
  assert.equal(await digest(path.join(failedBase, meta.name + '.heapsnapshot')), meta.sha256);
const files = [
  profileFile,
  'scripts/verification/heap/analyze-helper-positive-profile-v3.mjs',
  'scripts/verification/heap/heap-graph-v3.mjs',
  'scripts/verification/heap/heap-auth-fields-v3.mjs',
  'scripts/verification/resources/helper-profile-server-v3.mjs',
  'scripts/serve-entry-runtime-v3.mjs',
  'scripts/verification/heap/run-positive-profile-v3.mjs',
  'scripts/prepare-entry-runtime-v3.mjs',
  'scripts/cdp-profile-v3.mjs',
  'tests/fixtures/resources/cases/entry-runtime-spec-v3.mjs',
  ...Object.values(profile.fixtures).map(f => 'tests/fixtures/resources/cases/' + f)
];
const record = {
  version: 1,
  date: '2026-11-16',
  capturedDate: capture.date,
  browser: capture.browser,
  candidate: { ...prepare.candidate, helperHashes: archive.hashes },
  node: prepare.node,
  prepare: { logs: prepare.logs, source: prepare.source, generated: prepare.generated, fixtures: prepare.fixtures },
  fields,
  phases,
  counts,
  network,
  ids: { firstFlight, nextFlight, firstContext, nextContext },
  exactIdsAbsent: true,
  failedRun: legacyFailure
    ? {
        directory: path.relative(root, failedBase),
        completed: false,
        stopped: true,
        captures: failedCapture.captures,
        prepare: await json(path.join(failedBase, 'prepare.json')),
        network: failedNetwork,
        error:
          'Expected rejection API_NETWORK_FAILED; no-header disconnect instead produced a second same-key POST and success; retransmission source not established',
        logSha256: await digest(path.join(root, '.workbuddy/helper-positive-capture-20261115.log'))
      }
    : null,
  limitations: [
    'Explicit-GC foreground Chrome sample, not dominator analysis or universal no-leak proof',
    'No smi counter decoding, process RSS, overnight, natural GC or full platform/default-profile calibration',
    'Idempotency server cache is in-memory only; persistence, restart and real RuoYi not verified',
    'Same-key reuse validated by calls/network; reused flight completed between snapshots, no claim of its live object ID'
  ],
  hashes: Object.fromEntries(await Promise.all(files.map(async f => [f, await digest(path.join(root, f))])))
};
function sanitize(value) {
  if (typeof value === 'string') return value.replaceAll(root, '<AE>');
  if (Array.isArray(value)) return value.map(sanitize);
  if (value && typeof value === 'object')
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, sanitize(v)]));
  return value;
}
if (!process.argv.includes('--verify-only'))
  await writeFile(
    path.join(root, profile.analysisOutput ?? 'docs/verification/dev16-helper-positive-20261116.json'),
    JSON.stringify(sanitize(record), null, 2) + '\n'
  );
console.log(
  JSON.stringify({
    counts,
    firstFlight,
    nextFlight,
    firstContext,
    nextContext,
    exactIdsAbsent: true,
    failedRunPreserved: legacyFailure
  })
);
