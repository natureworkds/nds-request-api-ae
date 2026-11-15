import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { loadHeap, findHeapCandidates } from './heap-graph-v3.mjs';

assert.equal(process.versions.node, '22.22.2');
const profileFile = 'tests/fixtures/entry-http-positive-profile-v3.json';
const profile = JSON.parse(await readFile(profileFile, 'utf8'));
const base = path.resolve(profile.output);
assert.ok(base.startsWith(path.resolve('.workbuddy') + path.sep));
const capture = JSON.parse(await readFile(path.join(base, 'capture.json'), 'utf8'));
const prepare = JSON.parse(await readFile(path.join(base, 'prepare.json'), 'utf8'));
assert.ok(capture.completed && capture.stopped);
assert.equal(capture.date, profile.date);
assert.equal(prepare.node, 'v22.22.2');
assert.ok(prepare.logs.every(log => log.exitCode === 0));
const fields = {
  state: ['recoveryTasks', 'operationContexts', 'streams', 'disposables'],
  queue: ['active', 'waiting', 'concurrency', 'maxWait'],
  call: ['signal', 'context', 'elapsed', 'sent'],
  waiting: ['control', 'start'],
  task: ['promise', 'invalidate', 'current', 'retain', 'contextReadBlocked', 'retainInvalidContext'],
  record: ['key', 'source', 'snapshot', 'highWater', 'valid']
};
const graphs = [],
  phases = [];
function property(g, id, name) {
  const index = g.ids.get(id);
  assert.ok(index !== undefined);
  for (let edge = g.starts[index]; edge < g.starts[index + 1]; edge += g.ef)
    if (g.edgeTypes[g.edges[edge + g.e.type]] === 'property' && g.strings[g.edges[edge + g.e.name_or_index]] === name)
      return g.label(g.edges[edge + g.e.to_node] / g.nf);
  assert.fail('Missing own property: ' + name);
}
// Scoped to the recorded V8 Map -> internal table shape; fail if it changes.
function mapContains(g, map, id) {
  assert.equal(map.name, 'Map');
  const index = g.ids.get(map.id);
  for (let edge = g.starts[index]; edge < g.starts[index + 1]; edge += g.ef) {
    if (
      g.edgeTypes[g.edges[edge + g.e.type]] !== 'internal' ||
      g.strings[g.edges[edge + g.e.name_or_index]] !== 'table'
    )
      continue;
    const table = g.edges[edge + g.e.to_node] / g.nf;
    for (let item = g.starts[table]; item < g.starts[table + 1]; item += g.ef)
      if (g.value(g.edges[item + g.e.to_node] / g.nf, 'id') === id) return true;
    return false;
  }
  assert.fail('Unsupported Map table shape');
}
for (const meta of capture.captures) {
  const input = await loadHeap(path.join(base, meta.name + '.heapsnapshot'));
  assert.equal(input.sha256, meta.sha256);
  assert.equal(input.bytes, meta.bytes);
  const g = input.graph;
  graphs.push(g);
  const candidates = findHeapCandidates(g, fields);
  // Preserve every raw hit. This experiment excludes only candidates whose
  // recorded shortest non-weak path goes through an AllocationSite.
  const hits = Object.fromEntries(
    Object.entries(candidates).map(([key, list]) => [key, list.filter(hit => !hit.viaAllocationSite)])
  );
  for (const list of Object.values(hits)) assert.ok(list.every(hit => hit.path));
  const recordValidity = hits.record.map(hit => ({ id: hit.node.id, value: property(g, hit.node.id, 'valid') }));
  const membership = hits.state.map(hit => {
    const recovery = property(g, hit.node.id, 'recovery'),
      tasks = property(g, hit.node.id, 'recoveryTasks');
    return {
      stateId: hit.node.id,
      recordIdsInRecovery: hits.record
        .filter(record => mapContains(g, recovery, record.node.id))
        .map(record => record.node.id),
      taskIdsInRecoveryTasks: hits.task.filter(task => mapContains(g, tasks, task.node.id)).map(task => task.node.id)
    };
  });
  phases.push({ ...meta, hits, candidates, recordValidity, membership });
}
const names = [
  'baseline',
  'http-live',
  'http-closed',
  'http-released',
  'recovery-live',
  'recovery-destroyed',
  'recovery-settled',
  'released'
];
assert.deepEqual(
  phases.map(phase => phase.name),
  names
);
const counts = phase => Object.values(phase.hits).map(list => list.length);
assert.deepEqual(phases.map(counts), [
  [0, 0, 0, 0, 0, 0],
  [1, 1, 3, 2, 0, 0],
  [1, 1, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0],
  [1, 1, 3, 0, 1, 1],
  [1, 1, 0, 0, 1, 1],
  [1, 1, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0]
]);
assert.deepEqual(
  phases.map(p => p.candidates.call.length),
  [0, 3, 0, 0, 4, 1, 1, 1]
);
for (const kind of ['state', 'queue']) {
  assert.equal(phases[1].hits[kind][0].node.id, phases[2].hits[kind][0].node.id);
  for (const phase of [5, 6]) assert.equal(phases[4].hits[kind][0].node.id, phases[phase].hits[kind][0].node.id);
}
for (const kind of ['task', 'record']) assert.equal(phases[4].hits[kind][0].node.id, phases[5].hits[kind][0].node.id);
assert.equal(phases[4].recordValidity[0].value.name, 'true');
assert.equal(phases[5].recordValidity[0].value.name, 'false');
assert.deepEqual(phases[4].membership[0].recordIdsInRecovery, [phases[4].hits.record[0].node.id]);
assert.deepEqual(phases[5].membership[0].recordIdsInRecovery, []);
for (const index of [4, 5])
  assert.deepEqual(phases[index].membership[0].taskIdsInRecoveryTasks, [phases[index].hits.task[0].node.id]);
