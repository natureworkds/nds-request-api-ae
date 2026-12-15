import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { verifyPreparedProfile } from '../../resources/candidate-profile-evidence-v3.mjs';
assert.equal(process.version, 'v22.22.2');
const root = path.resolve(import.meta.dirname, '../../../..'),
  hash = b => createHash('sha256').update(b).digest('hex');
const json = async f => JSON.parse(await readFile(path.resolve(root, f), 'utf8'));
const candidate = {
  version: '3.0.0-alpha.9',
  sha256: '0f5471891c0ac7cb6e639f99d05a4366911bc6854b3e3bdad5b823479f9c905b'
};
const groups = [],
  files = {},
  logs = [];
const zero = s => {
  for (const key of ['retained', 'origin', 'active', 'inFlight', 'queued', 'flights', 'joinWaiters', 'sharedWork'])
    assert.equal(s[key], 0, key);
};
for (const kind of ['rl05-07', 'rl06-08']) {
  const profile = 'tests/fixtures/resources/profiles/entry-alpha9-' + kind + '-profile-v3.json';
  const v = await verifyPreparedProfile(root, profile, candidate),
    { base, prep, capture, artifact } = v;
  const network = await json(path.join(base, 'network.json')),
    r = capture.result;
  assert.equal(r.cycles.length, 3);
  assert.equal(capture.exceptions.length, 0);
  for (const key of ['activeHttp', 'activeSse', 'activeWs', 'upgrades']) assert.equal(network[key], 0);
  const typesFile = 'docs/verification/dev16-alpha9-' + kind + '-types-20261118.json',
    types = await json(typesFile);
  assert.ok(types.completed && types.groups.length === 1);
  assert.equal(types.date, '2026-11-18');
  assert.equal(types.negativeCasesPerGroup, 7);
  assert.equal(types.fixtureSha256, hash(await readFile(path.join(root, types.fixture))));
  for (const [f, d] of Object.entries(types.groups[0].productionHashes))
    assert.equal(hash(await readFile(path.join(base, f))), d);
  if (kind === 'rl05-07') {
    assert.equal(network.requests.length, 27);
    assert.equal(capture.log.length, 9);
    assert.ok(capture.log.every(x => x.source === 'network' && x.text.includes('503')));
    for (const [i, c] of r.cycles.entries()) {
      assert.equal(c.index, i);
      const q = c.cumulative,
        t = c.deadline,
        b = c.backoff;
      assert.ok(q.firstWait >= 8000 && q.secondWait < 9000 && q.elapsed < 25000);
      assert.equal(q.originalDeadlineMs, 50000);
      assert.equal(q.authCalls, 2);
      assert.equal(q.error.errorCode, 'API_QUEUE_TIMEOUT');
      assert.equal(q.error.resource.limit, 15000);
      assert.equal(q.error.resource.requestState, 'may-have-executed');
      zero(q.counters);
      assert.ok(t.elapsed >= 1600 && t.elapsed < 2300);
      assert.equal(t.error.errorCode, 'API_TIMEOUT');
      zero(t.counters);
      assert.equal(b.during.retained, 1);
      assert.equal(b.during.inFlight, 0);
      assert.equal(b.during.queued, 0);
      assert.equal(b.beforeRetry.retained, 2);
      assert.equal(b.requeued.retained, 2);
      assert.equal(b.requeued.queued, 1);
      assert.equal(b.admissionError.errorCode, 'API_QUEUE_FULL');
      zero(b.counters);
      assert.equal(network.queueCases['rl05-' + i], 1);
      assert.equal(network.queueCases['rldeadline-' + i], 1);
      assert.equal(network.queueCases['rl07-' + i], 2);
    }
    assert.equal(Object.keys(network.queueCases).length, 9);
  } else {
    assert.equal(capture.log.length, 0);
    const expectedRoles = [];
    for (const [i, c] of r.cycles.entries()) {
      assert.equal(c.index, i);
      assert.equal(c.races.length, 3);
      for (const race of c.races) {
        assert.equal(race.settlements, 1);
        assert.equal(race.published, 0);
        assert.equal(race.held.retained, 1);
        assert.equal(race.beforeLate.retained, 1);
        assert.equal(race.beforeLate.destroyed, true);
        assert.equal(race.error.errorCode, race.order === 'timeout' ? 'API_TIMEOUT' : 'API_ABORTED');
        zero(race.counters);
        expectedRoles.push('rl06-' + race.order + '-' + i);
      }
      const j = c.join;
      assert.equal(j.calls, 1000);
      assert.equal(j.full.retained, 128);
      assert.equal(j.full.joinWaiters, 128);
      assert.equal(j.full.inFlight, 1);
      assert.equal(j.afterCancel.retained, 127);
      assert.equal(j.afterCancel.joinWaiters, 127);
      assert.equal(j.queueFull, 872);
      assert.equal(j.successes, 127);
      assert.equal(j.aborted, 1);
      assert.equal(j.replacement, 1);
      assert.equal(j.underlyingRequests, 1);
      assert.equal(j.extraAdmission.errorCode, 'API_QUEUE_FULL');
      zero(j.after);
      zero(j.refill);
      assert.equal(j.refillAccepted, 128);
      assert.equal(j.refillSdkInFlight, 8);
      assert.equal(network.requests.filter(x => x.batch === 'rl08-' + i).length, 1);
      expectedRoles.push('rl08-' + i);
      const physical = network.requests.filter(x => x.batch === 'rl08-refill-' + i).length;
      assert.ok(physical >= j.refillNetworkCalls && physical <= 8);
      for (let k = 0; k < physical; k++) expectedRoles.push('rl08-refill-' + i);
    }
    assert.deepEqual(network.requests.map(x => x.label ?? x.batch).sort(), expectedRoles.sort());
  }
  files[profile] = hash(await readFile(path.join(root, profile)));
  files[typesFile] = hash(await readFile(path.join(root, typesFile)));
  for (const f of Object.keys(prep.fixtures))
    files['tests/fixtures/resources/cases/' + f] = hash(await readFile(path.join(root, 'tests/fixtures/resources/cases', f)));
  for (const suffix of [
    'prepare',
    'capture',
    'types',
    'types-final',
    ...(kind === 'rl06-08' ? ['prepare-final'] : [])
  ]) {
    const f = '.workbuddy/alpha9-' + kind + '-' + suffix + '-20261118.log',
      bytes = await readFile(path.join(root, f));
    files[f] = hash(bytes);
    logs.push(f + '\n' + bytes.toString());
  }
  groups.push({ kind, clientHashes: artifact.hashes, prepare: prep, capture, network, types });
}
for (const f of [
  'scripts/verification/records/resources/record-queue-lifecycle-v3.mjs',
  'scripts/verification/resources/queue-profile-server-v3.mjs',
  'scripts/serve-entry-runtime-v3.mjs',
  'scripts/verification/resources/run-entry-parity-v3.mjs',
  'scripts/verification/heap/verify-retention-types-v3.mjs',
  'scripts/verification/resources/candidate-profile-evidence-v3.mjs',
  'docs/development/request-api-ae-resource-limits.examples.json',
  'docs/verification/dev16-alpha9-rl24-25-20261117.json'
])
  files[f] = hash(await readFile(path.join(root, f)));
