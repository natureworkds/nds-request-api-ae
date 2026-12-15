import assert from 'node:assert/strict';
import { readFile, writeFile, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { verifyPreparedProfile } from '../../resources/candidate-profile-evidence-v3.mjs';
import { assertCoreCycle, assertStreamCycle } from '../../resources/resource-cycle-evidence-v3.mjs';

assert.equal(process.version, 'v22.22.2');
const root = path.resolve(import.meta.dirname, '../../../..');
const hash = b => createHash('sha256').update(b).digest('hex');
const json = async f => JSON.parse(await readFile(path.resolve(root, f), 'utf8'));
const profiles = process.argv.slice(2);
assert.equal(profiles.length, 2, 'Provide the core and stream profiles in that order');
const first = await json(profiles[0]);
const candidate = { version: first.candidate.version, sha256: first.candidate.sha256 };
const date = first.date,
  tag = candidate.version.split('.').at(-1);
assert.match(date, /^\d{4}-\d{2}-\d{2}$/u);
const files = {},
  logs = [],
  groups = [];
async function pin(f, log = false) {
  const bytes = await readFile(path.resolve(root, f));
  files[path.relative(root, path.resolve(root, f))] = hash(bytes);
  if (log) logs.push(f + '\n' + bytes);
  return bytes;
}
async function walk(dir) {
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const f = path.join(dir, e.name);
    if (e.isDirectory()) await walk(f);
    else await pin(f);
  }
}
for (const [index, profileFile] of profiles.entries()) {
  const verified = await verifyPreparedProfile(root, profileFile, candidate);
  const { profile, base, prep, capture, artifact } = verified;
  assert.equal(profile.date, date);
  assert.equal(capture.date, date);
  assert.equal(capture.cycles.length, 3);
  assert.equal(capture.captures.length, 4);
  assert.deepEqual(capture.exceptions, []);
  assert.ok(!capture.failure);
  const check = index ? assertStreamCycle : assertCoreCycle;
  capture.cycles.forEach(check);
  const network = await json(path.join(base, 'network.json'));
  assert.equal(network.requests.length, 0);
  assert.equal(
    network.totalProtocolHttp,
    capture.cycles.reduce((sum, c) => sum + c.network.requests.length, 0)
  );
  assert.equal(network.activeHttp + network.activeSse + network.activeWs, 0);
  const types = await json(profile.typeRecordOutput);
  assert.ok(types.completed && !types.failure);
  assert.equal(types.groups.length, 1);
  assert.equal(types.negativeCasesPerGroup, 7);
  assert.equal(types.groups[0].exitCode, 0);
  for (const [f, h] of Object.entries(types.groups[0].productionHashes))
    assert.equal(hash(await readFile(path.join(base, f))), h);
  const analysis = await json(profile.heapAnalysisOutput);
  assert.equal(analysis.phases.length, 4);
  for (const p of analysis.phases) {
    const raw = await pin(path.join(base, p.name + '.heapsnapshot'));
    assert.equal(hash(raw), p.sha256);
    assert.equal(raw.length, p.bytes);
  }
  for (const f of [
    profileFile,
    profile.typeRecordOutput,
    profile.heapAnalysisOutput,
    path.join(base, 'prepare.json'),
    path.join(base, 'capture.json'),
    path.join(base, 'network.json'),
    path.join(base, 'server.stderr.txt'),
    path.join(base, 'spec.json'),
    path.join(base, 'nds-api.config.json'),
    path.join(base, 'retention-types.ts'),
    path.join(base, 'tsconfig.retention-types.json')
  ])
    await pin(f);
  for (const f of Object.values(profile.fixtures)) await pin('tests/fixtures/resources/cases/' + f);
  await walk(path.join(base, 'src/api'));
  await walk(path.join(base, 'dist'));
  const kind = index ? 'stream-budget' : 'resource-heap';
  for (const phase of ['prepare', 'types', 'browser'])
    await pin(`.workbuddy/alpha${tag}-${kind}-${phase}-clean-${date.replaceAll('-', '')}.log`, true);
  await pin(`.workbuddy/alpha${tag}-${kind}-analysis-${date.replaceAll('-', '')}.log`, true);
  groups.push({
    kind,
    profileFile,
    prepare: prep,
    capture,
    network,
    types,
    analysis,
    heapDelta: capture.cycles.map(c => c.heap.usedSize - capture.before.usedSize),
    protocolHttp: network.totalProtocolHttp,
    protocolWs: network.upgrades,
    auditedClientModules: Object.keys(artifact.hashes).length
  });
}
assert.deepEqual(groups[0].capture.browser, groups[1].capture.browser);
const envRecord = await json('.workbuddy/alpha10-resource-process-env-20261122.json');
assert.ok(
  envRecord.childProcessOnly && envRecord.onlyAppSitesRemoteCredentialAndHttpConfig && !envRecord.valuesRecorded
);
const ports = await json('.workbuddy/alpha10-resource-ports-20261122.json');
assert.ok(ports.availableAfterOwnedShutdown);
for (const f of [
  'scripts/verification/resources/run-alpha8-total-v3.mjs',
  'scripts/prepare-entry-runtime-v3.mjs',
  'scripts/verification/heap/verify-retention-types-v3.mjs',
  'scripts/verification/heap/analyze-resource-heap-v3.mjs',
  'scripts/verification/resources/resource-cycle-evidence-v3.mjs',
  'scripts/verification/records/resources/record-current-resources-v3.mjs',
  'scripts/verification/resources/candidate-profile-evidence-v3.mjs',
  'scripts/cdp-profile-v3.mjs',
  'scripts/verification/heap/heap-graph-v3.mjs',
  'scripts/verification/heap/heap-auth-fields-v3.mjs',
  'scripts/verification/heap/heap-stream-fields-v3.mjs',
  'scripts/serve-entry-runtime-v3.mjs',
  'scripts/verification/resources/stream-profile-server-v3.mjs',
  'tests/fixtures/resources/cases/entry-retention-types-v3.ts.txt',
  '.workbuddy/alpha10-resource-host-20261122.json',
  '.workbuddy/alpha10-resource-process-env-20261122.json',
  '.workbuddy/alpha10-resource-ports-20261122.json',
  '.workbuddy/alpha10-resources-governance-20261122.log',
  '.workbuddy/alpha10-resource-heap-prepare-20261122.log'
])
  await pin(f, f.endsWith('.log'));
