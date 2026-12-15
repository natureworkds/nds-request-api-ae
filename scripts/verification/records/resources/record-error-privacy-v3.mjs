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
const profile = 'tests/fixtures/resources/profiles/entry-alpha9-rl27-profile-v3.json';
const { base, prep, capture, artifact } = await verifyPreparedProfile(root, profile, candidate);
const r = capture.result;
assert.equal(r.constructed.json.length, 8);
assert.deepEqual(
  r.constructed.json.map(e => e.kind),
  ['config', 'auth', 'http', 'business', 'network', 'timeout', 'abort', 'parse']
);
assert.equal(r.constructed.numericCode, 42);
assert.equal(r.constructed.unsafeMachineCode, 'API_UNKNOWN');
assert.equal(r.classified.length, 10);
assert.equal(new Set(r.classified.map(x => x.errorCode)).size, 10);
assert.ok(r.classified.every(x => x.category === 'capacity'));
assert.deepEqual(r.notices, [
  { category: 'capacity', errorCode: 'API_STREAM_BUFFER_OVERFLOW' },
  { category: 'capacity', errorCode: 'API_STREAM_BUFFER_OVERFLOW' },
  { category: 'capacity', errorCode: 'API_QUEUE_FULL' },
  { category: 'error', errorCode: 'API_HTTP_FAILED' }
]);
for (const key of ['sseSame', 'wsSame', 'actualPrivateIdsExcluded', 'throwingObserverIsolated'])
  assert.equal(r[key], true);
assert.deepEqual(r.actualCanaryDelivered, { sse: true, websocket: true });
assert.equal(r.ignored, 1);
assert.equal(r.observerUiNotices, 0);
assert.deepEqual(r.final, { http: 4, ws: 1, activeHttp: 0, activeSse: 0, activeWs: 0 });
assert.equal(r.logs.length, 4);
assert.equal(capture.exceptions.length, 0);
assert.equal(capture.log.length, 1);
assert.ok(capture.log[0].text.includes('422') && capture.log[0].url.endsWith('/runtime/failure'));
const network = await json(path.join(base, 'network.json'));
assert.deepEqual(
  network.requests.map(r => [r.path, r.method, r.credential]),
  [
    ['/runtime/events', 'GET', 'none'],
    ['/runtime/ticket', 'POST', 'none'],
    ['/runtime/hold', 'GET', 'global'],
    ['/runtime/failure', 'GET', 'global']
  ]
);
for (const key of ['activeHttp', 'activeSse', 'activeWs']) assert.equal(network[key], 0);
for (const key of ['peakHttp', 'peakSse', 'peakWs', 'upgrades']) assert.equal(network[key], 1);
assert.equal(network.pressure.sseEmissions, 3);
assert.equal(network.pressure.sentFrames, 3);
assert.equal(network.pressure.receivedBytes, 27);
const visible = JSON.stringify({ result: r, log: capture.log });
for (const canary of ['synthetic-secret', 'raw-message', 'consumer-private-sentinel'])
  assert.ok(!visible.includes(canary));
for (const entry of [...r.logs, ...r.constructed.json]) {
  for (const key of ['context', 'headers', 'body', 'url', 'cause', 'stack']) assert.ok(!Object.hasOwn(entry, key));
  if (entry.resource) assert.ok(!Object.hasOwn(entry.resource, 'consumerId'));
}
const types = await json('docs/verification/dev16-alpha9-rl27-types-20261117.json');
assert.ok(types.completed && types.groups.length === 1);
assert.equal(types.negativeCasesPerGroup, 7);
assert.equal(types.fixtureSha256, hash(await readFile(path.join(root, types.fixture))));
for (const [file, digest] of Object.entries(types.groups[0].productionHashes))
  assert.equal(hash(await readFile(path.join(base, file))), digest);
const old = '.workbuddy/dev16-alpha9-rl27-20261117';
const initial = await json(old + '/capture-initial-pass.json'),
  failure = await json(old + '/capture.json');
assert.ok(initial.completed && initial.result.sseSame && initial.result.wsSame);
assert.ok(!failure.completed && failure.stopped && failure.failure.message.includes('EEXIST'));
const failedNetwork = await json(old + '/network.json');
assert.equal(failedNetwork.requests.length, 0);
assert.equal(failedNetwork.upgrades, 0);
const files = {},
  logs = [];
for (const f of [
  profile,
  'tests/fixtures/resources/cases/entry-error-privacy-v3.ts.txt',
  'tests/fixtures/resources/cases/entry-profile-support-v3.ts.txt',
  'scripts/verification/records/resources/record-error-privacy-v3.mjs',
  'scripts/verification/resources/stream-profile-server-v3.mjs',
  'scripts/verification/resources/run-entry-parity-v3.mjs',
  'scripts/cdp-profile-v3.mjs',
  'scripts/verification/resources/candidate-profile-evidence-v3.mjs',
  'docs/verification/dev16-alpha9-rl27-types-20261117.json',
  old + '/network-initial-pass.json'
])
  files[f] = hash(await readFile(path.join(root, f)));
for (const kind of [
  'prepare',
  'capture',
  'types',
  'prepare-final',
  'capture-final',
  'types-final',
  'prepare-fresh',
  'capture-fresh',
  'types-fresh'
]) {
  const f = '.workbuddy/alpha9-rl27-' + kind + '-20261117.log',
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
  earlier: { initial, failure, failedNetwork },
  boundary:
    'Actual generated SSE overflow, public WS overflow, generated HTTP admission/cancellation/422. Eight-kind sensitive constructor samples and ten-code host classifier are separate from runtime errors. No arbitrary JS values/console.log(error)/framework UI/platform/heap acceptance. Expected browser422 resource log retained; reused-output Chrome EEXIST before workload preserved.'
};
const clean = s => s.replaceAll(root, '<AE>').replaceAll('/Users/bobliuhuan', '<HOME>');
const stem = path.join(root, 'docs/verification/dev16-alpha9-rl27-20261117');
await writeFile(stem + '.json', clean(JSON.stringify(record, null, 2)) + '\n');
await writeFile(stem + '.txt', clean(logs.join('\n\n')).trimEnd() + '\n');
console.log(
  JSON.stringify({
    constructedKinds: 8,
    classifiedResourceCodes: 10,
    observedErrorsSame: { sse: r.sseSame, ws: r.wsSame },
    http: 4,
    websocket: 1,
    uiNotices: 4,
    ordinaryCancellationIgnored: 1,
    failedStartupPreserved: true
  })
);
