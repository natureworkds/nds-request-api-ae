import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { verifyPreparedProfile } from '../../resources/candidate-profile-evidence-v3.mjs';
assert.equal(process.version, 'v22.22.2');
const root = path.resolve(import.meta.dirname, '../../../..');
const sha256 = '0f5471891c0ac7cb6e639f99d05a4366911bc6854b3e3bdad5b823479f9c905b';
const hash = b => createHash('sha256').update(b).digest('hex');
const files = {},
  reports = [],
  logs = [];
const json = async f => JSON.parse(await readFile(path.join(root, f), 'utf8'));
for (const name of [
  'dev16-alpha9-hosts-20261116',
  'dev17-alpha9-platform-20261116',
  'dev17-alpha9-ownership-20261116',
  'dev16-alpha9-retention-20261116',
  'dev16-alpha9-flow-20261116',
  'dev16-alpha9-long-comparison-20261116',
  'dev16-alpha9-entry-20261117',
  'dev16-alpha9-parity-20261117',
  'dev16-alpha9-rl-ledger-20261117',
  'dev16-alpha9-rl35-20261117',
  'dev16-alpha9-rl29-20261117',
  'dev16-alpha9-rl19-20261117',
  'dev16-alpha9-ws-next-20261117',
  'dev16-alpha9-rl11-20261117',
  'dev16-alpha9-rl27-20261117',
  'dev16-alpha9-rl26-20261117',
  'dev16-alpha9-rl24-25-20261117',
  'dev16-alpha9-rl22-23-34-20261117',
  'dev16-alpha9-rl05-08-20261118',
  'dev16-alpha9-rl09-10-20261118',
  'dev16-alpha9-http-defaults-20261117'
]) {
  const file = 'docs/verification/' + name + '.json',
    bytes = await readFile(path.join(root, file));
  const record = JSON.parse(bytes);
  assert.equal(record.candidate.sha256, sha256);
  assert.equal(record.candidate.version, '3.0.0-alpha.9');
  reports.push({
    file,
    sha256: hash(bytes),
    scope: 'Candidate identity and durable record presence only; original scoped verdicts remain authoritative.'
  });
}
const verified = await verifyPreparedProfile(root, 'tests/fixtures/resources/profiles/entry-alpha9-http-defaults-profile-v3.json', {
  version: '3.0.0-alpha.9',
  sha256
});
const http = await json('docs/verification/dev16-alpha9-http-defaults-20261117.json');
assert.equal(http.capture.result.cycles.length, 3);
assert.equal(http.network.requests.length, 27);
assert.equal(http.network.peak, 8);
assert.equal(http.network.active, 0);
const types = await json('docs/verification/dev16-alpha9-http-defaults-types-20261117.json');
assert.ok(types.completed);
assert.equal(types.groups.length, 1);
assert.equal(types.negativeCasesPerGroup, 7);
assert.equal(types.fixtureSha256, hash(await readFile(path.join(root, types.fixture))));
for (const [file, digest] of Object.entries(types.groups[0].productionHashes))
  assert.equal(hash(await readFile(path.join(verified.base, file))), digest);
for (const file of [
  'scripts/verification/records/resources/record-alpha9-matrix-v3.mjs',
  'scripts/verification/resources/run-http-defaults-v3.mjs',
  'scripts/verification/resources/serve-http-defaults-v3.mjs',
  'scripts/verification/records/resources/record-http-defaults-v3.mjs',
  'scripts/verification/resources/candidate-profile-evidence-v3.mjs',
  'tests/fixtures/resources/profiles/entry-alpha9-http-defaults-profile-v3.json',
  'docs/verification/dev16-alpha9-http-defaults-types-20261117.json'
])
  files[file] = hash(await readFile(path.join(root, file)));
for (const kind of ['prepare', 'capture', 'analysis', 'analysis-pass', 'types']) {
  const file = '.workbuddy/alpha9-http-defaults-' + kind + '-20261117.log';
  const bytes = await readFile(path.join(root, file));
  files[file] = hash(bytes);
  logs.push(file + '\n' + bytes.toString());
}
const record = {
  version: 1,
  date: '2026-11-18',
  candidate: { version: '3.0.0-alpha.9', sha256 },
  reports,
  files,
  clientModules: Object.keys(verified.artifact.hashes).length,
  httpDefaults: http,
  typeChecks: types,
  scope:
    'Read-only index of twenty same-candidate records, including HTTP, RL ledger, scoped SSE/WS and RL05-08/11/22/23/24/25/26/27/34 cases. Collector execution does not re-run browser cases or require historical source pins to match current scripts.',
  measuredNotMet: ['Experimental lazy absolute saving 7999 < 8192 and first full load 35724 > 32768; deferred.'],
  measuredGrowth: [
    'Enabled Network native ResourceData 21749 -> 56400 -> 104272 despite both JS/backing windows passing.'
  ],
  unverified: [
    'Same-URL HTTP transport behavior attribution; old alpha.8 counterexample retained separately',
    'Complete four-entry SSE/WS/batch/idempotency/policy combinations and cold loader failure/retry equivalence; HTTP parity/admission is locally verified',
    'All RL/default-profile production calibration, peak/RSS/natural GC/background/suspend/overnight',
    'Windows and minimum/stable browser matrix; real backend auth/ticket/persistent idempotency'
  ]
};
const clean = s => s.replaceAll(root, '<AE>').replaceAll('/Users/bobliuhuan', '<HOME>');
await writeFile(
  path.join(root, 'docs/verification/dev16-alpha9-local-matrix-20261117.json'),
  clean(JSON.stringify(record, null, 2)) + '\n'
);
await writeFile(
  path.join(root, 'docs/verification/dev16-alpha9-local-matrix-20261117.txt'),
  clean(logs.join('\n\n')).trimEnd() + '\n'
);
console.log(
  JSON.stringify({ reports: reports.length, http: 27, cycles: 3, modules: record.clientModules, negativeTypes: 7 })
);
