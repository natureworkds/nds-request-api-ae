import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { verifyPreparedProfile } from '../../resources/candidate-profile-evidence-v3.mjs';
import { longProfileBudget, repeatWindows } from '../../heap/long-profile-window-v3.mjs';

assert.equal(process.version, 'v22.22.2');
const root = path.resolve(import.meta.dirname, '../../../..');
const json = async file => JSON.parse(await readFile(path.resolve(root, file), 'utf8'));
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const [enabledProfile, neverEnabledProfile, executionFile] = process.argv.slice(2);
assert.equal(process.argv.length, 5, 'Provide the enabled profile, never-enabled profile, and execution record');
const first = await json(enabledProfile);
const { version, sha256 } = first.candidate;
const date = first.date;
assert.match(date, /^\d{4}-\d{2}-\d{2}$/u);
const batch = date.replaceAll('-', '');
const tag = version.match(/^3\.0\.0-alpha\.(\d+)$/u)[1];
const stem = `docs/verification/dev16-alpha${tag}-long-comparison-${batch}`;
const execution = await json(executionFile);
assert.equal(execution.node, process.version);
assert.ok(execution.processOnly);
const files = {},
  logs = [];
async function pin(file, log = false) {
  const full = path.resolve(root, file);
  const relative = path.relative(root, full);
  assert.ok(!relative.startsWith('../'));
  const bytes = await readFile(full);
  files[relative] = hash(bytes);
  if (log) logs.push(relative + '\n' + bytes.toString('utf8'));
  return bytes;
}

const groups = [];
for (const [index, profileFile] of [enabledProfile, neverEnabledProfile].entries()) {
  const enabled = index === 0;
  const name = enabled ? 'enabled' : 'never-enabled';
  const kind = enabled ? 'network' : 'long';
  const { profile, base, prep, capture, artifact } = await verifyPreparedProfile(root, profileFile, {
    version,
    sha256,
    recordFile: 'run.json'
  });
  assert.equal(profile.date, date);
  assert.ok(profile.extended);
  assert.deepEqual(profile.groups, [enabled]);
  assert.equal(profile.warmupMs, 180000);
  assert.equal(profile.observationMs, 720000);
  assert.deepEqual(capture.budget, longProfileBudget);
  assert.equal(capture.phases.length, 1);
  assert.equal(capture.controls.length, 1);
  const phase = capture.phases[0];
  assert.equal(phase.name, name);
  assert.equal(capture.controls[0].action, 'target');
  assert.equal(capture.controls[0].enableNetwork, enabled);
  assert.ok(phase.warmup >= 10 && phase.warmupElapsedMs >= 180000 && phase.elapsedMs >= 720000);
  assert.equal(phase.samples.length, phase.cycles);
  assert.equal(phase.protocolHttp, phase.cycles * 38);
  assert.equal(phase.wsUpgrades, phase.cycles * 26);
  assert.equal(phase.acceptedFrames + phase.refusedFrames, phase.cycles * 24);
  if (enabled) assert.ok(phase.networkEvents > 0);
  else assert.equal(phase.networkEvents, 0);
  const evaluations = repeatWindows(phase.samples, phase.elapsedMs);
  assert.deepEqual(phase.evaluations, evaluations);
  const statuses = evaluations.map(({ result }) => result.status);
  const status = statuses.includes('insufficient-observation')
    ? 'unverified'
    : statuses.every(value => value === 'observed-window-plateau')
      ? 'met'
      : 'not-met';
  const analyzed = await json(profile.report + '.json');
  assert.deepEqual(analyzed.phases[0].evaluations, evaluations);
  assert.deepEqual(analyzed.dist, capture.dist);
  const verification = execFileSync(
    process.execPath,
    ['scripts/verification/heap/verify-long-profile-v3.mjs', profile.report + '.json'],
    {
      cwd: root,
      encoding: 'utf8'
    }
  );
  const csvVerification = JSON.parse(verification);
  assert.equal(csvVerification.csvRows, phase.cycles);
  logs.push(name + ' CSV verification\n' + verification.trimEnd());
  assert.equal(capture.snapshots.length, 3);
  assert.equal(analyzed.snapshots.length, 3);
  for (const [i, snapshot] of capture.snapshots.entries()) {
    const bytes = await pin(path.join(base, snapshot.name + '.heapsnapshot'));
    assert.equal(snapshot.name, name + '-' + ['start', 'middle', 'end'][i]);
    assert.equal(bytes.byteLength, snapshot.bytes);
    assert.equal(hash(bytes), snapshot.sha256);
    assert.equal(analyzed.snapshots[i].sha256, snapshot.sha256);
    if (!enabled) assert.equal(analyzed.snapshots[i].networkRecords, 0);
  }
  const network = await json(path.join(base, 'network.json'));
  assert.equal(network.totalProtocolHttp, (phase.warmup + phase.cycles) * 38);
  assert.equal(network.upgrades, (phase.warmup + phase.cycles) * 26);
  for (const field of ['activeHttp', 'activeSse', 'activeWs']) assert.equal(network[field], 0);
  const types = await json(profile.typeRecordOutput);
  assert.ok(types.completed && !types.failure);
  assert.equal(types.groups.length, 1);
  assert.equal(types.negativeCasesPerGroup, 7);
  assert.equal(types.groups[0].exitCode, 0);
  assert.equal(hash(await pin(types.fixture)), types.fixtureSha256);
  for (const [file, digest] of Object.entries(types.groups[0].productionHashes))
    assert.equal(hash(await pin(path.join(base, file))), digest);
  for (const row of execution.groups.filter(row => row.kind === kind)) await pin(row.file, true);
  assert.deepEqual(
    execution.groups.filter(row => row.kind === kind && row.exitCode === 0).map(row => row.phase),
    ['prepare', 'types', 'capture']
  );
  for (const file of [profileFile, profile.report + '.json', profile.report + '.csv', profile.typeRecordOutput])
    await pin(file);
  for (const file of ['prepare.json', 'run.json', 'network.json', 'server.stderr.txt', 'spec.json'])
    await pin(path.join(base, file));
  for (const file of Object.keys(prep.fixtures)) await pin('tests/fixtures/resources/cases/' + file);
  const { samples, ...summary } = phase;
  groups.push({
    kind,
    name,
    status,
    phase: summary,
    snapshots: analyzed.snapshots,
    totalHttp: network.totalProtocolHttp,
    totalWs: network.upgrades,
    clientModules: Object.keys(artifact.hashes).length,
    browser: capture.browser,
    source: prep.source,
    fixtures: prep.fixtures,
    generated: prep.generated,
    dist: capture.dist,
    types: profile.typeRecordOutput,
    results: profile.report + '.json',
    csvVerification,
    startedAt: capture.startedAt,
    finishedAt: capture.finishedAt
  });
}
for (const field of ['browser', 'source', 'fixtures', 'generated', 'dist'])
  assert.deepEqual(groups[0][field], groups[1][field]);
