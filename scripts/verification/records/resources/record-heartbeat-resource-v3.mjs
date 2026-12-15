import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { verifyPreparedProfile } from '../../resources/candidate-profile-evidence-v3.mjs';
assert.equal(process.version, 'v22.22.2');
const root = path.resolve(import.meta.dirname, '../../../..');
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const json = async f => JSON.parse(await readFile(path.resolve(root, f), 'utf8'));
const candidate = {
  version: '3.0.0-alpha.9',
  sha256: '0f5471891c0ac7cb6e639f99d05a4366911bc6854b3e3bdad5b823479f9c905b'
};
const profile = 'tests/fixtures/resources/profiles/entry-alpha9-rl24-25-profile-v3.json';
const { base, prep, capture, artifact } = await verifyPreparedProfile(root, profile, candidate);
const r = capture.result;
assert.equal(r.cycles.length, 3);
assert.equal(r.refreshes, 0);
for (const [i, c] of r.cycles.entries()) {
  assert.equal(c.index, i);
  assert.equal(c.httpStatus, 200);
  const p = c.pressure;
  assert.equal(p.state, 'open');
  assert.ok(p.errors.length >= 3 && p.observationMs >= 150);
  for (const e of p.errors) {
    assert.equal(e.kind, 'abort');
    assert.equal(e.errorCode, 'API_WS_SEND_BUFFER_FULL');
    assert.equal(e.resource.limit, 1);
    assert.equal(e.resource.attempted, 4);
    assert.equal(e.resource.requestState, 'not-sent');
    assert.ok(!Object.hasOwn(e, 'status'));
  }
  assert.equal(p.nativeSends, 1);
  assert.equal(p.peerBytes, 1);
  assert.equal(p.tickets, 1);
  assert.equal(p.upgrades, 1);
  const positive = c.positive;
  assert.ok(positive.pongs >= 3 && positive.canary);
  assert.equal(positive.tickets, 2);
  assert.equal(positive.upgrades, 2);
  assert.equal(positive.errors.length, 1);
  assert.equal(positive.errors[0].kind, 'network');
  const positiveSends = r.native.sends.filter(x => x.phase === 'positive-' + i);
  const ids = [...new Set(positiveSends.map(x => x.id))];
  assert.equal(ids.length, 2);
  assert.ok(
    ids.every(id => positiveSends.some(x => x.id === id && x.bytes === 4)),
    'Ping absent on one real native connection'
  );
  const resource = c.resource;
  assert.ok(resource.sameError && resource.acceptedCanaryDelivered && resource.observationMs >= 200);
  assert.equal(resource.state, 'closed');
  assert.equal(resource.tickets, 1);
  assert.equal(resource.upgrades, 1);
  assert.equal(resource.error.kind, 'abort');
  assert.equal(resource.error.errorCode, 'API_STREAM_MESSAGE_TOO_LARGE');
  assert.equal(resource.error.resource.scope, 'connection');
  assert.equal(resource.error.resource.attempted, 262145);
  assert.equal(resource.nativeClose.argc, 0);
  assert.equal(resource.nativeClose.code, null);
  assert.equal(c.sse.state, 'closed');
  assert.ok(c.sse.sameError);
  assert.equal(c.sse.requests, 1);
  assert.equal(c.sse.error.errorCode, 'API_STREAM_MESSAGE_TOO_LARGE');
  assert.equal(c.sse.error.resource.resource, 'stream-parser');
  assert.equal(c.sse.error.resource.scope, 'connection');
  assert.ok(c.sse.error.resource.gapPossible);
}
assert.equal(r.native.closes.length, 9);
assert.ok(r.native.closes.every(x => x.argc === 0 && x.code === null && x.reasonBytes === 0));
assert.equal(r.peerCloses.length, 12);
assert.equal(r.peerCloses.filter(x => x.code === 4000 && x.reasonBytes === 15).length, 3);
assert.equal(r.peerCloses.filter(x => x.code === 1005 && x.reasonBytes === 0).length, 9);
assert.deepEqual(r.final, { http: 18, upgrades: 12, activeHttp: 0, activeSse: 0, activeWs: 0 });
assert.equal(capture.exceptions.length, 0);
assert.equal(capture.log.length, 0);
const network = await json(path.join(base, 'network.json'));
assert.equal(network.requests.length, 18);
assert.equal(network.upgrades, 12);
assert.equal(network.requests.filter(x => x.path === '/runtime/ticket' && x.credential === 'old').length, 12);
assert.equal(network.requests.filter(x => x.path === '/runtime/events' && x.credential === 'none').length, 3);
assert.equal(network.requests.filter(x => x.path === '/runtime/anonymous' && x.credential === 'none').length, 3);
for (const k of ['activeHttp', 'activeSse', 'activeWs']) assert.equal(network[k], 0);
assert.equal(network.peakWs, 1);
assert.equal(network.peakSse, 1);
assert.equal(network.pressure.receivedBinary, 3);
assert.equal(network.pressure.sentFrames, 3);
assert.equal(network.pressure.canaries, 6);
assert.equal(network.pressure.sseEmissions, 6);
assert.deepEqual(network.wsCloses, r.peerCloses);
const types = await json('docs/verification/dev16-alpha9-rl24-25-types-20261117.json');
assert.ok(types.completed && types.groups.length === 1);
assert.equal(types.negativeCasesPerGroup, 7);
assert.equal(types.fixtureSha256, hash(await readFile(path.join(root, types.fixture))));
for (const [file, digest] of Object.entries(types.groups[0].productionHashes))
  assert.equal(hash(await readFile(path.join(base, file))), digest);
