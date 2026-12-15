import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { verifyPreparedProfile } from '../../resources/candidate-profile-evidence-v3.mjs';

assert.equal(process.versions.node, '22.22.2');
const root = path.resolve(import.meta.dirname, '../../../..');
const json = async f => JSON.parse(await readFile(path.resolve(root, f), 'utf8'));
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const candidate = {
  version: '3.0.0-alpha.9',
  sha256: '0f5471891c0ac7cb6e639f99d05a4366911bc6854b3e3bdad5b823479f9c905b'
};
const kinds = ['ws-positive', 'sse-positive', 'helper-positive', 'mixed-stream'];
const groups = {},
  files = {},
  logs = [];
async function retain(file, includeLog = false) {
  const bytes = await readFile(path.resolve(root, file));
  files[file] = hash(bytes);
  if (includeLog) logs.push(file + '\n' + bytes.toString());
}
for (const kind of kinds) {
  const profileFile = 'tests/fixtures/resources/profiles/entry-alpha9-' + kind + '-profile-v3.json';
  const verified = await verifyPreparedProfile(root, profileFile, candidate);
  const { profile, base, prep, capture } = verified;
  const expected = kind === 'helper-positive' ? 16 : kind === 'mixed-stream' ? 6 : 4;
  assert.equal(capture.captures.length, expected);
  for (const meta of capture.captures) {
    const bytes = await readFile(path.join(base, meta.name + '.heapsnapshot'));
    assert.equal(hash(bytes), meta.sha256);
    assert.equal(bytes.length, meta.bytes);
  }
  const evidence = await json(profile.analysisOutput ?? profile.recordOutput);
  if (kind !== 'mixed-stream') {
    assert.ok(evidence.exactIdsAbsent ?? evidence.releasedIdsAbsent);
    assert.equal(evidence.phases.length, expected);
    for (const key of ['activeHttp', 'activeSse', 'activeWs']) assert.equal(evidence.network[key], 0);
  } else {
    assert.equal(capture.cycles.length, 5);
    assert.equal(evidence.finalNetwork.totalProtocolHttp, 190);
    assert.equal(evidence.finalNetwork.upgrades, 130);
    for (const key of ['activeHttp', 'activeSse', 'activeWs']) assert.equal(evidence.finalNetwork[key], 0);
  }
  groups[kind] = {
    profile: profileFile,
    prepare: prep,
    capture,
    evidenceFile: profile.analysisOutput ?? profile.recordOutput,
    lifecycle:
      kind === 'mixed-stream'
        ? null
        : {
            exactIdsAbsent: evidence.exactIdsAbsent ?? evidence.releasedIdsAbsent,
            ids: evidence.ids ?? evidence.liveIds,
            counts:
              evidence.counts ??
              evidence.phases.map(p =>
                Object.fromEntries(Object.entries(p.hits).map(([role, hits]) => [role, hits.length]))
              )
          },
    finalNetwork: evidence.network ?? evidence.finalNetwork,
    clientModules: Object.keys(verified.artifact.hashes).length
  };
  await retain(profileFile);
  await retain(profile.analysisOutput ?? profile.recordOutput);
  for (const name of ['prepare', 'capture']) {
    await retain(path.relative(root, path.join(base, name + '.json')));
    await retain('.workbuddy/alpha9-' + kind + '-' + name + '-20261116.log', true);
  }
}
const heap = await json('docs/verification/dev16-alpha9-mixed-stream-heap-20261116.json');
assert.equal(heap.phases.length, 6);
for (const phase of heap.phases) {
  assert.equal(phase.networkRecords, 0);
  for (const values of Object.values(phase.hits)) assert.equal(values.length, 0);
}
const typeChecks = await json('docs/verification/dev16-alpha9-stream-helper-types-20261116.json');
assert.ok(typeChecks.completed);
assert.equal(typeChecks.negativeCasesPerGroup, 7);
assert.deepEqual(
  typeChecks.groups.map(g => g.kind),
  kinds
);
assert.equal(typeChecks.fixtureSha256, hash(await readFile(path.join(root, typeChecks.fixture))));
for (const group of typeChecks.groups) {
  assert.equal(group.exitCode, 0);
  const profile = await json(groups[group.kind].profile);
  for (const [file, digest] of Object.entries(group.productionHashes))
    assert.equal(hash(await readFile(path.join(root, profile.output, file))), digest);
}
for (const stem of ['ws', 'sse', 'helpers', 'stream', 'types', 'stream-heap'])
  await retain('.workbuddy/alpha9-flow-' + stem + '-analysis-20261116.log', true);
for (const stem of ['ws', 'sse', 'helpers', 'stream', 'stream-heap', 'types'])
  await retain('.workbuddy/alpha9-flow-' + stem + '-final-20261116.log', true);