assert.ok(Date.parse(groups[0].finishedAt) <= Date.parse(groups[1].startedAt));
for (const file of [
  executionFile,
  'scripts/verification/records/heap/record-current-long-comparison-v3.mjs',
  'scripts/verification/resources/candidate-profile-evidence-v3.mjs',
  'scripts/verification/heap/run-long-profile-v3.mjs',
  'scripts/verification/heap/analyze-extended-profile-v3.mjs',
  'scripts/verification/heap/verify-long-profile-v3.mjs',
  'scripts/verification/heap/long-profile-window-v3.mjs',
  'scripts/prepare-entry-runtime-v3.mjs',
  'scripts/cdp-profile-v3.mjs',
  `docs/verification/dev16-alpha${tag}-long-budget-${batch}.md`
])
  await pin(file);
for (const file of execution.supportingFiles ?? []) await pin(file, file.endsWith('.log'));
const record = {
  version: 1,
  date,
  node: process.version,
  candidate: { version, sha256 },
  budget: longProfileBudget,
  groups,
  execution,
  files,
  scope:
    'Two serial Chrome processes with identical application inputs and production bytes. Both fixed windows use explicit garbage collection. Native Network records are measured separately from JS/backing trends.',
  unverified: [
    'Natural GC, background/suspend, overnight/multi-day pressure and process RSS',
    'Other browser and platform versions, real backend and full E/AC coverage'
  ]
};
const clean = text => text.replaceAll(root, '<AE>').replaceAll('/Users/bobliuhuan', '<HOME>');
await writeFile(path.join(root, stem + '.json'), clean(JSON.stringify(record, null, 2)) + '\n');
await writeFile(path.join(root, stem + '.txt'), clean(logs.join('\n\n')).trimEnd() + '\n');
console.log(
  JSON.stringify(
    groups.map(({ name, status, phase, snapshots }) => ({
      name,
      status,
      cycles: phase.cycles,
      networkRecords: snapshots.map(snapshot => snapshot.networkRecords)
    }))
  )
);
