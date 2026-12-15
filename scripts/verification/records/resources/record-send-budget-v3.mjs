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
const profile = 'tests/fixtures/resources/profiles/entry-alpha9-rl22-23-34-profile-v3.json';
const { base, prep, capture, artifact } = await verifyPreparedProfile(root, profile, candidate);
const r = capture.result;
assert.equal(r.cycles.length, 3);
for (const [i, c] of r.cycles.entries()) {
  assert.equal(c.index, i);
  assert.equal(c.httpStatus, 200);
  const m = c.metered,
    p = c.pressured;
  assert.equal(m.backingBytes, 4096);
  assert.equal(m.rejected.length, 6);
  assert.deepEqual(
    m.rejected.map(x => [x.name, x.bytes]),
    [
      ['utf8', 66],
      ['u8-subrange', 65],
      ['data-view', 65],
      ['u16-subrange', 66],
      ['blob', 66],
      ['array-buffer', 65]
    ]
  );
  for (const row of m.rejected) {
    assert.equal(row.error.errorCode, 'API_STREAM_MESSAGE_TOO_LARGE');
    assert.equal(row.error.resource.limit, 64);
    assert.equal(row.error.resource.attempted, row.bytes);
    assert.equal(row.error.resource.requestState, 'not-sent');
  }
  assert.deepEqual(
    m.accepted.map(x => [x.bytes, x.binary]),
    [
      [64, false],
      [32, true],
      [64, true],
      [64, true],
      [64, true],
      [64, true]
    ]
  );
  assert.equal(m.nativeRejectCalls, 0);
  assert.equal(m.nativeAcceptedCalls, 6);
  assert.equal(m.state, 'open');
  assert.ok(m.callbackContinued && m.iteratorContinued);
  assert.equal(m.observerErrors, 0);
  assert.equal(p.beforeSeven, 1048570);
  assert.equal(p.atLimit, 1048576);
  assert.equal(p.acceptedInitial, 5);
  assert.equal(p.refused.length, 25);
  assert.equal(p.refused[0].resource.current, 1048570);
  assert.equal(p.refused[0].resource.attempted, 7);
  for (const e of p.refused) {
    assert.equal(e.kind, 'abort');
    assert.equal(e.errorCode, 'API_WS_SEND_BUFFER_FULL');
    assert.equal(e.resource.limit, 1048576);
    assert.equal(e.resource.requestState, 'not-sent');
    assert.ok(!Object.hasOwn(e, 'status'));
  }
  assert.equal(p.rejectedNativeCalls, 0);
  assert.equal(p.settledBeforeResume, 30);
  assert.equal(p.noAutoSendWindowMs, 150);
  assert.equal(p.explicitRetry, 1);
  assert.deepEqual(p.peerBinarySizes, [262144, 262144, 262144, 262138, 6, 7]);
  for (const k of ['sameHandleCallback', 'sameHandleIterator', 'peerContinued', 'generatedSseContinued'])
    assert.equal(p[k], true);
  assert.equal(p.mainState, 'open');
  assert.equal(p.peerState, 'open');
  assert.equal(p.observerErrors, 0);
  assert.deepEqual(
    r.native.sends.filter(x => x.phase === 'meter-' + i).map(x => x.bytes),
    [64, 32, 64, 64, 64, 64, 14]
  );
  assert.deepEqual(
    r.native.sends.filter(x => x.phase === 'pressure-' + i).map(x => x.bytes),
    [5, 262144, 262144, 262144, 262138, 6, 4, 7, 14]
  );
}
assert.equal(r.native.sends.length, 48);
assert.equal(r.native.closes.length, 9);
assert.ok(r.native.closes.every(x => x.argc === 0 && x.code === null));
assert.deepEqual(r.final, { http: 15, upgrades: 9, activeHttp: 0, activeSse: 0, activeWs: 0 });
assert.equal(capture.exceptions.length, 0);
assert.equal(capture.log.length, 0);
const network = await json(path.join(base, 'network.json'));
assert.equal(network.requests.length, 15);
assert.equal(network.upgrades, 9);
assert.equal(network.wsSends.length, 48);
assert.equal(network.requests.filter(x => x.path === '/runtime/ticket').length, 9);
assert.equal(network.requests.filter(x => x.path === '/runtime/events').length, 3);
assert.equal(network.requests.filter(x => x.path === '/runtime/anonymous').length, 3);
assert.ok(network.requests.every(x => x.credential === 'none'));
assert.equal(network.pressure.receivedBinary, 33);
assert.equal(network.pressure.receivedBytes, 3146916);
assert.equal(network.pressure.pauseAcks, 3);
assert.equal(network.pressure.canaries, 6);
assert.equal(network.pressure.sseEmissions, 3);
for (const k of ['activeHttp', 'activeSse', 'activeWs']) assert.equal(network[k], 0);
assert.equal(network.peakWs, 2);
assert.equal(network.peakSse, 1);
assert.equal(
  network.wsSends.reduce((n, x) => n + x.bytes, 0),
  network.pressure.receivedBytes
);
const types = await json('docs/verification/dev16-alpha9-rl22-23-34-types-20261117.json');
assert.ok(types.completed && types.groups.length === 1);
assert.equal(types.negativeCasesPerGroup, 7);
assert.equal(types.fixtureSha256, hash(await readFile(path.join(root, types.fixture))));
for (const [file, digest] of Object.entries(types.groups[0].productionHashes))
  assert.equal(hash(await readFile(path.join(base, file))), digest);
