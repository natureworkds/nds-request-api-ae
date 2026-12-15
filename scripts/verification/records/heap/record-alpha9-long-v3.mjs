import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { verifyPreparedProfile } from '../../resources/candidate-profile-evidence-v3.mjs';
import { longProfileBudget, repeatWindows } from '../../heap/long-profile-window-v3.mjs';

assert.equal(process.version, 'v22.22.2');
const root = path.resolve(import.meta.dirname, '../../../..');
const json = async f => JSON.parse(await readFile(path.resolve(root, f), 'utf8'));
const hash = b => createHash('sha256').update(b).digest('hex');
const candidate = {
  version: '3.0.0-alpha.9',
  sha256: '0f5471891c0ac7cb6e639f99d05a4366911bc6854b3e3bdad5b823479f9c905b'
};
const groups = [],
  files = {},
  logs = [],
  failedAttempts = [];
async function retain(file, log = false) {
  const bytes = await readFile(path.join(root, file));
  files[file] = hash(bytes);
  if (log) logs.push(file + '\n' + bytes.toString());
}
for (const kind of ['network', 'long']) {
  const profileFile = 'tests/fixtures/resources/profiles/entry-alpha9-' + kind + '-profile-v3.json';
  const verified = await verifyPreparedProfile(root, profileFile, { ...candidate, recordFile: 'run.json' });
  const { profile, base, prep, capture: run } = verified;
  assert.deepEqual(run.budget, longProfileBudget);
  assert.equal(profile.warmupMs, 180000);
  assert.equal(profile.observationMs, 720000);
  assert.equal(run.phases.length, 1);
  const phase = run.phases[0],
    name = kind === 'network' ? 'enabled' : 'never-enabled';
  assert.equal(phase.name, name);
  assert.equal(run.controls.length, 1);
  assert.equal(run.controls[0].action, 'target');
  assert.equal(run.controls[0].enableNetwork, kind === 'network');
  assert.ok(phase.warmup >= 10 && phase.warmupElapsedMs >= 180000 && phase.elapsedMs >= 720000);
  assert.equal(phase.samples.length, phase.cycles);
  assert.deepEqual(phase.evaluations, repeatWindows(phase.samples, phase.elapsedMs));
  assert.equal(run.snapshots.length, 3);
  for (const meta of run.snapshots) {
    const bytes = await readFile(path.join(base, meta.name + '.heapsnapshot'));
    assert.equal(hash(bytes), meta.sha256);
    assert.equal(bytes.length, meta.bytes);
  }
  const result = await json(profile.report + '.json');
  assert.deepEqual(result.phases[0].evaluations, phase.evaluations);
  assert.deepEqual(result.dist, run.dist);
  const network = await json(path.join(base, 'network.json'));
  assert.equal(network.totalProtocolHttp, (phase.warmup + phase.cycles) * 38);
  assert.equal(network.upgrades, (phase.warmup + phase.cycles) * 26);
  for (const field of ['activeHttp', 'activeSse', 'activeWs']) assert.equal(network[field], 0);
  const statuses = phase.evaluations.map(x => x.result.status);
  const status = statuses.includes('insufficient-observation')
    ? '未验证：观察不足'
    : statuses.every(x => x === 'observed-window-plateau')
      ? '本次JS/backing双窗口达标'
      : '已测未达标';
  groups.push({
    kind,
    profileFile,
    evidenceFile: profile.report + '.json',
    csvFile: profile.report + '.csv',
    browser: run.browser,
    source: prep.source,
    fixtures: prep.fixtures,
    generated: prep.generated,
    dist: run.dist,
    clientModules: Object.keys(verified.artifact.hashes).length,
    clientHashes: verified.artifact.hashes,
    node: prep.node,
    phase: { ...phase, samples: undefined },
    status,
    networkRecords: result.snapshots.map(s => s.networkRecords),
    snapshots: result.snapshots,
    totalHttp: network.totalProtocolHttp,
    totalWs: network.upgrades
  });
  const failed = await json(base + '-sandbox-failed/run.json');
  assert.equal(failed.completed, false);
  assert.equal(failed.phases.length, 0);
  assert.equal(failed.snapshots.length, 0);
  assert.match(failed.failure.message, /listen EPERM/u);
  failedAttempts.push({
    kind,
    phase: 'before-warmup',
    result: 'environment-not-executed',
    failure: failed.failure,
    directory: path.relative(root, base + '-sandbox-failed')
  });
  for (const stem of ['prepare', 'capture']) {
    await retain('.workbuddy/alpha9-' + kind + '-' + stem + '-20261116.log', true);
    await retain('.workbuddy/alpha9-' + kind + '-' + stem + '-pass-20261116.log', true);
  }
  for (const suffix of ['.json', '.csv']) await retain(profile.report + suffix);
  for (const stem of ['prepare', 'run', 'network']) await retain(path.relative(root, path.join(base, stem + '.json')));
  await retain(path.relative(root, base + '-sandbox-failed/run.json'));
  await retain(profileFile);
}
for (const field of ['source', 'fixtures', 'generated', 'dist', 'browser'])
  assert.deepEqual(groups[0][field], groups[1][field]);