for (const file of [
  'scripts/verification/records/resources/record-alpha9-flow-v3.mjs',
  'scripts/verification/resources/candidate-profile-evidence-v3.mjs',
  'scripts/verification/heap/heap-auth-fields-v3.mjs',
  'scripts/verification/heap/heap-stream-fields-v3.mjs',
  'scripts/verification/heap/heap-graph-v3.mjs',
  'scripts/verification/heap/analyze-positive-profile-v3.mjs',
  'scripts/verification/heap/analyze-helper-positive-profile-v3.mjs',
  'scripts/verification/heap/analyze-resource-heap-v3.mjs',
  'scripts/verification/records/resources/record-alpha8-stream-v3.mjs',
  'scripts/verification/heap/verify-retention-types-v3.mjs',
  typeChecks.fixture,
  'docs/verification/dev16-alpha9-stream-helper-types-20261116.json',
  'docs/verification/dev16-alpha9-mixed-stream-heap-20261116.json'
])
  await retain(file);
for (const stem of [
  'unit',
  'profile-audit',
  'legacy-positive',
  'legacy-positive-pass',
  'legacy-helper',
  'legacy-helper-pass',
  'legacy-resource'
])
  await retain('.workbuddy/alpha9-flow-' + stem + '-20261116.log', true);
const unit = await readFile(path.join(root, '.workbuddy/alpha9-flow-unit-20261116.log'), 'utf8');
assert.match(unit, /# tests 14\s+# suites 0\s+# pass 14\s+# fail 0/u);
const delta = heap.differences[1].typeDelta;
const selfBytes = Object.values(delta).reduce((n, x) => n + x.selfBytes, 0);
const usedSizeGrowth = groups['mixed-stream'].capture.cycles.map(
  c => c.heap.usedSize - groups['mixed-stream'].capture.before.usedSize
);
const result = {
  version: 1,
  date: '2026-11-16',
  candidate,
  node: process.version,
  groups,
  heap: {
    evidenceFile: 'docs/verification/dev16-alpha9-mixed-stream-heap-20261116.json',
    phases: heap.phases.map(p => ({
      name: p.name,
      sha256: p.sha256,
      bytes: p.bytes,
      networkRecords: p.networkRecords,
      counts: Object.fromEntries(Object.entries(p.hits).map(([k, v]) => [k, v.length]))
    })),
    differences: heap.differences.map(d => ({
      from: d.from,
      to: d.to,
      typeDelta: d.typeDelta,
      newGroups: d.newGroups.map(({ group, newCount, newSelfBytes }) => ({ group, newCount, newSelfBytes }))
    })),
    method: heap.method
  },
  typeChecks,
  files,
  checks: { snapshots: 30, heapGraphTests: 14, negativeTypes: 28, originalEvidencePreserved: true },
  failedAttempts: [
    {
      log: '.workbuddy/alpha9-flow-legacy-positive-20261116.log',
      cause: 'Command-scoped PATH did not cover second chained node; Node25 rejected before snapshot analysis.',
      resolvedBy: '.workbuddy/alpha9-flow-legacy-positive-pass-20261116.log'
    },
    {
      log: '.workbuddy/alpha9-flow-legacy-helper-20261116.log',
      cause:
        'Legacy alpha.8 analyzer selected current alpha.9 installation session; archive identity mismatch rejected before analysis.',
      resolvedBy: '.workbuddy/alpha9-flow-legacy-helper-pass-20261116.log'
    }
  ],
  observation: { usedSizeGrowth, cycle1To5SelfBytes: selfBytes, codeSelfBytes: delta.code.selfBytes },
  boundaries: [
    'Existing actual alpha.9 installed SSR host reused; four probes regenerated and built, no new installation or templ UI navigation in this round.',
    'WS uses explicit SDK connection/ticket; generated HTTP and SSE calls exercised. No OpenAPI-derived WS message model claim.',
    'Five cycles with explicit 150ms SSE stall, reconnect false and 5s recovery timeout are not all-default or long-run validation.',
    'Exact tracked IDs and calibrated roles released; heap still grows. Shallow bytes are not dominator retained size, Runtime.usedSize or RSS.',
    'In-memory fixture idempotency and native WS send acceptance do not prove backend persistence or business ACK.',
    'Minimum/stable browser and Windows matrix, natural GC/background/sleep/RSS, real backend auth/ticket/idempotency remain unverified.'
  ]
};
const clean = s =>
  s
    .replaceAll(root, '<AE>')
    .replaceAll(path.resolve(root, '../nds-web-templ'), '<TEMPL>')
    .replaceAll('/Users/bobliuhuan', '<HOME>');
const stem = path.join(root, 'docs/verification/dev16-alpha9-flow-20261116');
await writeFile(stem + '.json', clean(JSON.stringify(result, null, 2)) + '\n');
await writeFile(stem + '.txt', clean(logs.join('\n\n')).trimEnd() + '\n');
console.log(
  JSON.stringify({
    candidate,
    snapshots: 30,
    negativeTypes: 28,
    selfBytes,
    codeSelfBytes: delta.code.selfBytes,
    usedSizeGrowth
  })
);
