import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { candidate, hash } from '../../resources/resource-matrix-candidate-v3.mjs';
import { verifyPreparedProfile } from '../../resources/candidate-profile-evidence-v3.mjs';

assert.equal(process.version, 'v22.22.2');
// Read the dated run only; fresh captures belong in a new evidence set.
const date = '2026-11-23',
  base = '.workbuddy/dev16-alpha10-matrix-20261123';
const finalDir = '.workbuddy/dev16-alpha10-matrix-reviewed-20261123/node-lifecycle';
const firstDir = '.workbuddy/dev16-alpha10-matrix-final-20261123/node-lifecycle';
const raceDir = '.workbuddy/dev16-alpha10-matrix-races-20261123';
const storageRuns = '.workbuddy/dev16-alpha10-matrix-storage';
const extraDirs = { rl36: raceDir, rl42: raceDir, 'parser-storage': storageRuns + '-final-20261123' };
const stem = 'docs/verification/dev16-alpha10-rl-matrix-20261123';
const read = f => readFile(f, 'utf8'),
  json = async f => JSON.parse(await read(f));
const designPath = 'docs/development/request-api-ae-resource-limits.examples.json';
const { cases } = await json(designPath);
const table = (await read(stem + '.md')).split('\n').filter(l => /^\| RL\d{2} /u.test(l));
assert.equal(cases.length, 44);
assert.equal(table.length, cases.length);
const rows = table.map((line, i) => {
  const [label, status, keys, observed, gap] = line
    .split('|')
    .slice(1, -1)
    .map(cell => cell.trim());
  const design = cases[i];
  assert.equal(label, design.id + ' ' + design.label);
  assert.ok(['已达标', '未达标', '未验证'].includes(status));
  assert.equal(status === '已达标', gap === '—');
  return { id: design.id, design, status, evidence: keys.split(','), observed, gap: gap === '—' ? null : gap };
});
const archiveReports = {
  control: 'dev16-alpha10-control-20261118',
  resources: 'dev16-alpha10-resources-20261122',
  owner: 'dev17-alpha10-ownership-20261119',
  hosts: 'dev16-alpha10-hosts-20261118',
  long: 'dev16-alpha10-long-comparison-20261122'
};
const evidence = {},
  files = {};
for (const [key, name] of Object.entries(archiveReports)) {
  const file = 'docs/verification/' + name + '.json',
    data = await json(file);
  assert.equal(data.candidate.sha256, candidate.sha256);
  evidence[key] = { file, sha256: hash(await readFile(file)), existing: true };
}
const parser = await json(base + '/components.json');
assert.equal(parser.sha256, candidate.sha256);
evidence.parser = parser;
const suite = await json(finalDir + '/checked.json');
assert.equal(suite.sha256, candidate.sha256);
for (const [file, digest] of Object.entries(suite.files)) assert.equal(hash(await readFile(file)), digest);
const tap = await read(finalDir + '/passed.tap'),
  failed = await read(firstDir + '/failed.tap');
