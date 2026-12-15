import assert from 'node:assert/strict';
import { readFile, writeFile, realpath } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { auditTarball } from '../../distribution/audit.mjs';
import { candidateLate } from './candidate-late-evidence-v3.mjs';

assert.equal(process.versions.node, '22.22.2');
const root = path.resolve(import.meta.dirname, '../../..'),
  templ = path.resolve(root, '../nds-web-templ');
const json = async file => JSON.parse(await readFile(file, 'utf8'));
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const digest = async file => hash(await readFile(file));
const sha256 = '64d10ecb4776d363a10308613d741537810850e276d4b5a92689400e597e1499';
const version = '3.0.0-alpha.8',
  state = await json(path.join(root, '.workbuddy/install-v3/session.json'));
const templVerificationCommit = process.argv[2] ?? null;
if (templVerificationCommit) {
  assert.match(templVerificationCommit, /^[a-f0-9]{40}$/u);
  assert.equal(
    execFileSync('git', ['rev-parse', templVerificationCommit], { cwd: templ, encoding: 'utf8' }).trim(),
    templVerificationCommit
  );
}
assert.equal(state.version, version);
assert.equal(state.phase, 'stopped');
const critical = ['dist/client/core/response.js', 'dist/client/core/request.js', 'dist/client/version.js'];
const artifact = await auditTarball(state.artifact.file, critical);
assert.equal(artifact.sha256, sha256);
await assert.rejects(auditTarball(state.artifact.file, ['not-published.txt']), /Missing audited file/u);
assert.equal((await auditTarball(path.join(templ, 'vendor/nds-request-api-' + version + '.tgz'))).sha256, sha256);
assert.equal(
  (await auditTarball(path.join(templ, 'vendor/nds-request-api-3.0.0-alpha.7.tgz'))).sha256,
  'bcb193e88e369fad6a0bce87ea2ba466a6c74c7270926b0c5cc521efba0a5328'
);
async function installed(host) {
  const folder = await realpath(path.join(host, 'node_modules/quasar-app-extension-nds-request-api'));
  assert.ok(folder.startsWith((await realpath(host)) + path.sep));
  assert.equal((await json(path.join(folder, 'package.json'))).version, version);
  for (const [file, expected] of Object.entries(artifact.hashes))
    assert.equal(await digest(path.join(folder, file)), expected);
  assert.match(await readFile(path.join(folder, 'dist/client/core/response.js'), 'utf8'), /assertCurrent\(\);/u);
  return { folder, version, criticalHashes: artifact.hashes };
}
const hosts = [];
for (const host of state.hosts) {
  for (const flag of [
    'firstPrepare',
    'missingStageCheck',
    'invokePreserves',
    'generatedTypesAndBuild',
    'installedCapabilities'
  ])
    assert.equal(host.checks[flag], true);
  assert.equal((await auditTarball(path.join(host.root, 'vendor/request.tgz'))).sha256, sha256);
  hosts.push({
    language: host.ts ? 'TS' : 'JS',
    root: host.root,
    checks: host.checks,
    installed: await installed(host.root)
  });
}
assert.equal(hosts.length, 2);
assert.equal(state.capabilities.length, 2);
for (const result of state.capabilities) {
  assert.equal(result.httpRequests, 9);
  assert.equal(result.acceptedWebSockets, 1);
  for (const key of ['projection', 'rawHttp', 'batch', 'idempotencyHeader', 'sse', 'websocket'])
    assert.equal(result.checks[key], true);
}
const lateContext = { root, version, sha256, criticalHashes: artifact.hashes };
const independentLate = await candidateLate('tests/fixtures/resources/profiles/entry-alpha8-late-profile-v3.json', lateContext);
const templLate = await candidateLate('tests/fixtures/resources/profiles/entry-alpha8-templ-late-profile-v3.json', lateContext);
const pointer = await json(path.join(root, '.workbuddy/alpha8-browser-result.json')),
  browser = await json(pointer.result);
assert.ok(browser.completed && browser.stopped);
assert.equal(browser.sha256, sha256);
assert.equal(browser.independent.length, 2);
assert.equal(browser.templ.length, 2);
for (const item of browser.templ) {
  assert.equal(item.suite.passed, 8);
  assert.equal(item.suite.failed, 0);
  assert.equal(item.results.length, 4);
  assert.equal(item.network.length, 4);
}
const baseTempl = path.join(templ, '.workbuddy/alpha8-20261115');
const before = await json(path.join(baseTempl, 'baseline-before.json')),
  after = {};
