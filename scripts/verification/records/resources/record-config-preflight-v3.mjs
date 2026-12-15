import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { verifyPreparedProfile } from '../../resources/candidate-profile-evidence-v3.mjs';
assert.equal(process.version, 'v22.22.2');
const root = path.resolve(import.meta.dirname, '../../../..');
const hash = b => createHash('sha256').update(b).digest('hex');
const json = async f => JSON.parse(await readFile(path.resolve(root, f), 'utf8'));
const candidate = {
  version: '3.0.0-alpha.9',
  sha256: '0f5471891c0ac7cb6e639f99d05a4366911bc6854b3e3bdad5b823479f9c905b'
};
const profile = 'tests/fixtures/resources/profiles/entry-alpha9-rl11-profile-v3.json';
const { prep, base, capture, artifact } = await verifyPreparedProfile(root, profile, candidate);
const result = capture.result;
assert.equal(result.instancePaths, 33);
assert.deepEqual(result.invalidValues, [
  'zero',
  'negative',
  'fraction',
  'NaN',
  'Infinity',
  '-Infinity',
  'unsafe',
  'string'
]);
assert.equal(result.rows.length, 364);
assert.equal(new Set(result.rows.map(r => [r.group, r.path, r.input].join('/'))).size, 364);
assert.deepEqual(
  Object.fromEntries(Object.entries(Object.groupBy(result.rows, r => r.group)).map(([k, v]) => [k, v.length])),
  {
    'instance-number': 264,
    'instance-relation': 9,
    'generated-http': 8,
    'generated-sse': 40,
    'public-ws': 40,
    'generated-sse-relation': 2,
    'public-ws-relation': 1
  }
);
assert.ok(result.rows.every(r => r.code === 'API_CONFIG_INVALID' && r.kind === 'config'));
assert.deepEqual(result.preflight, { providerCalls: 0, http: 0, ws: 0, sse: 0 });
assert.deepEqual(result.positive, {
  equalMinima: true,
  retryZero: true,
  lazyClosed: 2,
  generated: { code: 500, data: { value: 'rl11-positive' }, authorized: true },
  providerCalls: 1,
  http: 1,
  ws: 0
});
assert.equal(capture.exceptions.length, 0);
const network = await json(path.join(base, 'network.json'));
assert.deepEqual(network.requests, [
  { path: '/runtime/echo', method: 'GET', batch: null, label: 'rl11-positive', credential: 'global', scenario: null }
]);
for (const key of ['activeHttp', 'activeSse', 'activeWs', 'upgrades']) assert.equal(network[key], 0);
const types = await json('docs/verification/dev16-alpha9-rl11-types-20261117.json');
assert.ok(types.completed && types.groups.length === 1);
assert.equal(types.negativeCasesPerGroup, 7);
assert.equal(types.fixtureSha256, hash(await readFile(path.join(root, types.fixture))));
for (const [file, digest] of Object.entries(types.groups[0].productionHashes))
  assert.equal(hash(await readFile(path.join(base, file))), digest);
const files = {},
  logs = [];
for (const file of [
  profile,
  'scripts/verification/records/resources/record-config-preflight-v3.mjs',
  'scripts/verification/resources/run-entry-parity-v3.mjs',
  'scripts/verification/resources/candidate-profile-evidence-v3.mjs',
  'tests/fixtures/resources/cases/entry-config-preflight-v3.ts.txt',
  'tests/fixtures/resources/cases/entry-profile-support-v3.ts.txt',
  'docs/development/request-api-ae-resource-limits.examples.json',
  'docs/verification/dev16-alpha9-rl11-types-20261117.json'
])
  files[file] = hash(await readFile(path.join(root, file)));
for (const kind of ['prepare', 'capture', 'types']) {
  const file = '.workbuddy/alpha9-rl11-' + kind + '-20261117.log',
    bytes = await readFile(path.join(root, file));
  files[file] = hash(bytes);
  logs.push(file + '\n' + bytes.toString());
}
const record = {
  version: 1,
  date: '2026-11-17',
  candidate,
  clientHashes: artifact.hashes,
  prepare: prep,
  capture,
  network,
  types,
  files,
  boundary:
    'RL11 fixed matrix: 33 instance capacity paths x8, 9 instance relations,8 generated HTTP timeout,40 generated SSE limits,40 public WS limits,3 handle relations. Public WS not generated message DTO. Minimum/equal limits and retryZero controls. Does not cover every auth/retry/heartbeat field, runtime JS shape, platform or heap.'
};
const clean = s => s.replaceAll(root, '<AE>').replaceAll('/Users/bobliuhuan', '<HOME>');
const stem = path.join(root, 'docs/verification/dev16-alpha9-rl11-20261117');
await writeFile(stem + '.json', clean(JSON.stringify(record, null, 2)) + '\n');
await writeFile(stem + '.txt', clean(logs.join('\n\n')).trimEnd() + '\n');
console.log(
  JSON.stringify({
    cases: result.rows.length,
    preflight: result.preflight,
    positiveHttp: 1,
    clientModules: Object.keys(artifact.hashes).length,
    typeNegatives: 7
  })
);
