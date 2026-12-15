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
const profileFile = 'tests/fixtures/resources/profiles/entry-alpha9-rl35-profile-v3.json';
const { prep, base, capture, artifact } = await verifyPreparedProfile(root, profileFile, candidate);
assert.deepEqual(capture.result, {
  healthyAfterWarmup: 4,
  slowErrors: 1,
  sameError: true,
  mainStayedOpen: true,
  peerContinued: true,
  consumerReused: true,
  connectionReused: true,
  scope: 'consumer',
  gapPossible: true
});
assert.equal(capture.exceptions.length, 0);
const network = await json(path.join(base, 'network.json'));
assert.equal(network.requests.length, 3);
assert.ok(network.requests.every(r => r.method === 'GET' && r.path === '/runtime/events' && r.credential === 'none'));
assert.deepEqual(
  network.requests
    .slice(0, 2)
    .map(r => r.scenario)
    .sort(),
  ['rl35-main', 'rl35-peer']
);
assert.equal(network.requests[2].scenario, 'rl35-reuse');
assert.equal(network.peakSse, 2);
assert.equal(network.upgrades, 0);
assert.equal(network.pressure.sseEmissions, 8);
for (const key of ['activeHttp', 'activeSse', 'activeWs']) assert.equal(network[key], 0);
const types = await json('docs/verification/dev16-alpha9-rl35-types-20261117.json');
assert.ok(types.completed && types.groups.length === 1);
assert.equal(types.negativeCasesPerGroup, 7);
assert.equal(types.fixtureSha256, hash(await readFile(path.join(root, types.fixture))));
for (const [file, digest] of Object.entries(types.groups[0].productionHashes))
  assert.equal(hash(await readFile(path.join(base, file))), digest);
const files = {},
  logs = [];
for (const file of [
  profileFile,
  'scripts/verification/records/resources/record-sse-isolation-v3.mjs',
  'scripts/verification/resources/run-entry-parity-v3.mjs',
  'scripts/verification/resources/stream-profile-server-v3.mjs',
  'scripts/verification/resources/candidate-profile-evidence-v3.mjs',
  'tests/fixtures/resources/cases/entry-sse-isolation-v3.ts.txt',
  'tests/fixtures/resources/cases/entry-profile-support-v3.ts.txt',
  'docs/verification/dev16-alpha9-rl35-types-20261117.json'
])
  files[file] = hash(await readFile(path.join(root, file)));
for (const kind of ['prepare', 'capture', 'types', 'record']) {
  const file = '.workbuddy/alpha9-rl35-' + kind + '-20261117.log',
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
  limits: {
    connections: 2,
    consumers: 5,
    perConnection: 3,
    messages: 2,
    messageBytes: 256,
    bufferedBytes: 1024,
    lineBytes: 256,
    stallMs: 30000
  },
  boundary:
    'Actual generated SSE/Chrome fixed RL35 sample with explicit small limits. No default large-capacity, byte-counter/heap, reconnection, lossless checkpoint or platform-completion claim. Shared HTTP type fixture seven negatives are not SSE schema negatives.'
};
const clean = s => s.replaceAll(root, '<AE>').replaceAll('/Users/bobliuhuan', '<HOME>');
const stem = path.join(root, 'docs/verification/dev16-alpha9-rl35-20261117');
await writeFile(stem + '.json', clean(JSON.stringify(record, null, 2)) + '\n');
await writeFile(stem + '.txt', clean(logs.join('\n\n')).trimEnd() + '\n');
console.log(
  JSON.stringify({ rl35: 'fixed sample passed', http: 3, emissions: 8, peakSse: 2, slowErrors: 1, types: 7 })
);