for (const file of Object.keys(before)) after[file] = await digest(path.join(templ, file));
assert.deepEqual(after, before);
assert.equal(Object.keys(after).length, 6);
const installedTempl = await installed(templ);
assert.equal(
  (await json(path.join(templ, 'package.json'))).dependencies['quasar-app-extension-nds-request-api'],
  'file:vendor/nds-request-api-' + version + '.tgz'
);
const sources = [
  'scripts/verification/resources/verify-alpha8-evidence-v3.mjs',
  'scripts/verification/resources/candidate-late-evidence-v3.mjs',
  'scripts/verify-candidate-browser-v3.mjs',
  'scripts/prepare-entry-runtime-v3.mjs',
  'scripts/distribution/audit.mjs',
  'tests/fixtures/resources/profiles/entry-alpha8-late-profile-v3.json',
  'tests/fixtures/resources/profiles/entry-alpha8-templ-late-profile-v3.json',
  'tests/fixtures/resources/cases/entry-late-positive-browser-v3.ts.txt'
];
const fileHashes = Object.fromEntries(await Promise.all(sources.map(async f => [f, await digest(path.join(root, f))])));
const commandLogs = {};
for (const file of [
  'install',
  'generate-demo',
  'generate-ruoyi',
  'typecheck',
  'typecheck-api',
  'build-naive',
  'build-antd',
  'generator-tests',
  'generator-tests-retry'
])
  commandLogs[file] = {
    path: '.workbuddy/alpha8-20261115/' + file + '.log',
    sha256: await digest(path.join(baseTempl, file + '.log'))
  };
assert.match(await readFile(path.join(baseTempl, 'generator-tests.log'), 'utf8'), /# fail 1/u);
assert.match(await readFile(path.join(baseTempl, 'generator-tests-retry.log'), 'utf8'), /# pass 6/u);
const record = {
  version: 1,
  date: '2026-11-15',
  templVerificationCommit,
  candidate: {
    version,
    sha256,
    sourceCommit: execFileSync('git', ['rev-parse', '99f864b'], { cwd: root, encoding: 'utf8' }).trim(),
    fixCommit: '20c8d45',
    artifact: state.artifact.file,
    templArtifact: 'vendor/nds-request-api-' + version + '.tgz',
    readmeInArchive: 'v1.17',
    packedOnce: true,
    criticalHashes: artifact.hashes,
    missingAuditedFileRejected: true
  },
  environment: {
    node: process.version,
    arch: process.arch,
    platform: process.platform,
    pnpm: '10.29.2',
    chrome: browser.browser.product
  },
  independent: {
    hosts,
    capabilities: state.capabilities,
    browser: browser.independent,
    network: browser.independentNetwork
  },
  late: { independent: independentLate, templ: templLate },
  templ: { installed: installedTempl, baselineSha256: after, ui: browser.templ, commandLogs },
  toolHashes: fileHashes,
  notVerified: [
    'Windows and minimum/other browser matrix',
    'SSR client, new-candidate HMR/manual/uninstall recheck',
    'Idempotency/dedupe heap positive controls, full resource defaults, overnight/natural GC/background and process RSS',
    'Real RuoYi authenticated access or persistent server idempotency; this run uses explicit fixtures'
  ]
};
function sanitize(value) {
  if (typeof value === 'string') return value.replaceAll(root, '<AE>').replaceAll(templ, '<TEMPL>');
  if (Array.isArray(value)) return value.map(sanitize);
  if (value && typeof value === 'object')
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, sanitize(v)]));
  return value;
}
await writeFile(
  path.join(root, 'docs/verification/dev16-alpha8-20261115.json'),
  JSON.stringify(sanitize(record), null, 2) + '\n'
);
await writeFile(
  path.join(templ, 'docs/verification/request-api-alpha8-20261115.json'),
  JSON.stringify(
    sanitize({
      version: 1,
      date: record.date,
      candidate: record.candidate,
      environment: record.environment,
      ...record.templ,
      lateProfile: {
        source: 'AE docs/verification/dev16-alpha8-20261115.json',
        sha256,
        policyCalls: 0,
        delivered: 0,
        snapshots: 10
      },
      notVerified: record.notVerified
    }),
    null,
    2
  ) + '\n'
);
console.log(
  JSON.stringify({
    version,
    sha256,
    independentHosts: 2,
    lateSnapshots: 20,
    stalePolicyCalls: 0,
    templUIs: 2,
    uiPassed: 16,
    baselineFilesUnchanged: 6
  })
);