const groups = [
  { from: 1, absent: [2, 3, 7], kinds: ['call', 'waiting'] },
  { from: 1, absent: [3, 7], kinds: ['state', 'queue'] },
  { from: 4, absent: [5, 6, 7], kinds: ['call'] },
  { from: 4, absent: [6, 7], kinds: ['task', 'record'] },
  { from: 4, absent: [7], kinds: ['state', 'queue'] }
];
for (const group of groups)
  for (const kind of group.kinds)
    for (const hit of phases[group.from].hits[kind]) {
      assert.ok(!graphs[0].ids.has(hit.node.id));
      for (const index of group.absent) assert.ok(!graphs[index].ids.has(hit.node.id));
    }
for (const hit of phases[1].hits.waiting) {
  const parent = hit.path.at(-2);
  assert.equal(parent.node.name, 'Array');
  assert.equal(parent.via.name, 'waiting');
  assert.equal(hit.path.at(-1).via.type, 'element');
}
assert.ok(phases[4].hits.task[0].path.some(step => step.via?.name === 'recoveryTasks'));
assert.ok(phases[4].hits.record[0].path.some(step => step.via?.name === 'recovery'));
assert.ok(phases[5].hits.record[0].path.some(step => step.via?.name === 'recoveryTasks'));
const templateId = phases[4].candidates.call.find(hit => hit.viaAllocationSite).node.id;
for (const phase of phases.slice(5)) {
  assert.equal(phase.candidates.call[0].node.id, templateId);
  assert.ok(phase.candidates.call[0].viaAllocationSite);
}
const network = JSON.parse(await readFile(path.join(base, 'network.json'), 'utf8'));
assert.equal(network.requests.length, 4);
assert.equal(network.requests.filter(row => row.path === '/runtime/hold' && row.batch === 'positive-active').length, 1);
assert.equal(network.requests.filter(row => row.path === '/recovery/denied' && row.credential === 'old').length, 3);
assert.equal(network.upgrades + network.activeHttp + network.activeSse + network.activeWs, 0);
assert.equal(network.peakHttp, 1);
for (const index of [2, 5, 6, 7])
  assert.deepEqual(phases[index].probe.results, ['API_ABORTED', 'API_ABORTED', 'API_ABORTED']);
assert.equal(phases[4].probe.refreshes, 1);
assert.equal(phases[4].probe.listeners, 1);
assert.equal(phases[5].probe.listeners, 0);
assert.equal(phases[5].probe.callbackDone, false);
assert.equal(phases[6].probe.callbackDone, true);
assert.equal(phases[6].probe.currentAfterDestroy, false);
assert.equal(phases[6].probe.abortedAfterDestroy, true);
const files = [
  'scripts/run-positive-profile-v3.mjs',
  'scripts/analyze-http-positive-profile-v3.mjs',
  'scripts/heap-graph-v3.mjs',
  'scripts/prepare-entry-runtime-v3.mjs',
  'scripts/serve-entry-runtime-v3.mjs',
  'scripts/cdp-profile-v3.mjs',
  'tests/fixtures/entry-runtime-spec-v3.mjs',
  profileFile,
  ...Object.values(profile.fixtures).map(file => 'tests/fixtures/' + file)
];
const record = {
  version: 1,
  date: capture.date,
  sha256: prepare.sha256,
  browser: capture.browser,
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
  templateId,
  exactIdsAbsent: true,
  method:
    'Own-property fingerprints; full raw candidates and non-AllocationSite shortest paths; exact IDs across physical callback completion and host release; no private runtime APIs',
  limitations: [
    'One synthetic HTTP cancellation and destroyed-instance recovery case; not normal successful refresh heap calibration',
    'AllocationSite classification is scoped to these paths and fixtures, not a universal instance detector',
    'Smi numeric counters are not decoded; no measured shared-work permit count, retained size, RSS, natural-GC or overnight claim'
  ],
  hashes: Object.fromEntries(
    await Promise.all(
      files.map(async file => [
        file,
        createHash('sha256')
          .update(await readFile(file))
          .digest('hex')
      ])
    )
  )
};
if (!process.argv.includes('--verify-only'))
  await writeFile('docs/verification/dev16-http-positive-20261115.json', JSON.stringify(record, null, 2) + '\n');
console.log(
  JSON.stringify({
    counts: phases.map(phase => ({ name: phase.name, counts: counts(phase) })),
    templateId,
    exactIdsAbsent: true
  })
);