const previous = 'docs/verification/dev16-alpha9-rl24-25-20261117.json';
assert.equal(prep.source, (await json(previous)).prepare.source);
const files = {},
  logs = [];
for (const f of [
  profile,
  'tests/fixtures/resources/cases/entry-send-budget-v3.ts.txt',
  'tests/fixtures/resources/cases/entry-native-ws-audit-v3.ts.txt',
  'tests/fixtures/resources/cases/entry-profile-support-v3.ts.txt',
  'scripts/verification/records/resources/record-send-budget-v3.mjs',
  'scripts/verification/resources/stream-profile-server-v3.mjs',
  'scripts/serve-entry-runtime-v3.mjs',
  'scripts/verification/resources/run-entry-parity-v3.mjs',
  'scripts/verification/resources/candidate-profile-evidence-v3.mjs',
  'docs/verification/dev16-alpha9-rl22-23-34-types-20261117.json',
  'docs/development/request-api-ae-resource-limits.examples.json',
  previous
])
  files[f] = hash(await readFile(path.join(root, f)));
for (const kind of ['prepare', 'capture', 'types']) {
  const f = '.workbuddy/alpha9-rl22-23-34-' + kind + '-20261117.log',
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
  boundary:
    'Three actual-browser default1MiB bufferedAmount boundary rounds,64-byte message matrix;UTF8/view/Blob/ArrayBuffer measured against native calls and peer bytes. Server reading paused, no getter/transport spoof.30 promises settle before resume;150ms no-auto-send sample and explicit host retry. Passive native audit unchanged;WS public factory,generated SSE/HTTP. Not OS kernel capacity exhaustion/ACK/no-loss/whole heap/platform/templ/real backend acceptance. Existing failed evidence linked unchanged;no SDK/generation/browser failure this round.'
};
const clean = s => s.replaceAll(root, '<AE>').replaceAll('/Users/bobliuhuan', '<HOME>');
const stem = path.join(root, 'docs/verification/dev16-alpha9-rl22-23-34-20261117');
await writeFile(stem + '.json', clean(JSON.stringify(record, null, 2)) + '\n');
await writeFile(stem + '.txt', clean(logs.join('\n\n')).trimEnd() + '\n');
console.log(
  JSON.stringify({
    rounds: 3,
    oversizeRejected: 18,
    bufferedRejected: 75,
    initialNativeFrames: 15,
    explicitHostRetries: 3,
    nativeSends: 48,
    http: 15,
    upgrades: 9,
    defaultSendBytes: 1048576,
    defaultSpecUnchanged: true,
    sharedHttpTypeNegatives: 7
  })
);
