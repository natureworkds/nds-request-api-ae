import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { verifyPreparedProfile } from '../../resources/candidate-profile-evidence-v3.mjs';
import { entryRuntimeSpec } from '../../../../tests/fixtures/resources/cases/entry-runtime-spec-v3.mjs';
assert.equal(process.version, 'v22.22.2');
const root = path.resolve(import.meta.dirname, '../../../..');
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const json = async f => JSON.parse(await readFile(path.resolve(root, f), 'utf8'));
const candidate = {
  version: '3.0.0-alpha.9',
  sha256: '0f5471891c0ac7cb6e639f99d05a4366911bc6854b3e3bdad5b823479f9c905b'
};
const profile = 'tests/fixtures/resources/profiles/entry-alpha9-rl26-profile-v3.json';
const { base, prep, capture, artifact } = await verifyPreparedProfile(root, profile, candidate);
const r = capture.result;
assert.equal(r.cycles.length, 3);
const ids = new Set();
for (const [index, c] of r.cycles.entries()) {
  assert.equal(c.index, index);
  assert.equal(c.retryResolves, 2);
  assert.ok(Number.isFinite(c.elapsed));
  for (const [variant, code, state, kind] of [
    ['full', 'API_QUEUE_FULL', 'not-sent', 'abort'],
    ['retry', 'API_QUEUE_TIMEOUT', 'may-have-executed', 'timeout'],
    ['never', 'API_QUEUE_TIMEOUT', 'not-sent', 'timeout']
  ]) {
    const e = c[variant];
    assert.equal(e.code, code);
    assert.equal(e.state, state);
    assert.equal(e.kind, kind);
    assert.ok(e.responseAbsent && e.businessCodeAbsent && !e.declared503Guard);
    assert.ok(e.requestId && !ids.has(e.requestId));
    ids.add(e.requestId);
    assert.equal(e.resource.requestState, state);
    assert.equal(e.decision, state === 'may-have-executed' ? 'check-outcome' : 'retry-later');
    if (variant !== 'full') {
      assert.equal(e.phase, 'queue');
      assert.equal(e.resource.scope, 'origin');
      assert.equal(e.resource.limit, 500);
      assert.ok(Number.isFinite(e.resource.current));
    }
  }
  assert.deepEqual(
    c.notices.map(x => x.decision),
    ['retry-later', 'check-outcome', 'retry-later']
  );
  assert.ok(c.notices.every(x => !Object.hasOwn(x.json, 'status') && !Object.hasOwn(x.json, 'code')));
  for (const e of [c.raw503, c.post503]) {
    assert.equal(e.kind, 'http');
    assert.equal(e.status, 503);
  }
  assert.deepEqual(c.reused, { status: 200, value: 'rl26-reuse-' + index });
}
assert.equal(r.overflow.kind, 'abort');
assert.equal(r.overflow.code, 'API_STREAM_BUFFER_OVERFLOW');
for (const k of ['sameError', 'responseAbsent', 'businessCodeAbsent', 'requestStateAbsent'])
  assert.equal(r.overflow[k], true);
assert.equal(r.overflow.json.resource.scope, 'consumer');
assert.equal(r.overflow.json.resource.gapPossible, true);
assert.ok(!Object.hasOwn(r.overflow.json.resource, 'consumerId'));
assert.deepEqual(r.final, { http: 16, ws: 0, activeHttp: 0, activeSse: 0, activeWs: 0 });
assert.equal(capture.exceptions.length, 0);
assert.equal(capture.log.length, 9);
assert.ok(capture.log.every(x => x.source === 'network' && x.text.includes('503')));
const network = await json(path.join(base, 'network.json'));
assert.equal(network.requests.length, 16);
assert.equal(network.upgrades, 0);
for (const k of ['activeHttp', 'activeSse', 'activeWs']) assert.equal(network[k], 0);
const keys = network.requests.map(x => x.label ?? x.batch ?? x.scenario);
const expected = ['rl26-consumer'];
for (let i = 0; i < 3; i++)
  expected.push(...['retry', 'hold', 'reuse', 'raw', 'write'].map(role => `rl26-${role}-${i}`));