const record = {
  version: 1,
  date: '2026-11-18',
  candidate,
  groups,
  files,
  boundary:
    'Three real-clock RL05/07 and three RL06/08 rounds, actual generated clients/Chrome. Read-only private counts are not public ABI. Response.text gate deliberately delays real fetched body delivery; original network/clock/queue unmodified. Join tests isolate default origin128 with explicit digest sharedWork128, not all-default1000-join proof. Refill SDK inFlight8 differs from actual peer receipt count. No timing/background/heap/platform/templ/backend blanket acceptance;previous failed evidence preserved.'
};
const clean = s => s.replaceAll(root, '<AE>').replaceAll('/Users/bobliuhuan', '<HOME>');
const stem = path.join(root, 'docs/verification/dev16-alpha9-rl05-08-20261118');
await writeFile(stem + '.json', clean(JSON.stringify(record, null, 2)) + '\n');
await writeFile(stem + '.txt', clean(logs.join('\n\n')).trimEnd() + '\n');
console.log(
  JSON.stringify({
    groups: 2,
    rounds: 3,
    joinCalls: 3000,
    joinQuotaRejects: 2616,
    lateRaceCases: 9,
    http: groups.map(x => x.network.requests.length),
    typeNegatives: 14,
    privateReadsOnly: true
  })
);
