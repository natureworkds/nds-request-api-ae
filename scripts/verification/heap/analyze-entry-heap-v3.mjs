import assert from 'node:assert/strict';
import { readFile, writeFile, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { loadHeap, compareHeaps } from './heap-graph-v3.mjs';

assert.equal(process.versions.node, '22.22.2');
const root = path.resolve(import.meta.dirname, '../../..'),
  base = path.join(root, '.workbuddy/dev16-heap-20261109');
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const read = name => readFile(path.join(base, name), 'utf8');
const raw = await read('browser-run.cli.txt');
assert.ok(!raw.includes('### Error'));
const data = JSON.parse(/### Result\n([\s\S]*?)\n### Ran Playwright code/u.exec(raw)[1]);
assert.equal(data.rounds.length, 6);
for (const [i, round] of data.rounds.entries()) {
  assert.equal(round.run, i + 1);
  assert.equal(round.quota.limit, 16);
  assert.ok(round.cross.generatedHttpAndSseRecovered);
  assert.equal(round.cross.refreshes, 1);
  assert.equal(round.send.accepted + round.send.refused, 24);
  assert.equal(round.send.serverBinaryFrames, round.send.accepted);
}
const previous = JSON.parse(await readFile(path.join(root, 'docs/verification/dev16-stream-20261109.json'), 'utf8'));
const archive = await readFile(path.join(root, '../nds-web-templ/vendor/nds-request-api-3.0.0-alpha.7.tgz'));
assert.equal(hash(archive), previous.sha256);
async function distHashes(directory) {
  const result = {};
  async function visit(relative) {
    for (const entry of await readdir(path.join(directory, relative), { withFileTypes: true })) {
      const name = path.join(relative, entry.name);
      if (entry.isDirectory()) await visit(name);
      else result[name] = hash(await readFile(path.join(directory, name)));
    }
  }
  await visit('');
  return result;
}
const bundle = await distHashes(path.join(base, 'dist'));
assert.deepEqual(bundle, await distHashes(path.join(root, '.workbuddy/dev16-stream-20261109/dist')));
const invocation = JSON.parse(await read('browser-invocation.json'));
assert.equal(invocation.driverSha256, hash(await readFile(path.join(root, invocation.driverFile))));
const names = ['warm', 'repeated', 'inspector-cleared'];
const inputs = await Promise.all(names.map(name => loadHeap(path.join(base, name + '.heapsnapshot'))));
for (const [i, input] of inputs.entries()) {
  assert.equal(input.sha256, data.captures[i].sha256);
  assert.equal(input.bytes, data.captures[i].bytes);
}
const graphs = inputs.map(input => input.graph),
  [warm, repeated] = graphs;
const comparisons = [compareHeaps(warm, repeated), compareHeaps(repeated, graphs[2])];
function properties(graph, index) {
  const result = [];
  for (let e = graph.starts[index]; e < graph.starts[index + 1]; e += graph.ef) {
    if (graph.edgeTypes[graph.edges[e + graph.e.type]] === 'property')
      result.push(graph.strings[graph.edges[e + graph.e.name_or_index]]);
  }
  return result;
}
function allocationPath(steps) {
  return steps?.some(step => step.node.type === 'code' && step.node.name === 'system / AllocationSite') ?? false;
}
function shapes(graph) {
  const fingerprints = {
    // Only reference-valued fields: small integers can be omitted from snapshot edges.
    runtimeState: ['recoveryTasks', 'operationContexts', 'streams', 'disposables'],
    receiveHub: ['consumers', 'listeners', 'values', 'budget'],
    streamFrame: ['value', 'release']
  };
  return Object.fromEntries(
    Object.entries(fingerprints).map(([name, keys]) => {
      const matches = [];
      for (let i = 0; i < graph.count; i++) {
        if (graph.type(i) !== 'object') continue;
        const fields = properties(graph, i);
        if (keys.every(key => fields.includes(key)))
          matches.push({ id: graph.value(i, 'id'), pathViaAllocationSite: allocationPath(graph.path(i)) });
      }
      return [name, { keys, matches }];
    })
  );
}
const addedPlain = [];
for (let i = 0; i < repeated.count; i++) {
  if (
    repeated.type(i) === 'object' &&
    ['Object', 'Array'].includes(repeated.name(i)) &&
    !warm.ids.has(repeated.value(i, 'id'))
  )
    addedPlain.push(i);
}
const selectedGroups = [
  'native:blink::NetworkResourcesData::ResourceData',
  'native:PerformanceResourceTiming',
  'code:system / InstructionStream',
  'object:Object'
];
const paths = selectedGroups.map(group => {
  const matches = [];
  for (let i = 0; i < repeated.count; i++)
    if (repeated.group(i) === group && !warm.ids.has(repeated.value(i, 'id'))) matches.push(i);
  matches.sort((a, b) => repeated.value(b, 'self_size') - repeated.value(a, 'self_size'));
  assert.ok(matches.length);
  const steps = repeated.path(matches[0]);
  assert.ok(steps && steps.every(step => step.via?.type !== 'weak'));
  return { group, newNodes: matches.length, path: steps };
});
const network = JSON.parse(await read('network.json'));
assert.equal(network.requests.length, 228);
assert.equal(network.upgrades, 156);
for (const field of ['activeHttp', 'activeSse', 'activeWs']) assert.equal(network[field], 0);
assert.equal(data.logsBeforeClear, 24);
assert.ok(data.logKinds.every(entry => entry.source === 'network' && entry.level === 'error'));
assert.equal(network.requests.filter(entry => entry.credential === 'old').length, 24);
const trackedGroups = [
  'object:Map',
  'object:Set',
  'object:Promise',
  'object:ArrayBuffer',
  'native:blink::NetworkResourcesData::ResourceData',
  'native:PerformanceResourceTiming',
  'native:blink::ConsoleMessage'
];
const record = {
  version: 1,
  date: '2026-11-09',
  sha256: previous.sha256,
  ua: data.ua,
  browserInvocation: invocation,
  dist: bundle,
  workload: {
    rounds: data.rounds,
    protocolHttp: network.requests.length,
    wsUpgrades: network.upgrades,
    activeAtEnd: 0,
    networkErrorLogEntries: data.logsBeforeClear
  },
  captures: inputs.map((input, i) => ({ ...data.captures[i], nodes: input.graph.count })),
  comparisons: comparisons.map((diff, i) => ({
    from: names[i],
    to: names[i + 1],
    ...diff,
    byType: Object.fromEntries(
      [...new Set(diff.groups.map(row => row.group.split(':')[0]))].map(type => [
        type,
        diff.groups.filter(row => row.group.startsWith(type + ':')).reduce((sum, row) => sum + row.selfBytesDelta, 0)
      ])
    )
  })),
  trackedCensus: graphs.map((graph, i) => ({
    phase: names[i],
    groups: Object.fromEntries(
      trackedGroups.map(group => [group, graph.census().get(group) ?? { count: 0, selfBytes: 0 }])
    )
  })),
  shapeFingerprints: graphs.map((graph, i) => ({ phase: names[i], shapes: shapes(graph) })),
  newPlainObjects: {
    count: addedPlain.length,
    nonWeakPathViaAllocationSite: addedPlain.filter(i => allocationPath(repeated.path(i))).length
  },
  paths,
  scriptHashes: Object.fromEntries(
    await Promise.all(
      [
        'scripts/run-profile-browser-v3.mjs',
        'scripts/verification/heap/heap-graph-v3.mjs',
        'scripts/verification/heap/analyze-entry-heap-v3.mjs',
        'tests/fixtures/resources/cases/entry-heap-snapshot-v3.txt'
      ].map(async file => [file, hash(await readFile(path.join(root, file)))])
    )
  ),
  method:
    'Self-size census and stable-ID comparison, shortest root path excluding weak edges. Not DevTools dominator analysis, exact retained size, unique ownership, or full V8 ephemeron semantics. Class/property fingerprints are scoped heuristics, not general absence proofs.',
  limits: [
    'Only one macOS Chrome156 / installed alpha.7 production bundle, six synthetic cycles',
    'Pre-snapshot Runtime.getHeapUsage and snapshot shallow totals are different metrics and must not be subtracted as one accounting system',
    'No Network-agent-disabled control, long-run plateau, target browser/Windows/SSR or whole-process RSS calibration',
    'Earlier runs without snapshots cannot be retrospectively assigned exact object/byte attribution',
    'No claim of universal absence of SDK leaks or production-calibrated resource defaults'
  ]
};
const output = path.join(root, 'docs/verification/dev16-heap-20261109');
await writeFile(output + '.json', JSON.stringify(record, null, 2) + '\n');
await writeFile(output + '.txt', raw.trimEnd() + '\n');
console.log(
  JSON.stringify({
    captures: record.captures.map(x => ({ name: x.name, sha256: x.sha256, nodes: x.nodes })),
    selfDelta: comparisons.map(x => x.selfBytesDelta),
    addedPlain: record.newPlainObjects,
    protocolHttp: 228,
    wsUpgrades: 156
  })
);
