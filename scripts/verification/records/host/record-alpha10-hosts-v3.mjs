import assert from 'node:assert/strict';
import { readFile, writeFile, readdir, realpath } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { auditClientTarball } from '../../../distribution/audit.mjs';
import { candidateLifecycle } from '../../resources/candidate-lifecycle-evidence-v3.mjs';
import { candidateLate } from '../../resources/candidate-late-evidence-v3.mjs';
import { verifyPreparedProfile } from '../../resources/candidate-profile-evidence-v3.mjs';

assert.equal(process.version, 'v22.22.2');
const root = path.resolve(import.meta.dirname, '../../../..'),
  templ = path.resolve(root, '../nds-web-templ');
const profileFile = 'tests/fixtures/platform/candidate-alpha10-browser-profile-v3.json';
const json = async f => JSON.parse(await readFile(path.resolve(root, f), 'utf8'));
const hash = b => createHash('sha256').update(b).digest('hex');
const profile = await json(profileFile),
  base = path.join(templ, profile.templBuildDirectory);
const artifact = await auditClientTarball(path.join(templ, 'vendor/nds-request-api-' + profile.version + '.tgz'));
assert.equal(artifact.sha256, profile.sha256);
assert.equal(artifact.version, profile.version);
const candidate = { version: artifact.version, sha256: artifact.sha256, criticalHashes: artifact.hashes };
const installed = await realpath(path.join(templ, 'node_modules/quasar-app-extension-nds-request-api'));
assert.ok(installed.startsWith(path.join(templ, 'node_modules') + path.sep));
for (const [f, d] of Object.entries(artifact.hashes)) assert.equal(hash(await readFile(path.join(installed, f))), d);
const prep = await json(path.join(base, 'prepare.json')),
  pointer = await json(profile.pointer),
  browser = await json(pointer.result);
assert.ok(prep.completed && browser.completed && browser.stopped);
assert.equal(prep.commands.length, 8);
assert.equal(prep.sha256, candidate.sha256);
assert.equal(browser.sha256, candidate.sha256);
assert.deepEqual(prep.criticalHashes, artifact.hashes);
assert.equal(browser.independent.length, 0);
assert.deepEqual(browser.independentNetwork, []);
assert.equal(browser.templ.length, 2);
for (const r of browser.templ) {
  assert.deepEqual(r.suite, { passed: 8, failed: 0 });
  const suite = await json(path.join(pointer.base, r.ui + '-suite.json'));
  assert.equal(suite.stats.expected, 8);
  assert.equal(suite.stats.unexpected, 0);
  assert.equal(suite.stats.skipped, 0);
  assert.deepEqual(
    r.network.map(x => [x.path, x.status]),
    [
      ['/api/echo', 200],
      ['/api/echo', 200],
      ['/api/failure', 422],
      ['/api/file', 200]
    ]
  );
  assert.ok(r.network.every(x => x.method === 'GET' && !x.authorizationPresent));
}
const baseline = await json(path.join(base, 'baseline-before.json')),
  generated = await json(path.join(base, 'generated-before.json'));
assert.equal(Object.keys(baseline).length, 6);
for (const [f, d] of Object.entries({ ...baseline, ...generated })) {
  const bytes = await readFile(path.join(templ, f));
  assert.equal(hash(bytes), d);
  assert.equal(
    hash(
      execFileSync('git', ['show', 'b259f3f1:' + f], {
        cwd: templ,
        maxBuffer: Math.max(1024 * 1024, bytes.byteLength + 65536)
      })
    ),
    d
  );
}
const manifest = await json(path.join(templ, 'src/api/nds-api.manifest.json'));
assert.deepEqual(Object.keys(manifest.files).sort(), Object.keys(generated).sort());
for (const [f, d] of Object.entries(generated)) assert.equal(manifest.files[f].sha256, d);
assert.equal(prep.lockSha256, hash(await readFile(path.join(templ, 'pnpm-lock.yaml'))));
const lifecycle = await candidateLifecycle(root, {
  ...candidate,
  pointer: '.workbuddy/alpha10-lifecycle-result.json',
  previousSession: '.workbuddy/alpha10-before-hosts-session-20261118.json'
});
const lateFile = 'docs/verification/dev16-alpha10-templ-late-20261118.json',
  late = await json(lateFile);
