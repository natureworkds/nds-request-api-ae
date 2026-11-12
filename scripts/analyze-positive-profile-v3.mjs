import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { loadHeap } from './heap-graph-v3.mjs';

assert.equal(process.versions.node, '22.22.2');
const base = '.workbuddy/dev16-positive-20261112';
const capture = JSON.parse(await readFile(path.join(base, 'capture.json'), 'utf8'));
const prepare = JSON.parse(await readFile(path.join(base, 'prepare.json'), 'utf8'));
assert.ok(capture.completed && capture.stopped);
assert.ok(prepare.logs.every(log => log.exitCode === 0));
const fields = {
  state: ['recoveryTasks', 'operationContexts', 'streams', 'disposables'],
  hub: ['consumers', 'listeners', 'values', 'budget'],
  frame: ['value', 'release']
};
const graphs = [],
  phases = [];
for (const meta of capture.captures) {
  const input = await loadHeap(path.join(base, meta.name + '.heapsnapshot'));
  assert.equal(input.sha256, meta.sha256);
  const g = input.graph;
  graphs.push(g);
  const hits = Object.fromEntries(Object.keys(fields).map(k => [k, []]));
  for (let i = 0; i < g.count; i++) {
    if (g.type(i) !== 'object') continue;
    const props = [];
    for (let e = g.starts[i]; e < g.starts[i + 1]; e += g.ef)
      if (g.edgeTypes[g.edges[e + g.e.type]] === 'property') props.push(g.strings[g.edges[e + g.e.name_or_index]]);
    for (const [kind, keys] of Object.entries(fields)) {
      if (!keys.every(key => props.includes(key))) continue;
      const steps = g.path(i);
      hits[kind].push({
        node: g.label(i),
        path: steps,
        viaAllocationSite: steps?.some(s => s.node.name === 'system / AllocationSite') ?? false
      });
    }
  }
  phases.push({ ...meta, hits });
}
const counts = p => Object.values(p.hits).map(list => list.length);
assert.deepEqual(phases.map(counts), [
  [0, 0, 0],
  [1, 1, 3],
  [1, 1, 0],
  [0, 0, 0]
]);
for (const kind of ['state', 'hub']) assert.equal(phases[1].hits[kind][0].node.id, phases[2].hits[kind][0].node.id);
const liveIds = Object.values(phases[1].hits)
  .flat()
  .map(hit => hit.node.id);
assert.ok(liveIds.every(id => !graphs[0].ids.has(id) && !graphs[3].ids.has(id)));
assert.ok(phases[1].hits.frame.every(hit => !graphs[2].ids.has(hit.node.id)));
assert.ok(
  Object.values(phases[1].hits)
    .flat()
    .every(hit => hit.path && !hit.viaAllocationSite)
);
assert.ok(
  Object.values(phases[1].hits)
    .flat()
    .every(hit => hit.path.some(step => step.via?.name === 'heapProbe'))
);
assert.ok(phases[1].hits.frame.every(hit => hit.path.some(step => step.via?.name === 'queue')));
const network = JSON.parse(await readFile(path.join(base, 'network.json'), 'utf8'));
assert.equal(network.requests.length, 1);
assert.equal(network.upgrades, 1);
assert.equal(network.pressure.sentFrames, 4);
for (const key of ['activeHttp', 'activeSse', 'activeWs']) assert.equal(network[key], 0);
const files = [
  'scripts/run-positive-profile-v3.mjs',
  'scripts/analyze-positive-profile-v3.mjs',
  'scripts/heap-graph-v3.mjs',
  'tests/fixtures/entry-positive-browser-v3.ts.txt',
  'tests/fixtures/entry-positive-profile-v3.json'
];
const record = {
  version: 1,
  date: '2026-11-12',
  sha256: prepare.sha256,
  browser: capture.browser,
  prepare: { node: prepare.node, logs: prepare.logs, generated: prepare.generated, fixtures: prepare.fixtures },
  phases,
  fields,
  liveIds,
  releasedIdsAbsent: true,
  network,
  method:
    'Existing reference-property fingerprints, exact stable object IDs, non-weak root paths; no SDK private debug exports',
  limitations: [
    'Only this Chrome157/installed alpha.7 WS consumer fixture; not all optimizations/browser builds',
    'Weak value/release fingerprint may match unrelated objects elsewhere; this positive control does not eliminate false positives',
    'No proof that prior bulk snapshots contain no unrecognized SDK objects; no dominator/RSS/overnight claim'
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
await writeFile('docs/verification/dev16-positive-20261112.json', JSON.stringify(record, null, 2) + '\n');
console.log(
  JSON.stringify({ counts: phases.map(p => ({ phase: p.name, counts: counts(p) })), liveIds, releasedIdsAbsent: true })
);
