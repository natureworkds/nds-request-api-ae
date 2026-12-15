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
const profileFile = 'tests/fixtures/resources/profiles/entry-alpha9-rl19-profile-v3.json';
const { prep, base, capture, artifact } = await verifyPreparedProfile(root, profileFile, candidate);
assert.deepEqual(capture.result, {
  pendingOriginal: 1,
  extraNextRejected: 100,
  configErrors: 100,
  originalSettlements: 1,
  peerContinued: true,
  registrationLimit: 2,
  rejectedRegistrations: 2,
  returnedTwiceSafe: true,
  registrationReused: true,
  closeFinishedPending: 2,
  lateIteratorDone: true,
  closedConnectRejected: true
});
assert.equal(capture.exceptions.length, 0);
const network = await json(path.join(base, 'network.json'));
assert.equal(network.requests.length, 1);
assert.equal(network.requests[0].method, 'GET');
assert.equal(network.requests[0].path, '/runtime/events');
assert.equal(network.requests[0].scenario, 'rl19');
assert.equal(network.requests[0].credential, 'none');
assert.equal(network.peakSse, 1);
assert.equal(network.upgrades, 0);
assert.equal(network.pressure.sseEmissions, 2);
for (const key of ['activeHttp', 'activeSse', 'activeWs']) assert.equal(network[key], 0);
const types = await json('docs/verification/dev16-alpha9-rl19-types-20261117.json');
assert.ok(types.completed && types.groups.length === 1);
assert.equal(types.negativeCasesPerGroup, 7);
assert.equal(types.fixtureSha256, hash(await readFile(path.join(root, types.fixture))));
for (const [file, digest] of Object.entries(types.groups[0].productionHashes))
  assert.equal(hash(await readFile(path.join(base, file))), digest);
const files = {},
  logs = [];
for (const file of [
  profileFile,
  'scripts/verification/records/resources/record-sse-next-v3.mjs',
  'scripts/verification/resources/run-entry-parity-v3.mjs',
  'scripts/serve-entry-runtime-v3.mjs',
  'scripts/verification/resources/stream-profile-server-v3.mjs',
  'scripts/verification/resources/candidate-profile-evidence-v3.mjs',
  'tests/fixtures/resources/cases/entry-sse-next-v3.ts.txt',
  'tests/fixtures/resources/cases/entry-profile-support-v3.ts.txt',
  'docs/verification/dev16-alpha9-rl19-types-20261117.json'
])
  files[file] = hash(await readFile(path.join(root, file)));
for (const kind of ['prepare', 'capture', 'types']) {
  const file = '.workbuddy/alpha9-rl19-' + kind + '-20261117.log',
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
    'Actual generated SSE fixed RL19 one pending plus100 extra next calls; small registration limit2. No WebSocket iterator, arbitrary scheduling/registration race, heap or default-profile calibration claim. Seven negatives are shared HTTP type checks.'
};
const clean = s => s.replaceAll(root, '<AE>').replaceAll('/Users/bobliuhuan', '<HOME>');
const stem = path.join(root, 'docs/verification/dev16-alpha9-rl19-20261117');
await writeFile(stem + '.json', clean(JSON.stringify(record, null, 2)) + '\n');
await writeFile(stem + '.txt', clean(logs.join('\n\n')).trimEnd() + '\n');
console.log(
  JSON.stringify({
    rl19: 'SSE fixed sample passed',
    http: 1,
    emissions: 2,
    extraRejected: 100,
    originalSettled: 1,
    pendingClosed: 2
  })
);