const lateProfile = 'tests/fixtures/resources/profiles/entry-alpha10-templ-late-profile-v3.json',
  verifiedLate = await verifyPreparedProfile(root, lateProfile, candidate);
const analyzedLate = await candidateLate(lateProfile, {
  root,
  version: candidate.version,
  sha256: candidate.sha256,
  criticalHashes: artifact.hashes
});
const ids = result =>
  result.phases.map(p => [p.name, p.sha256, Object.values(p.hits).map(list => list.map(hit => hit.node.id))]);
assert.deepEqual(ids(analyzedLate), ids(late));
assert.equal(late.candidate.sha256, candidate.sha256);
assert.equal(late.phases.length, 10);
assert.equal(late.phases.at(-1).probe.delivered, 0);
assert.equal(late.phases.at(-1).probe.policyCalls, 0);
assert.equal(late.network.requests.length, 3);
assert.equal(late.phases[9].hits.state.length, 0);
assert.equal(lifecycle.result.browser.product, browser.browser.product);
assert.equal(late.browser.product, browser.browser.product);
for (const p of late.phases)
  assert.equal(hash(await readFile(path.join(verifiedLate.base, p.name + '.heapsnapshot'))), p.sha256);
const typesFile = 'docs/verification/dev16-alpha10-templ-late-types-20261118.json',
  types = await json(typesFile);
assert.ok(types.completed);
assert.equal(types.negativeCasesPerGroup, 7);
assert.equal(types.groups.length, 1);
for (const [f, d] of Object.entries(types.groups[0].productionHashes))
  assert.equal(hash(await readFile(path.join(verifiedLate.base, f))), d);
const files = {},
  logs = [];
