import { authHeapFields as fields } from './heap-auth-fields-v3.mjs';
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { loadHeap, findHeapCandidates, heapProperty, heapMapContains } from './heap-graph-v3.mjs';

assert.equal(process.versions.node, '22.22.2');
const profileIndex = process.argv.indexOf('--profile');
const profileFile =
  profileIndex < 0 ? 'tests/fixtures/resources/profiles/entry-auth-positive-profile-v3.json' : process.argv[profileIndex + 1];
const profile = JSON.parse(await readFile(profileFile, 'utf8'));
const base = path.resolve(profile.output);
assert.ok(base.startsWith(path.resolve('.workbuddy') + path.sep));
const capture = JSON.parse(await readFile(path.join(base, 'capture.json'), 'utf8'));
const prepare = JSON.parse(await readFile(path.join(base, 'prepare.json'), 'utf8'));
assert.ok(capture.completed && capture.stopped);
assert.equal(capture.date, profile.date);
assert.equal(prepare.node, 'v22.22.2');
assert.ok(prepare.logs.every(log => log.exitCode === 0));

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
  const records = hits.record.map(hit => ({
    id: hit.node.id,
    valid: heapProperty(g, hit.node.id, 'valid'),
    inRecovery: heapMapContains(g, heapProperty(g, hits.state[0].node.id, 'recovery'), hit.node.id)
  }));
  const tasks = hits.task.map(hit => ({
    id: hit.node.id,
    inRecoveryTasks: heapMapContains(g, heapProperty(g, hits.state[0].node.id, 'recoveryTasks'), hit.node.id)
  }));
  phases.push({ ...meta, candidates, hits, records, tasks });
}
assert.deepEqual(
  phases.map(phase => phase.name),
  profile.phases
);
const counts = phase => Object.values(phase.hits).map(list => list.length);
assert.deepEqual(phases.map(counts), [
  [0, 0, 0, 0, 0],
  [1, 1, 3, 1, 1],
  [1, 1, 0, 0, 1],
  [1, 1, 0, 0, 0],
  [1, 1, 3, 1, 1],
  [1, 1, 0, 1, 1],
  [1, 1, 0, 0, 0],
  [1, 1, 0, 0, 0],
  [1, 1, 0, 0, 0],
  [0, 0, 0, 0, 0]
]);
assert.deepEqual(
  phases.map(phase => phase.candidates.call.length),
  [0, 3, 0, 0, 4, 1, 1, 1, 1, 1]
);
for (const kind of ['state', 'queue'])
  for (const phase of phases.slice(2, 9)) assert.equal(phase.hits[kind][0].node.id, phases[1].hits[kind][0].node.id);
const firstRecord = phases[1].hits.record[0].node.id,
  secondRecord = phases[4].hits.record[0].node.id;
assert.notEqual(firstRecord, secondRecord);
assert.equal(phases[2].hits.record[0].node.id, firstRecord);
assert.equal(phases[5].hits.record[0].node.id, secondRecord);
assert.equal(phases[4].hits.task[0].node.id, phases[5].hits.task[0].node.id);
for (const index of [1, 2, 4]) {
  assert.equal(phases[index].records[0].valid.name, 'true');
  assert.ok(phases[index].records[0].inRecovery);
}
assert.equal(phases[5].records[0].valid.name, 'false');
assert.equal(phases[5].records[0].inRecovery, false);
for (const index of [1, 4, 5]) assert.ok(phases[index].tasks[0].inRecoveryTasks);
const groups = [
  { from: 1, absent: [2, 3, 4, 5, 6, 7, 8, 9], kinds: ['call', 'task'] },
  { from: 1, absent: [3, 4, 5, 6, 7, 8, 9], kinds: ['record'] },
  { from: 4, absent: [5, 6, 7, 8, 9], kinds: ['call'] },
  { from: 4, absent: [6, 7, 8, 9], kinds: ['record', 'task'] },
  { from: 1, absent: [9], kinds: ['state', 'queue'] }
];
for (const group of groups)
  for (const kind of group.kinds)
    for (const hit of phases[group.from].hits[kind]) {
      assert.ok(!graphs[0].ids.has(hit.node.id));
      for (const phase of group.absent) assert.ok(!graphs[phase].ids.has(hit.node.id));
    }
