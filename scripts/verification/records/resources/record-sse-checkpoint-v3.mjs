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
const profileFile = 'tests/fixtures/resources/profiles/entry-alpha9-rl29-profile-v3.json';
const { prep, base, capture, artifact } = await verifyPreparedProfile(root, profileFile, candidate);
assert.deepEqual(capture.result, {
  initialCheckpoint: '90',
  latestDeliveredBeforeFailure: '100',
  checkpointAtFailure: '90',
  resumeFrom: '90',
  checkpointAfterApply: '100',
  delivered: ['90', '100', '91', '100'],
  applied: ['90', '91', '100'],
  resourceError: 'API_STREAM_MESSAGE_TOO_LARGE',
  gapPossible: true,
  resourceClosed: true,
  noAutoRequestsObservedMs: 120,
  closedConnectRejected: true
});
assert.equal(capture.exceptions.length, 0);
const network = await json(path.join(base, 'network.json'));
assert.equal(network.requests.length, 2);
assert.ok(network.requests.every(r => r.method === 'GET' && r.path === '/runtime/events' && r.credential === 'none'));
assert.deepEqual(
  network.requests.map(r => [r.scenario, r.lastEventId]),
  [
    ['rl29-initial', null],
    ['rl29-recovered', '90']
  ]
);
assert.equal(network.peakSse, 1);
assert.equal(network.upgrades, 0);
assert.equal(network.pressure.sseEmissions, 4);
for (const key of ['activeHttp', 'activeSse', 'activeWs']) assert.equal(network[key], 0);
const types = await json('docs/verification/dev16-alpha9-rl29-types-20261117.json');
assert.ok(types.completed && types.groups.length === 1);
assert.equal(types.negativeCasesPerGroup, 7);
assert.equal(types.fixtureSha256, hash(await readFile(path.join(root, types.fixture))));
for (const [file, digest] of Object.entries(types.groups[0].productionHashes))
  assert.equal(hash(await readFile(path.join(base, file))), digest);
const files = {},
  logs = [];
for (const file of [
  profileFile,
  'scripts/verification/records/resources/record-sse-checkpoint-v3.mjs',
  'scripts/verification/resources/run-entry-parity-v3.mjs',
  'scripts/serve-entry-runtime-v3.mjs',
  'scripts/verification/resources/stream-profile-server-v3.mjs',
  'scripts/verification/resources/candidate-profile-evidence-v3.mjs',
  'tests/fixtures/resources/cases/entry-sse-checkpoint-v3.ts.txt',
  'tests/fixtures/resources/cases/entry-profile-support-v3.ts.txt',
  'docs/verification/dev16-alpha9-rl29-types-20261117.json'
])
  files[file] = hash(await readFile(path.join(root, file)));
for (const kind of ['prepare', 'capture', 'types']) {
  const file = '.workbuddy/alpha9-rl29-' + kind + '-20261117.log',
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
    'Actual generated SSE fixed RL29 scenario. Observed delivered ID proves parsing, not a public cursor getter. Host checkpoint/apply is an in-memory fixture; no persistent checkpoint/exactly-once/zero-loss or real replay backend claim. Resource cutoff uses explicit64-byte limits, not default calibration. Seven negatives are shared HTTP type checks.'
};
const clean = s => s.replaceAll(root, '<AE>').replaceAll('/Users/bobliuhuan', '<HOME>');
const stem = path.join(root, 'docs/verification/dev16-alpha9-rl29-20261117');
await writeFile(stem + '.json', clean(JSON.stringify(record, null, 2)) + '\n');
await writeFile(stem + '.txt', clean(logs.join('\n\n')).trimEnd() + '\n');
console.log(
  JSON.stringify({
    rl29: 'fixed sample passed',
    http: 2,
    emissions: 4,
    checkpoint: '90',
    wireLastEventId: '90',
    delivered100Twice: true
  })
);
