import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { verifyPreparedProfile } from '../../resources/candidate-profile-evidence-v3.mjs';
assert.equal(process.version, 'v22.22.2');
const root = path.resolve(import.meta.dirname, '../../../..');
const hash = b => createHash('sha256').update(b).digest('hex');
const json = async f => JSON.parse(await readFile(path.resolve(root, f), 'utf8'));
const profileFile = 'tests/fixtures/resources/profiles/entry-alpha9-parity-profile-v3.json';
const candidate = {
  version: '3.0.0-alpha.9',
  sha256: '0f5471891c0ac7cb6e639f99d05a4366911bc6854b3e3bdad5b823479f9c905b'
};
const { base, prep, capture, artifact } = await verifyPreparedProfile(root, profileFile, candidate);
const result = capture.result,
  network = await json(path.join(base, 'network.json'));
assert.deepEqual(
  result.rows.map(r => r.name),
  ['static', 'source', 'dynamic', 'factory']
);
assert.ok(result.rows.every(r => r.checks === 12 && r.sourceId === 'sample'));
assert.deepEqual(result.states, { normal: 'destroyed', explicit: 'destroyed' });
assert.equal(result.concurrentLoads, 24);
assert.equal(result.physicalLoaderCalls, 1);
assert.equal(capture.exceptions.length, 0);
for (const key of ['activeHttp', 'activeSse', 'activeWs']) assert.equal(network[key], 0);
assert.equal(network.peakSse, 2);
assert.equal(network.upgrades, 2);
assert.ok(network.peakHttp >= 1 && network.peakHttp <= 8);
const rows = network.requests;
let held = 0;
for (const name of ['static', 'source', 'dynamic', 'factory']) {
  const prefix = name === 'factory' ? '/other/' : '/runtime/';
  const echo = rows.filter(r => r.label === name);
  assert.equal(echo.length, 4);
  assert.ok(echo.every(r => r.path === prefix + 'echo'));
  assert.deepEqual(
    echo.map(r => r.credential),
    ['global', 'global', 'local', 'none']
  );
  assert.equal(rows.filter(r => r.batch === 'cancel-' + name).length, 1);
  const calls = rows.filter(r => r.batch === 'entry-limit-' + name);
  assert.ok(calls.length >= 1 && calls.length <= 8);
  assert.ok(calls.every(r => r.path === prefix + 'hold' && r.credential === 'none'));
  held += calls.length;
  const reuse = rows.filter(r => r.label === 'entry-reuse-' + name);
  assert.equal(reuse.length, 1);
  assert.equal(reuse[0].path, prefix + 'echo');
}
assert.equal(result.admissions.length, 4);
for (const [i, r] of result.admissions.entries())
  assert.deepEqual(r, { name: result.rows[i].name, burst: 160, full: 32, cancelled: 128, reused: true });
assert.ok(!rows.some(r => ['must-not-send', 'stale', 'not-ready'].includes(r.label)));
assert.ok(rows.filter(r => r.path.endsWith('/anonymous')).every(r => r.credential === 'none'));
for (const [suffix, n] of Object.entries({
  echo: 21,
  anonymous: 4,
  failure: 8,
  denied: 4,
  malformed: 4,
  write: 4,
  events: 3,
  ticket: 2
}))
  assert.equal(rows.filter(r => r.path.endsWith('/' + suffix)).length, n, suffix);
const resources = result.resources;
for (const [key, value] of Object.entries({
  burst: 160,
  accepted: 128,
  admissionRejected: 32,
  abortRejected: 128,
  reuseCycles: 3,
  authRequirementFailClosed: true
}))
  assert.equal(resources[key], value, key);
assert.ok(
  resources.streams.sseCapacityAndReuse &&
    resources.streams.wsOverflowAndReuse &&
    resources.streams.destroyClosedServerConnections
);
const p0 = rows.filter(r => r.batch === 'p0');
assert.ok(p0.length >= 1 && p0.length <= 8);
assert.equal(rows.length, 58 + held + p0.length);
const types = await json('docs/verification/dev16-alpha9-parity-types-20261117.json');
assert.ok(types.completed && types.groups.length === 1);
assert.equal(types.negativeCasesPerGroup, 7);
assert.equal(types.fixtureSha256, hash(await readFile(path.join(root, types.fixture))));
for (const [f, h] of Object.entries(types.groups[0].productionHashes))
  assert.equal(hash(await readFile(path.join(base, f))), h);
const files = {},
  logs = [];
for (const f of [
  profileFile,
  'scripts/verification/resources/run-entry-parity-v3.mjs',
  'scripts/verification/records/resources/record-entry-parity-v3.mjs',
  'scripts/verification/resources/candidate-profile-evidence-v3.mjs',
  ...Object.values(prep.profile.fixtures).map(f => 'tests/fixtures/resources/cases/' + f),
  'docs/verification/dev16-alpha9-parity-types-20261117.json'
])
  files[f] = hash(await readFile(path.join(root, f)));
for (const kind of ['prepare', 'capture', 'types']) {
  const file = '.workbuddy/alpha9-parity-' + kind + '-20261117.log';
  const bytes = await readFile(path.join(root, file));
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
  scope:
    'Four generated HTTP facades, each admission/cancel/reuse; shared factory resource/SSE/WS supplement. Dynamic module already statically referenced, not cold lazy equivalence. HTTP1 physical arrival is observed, not eight occupied slots; HTTP2 default timing has separate evidence.',
  pending: [
    'Complete four-entry SSE/WS/batch/idempotency/policy combinations',
    'All RL/default-profile production calibration and natural GC/background/RSS/overnight',
    'Minimum/stable browser/Windows and real backend protocol matrix'
  ]
};
const clean = s => s.replaceAll(root, '<AE>').replaceAll('/Users/bobliuhuan', '<HOME>');
const stem = path.join(root, 'docs/verification/dev16-alpha9-parity-20261117');
await writeFile(stem + '.json', clean(JSON.stringify(record, null, 2)) + '\n');
await writeFile(stem + '.txt', clean(logs.join('\n\n')).trimEnd() + '\n');
console.log(
  JSON.stringify({
    entries: 4,
    admissions: 4,
    http: rows.length,
    actualEntryHeld: held,
    actualP0Held: p0.length,
    peak: network.peakHttp,
    ws: network.upgrades
  })
);