for (const index of [1, 2]) assert.ok(phases[index].hits.record[0].path.some(step => step.via?.name === 'recovery'));
assert.ok(phases[5].hits.record[0].path.some(step => step.via?.name === 'recoveryTasks'));
const template = phases[4].candidates.call.find(hit => hit.viaAllocationSite);
for (const phase of phases.slice(5)) {
  assert.equal(phase.candidates.call[0].node.id, template.node.id);
  assert.ok(phase.candidates.call[0].viaAllocationSite);
}
const probes = phases.map(phase => phase.probe);
assert.deepEqual(probes[2].results, ['raw', 'full', 'raw']);
assert.equal(probes[2].published, 1);
assert.equal(probes[2].version, 1);
assert.equal(probes[2].refreshes, 1);
assert.deepEqual(
  probes.map(probe => probe.listeners),
  [0, 1, 1, 0, 1, 0, 0, 0, 0, 0]
);
for (const probe of probes.slice(1)) assert.equal(probe.instanceId, probes[1].instanceId);
for (const probe of probes.slice(1, 8)) assert.equal(probe.instance, 'ready');
assert.equal(probes[8].instance, 'destroyed');
assert.equal(probes[9].held, false);
for (const probe of probes.slice(5)) assert.deepEqual(probe.results, Array(3).fill('AUTH_EXPIRED:stale'));
assert.equal(probes[5].completed, 1);
for (const probe of probes.slice(6)) {
  assert.equal(probe.refreshes, 2);
  assert.equal(probe.completed, 2);
  assert.equal(probe.published, 1);
  assert.equal(probe.blocked, 1);
  assert.equal(probe.abortedLate, true);
}
assert.equal(probes[7].aliveCalls, 2);
const network = JSON.parse(await readFile(path.join(base, 'network.json'), 'utf8'));
assert.deepEqual(
  network.requests.map(row => [row.path, row.credential]),
  [
    ...Array(3).fill(['/recovery/denied', 'old']),
    ...Array(3).fill(['/recovery/denied', 'fresh']),
    ['/recovery/anonymous', 'none'],
    ...Array(3).fill(['/recovery/denied', 'old']),
    ['/recovery/denied', 'fresh']
  ]
);
assert.ok(network.requests.every(row => row.method === 'GET'));
assert.equal(network.activeHttp + network.activeSse + network.activeWs + network.upgrades, 0);
const files = [
  'scripts/verification/heap/run-positive-profile-v3.mjs',
  'scripts/verification/heap/analyze-auth-positive-profile-v3.mjs',
  'scripts/verification/heap/heap-graph-v3.mjs',
  'scripts/verification/heap/heap-auth-fields-v3.mjs',
  'scripts/prepare-entry-runtime-v3.mjs',
  'scripts/serve-entry-runtime-v3.mjs',
  'scripts/cdp-profile-v3.mjs',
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
  templateId: template.node.id,
  exactIdsAbsent: true,
  method:
    'Full attribute candidates; non-AllocationSite paths; exact IDs and scoped V8 Map table membership; one instance and provider, multiple non-reused session epochs',
  limitations: [
    'One foreground explicit-GC fixture, not universal no-leak proof or dominator analysis',
    'No direct smi permit-count decoding, RSS, overnight, default-profile calibration or platform matrix',
    'Session invalidation during refresh covered; delayed business success after revocation is outside this heap case'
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
  await writeFile(
    profile.analysisOutput ?? 'docs/verification/dev16-auth-positive-20261115.json',
    JSON.stringify(record, null, 2) + '\n'
  );
console.log(
  JSON.stringify({
    counts: phases.map(phase => ({ phase: phase.name, counts: counts(phase) })),
    firstRecord,
    secondRecord,
    templateId: template.node.id,
    exactIdsAbsent: true
  })
);
