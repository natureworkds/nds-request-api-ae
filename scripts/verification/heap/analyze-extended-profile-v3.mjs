import assert from 'node:assert/strict';
import { readFile, writeFile, realpath } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { loadHeap, compareHeaps } from './heap-graph-v3.mjs';
import { auditTarball } from '../../distribution/audit.mjs';
import { longProfileBudget, repeatWindows } from './long-profile-window-v3.mjs';

assert.equal(process.versions.node, '22.22.2');
const root = path.resolve(import.meta.dirname, '../../..');
const profileFile = process.argv[2] ?? 'tests/fixtures/resources/profiles/entry-extended-profile-v3.json';
const profile = JSON.parse(await readFile(profileFile, 'utf8'));
const output = profile.report ?? 'docs/verification/dev16-extended-20261112';
assert.match(output, /^docs\/verification\/[a-z0-9-]+$/u);
const base = path.resolve(root, profile.output);
assert.ok(base.startsWith(path.join(root, '.workbuddy') + path.sep));
const r = JSON.parse(await readFile(path.join(base, 'run.json'), 'utf8'));
assert.ok(r.completed && r.serviceStopped && r.browserStopped && !r.failure);
assert.deepEqual(r.budget, longProfileBudget);
assert.deepEqual(
  r.phases.map(p => p.name),
  (profile.groups ?? [true, false]).map(enabled => (enabled ? 'enabled' : 'never-enabled'))
);
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
if (profile.candidate) assert.equal(r.sha256, profile.candidate.sha256);
else assert.equal(hash(await readFile('../nds-web-templ/vendor/nds-request-api-3.0.0-alpha.7.tgz')), r.sha256);
for (const [file, expected] of Object.entries(r.dist))
  assert.equal(hash(await readFile(path.join(base, 'dist', file))), expected);
let preparation;
if (profile.candidate) {
  const prepared = JSON.parse(await readFile(path.join(base, 'prepare.json'), 'utf8'));
  assert.equal(prepared.node, 'v22.22.2');
  assert.equal(prepared.sha256, r.sha256);
  assert.ok(prepared.logs.every(l => l.exitCode === 0));
  for (const [f, h] of Object.entries(prepared.fixtures))
    assert.equal(hash(await readFile(path.join(root, 'tests/fixtures/resources/cases', f))), h);
  for (const [id, h] of Object.entries(prepared.generated))
    assert.equal(hash(await readFile(path.join(base, 'src/api', id, id + '.ts'))), h);
  assert.equal(hash(await readFile(path.join(base, 'spec.json'))), prepared.source);
  const host = path.dirname(await realpath(path.join(base, 'node_modules')));
  const archive = await auditTarball(path.join(host, profile.candidate.tarball), [
    'dist/client/streams/consumers.js',
    'dist/client/streams/sse-reader.js',
    'dist/client/streams/resources.js',
    'dist/client/streams/ws-messages.js'
  ]);
  assert.equal(archive.sha256, r.sha256);
  for (const [f, h] of Object.entries(archive.hashes))
    assert.equal(hash(await readFile(path.join(prepared.candidate.installed, f))), h);
  preparation = {
    node: prepared.node,
    source: prepared.source,
    fixtures: prepared.fixtures,
    generated: prepared.generated,
    commands: prepared.logs.map(l => ({ command: l.command, exitCode: l.exitCode })),
    criticalHashes: archive.hashes,
    metadataSha256: hash(await readFile(path.join(base, 'prepare.json')))
  };
}
const snapshots = [];
const comparisons = [];
for (const p of r.phases) {
  assert.ok(p.warmupElapsedMs >= 180000 && p.warmup >= 10 && p.elapsedMs >= 720000);
  assert.equal(p.cycles, p.samples.length);
  assert.equal(p.protocolHttp, p.cycles * 38);
  assert.equal(p.wsUpgrades, p.cycles * 26);
  assert.deepEqual(p.evaluations, repeatWindows(p.samples, p.elapsedMs));
  assert.equal(
    p.plateau.status,
    p.evaluations.every(e => e.result.status === 'observed-window-plateau')
      ? 'observed-window-plateau'
      : 'not-stable-in-window'
  );
  if (p.name === 'enabled') assert.ok(p.networkEvents > 0);
  else assert.equal(p.networkEvents, 0);
  const graphs = [];
  for (const suffix of ['start', 'middle', 'end']) {
    const meta = r.snapshots.find(s => s.name === p.name + '-' + suffix);
    assert.ok(meta);
    const input = await loadHeap(path.join(base, meta.name + '.heapsnapshot'));
    assert.equal(input.sha256, meta.sha256);
    assert.equal(input.bytes, meta.bytes);
    const census = input.graph.census();
    const records = census.get('native:blink::NetworkResourcesData::ResourceData')?.count ?? 0;
    if (p.name === 'never-enabled') assert.equal(records, 0);
    snapshots.push({
      ...meta,
      nodes: input.graph.count,
      selfBytes: [...census.values()].reduce((n, x) => n + x.selfBytes, 0),
      networkRecords: records
    });
    graphs.push(input.graph);
  }
  comparisons.push({ phase: p.name, ...compareHeaps(graphs[0], graphs[2]) });
}
const service = JSON.parse(await readFile(path.join(base, 'network.json'), 'utf8'));
for (const key of ['activeHttp', 'activeSse', 'activeWs']) assert.equal(service[key], 0);
assert.equal(
  service.totalProtocolHttp,
  r.phases.reduce((n, p) => n + (p.warmup + p.cycles) * 38, 0)
);
assert.equal(
  service.upgrades,
  r.phases.reduce((n, p) => n + (p.warmup + p.cycles) * 26, 0)
);
const columns = ['elapsedMs', 'usedSize', 'totalSize', 'embedderHeapUsedSize', 'backingStorageSize'];
const csv =
  [
    'phase,' + columns.join(','),
    ...r.phases.flatMap(p =>
      p.samples.map(s => {
        for (const c of columns) assert.ok(Number.isFinite(s[c]));
        return [p.name, ...columns.map(c => s[c])].join(',');
      })
    )
  ].join('\n') + '\n';
