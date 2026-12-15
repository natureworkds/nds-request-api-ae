import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { auditTarball } from '../../../distribution/audit.mjs';
import { candidateLate } from '../../resources/candidate-late-evidence-v3.mjs';
assert.equal(process.versions.node, '22.22.2');
const root = path.resolve(import.meta.dirname, '../../../..'),
  templ = path.resolve(root, '../nds-web-templ');
const json = async f => JSON.parse(await readFile(path.resolve(root, f), 'utf8'));
const hash = b => createHash('sha256').update(b).digest('hex');
const version = '3.0.0-alpha.9',
  sha256 = '0f5471891c0ac7cb6e639f99d05a4366911bc6854b3e3bdad5b823479f9c905b';
const artifact = await auditTarball(
  path.join(
    root,
    '.workbuddy/platform-alpha9-installed-20261116/artifacts/quasar-app-extension-nds-request-api-3.0.0-alpha.9.tgz'
  )
);
assert.equal(artifact.version, version);
assert.equal(artifact.sha256, sha256);
const results = {};
for (const kind of ['late', 'templ-late', 'auth', 'total', 'stream-budget', 'resource-heap']) {
  const profileFile = 'tests/fixtures/resources/profiles/entry-alpha9-' + kind + '-profile-v3.json';
  const profile = await json(profileFile),
    base = path.join(root, profile.output),
    prep = await json(path.join(base, 'prepare.json'));
  const capture = await json(path.join(base, 'capture.json'));
  assert.equal(prep.sha256, sha256);
  assert.equal(prep.candidate.version, version);
  assert.equal(prep.node, 'v22.22.2');
  assert.ok(capture.completed && capture.stopped);
  assert.equal(hash(await readFile(path.join(base, 'spec.json'))), prep.source);
  for (const [id, digest] of Object.entries(prep.generated))
    assert.equal(hash(await readFile(path.join(base, 'src/api', id, id + '.ts'))), digest);
  assert.ok(prep.logs.every(l => l.exitCode === 0));
  const expected = artifact.files
    .filter(file => /^package\/dist\/client\/.*\.js$/u.test(file))
    .map(file => file.slice('package/'.length))
    .sort();
  assert.ok(expected.length > 0);
  assert.deepEqual(Object.keys(prep.candidate.criticalHashes).sort(), expected);
  const archive = await auditTarball(artifact.file, Object.keys(prep.candidate.criticalHashes));
  assert.deepEqual(archive.hashes, prep.candidate.criticalHashes);
  for (const [file, digest] of Object.entries(archive.hashes))
    assert.equal(hash(await readFile(path.join(prep.candidate.installed, file))), digest);
  if (kind === 'late' || kind === 'templ-late') {
    results[kind] = await candidateLate(profileFile, { root, version, sha256, criticalHashes: archive.hashes });
  } else results[kind] = { profile, prepare: prep, capture };
}
const auth = await json('docs/verification/dev16-alpha9-auth-heap-20261116.json');
const resources = await json('docs/verification/dev16-alpha9-resources-20261116.json');
const streamBudget = await json('docs/verification/dev16-alpha9-stream-budget-20261116.json');
const resourceHeap = await json('docs/verification/dev16-alpha9-resource-heap-analysis-20261116.json');
const resourceHeapCapture = await json('docs/verification/dev16-alpha9-resource-heap-20261116.json');
assert.equal(resourceHeapCapture.candidate.version, version);
assert.equal(resourceHeapCapture.capture.captures.length, 4);
assert.equal(streamBudget.candidate.version, version);
assert.equal(streamBudget.candidate.sha256, sha256);
assert.equal(streamBudget.capture.cycles.length, 3);
assert.equal(resourceHeap.phases.length, 4);
for (const phase of resourceHeap.phases) {
  assert.equal(phase.networkRecords, 0);
  for (const hits of Object.values(phase.hits)) assert.equal(hits.length, 0);
}
assert.equal(auth.sha256, sha256);
assert.ok(auth.exactIdsAbsent);
assert.equal(auth.phases.length, 10);
assert.equal(resources.candidate.version, version);
assert.equal(resources.capture.cycles.length, 3);
const typeChecks = await json('docs/verification/dev16-alpha9-retention-types-20261116.json');
assert.ok(typeChecks.completed);
assert.equal(typeChecks.groups.length, 6);
assert.equal(typeChecks.fixtureSha256, hash(await readFile(path.join(root, typeChecks.fixture))));
for (const group of typeChecks.groups) {
  assert.equal(group.exitCode, 0);
  const profile = await json('tests/fixtures/resources/profiles/entry-alpha9-' + group.kind + '-profile-v3.json');
  for (const [file, digest] of Object.entries(group.productionHashes))
    assert.equal(hash(await readFile(path.join(root, profile.output, file))), digest);
}
const files = {},
  logs = [];
