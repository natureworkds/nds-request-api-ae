import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { verifyPreparedProfile } from '../../resources/candidate-profile-evidence-v3.mjs';

assert.equal(process.version, 'v22.22.2');
const root = path.resolve(import.meta.dirname, '../../../..');
const hash = b => createHash('sha256').update(b).digest('hex');
const json = async f => JSON.parse(await readFile(path.resolve(root, f), 'utf8'));
const candidate = {
  version: '3.0.0-alpha.9',
  sha256: '0f5471891c0ac7cb6e639f99d05a4366911bc6854b3e3bdad5b823479f9c905b'
};
const files = {},
  groups = [],
  logs = [];
async function pin(file) {
  const bytes = await readFile(path.resolve(root, file));
  files[path.relative(root, path.resolve(root, file))] = hash(bytes);
  return bytes;
}
function zero(s) {
  for (const key of ['retained', 'sharedWork', 'active', 'connections', 'consumers', 'bytes']) assert.equal(s[key], 0);
  for (const o of Object.values(s.origins)) for (const value of Object.values(o)) assert.equal(value, 0);
}
for (const kind of ['rl09', 'rl10']) {
  const profile = 'tests/fixtures/resources/profiles/entry-alpha9-' + kind + '-profile-v3.json';
  const { base, prep, capture, artifact } = await verifyPreparedProfile(root, profile, candidate);
  const network = await json(path.join(base, 'network.json'));
  assert.equal(capture.result.cycles.length, 3);
  assert.equal(capture.exceptions.length, 0);
  for (const key of ['activeHttp', 'activeSse', 'activeWs']) assert.equal(network[key], 0);
  assert.equal(network.controlCases.active, 0);
  if (kind === 'rl09') {
    assert.equal(network.requests.length, 813);
    assert.equal(network.upgrades, 27);
    assert.equal(capture.log.length, 390);
    assert.ok(capture.log.every(x => x.source === 'network' && x.text.includes('401')));
    assert.deepEqual(network.controlCases, { started: 27, completed: 24, cancelled: 3, peak: 8, active: 0, keys: [] });
    for (const c of capture.result.cycles) {
      const r = c.recovery,
        g = c.global;
      assert.equal(r.results, 128);
      assert.equal(r.refreshes, 1);
      assert.equal(r.sdkPeak, 8);
      assert.equal(r.full.retained, 128);
      assert.equal(r.full.sharedWork, 1);
      assert.equal(r.waiting.retained, 128);
      assert.equal(r.waiting.sharedWork, 3);
      assert.equal(r.waiting.origins.backend.control, 2);
      assert.equal(r.open.connections, 2);
      assert.equal(r.originLimit.errorCode, 'API_SHARED_WORK_LIMIT');
      assert.equal(r.originLimit.resource.scope, 'origin');
      assert.equal(r.originLimit.resource.limit, 2);
      assert.equal(g.verdict, 'not-met');
      assert.equal(g.full.sharedWork, 8);
      assert.equal(g.limit.resource.scope, 'instance');
      assert.equal(g.limit.resource.limit, 8);
      assert.equal(g.counterexample.errorCode, 'API_SHARED_WORK_LIMIT');
      assert.equal(g.counterexample.resource.current, 8);
      assert.equal(g.failed.connections, 7);
      assert.equal(g.refill.sharedWork, 8);
      assert.equal(g.cancelled.errorCode, 'API_ABORTED');
      assert.equal(g.successfulBelowFull, 7);
      assert.equal(g.open.connections, 7);
      assert.equal(g.open.sharedWork, 0);
      zero(r.counters);
      zero(g.counters);
    }
  } else {
    assert.equal(network.requests.length, 51);
    assert.equal(network.upgrades, 6);
    assert.equal(capture.log.length, 6);
    assert.equal(capture.log.filter(x => x.text.includes('403')).length, 3);
    assert.equal(capture.log.filter(x => x.text.includes('WebSocket connection')).length, 3);
    assert.deepEqual(network.controlCases, { started: 21, completed: 3, cancelled: 18, peak: 1, active: 0, keys: [] });
    for (const c of capture.result.cycles) {
      assert.equal(c.live.idle.connections, 0);
      assert.equal(c.live.sse.connections, 1);
      assert.equal(c.live.sse.retained, 0);
      assert.equal(c.live.sse.origins.backend.inFlight, 0);
      assert.equal(c.live.open.connections, 2);
      assert.equal(c.live.open.sharedWork, 0);
      assert.equal(c.live.liveBeyondHttpDeadlineMs, 650);
      zero(c.live.counters);
      assert.equal(c.sse.length, 5);
      assert.equal(c.tickets.length, 6);
      for (const x of [...c.sse, ...c.tickets]) zero(x.released);
      assert.equal(c.sse.find(x => x.kind === 'invalid').error.errorCode, 'API_PARSE_FAILED');
      assert.equal(c.tickets.find(x => x.kind === 'reject').error.errorCode, 'AUTH_FORBIDDEN');
      assert.equal(c.tickets.find(x => x.kind === 'handshake').error.errorCode, 'API_NETWORK_FAILED');
      for (const x of c.tickets.filter(x => x.held)) {
        assert.equal(x.held.connections, 1);
        assert.equal(x.held.retained, 0);
        assert.equal(x.held.sharedWork, 1);
      }
      assert.equal(c.priority.queued.retained, 1);
      assert.equal(c.priority.queued.origins.backend.queued, 1);
      assert.equal(c.priority.sent.origins.backend.inFlight, 1);
      zero(c.priority.counters);
    }
  }
  const typeFile = 'docs/verification/dev16-alpha9-' + kind + '-types-20261118.json',
    types = await json(typeFile);
  assert.ok(types.completed);
  assert.equal(types.date, '2026-11-18');
  assert.equal(types.groups.length, 1);
  assert.equal(types.negativeCasesPerGroup, 7);
  assert.equal(types.fixtureSha256, hash(await readFile(path.join(root, types.fixture))));
  for (const [file, digest] of Object.entries(types.groups[0].productionHashes))
    assert.equal(hash(await readFile(path.join(base, file))), digest);
  for (const file of [
    profile,
    typeFile,
    ...['prepare.json', 'capture.json', 'network.json'].map(f => path.join(base, f)),
    ...Object.keys(prep.fixtures).map(f => 'tests/fixtures/resources/cases/' + f)
  ])
    await pin(file);
  for (const suffix of [
    'prepare',
    'prepare-final',
    ...(kind === 'rl09' ? ['prepare-counterexample', 'capture-counterexample'] : ['capture-final']),
    'prepare-formatted',
    'types'
  ]) {
    const file = '.workbuddy/alpha9-' + kind + '-' + suffix + '-20261118.log';
    logs.push(file + '\n' + (await pin(file)).toString());
  }
  groups.push({
    kind,
    scopeVerdict:
      kind === 'rl09'
        ? 'full business recovery passed; global full-control settlement NOT MET'
        : 'fixed handoff cases passed',
    clientHashes: artifact.hashes,
    prepare: prep,
    capture,
    network,
    types
  });
}
const previous = [];
for (const dir of [
  'dev16-alpha9-rl09-20261118',
  'dev16-alpha9-rl09-20261118-final',
  'dev16-alpha9-rl09-20261118-final-r2',
  'dev16-alpha9-rl10-20261118',
  'dev16-alpha9-rl10-20261118-r2'
]) {
  const base = '.workbuddy/' + dir,
    capture = await json(base + '/capture.json'),
    network = await json(base + '/network.json');
  assert.equal(capture.completed, false);
  assert.ok(capture.stopped);
  for (const file of ['capture.json', 'network.json', 'prepare.json']) await pin(base + '/' + file);
  previous.push({ base, capture, network });
}
for (const kind of ['rl09', 'rl10'])
  for (const suffix of [
    'capture',
    'capture-r2',
    'prepare-r2',
    'prepare-browser-final',
    ...(kind === 'rl09' ? ['capture-final'] : [])
  ]) {
    const f = '.workbuddy/alpha9-' + kind + '-' + suffix + '-20261118.log';
    logs.push(f + '\n' + (await pin(f)).toString());
  }