const record = {
  ...r,
  date: profile.date ?? '2026-11-12',
  profile,
  ...(preparation ? { preparation } : {}),
  phases: r.phases.map(({ samples, ...p }) => ({ ...p, sampleRows: samples.length })),
  snapshots,
  comparisons,
  service: {
    protocolHttp: service.totalProtocolHttp,
    upgrades: service.upgrades,
    activeHttp: 0,
    activeSse: 0,
    activeWs: 0
  },
  sampleEvidence: {
    file: path.basename(output) + '.csv',
    sha256: hash(csv),
    rows: r.phases.reduce((n, p) => n + p.cycles, 0),
    columns: ['phase', ...columns]
  },
  limits: [
    'Overlapping fixed windows are not independent repeats',
    'Finite explicit-GC window, not overnight or whole-process RSS',
    'Minimum/stable browser matrix, Windows, SSR, natural GC and background/suspend remain unverified',
    'This record covers ' + r.phases.map(p => p.name).join(', ') + '; other Network modes require separate evidence'
  ],
  scriptHashes: Object.fromEntries(
    await Promise.all(
      [
        'scripts/verification/heap/run-long-profile-v3.mjs',
        'scripts/verification/heap/long-profile-window-v3.mjs',
        'scripts/cdp-profile-v3.mjs',
        'scripts/verification/heap/analyze-extended-profile-v3.mjs',
        'scripts/prepare-entry-runtime-v3.mjs',
        'scripts/verification/heap/verify-long-profile-v3.mjs',
        profileFile
      ].map(async file => [file, hash(await readFile(file))])
    )
  )
};
await writeFile(output + '.csv', csv);
await writeFile(output + '.json', JSON.stringify(record, null, 2) + '\n');
console.log(
  JSON.stringify({
    phases: r.phases.map(p => ({
      name: p.name,
      status: p.plateau.status,
      cycles: p.cycles,
      evaluations: p.evaluations
    })),
    service: record.service
  })
);