assert.equal(hash(tap), suite.tapSha256);
assert.match(tap, /# tests 54\s+# suites 0\s+# pass 54\s+# fail 0/u);
assert.match(failed, /not ok \d+ - RL44 /u);
assert.match(failed, /# pass 53\s+# fail 1/u);
const failedSource = await read(firstDir + '/tests/recovery-v3-resource-matrix.test.mjs');
assert.ok(failedSource.includes("e.errorCode==='API_CONFIG_INVALID'"));
evidence.node = {
  ...suite,
  first: {
    tapSha256: hash(failed),
    testSha256: hash(failedSource),
    passed: 53,
    failed: 1,
    expectedByFixture: 'API_CONFIG_INVALID',
    correctedProviderCode: 'AUTH_PROVIDER_FAILED'
  }
};
let requests = 0,
  upgrades = 0,
  groups = 0;
for (const name of new Set(rows.flatMap(r => r.evidence))) {
  if (evidence[name]) continue;
  const dir = path.join(extraDirs[name] ?? base, name),
    result = await json(dir + '/checked.json');
  assert.deepEqual(result.candidate, candidate);
  assert.equal(result.group, name);
  const { prep, capture } = await verifyPreparedProfile(process.cwd(), dir + '/profile.json', candidate);
  assert.deepEqual(prep.profile, await json(dir + '/profile.json'));
  assert.deepEqual(capture.result, result.result);
  assert.deepEqual(capture.exceptions, []);
  for (const [file, digest] of Object.entries(result.raw))
    assert.equal(hash(await readFile(path.join(dir, file))), digest);
  const network = await json(dir + '/network.json');
  assert.equal(network.totalProtocolHttp ?? network.requests.length, result.requests);
  assert.equal(network.upgrades, result.upgrades);
  assert.deepEqual([network.activeHttp, network.activeSse, network.activeWs], [0, 0, 0]);
  evidence[name] = result;
  requests += result.requests;
  upgrades += result.upgrades;
  groups++;
}
assert.equal(groups, 17);
const storage = evidence['parser-storage'];
const priorDir = storageRuns + '-run2-20261123/parser-storage';
const prior = await json(priorDir + '/checked.json');
assert.deepEqual(prior.candidate, candidate);
assert.deepEqual(prior.result, storage.result);
for (const [file, digest] of Object.entries(prior.raw))
  assert.equal(hash(await readFile(path.join(priorDir, file))), digest);
const failedPrepare = storageRuns + '-20261123/parser-storage/prepare.log';
const diagnostic = (await read(failedPrepare)).match(/entry\.ts\(\d+,\d+\): error TS18048: 'resource\.attempted' is possibly 'undefined'\./u);
assert.ok(diagnostic);
storage.previousAttempts = {
  firstPrepare: { diagnostic: diagnostic[0], sha256: hash(await readFile(failedPrepare)) },
  firstBrowser: { raw: prior.raw, requests: prior.requests, upgrades: prior.upgrades, active: prior.active, identicalResult: true }
};
const rl33 = cases.find(c => c.id === 'RL33');
assert.equal(storage.result.shared.length, 3);
const satisfied = storage.result.shared.every(s =>
  s.peak === rl33.expected.sharedChargeBytes && s.charges.length === 2 &&
  s.charges[0] === rl33.expected.sharedChargeBytes && s.charges[1] === rl33.expected.chargeAfterLastRelease
);
assert.equal(rows.find(r => r.id === 'RL33').status, satisfied ? '已达标' : '未达标');
const followup = [evidence.rl36, evidence.rl42];
assert.equal(followup.reduce((sum, group) => sum + group.requests, 0), 14);
assert.equal(followup.reduce((sum, group) => sum + group.upgrades, 0), 4);
for (const f of [
  designPath,
  stem + '.md',
  'scripts/verification/resources/run-entry-parity-v3.mjs',
  'scripts/prepare-entry-runtime-v3.mjs',
  'scripts/verification/resources/stream-profile-server-v3.mjs',
  'scripts/verification/host/check-installed-resource-parser-v3.mjs',
  'scripts/verification/host/check-installed-resource-lifecycle-v3.mjs',
  'scripts/run-resource-matrix-v3.mjs',
  'scripts/verification/resources/resource-matrix-candidate-v3.mjs',
  'scripts/verification/records/resources/record-alpha10-resource-matrix-v3.mjs'
])
  files[f] = hash(await readFile(f));
const totals = Object.fromEntries(
  ['已达标', '未达标', '未验证'].map(s => [s, rows.filter(r => r.status === s).length])
);
const clean = s => s.replaceAll(process.cwd(), '<AE>').replace(/[ \t]+$/gmu, '');
await writeFile(
  stem + '.txt',
  clean(
    'FIRST RUN: RL44 EXPECTATION FAILED\n' +
      failed.trimEnd() +
      '\n\nFINAL RUN: CORRECTED EXPECTATION\n' +
      tap.trimEnd() +
      '\n'
  )
);
await writeFile(
  stem + '.json',
  JSON.stringify(
    { version: 3, date, candidate, node: process.version, groups, requests, upgrades, totals, rows, evidence, files },
    null,
    2
  ) + '\n'
);
console.log({ groups, requests, upgrades, totals });