const types = await json('docs/verification/dev16-alpha9-long-types-20261116.json');
assert.ok(types.completed);
assert.equal(types.negativeCasesPerGroup, 7);
assert.deepEqual(
  types.groups.map(g => g.kind),
  ['network', 'long']
);
assert.equal(types.fixtureSha256, hash(await readFile(path.join(root, types.fixture))));
for (const group of types.groups) {
  assert.equal(group.exitCode, 0);
  const profile = await json('tests/fixtures/resources/profiles/entry-alpha9-' + group.kind + '-profile-v3.json');
  for (const [f, digest] of Object.entries(group.productionHashes))
    assert.equal(hash(await readFile(path.join(root, profile.output, f))), digest);
}
const unit = await readFile(path.join(root, '.workbuddy/alpha9-long-unit-20261116.log'), 'utf8');
assert.match(unit, /# tests 21\s+# suites 0\s+# pass 21\s+# fail 0/u);
const orchestration = await json('.workbuddy/alpha9-long-orchestration-20261116.json');
assert.ok(orchestration.length === 2 && orchestration.every(x => x.exitCode === 0));
for (const file of [
  'scripts/verification/records/heap/record-alpha9-long-v3.mjs',
  'scripts/verification/resources/candidate-profile-evidence-v3.mjs',
  'scripts/verification/heap/run-long-profile-v3.mjs',
  'scripts/verification/heap/analyze-extended-profile-v3.mjs',
  'scripts/verification/heap/verify-long-profile-v3.mjs',
  'scripts/verification/heap/long-profile-window-v3.mjs',
  'scripts/cdp-profile-v3.mjs',
  'scripts/prepare-entry-runtime-v3.mjs',
  'docs/verification/dev16-alpha9-long-budget-20261116.md',
  '.workbuddy/alpha9-long-budget-original-20261116.md',
  'docs/verification/dev16-alpha9-long-types-20261116.json',
  types.fixture,
  '.workbuddy/alpha9-long-orchestration-20261116.json',
  '.workbuddy/alpha9-long-orchestration-sandbox-failed-20261116.json',
  '.workbuddy/alpha9-long-run-20261116.mjs'
])
  await retain(file);
for (const stem of [
  'unit',
  'types',
  'network-analysis',
  'never-analysis',
  'csv-network',
  'csv-never',
  'legacy-csv',
  'profile-regression'
])
  await retain('.workbuddy/alpha9-long-' + stem + '-20261116.log', true);
await retain('.workbuddy/alpha9-long-budget-original-20261116.md', true);
const record = {
  version: 1,
  date: '2026-11-16',
  candidate,
  budget: longProfileBudget,
  groups,
  failedAttempts,
  types,
  checks: { heapAndWindowTests: 21, snapshots: 6, negativeTypes: 14, identicalInputGeneratedDistBrowser: true },
  files,
  pending: [
    'Natural GC/background/suspend/overnight/RSS',
    'Minimum/stable browser and Windows matrix',
    'Real backend auth/ticket/persistent idempotency'
  ],
  scope:
    'Two serial independent Chrome processes, each 180s warmup/720s explicit-GC mixed pressure. Overlapping windows are not independent repeats. Native Network retention and JS/backing plateau are separate conclusions; no SDK/templ/tarball change or whole-browser no-leak claim.'
};
const clean = s => s.replaceAll(root, '<AE>').replaceAll('/Users/bobliuhuan', '<HOME>');
const stem = path.join(root, 'docs/verification/dev16-alpha9-long-comparison-20261116');
await writeFile(stem + '.json', clean(JSON.stringify(record, null, 2)) + '\n');
await writeFile(stem + '.txt', clean(logs.join('\n\n')).trimEnd() + '\n');
console.log(
  JSON.stringify(
    groups.map(g => ({ kind: g.kind, status: g.status, cycles: g.phase.cycles, networkRecords: g.networkRecords }))
  )
);
