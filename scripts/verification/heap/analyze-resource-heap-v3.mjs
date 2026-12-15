import { authHeapFields } from './heap-auth-fields-v3.mjs';
import { streamHeapFields } from './heap-stream-fields-v3.mjs';
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { loadHeap, findHeapCandidates, isDirectQueueFrame } from './heap-graph-v3.mjs';
assert.equal(process.versions.node, '22.22.2');
const root = path.resolve(import.meta.dirname, '../../..');
const profileFile = process.argv[2] ?? 'tests/fixtures/resources/profiles/entry-alpha9-resource-heap-profile-v3.json';
const profile = JSON.parse(await readFile(profileFile, 'utf8')),
  base = path.join(root, profile.output);
const capture = JSON.parse(await readFile(path.join(base, 'capture.json'), 'utf8'));
assert.ok(capture.completed && capture.stopped);
assert.equal(capture.captures.length, capture.cycles.length + 1);
const fields = profile.heapKind === 'stream' ? { ...authHeapFields, ...streamHeapFields } : authHeapFields;

const graphs = [],
  phases = [];
for (const meta of capture.captures) {
  const input = await loadHeap(path.join(base, meta.name + '.heapsnapshot'));
  assert.equal(input.sha256, meta.sha256);
  assert.equal(input.bytes, meta.bytes);
  const g = input.graph,
    candidates = findHeapCandidates(g, fields),
    hits = Object.fromEntries(Object.entries(candidates).map(([k, v]) => [k, v.filter(h => !h.viaAllocationSite)]));
  if (profile.heapKind === 'stream') hits.frame = hits.frame.filter(isDirectQueueFrame);
  const types = {};
  let networkRecords = 0;
  for (let i = 0; i < g.count; i++) {
    const key = g.type(i);
    const row = (types[key] ??= { count: 0, selfBytes: 0 });
    row.count++;
    row.selfBytes += g.value(i, 'self_size');
    if (g.type(i) === 'native' && g.name(i) === 'blink::NetworkResourcesData::ResourceData') networkRecords++;
  }
  graphs.push(g);
  phases.push({ ...meta, types, candidates, hits, networkRecords });
}
function differences(from, to) {
  const a = graphs[from],
    b = graphs[to],
    groups = new Map();
  for (let i = 0; i < b.count; i++) {
    const id = b.value(i, 'id');
    if (a.ids.has(id)) continue;
    const key = b.group(i),
      row = groups.get(key) ?? { group: key, newCount: 0, newSelfBytes: 0, samples: [] };
    row.newCount++;
    row.newSelfBytes += b.value(i, 'self_size');
    if (row.samples.length < 2) row.samples.push({ node: b.label(i), path: b.path(i) });
    groups.set(key, row);
  }
  const typeDelta = {};
  for (const type of new Set([...Object.keys(phases[from].types), ...Object.keys(phases[to].types)])) {
    const x = phases[from].types[type] ?? { count: 0, selfBytes: 0 },
      y = phases[to].types[type] ?? { count: 0, selfBytes: 0 };
    typeDelta[type] = { count: y.count - x.count, selfBytes: y.selfBytes - x.selfBytes };
  }
  return {
    from: phases[from].name,
    to: phases[to].name,
    typeDelta,
    newGroups: [...groups.values()].sort((x, y) => y.newSelfBytes - x.newSelfBytes).slice(0, 12)
  };
}
const result = {
  version: 1,
  date: profile.date,
  candidate: profile.candidate,
  browser: capture.browser,
  phases,
  differences: [differences(0, 1), differences(1, graphs.length - 1)],
  method:
    'Whole-snapshot type self-byte census and exact new IDs, representative non-weak paths; positive-calibrated SDK attribute candidates exclude AllocationSite templates. No dominator or universal no-leak claim.'
};
if (!process.argv.includes('--verify-only'))
  await writeFile(
    path.join(
      root,
      profile.heapAnalysisOutput ?? 'docs/verification/dev16-alpha9-resource-heap-analysis-20261116.json'
    ),
    JSON.stringify(result, null, 2) + '\n'
  );
console.log(
  JSON.stringify({
    phases: phases.map(p => ({
      name: p.name,
      hits: Object.fromEntries(Object.entries(p.hits).map(([k, v]) => [k, v.length])),
      networkRecords: p.networkRecords
    })),
    typeDelta: result.differences[1].typeDelta
  })
);