for (const kind of ['late', 'templ-late', 'auth', 'total', 'stream-budget', 'resource-heap']) {
  const prep = await json(path.join(root, '.workbuddy/dev16-alpha9-' + kind + '-20261116/prepare.json'));
  for (const [fixture, digest] of Object.entries(prep.fixtures))
    assert.equal(hash(await readFile(path.join(root, 'tests/fixtures/resources/cases', fixture))), digest);
  for (const stem of ['prepare', 'capture']) {
    const file = path.join(root, '.workbuddy/alpha9-' + kind + '-' + stem + '-20261116.log');
    // All capture stages share one sequential invocation; absent logs mean the stage did not execute.
    const bytes = await readFile(file);
    files[path.relative(root, file)] = hash(bytes);
    logs.push(file + '\n' + bytes.toString());
  }
}
for (const file of [
  'alpha9-auth-analysis-20261116.log',
  'alpha9-total-analysis-20261116.log',
  'alpha9-retention-analysis-20261116.log',
  'alpha9-stream-budget-analysis-20261116.log',
  'alpha9-resource-heap-analysis-20261116.log',
  'alpha9-resource-heap-roots-20261116.log',
  'alpha9-heap-unit-20261116.log',
  'alpha9-retention-types-20261116.log',
  'alpha9-heap-legacy-auth-regression-20261116.log',
  'alpha9-heap-legacy-late-regression-20261116.log'
]) {
  const p = path.join(root, '.workbuddy', file),
    b = await readFile(p);
  files['.workbuddy/' + file] = hash(b);
  logs.push(file + '\n' + b.toString());
}
for (const file of [
  'scripts/verification/records/heap/record-alpha9-retention-v3.mjs',
  'scripts/verification/heap/verify-retention-types-v3.mjs',
  'tests/fixtures/resources/cases/entry-retention-types-v3.ts.txt',
  'scripts/verification/resources/candidate-late-evidence-v3.mjs',
  'scripts/verification/heap/heap-graph-v3.mjs',
  'scripts/verification/heap/heap-auth-fields-v3.mjs',
  'scripts/verification/heap/analyze-resource-heap-v3.mjs',
  'scripts/prepare-entry-runtime-v3.mjs',
  'scripts/verification/heap/analyze-auth-positive-profile-v3.mjs',
  'scripts/verification/records/resources/record-alpha8-total-v3.mjs'
])
  files[file] = hash(await readFile(path.join(root, file)));
const unit = await readFile(path.join(root, '.workbuddy/alpha9-heap-unit-20261116.log'), 'utf8');
assert.match(unit, /# tests 14\s+# suites 0\s+# pass 14\s+# fail 0/u);
const result = {
  version: 1,
  date: '2026-11-16',
  candidate: { version, sha256, clientModules: Object.keys(results.auth.prepare.candidate.criticalHashes).length },
  late: results.late,
  templLate: results['templ-late'],
  auth,
  resources,
  streamBudget,
  resourceHeap,
  resourceHeapCapture,
  typeChecks,
  files,
  checks: { heapGraphTests: 14, legacySnapshotsReadOnly: true },
  pending: [
    'Full alpha.9 SSE/WS mixed-resource/helper-context heap and send-buffer calibration',
    'long/natural-GC/background/sleep/RSS and minimum/stable browser/Windows matrix',
    'real backend auth/ticket/persistent idempotency; no new actual templ UI or SSR navigation in this isolated production probe run'
  ]
};
const clean = s => s.replaceAll(root, '<AE>').replaceAll(templ, '<TEMPL>').replaceAll('/Users/bobliuhuan', '<HOME>');
const stem = path.join(root, 'docs/verification/dev16-alpha9-retention-20261116');
await writeFile(stem + '.json', clean(JSON.stringify(result, null, 2)) + '\n');
await writeFile(stem + '.txt', clean(logs.join('\n\n')).trimEnd() + '\n');
console.log(
  JSON.stringify({
    version,
    lateGroups: 2,
    snapshots: 34,
    resourceCycles: 3,
    streamBudgetCycles: 3,
    latePolicyBodies: 0,
    lateDeliveries: 0,
    authExactIdsAbsent: true
  })
);
