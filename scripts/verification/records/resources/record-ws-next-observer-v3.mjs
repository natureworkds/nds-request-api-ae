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
const profileFile = 'tests/fixtures/resources/profiles/entry-alpha9-ws-next-profile-v3.json';
const { prep, base, capture, artifact } = await verifyPreparedProfile(root, profileFile, candidate);
assert.deepEqual(capture.result, {
  preSubscriptionFrames: 3,
  preWaitMs: 80,
  firstSubscribedValue: 'echo',
  observerEntered: ['echo', 'after-pressure'],
  hostCompletedBeforeClose: 0,
  hostCompletedAfterRelease: 2,
  asyncDoesNotBlockDeliveryOrClose: true,
  extraNextRejected: 100,
  originalSettled: 1,
  rejectedRegistrations: 2,
  registrationReused: true,
  returnedTwiceSafe: true,
  pendingClosed: 2,
  closedConnectRejected: true
});
assert.equal(capture.exceptions.length, 0);
const network = await json(path.join(base, 'network.json'));
assert.equal(network.requests.length, 2);
assert.ok(network.requests.every(r => r.method === 'POST' && r.path === '/runtime/ticket' && r.credential === 'none'));
assert.equal(network.upgrades, 2);
assert.equal(network.peakWs, 1);
assert.equal(network.pressure.sentFrames, 3);
assert.equal(network.pressure.receivedBytes, 39);
assert.equal(network.pressure.canaries, 1);
for (const key of ['activeHttp', 'activeSse', 'activeWs']) assert.equal(network[key], 0);
const types = await json('docs/verification/dev16-alpha9-ws-next-types-20261117.json');
assert.ok(types.completed && types.groups.length === 1);
assert.equal(types.negativeCasesPerGroup, 7);
assert.equal(types.fixtureSha256, hash(await readFile(path.join(root, types.fixture))));
for (const [file, digest] of Object.entries(types.groups[0].productionHashes))
  assert.equal(hash(await readFile(path.join(base, file))), digest);
const failedBase = path.join(root, '.workbuddy/dev16-alpha9-ws-next-20261117-auth-failed');
const failedCapture = await json(path.join(failedBase, 'capture.json')),
  failedNetwork = await json(path.join(failedBase, 'network.json'));
assert.ok(!failedCapture.completed && failedCapture.stopped);
assert.equal(failedNetwork.requests.length, 0);
assert.equal(failedNetwork.upgrades, 0);
const files = {},
  logs = [];
for (const file of [
  profileFile,
  'scripts/verification/records/resources/record-ws-next-observer-v3.mjs',
  'scripts/verification/resources/run-entry-parity-v3.mjs',
  'scripts/verification/resources/stream-profile-server-v3.mjs',
  'scripts/verification/resources/candidate-profile-evidence-v3.mjs',
  'ae/src/client/streams/observers.ts',
  'tests/fixtures/resources/cases/entry-ws-next-observer-v3.ts.txt',
  'tests/fixtures/resources/cases/entry-profile-support-v3.ts.txt',
  'docs/verification/dev16-alpha9-ws-next-types-20261117.json'
])
  files[file] = hash(await readFile(path.join(root, file)));
for (const suffix of ['prepare', 'capture', 'types', 'prepare-pass', 'capture-pass', 'types-pass']) {
  const file = '.workbuddy/alpha9-ws-next-' + suffix + '-20261117.log',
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
  failedTrial: {
    capture: failedCapture,
    network: failedNetwork,
    prepare: await json(path.join(failedBase, 'prepare.json')),
    cause:
      'Anonymous local fixture omitted origin auth:none; ticket auth rejected before I/O; original directory retained.'
  },
  boundary:
    'Public SDK WS factory, not OpenAPI-generated WS message DTO. Fixed RL19/RL21 small registration quota and80ms pre-subscription window. Pending host callbacks do not serialize delivery or block close; source Observers.notify has no SDK promise collection, but this is not heap-retention/no-leak proof. Seven negatives are shared HTTP types.'
};
const clean = s => s.replaceAll(root, '<AE>').replaceAll('/Users/bobliuhuan', '<HOME>');
const stem = path.join(root, 'docs/verification/dev16-alpha9-ws-next-20261117');
await writeFile(stem + '.json', clean(JSON.stringify(record, null, 2)) + '\n');
await writeFile(stem + '.txt', clean(logs.join('\n\n')).trimEnd() + '\n');
console.log(
  JSON.stringify({
    rl19: 'WS fixed sample passed',
    rl21: 'fixed sample passed',
    http: 2,
    ws: 2,
    extraRejected: 100,
    hostCallbacks: 2,
    failedBeforeIoPreserved: true
  })
);
