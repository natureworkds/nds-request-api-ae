import assert from 'node:assert/strict';
import { readFile, writeFile, readdir, realpath } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { auditTarball } from '../../../distribution/audit.mjs';
assert.equal(process.versions.node, '22.22.2');
const root = path.resolve(import.meta.dirname, '../../../..'),
  templ = path.resolve(root, '../nds-web-templ');
const load = async file => JSON.parse(await readFile(file, 'utf8'));
const digest = async file =>
  createHash('sha256')
    .update(await readFile(file))
    .digest('hex');
const profile = await load(path.join(root, 'tests/fixtures/platform/candidate-alpha9-browser-profile-v3.json'));
const prep = await load(path.join(root, '.workbuddy/platform-alpha9-installed-20261116/prepare.json'));
const artifact = await auditTarball(prep.artifact.file, Object.keys(prep.artifact.hashes));
assert.equal(artifact.version, profile.version);
assert.equal(artifact.sha256, profile.sha256);
const pointer = await load(path.join(root, profile.pointer)),
  browser = await load(pointer.result);
assert.ok(browser.completed && browser.stopped);
assert.equal(browser.sha256, artifact.sha256);
assert.equal(browser.independent.length, 0);
assert.deepEqual(browser.independentNetwork, []);
assert.equal(browser.templ.length, 2);
for (const r of browser.templ) {
  assert.deepEqual(r.suite, { passed: 8, failed: 0 });
  assert.equal(r.network.length, 4);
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
const hostPrep = await load(path.join(templ, profile.templBuildDirectory, 'prepare.json'));
assert.ok(hostPrep.completed);
assert.equal(hostPrep.sha256, artifact.sha256);
assert.equal(hostPrep.commands.length, 8);
for (const r of hostPrep.commands) {
  assert.equal(r.code, 0);
  assert.equal(await digest(r.file), r.sha256);
}
assert.equal(await digest(path.join(templ, 'vendor/nds-request-api-3.0.0-alpha.9.tgz')), artifact.sha256);
const installed = await realpath(path.join(templ, 'node_modules/quasar-app-extension-nds-request-api'));
assert.equal(installed, hostPrep.installed);
assert.ok(installed.startsWith(path.join(templ, 'node_modules') + path.sep));
for (const [file, hash] of Object.entries(artifact.hashes))
  assert.equal(await digest(path.join(installed, file)), hash);
for (const [file, hash] of Object.entries(hostPrep.baselineHashes))
  assert.equal(await digest(path.join(templ, file)), hash);
assert.equal(Object.keys(hostPrep.baselineHashes).length, 6);
assert.equal(await digest(path.join(templ, 'pnpm-lock.yaml')), hostPrep.lockSha256);
const lp = await load(path.join(root, '.workbuddy/alpha9-lifecycle-result.json')),
  lifecycle = await load(lp.result);
assert.ok(lifecycle.completed && lifecycle.stopped && lifecycle.session.phase === 'finished');
assert.equal(lifecycle.candidate.sha256, artifact.sha256);
assert.equal(lifecycle.requests.length, 16);
for (const h of lifecycle.session.hosts) {
  assert.ok(Object.values(h.checks).every(x => x === true));
  assert.equal(Object.keys(h.protectedHashes).length, 21);
}
const lifecycleEvidence = await load(path.join(root, 'docs/verification/dev16-alpha9-lifecycle-20261116.json'));
assert.equal(lifecycleEvidence.sourceResultSha256, await digest(lp.result));
const files = {};
async function walk(base, relative = '') {
  for (const name of (await readdir(path.join(base, relative), { withFileTypes: true })).sort((a, b) =>
    a.name.localeCompare(b.name)
  )) {
    const r = path.join(relative, name.name);
    if (name.isDirectory()) await walk(base, r);
    else files[path.join(base, r)] = await digest(path.join(base, r));
  }
}
for (const ui of ['naive', 'antd']) await walk(path.join(templ, profile.templBuildDirectory, 'dist-' + ui));
for (const file of [
  'scripts/verify-templ-candidate-v3.mjs',
  'scripts/verify-candidate-browser-v3.mjs',
  'scripts/verification/records/host/record-candidate-hosts-v3.mjs',
  'tests/fixtures/platform/candidate-alpha9-browser-profile-v3.json'
])
  files[path.join(root, file)] = await digest(path.join(root, file));
const manifest = await load(path.join(templ, 'src/api/nds-api.manifest.json'));
const oldManifest = JSON.parse(
  execFileSync('git', ['show', 'c58162f:src/api/nds-api.manifest.json'], { cwd: templ, encoding: 'utf8' })
);
assert.deepEqual(Object.keys(manifest.files).sort(), Object.keys(oldManifest.files).sort());
for (const [file, entry] of Object.entries(manifest.files)) {
  assert.equal(entry.sha256, oldManifest.files[file].sha256);
  assert.equal(await digest(path.join(templ, file)), entry.sha256);
}
const logFiles = [
  path.join(root, '.workbuddy/alpha9-templ-prepare-20261116.log'),
  path.join(root, '.workbuddy/alpha9-templ-prepare-retry-20261116.log'),
  path.join(root, '.workbuddy/alpha9-templ-browser-20261116.log'),
  path.join(root, '.workbuddy/alpha9-templ-browser-retry-20261116.log'),
  ...hostPrep.commands.map(x => x.file),
  ...['naive', 'antd'].map(ui => path.join(pointer.base, ui + '-suite.log'))
];
let logs = '';
for (const file of logFiles) {
  files[file] = await digest(file);
  logs += '\n\n' + file + '\n' + (await readFile(file, 'utf8'));
}
const failed = await load(path.join(root, '.workbuddy/candidate-browser/3.0.0-alpha.9/run-1794817365229/result.json'));
assert.ok(!failed.completed && failed.stopped && failed.templ.length === 0);
const ruoyi = await load(path.join(root, '.workbuddy/alpha9-ruoyi-availability-20261116.json'));
const sourceHead = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
const templHead = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: templ, encoding: 'utf8' }).trim();
const result = {
  version: 1,
  date: profile.date,
  sourceBaseline: prep.sourceBaseline,
  aeVerificationBase: sourceHead,
  templVerificationBase: templHead,
  candidate: { version: artifact.version, sha256: artifact.sha256, criticalHashes: artifact.hashes },
  environment: { node: process.version, platform: process.platform, arch: process.arch, browser: browser.browser },
  templ: {
    ...hostPrep,
    browser: browser.templ,
    generatedFilesUnchangedSinceAlpha8: Object.keys(manifest.files).length
  },
  lifecycle: {
    evidence: 'dev16-alpha9-lifecycle-20261116.json',
    evidenceSha256: await digest(path.join(root, 'docs/verification/dev16-alpha9-lifecycle-20261116.json')),
    requests: lifecycle.requests,
    observations: lifecycle.observations,
    protectedFiles: lifecycle.session.hosts.map(h => Object.keys(h.protectedHashes).length),
    finished: true
  },
  failures: { entryLog: logFiles[0], skippedBackendRun: failed },
  ruoyi,
  files,
  pending: [
    'alpha.9 SSR client and independent application bundles',
    'alpha.9 long resource/heap/profile and late-auth response isolation recheck',
    'Windows and minimum/stable browser matrix; Safari automation blocked',
    'Real backend authenticated calls, ticket and durable idempotency',
    'Post-remove full typecheck not promised; retained source still imports removed package'
  ]
};
const sanitize = s => s.replaceAll(root, '<AE>').replaceAll(templ, '<TEMPL>').replaceAll('/Users/bobliuhuan', '<HOME>');
for (const [repo, stem] of [
  [root, 'docs/verification/dev16-alpha9-hosts-20261116'],
  [templ, 'docs/verification/request-api-alpha9-20261116']
]) {
  await writeFile(path.join(repo, stem + '.json'), sanitize(JSON.stringify(result, null, 2)) + '\n');
  await writeFile(path.join(repo, stem + '.txt'), sanitize(logs).trimEnd() + '\n');
}
console.log(
  JSON.stringify({
    version: artifact.version,
    sha256: artifact.sha256,
    templUiSuites: 16,
    templHttp: 8,
    lifecycleHttp: 16,
    baselines: 6,
    completed: true
  })
);