async function pin(f, log = false) {
  const b = await readFile(f);
  files[f] = hash(b);
  if (log) logs.push(f + '\n' + b);
  return b;
}
async function walk(dir, log = false) {
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const f = path.join(dir, e.name);
    if (e.isDirectory()) await walk(f, log);
    else if (!log || /\.(txt|log)$/u.test(e.name)) await pin(f, log);
  }
}
for (const ui of ['naive', 'antd']) await walk(path.join(base, 'dist-' + ui));
for (const command of prep.commands) {
  assert.equal(command.code, 0);
  assert.equal(hash(await readFile(command.file)), command.sha256);
  if (command.args[0] === 'test:generator')
    assert.match(await readFile(command.file, 'utf8'), /# tests 6\s+# suites 0\s+# pass 6\s+# fail 0/u);
  await pin(command.file, true);
}
await walk(lifecycle.result.session.logs, true);
await walk(path.join(lifecycle.location.base, 'finish'), true);
for (const r of lifecycle.result.observations)
  for (const mode of ['v2', 'slow', 'v3', 'manual', 'manual-touch'])
    await pin(path.join(lifecycle.location.base, r.kind + '-' + mode + '.log'), true);
await pin(path.join(lifecycle.location.base, 'server.log'), true);
for (const file of [
  pointer.result,
  profile.pointer,
  ...['naive', 'antd'].flatMap(ui => [
    path.join(pointer.base, ui + '-suite.json'),
    path.join(pointer.base, ui + '-network.json'),
    path.join(pointer.base, ui + '-server.log')
  ]),
  path.join(base, 'prepare.json'),
  path.join(base, 'baseline-before.json'),
  path.join(base, 'generated-before.json'),
  lifecycle.location.result,
  '.workbuddy/alpha10-lifecycle-result.json',
  '.workbuddy/alpha10-before-hosts-session-20261118.json',
  '.workbuddy/alpha10-lifecycle-prepared-20261118.json',
  '.workbuddy/alpha10-audit-parity-20261118.json',
  lateFile,
  typesFile,
  ...['prepare.json', 'capture.json', 'network.json'].map(f => path.join(verifiedLate.base, f))
])
  await pin(path.resolve(root, file));
for (const name of ['naive', 'antd']) await pin(path.join(pointer.base, name + '-suite.log'), true);
for (const f of [
  'alpha10-hosts-install',
  'alpha10-lifecycle',
  'alpha10-templ-prepare',
  'alpha10-templ-browser',
  'alpha10-templ-late-prepare',
  'alpha10-templ-late-capture',
  'alpha10-templ-late-types',
  'alpha10-templ-late-analysis'
])
  await pin(path.join(root, '.workbuddy', f + '-20261118.log'), true);
await pin(path.join(base, 'install-update.txt'), true);
await pin(path.join(base, 'governance.txt'), true);
await pin(path.join(root, '.workbuddy/alpha10-hosts-governance-20261118.log'), true);
for (const file of [
  profileFile,
  lateProfile,
  'scripts/verification/records/host/record-alpha10-hosts-v3.mjs',
  'scripts/verification/resources/candidate-lifecycle-evidence-v3.mjs',
  'scripts/verification/resources/candidate-late-evidence-v3.mjs',
  'scripts/verify-templ-candidate-v3.mjs',
  'scripts/verify-installed-lifecycle-v3.mjs',
  'scripts/verify-candidate-browser-v3.mjs',
  'scripts/verification/heap/verify-retention-types-v3.mjs',
  'scripts/distribution/audit.mjs',
  ...Object.keys(verifiedLate.prep.fixtures).map(f => 'tests/fixtures/resources/cases/' + f)
])
  await pin(path.join(root, file));
for (const file of [
  'package.json',
  'pnpm-lock.yaml',
  'tools/create/options.mjs',
  'src/api/nds-api.manifest.json',
  ...Object.keys(baseline),
  ...Object.keys(generated)
])
  await pin(path.join(templ, file));
const ruoyi = await json('.workbuddy/alpha10-ruoyi-availability-20261118.json');
assert.equal(ruoyi.adopted, false);
assert.equal(ruoyi.authenticatedVerified, false);
await pin(path.join(root, '.workbuddy/alpha10-ruoyi-availability-20261118.json'));
const portsFile = path.join(root, '.workbuddy/alpha10-hosts-ports-20261118.json');
const ports = await json(portsFile);
assert.ok(ports.completed && ports.ownedTestPortsReleased && ports.ports.length === 5);
await pin(portsFile);
assert.equal(execFileSync('git', ['diff', '4a40f96', '--name-only', '--', 'ae/'], { cwd: root, encoding: 'utf8' }), '');
const record = {
  version: 1,
  date: profile.date,
  aeVerificationBase: '4a40f96',
  templVerificationBase: 'b259f3f1',
  candidate,
  environment: { node: process.version, platform: process.platform, arch: process.arch, browser: browser.browser },
  templ: { prepare: prep, browser: browser.templ, baselineHashes: baseline, generatedHashes: generated },
  lifecycle: { ...lifecycle.result, previousSessionPreserved: lifecycle.previousSessionPreserved },
  late,
  types,
  ruoyi,
  ports,
  files,
  boundary:
    'Same immutable alpha.10; templ 6 baseline/9 generated bytes unchanged; 2x8 UI and2x4HTTP,6 generator tests. Fresh independent JS/TS lifecycle16GET/21 protected files each; real removal after explicit Home/boot consumer migration, no post-remove full typecheck. Templ-installed isolated generated late-auth probe3HTTP/10 forced-GC snapshots, no old body in policy or final delivery. Not templ product-page auth workflow nor natural-GC/long/RSS/whole-heap proof. New alpha.10 SSR/multi-app/platform/full resource and backend auth/ticket still unverified. No CI/push/publication.'
};
const aeOnly = process.argv.includes('--ae-only');
if (aeOnly)
  record.templDeliveryCommit = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: templ, encoding: 'utf8' }).trim();
const clean = s => s.replaceAll(root, '<AE>').replaceAll(templ, '<TEMPL>').replaceAll('/Users/bobliuhuan', '<HOME>');
for (const [repo, stem] of [
  [root, 'docs/verification/dev16-alpha10-hosts-20261118'],
  ...(aeOnly ? [] : [[templ, 'docs/verification/request-api-alpha10-20261118']])
]) {
  await writeFile(path.join(repo, stem + '.json'), clean(JSON.stringify(record, null, 2)) + '\n');
  await writeFile(path.join(repo, stem + '.txt'), clean(logs.join('\n\n')).trimEnd() + '\n');
}
console.log(
  JSON.stringify({
    candidate: candidate.version,
    sha256: candidate.sha256,
    templUi: 16,
    templHttp: 8,
    lifecycleHttp: 16,
    protected: lifecycle.result.session.hosts.map(h => Object.keys(h.protectedHashes).length),
    snapshots: 10,
    lateHttp: 3,
    negativeTypes: 7,
    baselines: 6,
    generated: Object.keys(generated).length,
    aeOnly
  })
);
