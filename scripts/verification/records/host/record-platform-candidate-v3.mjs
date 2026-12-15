import assert from 'node:assert/strict';
import { readFile, writeFile, realpath } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { auditTarball } from '../../../distribution/audit.mjs';
import { platformProfile } from '../../host/platform-profile-v3.mjs';
import { entryRuntimeSpec } from '../../../../tests/fixtures/resources/cases/entry-runtime-spec-v3.mjs';
assert.equal(process.versions.node, '22.22.2');
const root = path.resolve(import.meta.dirname, '../../../..'),
  { profile, base } = await platformProfile();
assert.equal(profile.version, '3.0.0-alpha.9');
const hash = b => createHash('sha256').update(b).digest('hex');
const load = async f => JSON.parse(await readFile(f, 'utf8'));
const p = await load(path.join(base, 'prepare.json')),
  ssr = await load(path.join(base, 'ssr-result.json')),
  bundles = await load(path.join(base, 'bundles/result.json'));
const artifact = await auditTarball(p.artifact.file, Object.keys(p.artifact.hashes));
const lockSeed = await readFile(path.join(root, profile.installLock));
const prior = await load(path.join(root, '.workbuddy/platform-alpha9-installed-20261116/prepare.json'));
assert.equal(hash(lockSeed), hash(await readFile(path.join(prior.host, 'pnpm-lock.yaml'))));
assert.equal(artifact.sha256, profile.sha256);
assert.equal(artifact.version, profile.version);
assert.ok(p.commands.every(c => c.code === 0) && p.productionDependencies.code === 0);
assert.ok(p.commands[0].args.includes('--frozen-lockfile'));
for (const result of [ssr, bundles]) {
  assert.ok(result.completed && result.stopped && !result.failure);
  assert.equal(result.sha256, artifact.sha256);
  for (const k of ['activeHttp', 'activeSse', 'activeWs']) assert.equal(result.network[k], 0);
}
assert.deepEqual(ssr.serverProbe, {
  safeImports: 7,
  generatedImports: 4,
  state: 'uninitialized',
  io: 0,
  reads: 0,
  diagnostic: 'API_PLATFORM_UNSUPPORTED'
});
assert.deepEqual(
  ssr.phases.map(x => x.mode),
  ['dev', 'production']
);
for (const phase of ssr.phases) {
  assert.equal(phase.htmlStatus, 200);
  assert.equal(phase.serverState, 'uninitialized');
  assert.equal(phase.serverProtocolCalls, 0);
  assert.equal(phase.result.configure, 1);
  assert.equal(phase.result.credentials, 5);
  for (const k of ['body', 'full', 'http', 'error', 'sse', 'ws']) assert.equal(phase.result[k], true);
  assert.deepEqual(phase.errors, []);
}
assert.equal(ssr.network.requests.length, 12);
assert.equal(ssr.network.upgrades, 2);
assert.deepEqual(await load(path.join(base, 'ssr-network.json')), ssr.network);
assert.deepEqual(bundles.exceptions, []);
assert.equal(bundles.builds.length, 3);
assert.equal(bundles.installations.length, 3);
assert.equal(new Set(bundles.result.ids).size, 4);
for (const [key, value] of Object.entries(bundles.result))
  if (!['ids', 'reads'].includes(key)) assert.equal(value, true, key);
assert.equal(bundles.network.requests.length, 9);
const logs = [],
  files = {},
  installations = [{ folder: p.host, installed: p.installed, commands: p.commands }, ...bundles.installations];