const failed = '.workbuddy/dev16-alpha10-resource-heap-20261122-first-git-env';
await walk(path.join(failed, '.nds-api'));
await pin(path.join(failed, 'spec.json'));
for (const f of [
  'docs/verification/dev17-alpha10-ownership-20261119.json',
  'docs/verification/dev16-alpha9-retention-20261116.json'
]) {
  const bytes = await pin(f);
  assert.equal(
    hash(bytes),
    hash(execFileSync('git', ['show', 'a50bbd0:' + f], { cwd: root, maxBuffer: 8 * 1024 * 1024 }))
  );
}
assert.equal(execFileSync('git', ['diff', 'a50bbd0', '--name-only', '--', 'ae/'], { cwd: root, encoding: 'utf8' }), '');
const record = {
  version: 1,
  date,
  candidate,
  sourceVerificationBase: 'a50bbd0',
  node: process.version,
  groups,
  environmentIsolation: envRecord,
  ports,
  files,
  boundary:
    'Same existing alpha.10 installation in a spaced SSR host; two newly generated/typechecked production probes, not new install/SSR/templ UI runs. Core 512/8/64 and receive32MiB/default30s fixed cases; consumer64MiB/256 explicitly isolated. Four post-GC snapshots per group and shallow-byte/representative-path analysis do not establish long-term plateau, retained size, process RSS or universal no-leak. No new SDK/tarball, CI/push/publication.'
};
const clean = s => s.replaceAll(root, '<AE>').replaceAll('/Users/bobliuhuan', '<HOME>');
const stem = `docs/verification/dev16-alpha${tag}-resources-${date.replaceAll('-', '')}`;
await writeFile(stem + '.json', clean(JSON.stringify(record, null, 2)) + '\n');
await writeFile(stem + '.txt', clean(logs.join('\n\n')).trimEnd() + '\n');
console.log(
  JSON.stringify({
    groups: groups.length,
    cyclesEach: 3,
    snapshots: 8,
    typeNegativeCasesEach: 7,
    http: groups.reduce((s, g) => s + g.protocolHttp, 0),
    ws: groups.reduce((s, g) => s + g.protocolWs, 0),
    heapDelta: groups.map(g => ({ kind: g.kind, bytes: g.heapDelta })),
    pinnedFiles: Object.keys(files).length
  })
);