const initial = '.workbuddy/dev16-alpha9-rl24-25-20261117';
const failedEntry = await readFile(path.join(root, initial, 'entry.ts'));
const failedLog = await readFile(path.join(root, '.workbuddy/alpha9-rl24-25-prepare-20261117.log'), 'utf8');
assert.ok(failedLog.includes('TS2345') && failedLog.includes('TS2322'));
const files = {},
  logs = [];
for (const f of [
  profile,
  'tests/fixtures/resources/cases/entry-heartbeat-resource-v3.ts.txt',
  'tests/fixtures/resources/cases/entry-native-ws-audit-v3.ts.txt',
  'tests/fixtures/resources/cases/entry-profile-support-v3.ts.txt',
  'scripts/verification/records/resources/record-heartbeat-resource-v3.mjs',
  'scripts/verification/resources/stream-profile-server-v3.mjs',
  'scripts/serve-entry-runtime-v3.mjs',
  'scripts/verification/resources/run-entry-parity-v3.mjs',
  'scripts/verification/resources/candidate-profile-evidence-v3.mjs',
  'docs/verification/dev16-alpha9-rl24-25-types-20261117.json',
  'docs/development/request-api-ae-resource-limits.examples.json',
  initial + '/entry.ts',
  'docs/verification/dev16-alpha9-rl27-20261117.json'
])
  files[f] = hash(await readFile(path.join(root, f)));
for (const kind of ['prepare', 'prepare-pass', 'capture', 'types']) {
  const f = '.workbuddy/alpha9-rl24-25-' + kind + '-20261117.log',
    bytes = await readFile(path.join(root, f));
  files[f] = hash(bytes);
  logs.push(f + '\n' + bytes.toString());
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
  firstFailure: {
    stage: 'strict typecheck before browser',
    entrySha256: hash(failedEntry),
    diagnostics: ['TS2345', 'TS2322'],
    cause:
      'Fixture heartbeat inferred string sender for binary control; refresh callback omitted tagged result. New directory retains corrected fixture; SDK/archive unchanged.'
  },
  boundary:
    'Three local rounds;1-byte send budget blocks4-byte ping without native-buffer spoofing. Original prototype send/close calls passively forwarded; factory WS, generated SSE/HTTP. Positive real network4000 uses new ticket and native connection. Resource no-reconnect measured200ms; heartbeat followup150ms. Not genuine kernel-buffer saturation/default profile/background/platform/templ/heap/no-loss/ACK proof. Seven negatives are HTTP types, not WS message schema.'
};
const clean = s => s.replaceAll(root, '<AE>').replaceAll('/Users/bobliuhuan', '<HOME>');
const stem = path.join(root, 'docs/verification/dev16-alpha9-rl24-25-20261117');
await writeFile(stem + '.json', clean(JSON.stringify(record, null, 2)) + '\n');
await writeFile(stem + '.txt', clean(logs.join('\n\n')).trimEnd() + '\n');
console.log(
  JSON.stringify({
    rounds: 3,
    localPressureErrors: r.cycles.map(x => x.pressure.errors.length),
    refreshes: 0,
    http: 18,
    upgrades: 12,
    nativeCloses: 9,
    forbiddenCloseArguments: 0,
    resourceReconnects: 0,
    positiveNetworkReconnects: 3,
    firstTypeFailurePreserved: true
  })
);