assert.deepEqual([...keys].sort(), expected.sort());
assert.deepEqual(network.retryState, r.retryState);
assert.deepEqual(r.retryState.effects, { get: 6, post: 3 });
assert.equal(Object.keys(r.retryState.attempts).length, 9);
assert.ok(Object.values(r.retryState.attempts).every(n => n === 1));
assert.equal(network.pressure.sseEmissions, 3);
const types = await json('docs/verification/dev16-alpha9-rl26-types-20261117.json');
assert.ok(types.completed && types.groups.length === 1);
assert.equal(types.negativeCasesPerGroup, 7);
assert.equal(types.fixtureSha256, hash(await readFile(path.join(root, types.fixture))));
for (const [file, digest] of Object.entries(types.groups[0].productionHashes))
  assert.equal(hash(await readFile(path.join(base, file))), digest);
const specificTypes = 'tests/fixtures/resources/cases/entry-retry-types-v3.ts.txt';
assert.equal((await readFile(path.join(root, specificTypes), 'utf8')).match(/@ts-expect-error/gu).length, 3);
assert.ok(prep.logs.some(c => c.command.includes('retry-types.ts') && c.exitCode === 0));
const previous = 'docs/verification/dev16-alpha9-rl27-20261117.json';
const defaultSpecSha256 = hash(JSON.stringify(entryRuntimeSpec(), null, 2) + '\n');
assert.equal(defaultSpecSha256, (await json(previous)).prepare.source);
const files = {},
  logs = [];
for (const f of [
  profile,
  specificTypes,
  'tests/fixtures/resources/cases/entry-retry-state-v3.ts.txt',
  'tests/fixtures/resources/cases/entry-profile-support-v3.ts.txt',
  'tests/fixtures/resources/cases/entry-runtime-spec-v3.mjs',
  'scripts/verification/records/resources/record-retry-state-v3.mjs',
  'scripts/verification/resources/retry-profile-server-v3.mjs',
  'scripts/prepare-entry-runtime-v3.mjs',
  'scripts/serve-entry-runtime-v3.mjs',
  'scripts/verification/resources/run-entry-parity-v3.mjs',
  'scripts/verification/resources/candidate-profile-evidence-v3.mjs',
  'docs/verification/dev16-alpha9-rl26-types-20261117.json',
  'docs/development/request-api-ae-resource-limits.examples.json',
  previous
])
  files[f] = hash(await readFile(path.join(root, f)));
for (const kind of ['prepare', 'capture', 'types']) {
  const f = '.workbuddy/alpha9-rl26-' + kind + '-20261117.log',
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
  specificTypes: { fixture: specificTypes, negatives: 3 },
  files,
  defaultSpec: { sha256: defaultSpecSha256, reference: previous, unchanged: true },
  boundary:
    'Three local generated GET retry-queue failures with prior503, unsent admission/queue controls, POST no-replay and fresh SSE consumer overflow.500ms explicit queue profile, not production default. Toy effects recorded before503 are in-memory protocol evidence, not durable business execution/idempotency. No connection-loss/real backend/templ/other-platform/heap acceptance. Nine expected browser503 logs retained; no SDK/generation/browser failure in this run.'
};
const clean = s => s.replaceAll(root, '<AE>').replaceAll('/Users/bobliuhuan', '<HOME>');
const stem = path.join(root, 'docs/verification/dev16-alpha9-rl26-20261117');
await writeFile(stem + '.json', clean(JSON.stringify(record, null, 2)) + '\n');
await writeFile(stem + '.txt', clean(logs.join('\n\n')).trimEnd() + '\n');
console.log(
  JSON.stringify({
    cycles: 3,
    uncertainRetry: 3,
    unsentErrors: 6,
    unsafePostAttempts: 3,
    http: 16,
    ws: 0,
    consumerSameError: true,
    typeNegatives: { shared: 7, specific: 3 },
    defaultSpecUnchanged: true
  })
);