const productionBefore = await json('.workbuddy/alpha9-control-production-before-20261118.json');
for (const [f, d] of Object.entries(productionBefore)) assert.equal(hash(await readFile(path.join(root, f))), d);
await pin('.workbuddy/alpha9-control-production-before-20261118.json');
const governanceLog = '.workbuddy/alpha9-control-governance-20261118.log';
logs.push(governanceLog + '\n' + (await pin(governanceLog)).toString());
for (const f of [
  'scripts/verification/records/host/record-control-handoff-v3.mjs',
  'scripts/verification/resources/control-profile-server-v3.mjs',
  'scripts/serve-entry-runtime-v3.mjs',
  'scripts/verification/resources/run-entry-parity-v3.mjs',
  'scripts/verification/heap/verify-retention-types-v3.mjs',
  'scripts/verification/resources/candidate-profile-evidence-v3.mjs',
  'docs/development/request-api-ae-resource-limits.examples.json',
  'ae/src/client/core/http/request.ts',
  'ae/src/client/core/http/policy-decision.ts',
  'ae/src/client/core/scheduling/control-work.ts',
  'ae/src/client/streams/ws-ticket.ts'
])
  await pin(f);
const record = {
  version: 1,
  date: '2026-11-18',
  candidate,
  verdict: 'not-met',
  groups,
  previous,
  productionBefore,
  files,
  defect: {
    id: 'MEM-0159',
    status: 'open',
    scope: 'RL09 default sharedWork8 full ticket settlement double reservation',
    frozenCandidateUnchanged: true,
    next: 'Fix internal ticket policy accounting in a NEW candidate; retest default8 full settlement, cancellation and late callbacks.'
  },
  boundary:
    'Real generated HTTP/SSE, native WS with actual ticket HTTP. Private counts are read-only. Four logical control origins split across two HTTP/1.1 endpoints, physical WS on backend; independent host refresh fetch has timeout. RL09 full128 recovery passes; 8-control response settlement reproducibly NOT MET. RL10 fixed success/failure transfers pass; exhaustive races, heap/platform/templ/backend remain unverified. Existing host install reused, no new installation. Native WS handshake status unavailable; network error only. Original failures retained; no CI/push/publication.'
};
const clean = s =>
  s
    .replaceAll(root, '<AE>')
    .replaceAll('/Users/bobliuhuan', '<HOME>')
    .replace(/(ticket=)[^&\s"'\\]+/gu, '$1<redacted>')
    .replace(/(connectionId=)[^&\s"'\\]+/gu, '$1<redacted>');
const stem = path.join(root, 'docs/verification/dev16-alpha9-rl09-10-20261118');
await writeFile(stem + '.json', clean(JSON.stringify(record, null, 2)) + '\n');
await writeFile(stem + '.txt', clean(logs.join('\n\n')).trimEnd() + '\n');
console.log(
  JSON.stringify({
    groups: 2,
    rounds: 3,
    http: 864,
    ws: 33,
    typeNegatives: 14,
    rl09FullBusiness: 'passed',
    rl09FullControl: 'not-met',
    rl10Fixed: 'passed',
    previousFailedProfiles: 5
  })
);
