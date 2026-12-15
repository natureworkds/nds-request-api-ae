import assert from 'node:assert/strict';
import { readFile, writeFile, stat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { loadHeap, compareHeaps } from './heap-graph-v3.mjs';
import { longProfileBudget, plateau } from './long-profile-window-v3.mjs';

assert.equal(process.versions.node, '22.22.2');
const root = path.resolve(import.meta.dirname, '../../..');
const profile = JSON.parse(await readFile(path.join(root, 'tests/fixtures/resources/profiles/entry-long-profile-v3.json'), 'utf8'));
const base = path.resolve(root, profile.output);
assert.ok(base.startsWith(path.join(root, '.workbuddy') + path.sep));
const run = JSON.parse(await readFile(path.join(base, 'run.json'), 'utf8'));
assert.ok(run.completed && run.serviceStopped && run.browserStopped && !run.failure);
assert.deepEqual(run.budget, longProfileBudget);
assert.deepEqual(
  run.phases.map(p => p.name),
  ['enabled', 'disabled', 'never-enabled']
);
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
assert.equal(
  hash(await readFile(path.join(root, '../nds-web-templ/vendor/nds-request-api-3.0.0-alpha.7.tgz'))),
  run.sha256
);
for (const [file, expected] of Object.entries(run.dist))
  assert.equal(hash(await readFile(path.join(base, 'dist', file))), expected);
const counts = JSON.parse(await readFile(path.join(base, 'network.json'), 'utf8'));
for (const field of ['activeHttp', 'activeSse', 'activeWs']) assert.equal(counts[field], 0);
assert.equal(counts.requests.length, 38);
const groupNames = [
  'native:blink::NetworkResourcesData::ResourceData',
  'native:PerformanceResourceTiming',
  'native:blink::ConsoleMessage',
  'object:Map',
  'object:Set',
  'object:Promise',
  'object:ArrayBuffer'
];
function summary(graph) {
  const census = graph.census();
  return {
    nodes: graph.count,
    selfBytes: [...census.values()].reduce((sum, x) => sum + x.selfBytes, 0),
    tracked: Object.fromEntries(groupNames.map(name => [name, census.get(name) ?? { count: 0, selfBytes: 0 }]))
  };
}
const captures = new Map();
async function load(name) {
  const metadata = run.snapshots.find(x => x.name === name);
  assert.ok(metadata, name);
  const input = await loadHeap(path.join(base, name + '.heapsnapshot'));
  assert.equal(input.bytes, metadata.bytes);
  assert.equal(input.sha256, metadata.sha256);
  captures.set(name, { ...metadata, ...summary(input.graph) });
  return input.graph;
}
function byType(diff) {
  const result = {};
  for (const item of diff.groups) {
    const type = item.group.split(':')[0];
    result[type] = (result[type] ?? 0) + item.selfBytesDelta;
  }
  return result;
}
const comparisons = [];
let networkPath;
for (const phase of run.phases) {
  assert.ok(phase.elapsedMs >= longProfileBudget.phaseMs);
  assert.equal(phase.cycles, phase.samples.length);
  assert.equal(phase.protocolHttp, phase.cycles * 38);
  assert.equal(phase.wsUpgrades, phase.cycles * 26);
  assert.equal(phase.acceptedFrames + phase.refusedFrames, phase.cycles * 24);
  assert.deepEqual(phase.plateau, plateau(phase.samples, phase.elapsedMs));
  if (phase.name === 'enabled') assert.ok(phase.networkEvents > 0);
  else assert.equal(phase.networkEvents, 0);
  const start = await load(phase.name + '-start');
  await load(phase.name + '-middle');
  const end = await load(phase.name + '-end');
  const difference = compareHeaps(start, end);
  const addedPlain = [];
  for (let i = 0; i < end.count; i++) {
    if (end.type(i) === 'object' && ['Object', 'Array'].includes(end.name(i)) && !start.ids.has(end.value(i, 'id')))
      addedPlain.push(i);
  }
  const viaAllocation = addedPlain.filter(index =>
    end.path(index)?.some(step => step.node.type === 'code' && step.node.name === 'system / AllocationSite')
  );
  comparisons.push({
    phase: phase.name,
    ...difference,
    byType: byType(difference),
    newPlainObjects: { count: addedPlain.length, pathViaAllocationSite: viaAllocation.length },
    allocationSamplePath: viaAllocation.length ? end.path(viaAllocation[0]) : null
  });
  if (phase.name === 'enabled') {
    const index = [...end.ids.values()].find(i => end.name(i) === 'blink::NetworkResourcesData::ResourceData');
    assert.notEqual(index, undefined);
    networkPath = end.path(index);
    assert.ok(networkPath.some(x => x.node.name === 'blink::InspectorNetworkAgent'));
  }
}
await load('foreign-disabled');
const resourceCount = name => captures.get(name).tracked[groupNames[0]].count;
const control = {
  enabledEnd: resourceCount('enabled-end'),
  afterForeignDisable: resourceCount('foreign-disabled'),
  afterOwnerDisable: resourceCount('disabled-start'),
  afterDisabledPressure: resourceCount('disabled-end'),
  neverEnabledStart: resourceCount('never-enabled-start'),
  neverEnabledEnd: resourceCount('never-enabled-end')
};
assert.ok(control.enabledEnd > 0);
assert.equal(control.afterForeignDisable, control.enabledEnd);
assert.equal(control.afterOwnerDisable, 0);
assert.equal(control.afterDisabledPressure, 0);
assert.equal(control.neverEnabledStart, 0);
assert.equal(control.neverEnabledEnd, 0);
assert.ok(run.controls.some(x => x.action === 'disable-owner' && x.result === 'success'));
assert.ok(run.controls.some(x => x.action === 'disable-foreign' && x.result === 'success'));
const expectedHttp = run.phases.reduce((sum, p) => sum + p.protocolHttp + p.warmup * 38, 0);
const expectedWs = run.phases.reduce((sum, p) => sum + p.wsUpgrades + p.warmup * 26, 0);
assert.equal(counts.totalProtocolHttp, expectedHttp);
assert.equal(counts.upgrades, expectedWs);
const scriptFiles = [
  'scripts/cdp-profile-v3.mjs',
  'scripts/verification/heap/run-long-profile-v3.mjs',
  'scripts/verification/heap/long-profile-window-v3.mjs',
  'scripts/verification/heap/analyze-long-profile-v3.mjs',
  'scripts/serve-entry-runtime-v3.mjs',
  'scripts/verification/heap/heap-graph-v3.mjs',
  'tests/fixtures/resources/profiles/entry-long-profile-v3.json'
];
const executionFiles = scriptFiles.filter(file => file !== 'scripts/verification/heap/analyze-long-profile-v3.mjs');
for (const file of executionFiles) {
  assert.ok(
    (await stat(path.join(root, file))).mtimeMs <= Date.parse(run.startedAt),
    'Execution input changed after start: ' + file
  );
}
const record = {
  version: 1,
  date: '2026-11-09',
  ...run,
  phases: run.phases.map(({ samples, ...phase }) => ({ ...phase, sampleRows: samples.length })),
  captures: [...captures.values()],
  comparisons,
  networkOwnerControl: control,
  networkPath,
  service: {
    totalProtocolHttp: counts.totalProtocolHttp,
    upgrades: counts.upgrades,
    activeHttp: 0,
    activeSse: 0,
    activeWs: 0,
    retainedRequestDetails: counts.requests.length,
    pressure: counts.pressure
  },
  scriptHashes: Object.fromEntries(
    await Promise.all(scriptFiles.map(async file => [file, hash(await readFile(path.join(root, file)))]))
  ),
  limitations: [
    'Observed-window plateau is not infinite-time stability, whole-process RSS, or a universal absence-of-leaks proof',
    'Fixed A then B same-page then C fresh-page order; C is a new target in the same dedicated browser process',
    'Every-cycle explicit GC and clearing console/Log/Resource Timing; this is not an uninstrumented production browser',
    'Minimum/stable browser matrix, Windows, SSR client, background/suspend and overnight/multi-day runs remain unverified',
    'No SDK live-object fingerprint positive calibration or complete arbitrary-host lifecycle matrix in this experiment',
    'Earlier Playwright run byte deltas cannot be retrospectively mapped to this direct-CDP run'
  ]
};
const output = path.join(root, 'docs/verification/dev16-long-20261109');
const columns = ['elapsedMs', 'usedSize', 'totalSize', 'embedderHeapUsedSize', 'backingStorageSize'];
const csv =
  [
    ['phase', ...columns].join(','),
    ...run.phases.flatMap(phase =>
      phase.samples.map(sample => {
        for (const key of columns) assert.ok(Number.isFinite(sample[key]), key);
        return [phase.name, ...columns.map(key => sample[key])].join(',');
      })
    )
  ].join('\n') + '\n';
record.sampleEvidence = {
  file: 'dev16-long-20261109.csv',
  sha256: hash(csv),
  rows: run.phases.reduce((n, p) => n + p.samples.length, 0),
  columns: ['phase', ...columns]
};
await writeFile(output + '.csv', csv);
await writeFile(output + '.json', JSON.stringify(record, null, 2) + '\n');
const lines = [
  'Same installed alpha.7 / exclusive direct CDP / production bundle; raw heaps stay ignored.',
  `Started ${run.startedAt}; finished ${run.finishedAt}; owned services and browser closed.`,
  `Total protocol HTTP=${expectedHttp}; WS upgrades=${expectedWs}; all active=0.`,
  ...run.phases.map(p =>
    JSON.stringify({
      name: p.name,
      elapsedMs: p.elapsedMs,
      cycles: p.cycles,
      networkEvents: p.networkEvents,
      plateau: p.plateau
    })
  ),
  JSON.stringify({ networkOwnerControl: control }),
  ...record.limitations
];
await writeFile(output + '.txt', lines.join('\n') + '\n');
console.log(
  JSON.stringify({
    phases: run.phases.map(p => ({ name: p.name, status: p.plateau.status, cycles: p.cycles })),
    networkOwnerControl: control,
    protocolHttp: expectedHttp,
    wsUpgrades: expectedWs
  })
);