assert.equal(new Set(installations.map(i => i.installed)).size, 4);
const log = async file => {
  const bytes = await readFile(file);
  files[file] = hash(bytes);
  logs.push(file + '\n' + bytes.toString());
};
for (const i of installations) {
  assert.equal(await realpath(path.join(i.folder, 'node_modules/quasar-app-extension-nds-request-api')), i.installed);
  assert.ok(i.installed.startsWith(path.join(i.folder, 'node_modules') + path.sep));
  assert.equal(hash(await readFile(path.join(i.folder, 'vendor/request.tgz'))), artifact.sha256);
  for (const [f, digest] of Object.entries(artifact.hashes))
    assert.equal(hash(await readFile(path.join(i.installed, f))), digest);
  assert.deepEqual(await load(path.join(i.folder, 'api-spec.json')), entryRuntimeSpec());
  for (const c of i.commands) {
    assert.equal(c.code, 0);
    await log(c.file);
  }
}
for (const i of bundles.installations) {
  assert.ok(i.commands[0].args.includes('--frozen-lockfile'));
  assert.equal(hash(await readFile(path.join(i.folder, 'pnpm-lock.yaml'))), i.lockSha256);
  for (const [f, digest] of Object.entries(i.generated))
    assert.equal(hash(await readFile(path.join(i.folder, f))), digest);
  for (const f of ['sample/sample.ts', 'sample/index.ts', 'index.ts', 'factory.ts', 'bind.ts'])
    assert.equal(
      hash(await readFile(path.join(i.folder, 'src/api', f))),
      hash(await readFile(path.join(p.host, 'src/api', f)))
    );
  assert.ok(i.viteEntry.startsWith(i.folder + path.sep));
}
for (const b of bundles.builds) {
  assert.equal(b.types.code, 0);
  await log(b.types.log);
  assert.equal(hash(await readFile(path.join(base, 'bundles', b.name, 'dist', b.name + '.js'))), b.sha256);
}
const fixtureHashes = {};
for (const [fixture, target] of [
  ['platform-client-v3.ts.txt', 'src/platform-client.ts'],
  ['platform-page-v3.vue', 'src/pages/Home.vue']
]) {
  const bytes = await readFile(path.join(root, 'tests/fixtures/platform', fixture));
  assert.equal(hash(bytes), hash(await readFile(path.join(p.host, target))));
  fixtureHashes[fixture] = hash(bytes);
}
const html = {};
for (const mode of ['dev', 'production']) {
  const bytes = await readFile(path.join(base, mode + '.html'));
  assert.ok(!bytes.includes(Buffer.from('synthetic-global')));
  html[mode] = { bytes: bytes.length, sha256: hash(bytes) };
}
const registry = await load(path.join(root, '.workbuddy/platform-alpha9-registry-20261116.json'));
const recovery = await load(
  path.join(root, '.workbuddy/platform-alpha9-ssr-20261116-first-unlocked-install-failed/recovery.json')
);
assert.ok(recovery.completed);
assert.equal(recovery.commands.length, 6);
assert.equal(recovery.sha256, artifact.sha256);
for (const c of recovery.commands) {
  assert.equal(c.code, 0);
  await log(c.file);
}
for (const file of [
  'platform-alpha9-prepare-ssr-20261116.log',
  'platform-alpha9-prepare-ssr-locked-20261116.log',
  'platform-alpha9-ssr-20261116.log',
  'platform-alpha9-bundles-20261116.log',
  'platform-alpha9-bundles-locked-pass-20261116.log',
  'platform-alpha9-registry-recovery-20261116.log'
])
  await log(path.join(root, '.workbuddy', file));
assert.match(logs.join('\n'), /ERR_PNPM_FETCH_404/);
assert.match(logs.join('\n'), /FORMAT_GIT_LF_REQUIRED/);
await log(p.productionDependencies.file);
const scripts = [
  'scripts/verification/host/platform-profile-v3.mjs',
  'scripts/verification/host/platform-bundle-host-v3.mjs',
  'scripts/prepare-platform-v3.mjs',
  'scripts/verify-platform-v3.mjs',
  'scripts/verify-platform-bundles-v3.mjs',
  'scripts/verification/records/host/record-platform-candidate-v3.mjs',
  'scripts/retry-platform-registry-v3.mjs',
  'tests/fixtures/platform/platform-alpha9-profile-v3.json',
  'tests/fixtures/platform/platform-alpha9-install-lock.yaml',
  'tests/fixtures/platform/platform-shell-v3.ts.txt',
  'tests/fixtures/platform/platform-child-v3.ts.txt'
];
for (const file of scripts) files[file] = hash(await readFile(path.join(root, file)));
const result = {
  version: 1,
  date: '2026-11-16',
  sourceVerificationBase: execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim(),
  candidate: { version: artifact.version, sha256: artifact.sha256, criticalHashes: artifact.hashes },
  environment: { node: process.version, platform: process.platform, arch: process.arch, browser: ssr.browser },
  preparation: p,
  installLockSnapshot: { file: profile.installLock, sha256: hash(lockSeed) },
  ssr,
  bundles,
  fixtureHashes,
  html,
  registry,
  recovery,
  files,
  pending: [
    'Windows/minimum/stable browser matrix; Safari automation setting unchanged',
    'alpha.9 shared refresh and shared physical connection consumers across independently installed apps',
    'alpha.9 incompatible SDK versions/other realms acceptance',
    'alpha.9 late auth response/long heap/resource profile recheck',
    'real backend authentication/ticket/durable idempotency',
    'Server SSR requests/prefetch, framework-specific microfrontends and cross-window sharing outside first-release scope'
  ]
};
const clean = s =>
  s
    .replaceAll(root, '<AE>')
    .replaceAll('/Users/bobliuhuan', '<HOME>')
    .replace(/\u001b\[[0-9;]*[A-Za-z]/gu, '');
const out = path.join(root, 'docs/verification/dev17-alpha9-platform-20261116');
await writeFile(out + '.json', clean(JSON.stringify(result, null, 2)) + '\n');
await writeFile(out + '.txt', clean(logs.join('\n\n')).trimEnd() + '\n');
console.log(
  JSON.stringify({
    version: artifact.version,
    ssr: ['dev', 'production'],
    ssrHttp: 12,
    ws: 2,
    independentInstalls: 3,
    bundles: 3,
    bundleHttp: 9,
    registryRecovery: true
  })
);
