import assert from 'node:assert/strict';
import { readFile, writeFile, realpath, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { auditClientTarball } from '../../../distribution/audit.mjs';
import { platformProfile } from '../../host/platform-profile-v3.mjs';
import { entryRuntimeSpec } from '../../../../tests/fixtures/resources/cases/entry-runtime-spec-v3.mjs';

assert.equal(process.version, 'v22.22.2');
const root = path.resolve(import.meta.dirname, '../../../..');
const arg = process.argv.indexOf('--platform-profile');
assert.ok(arg >= 0, 'Use an explicit profile; historical collectors remain unchanged');
const profileFile = process.argv[arg + 1];
const { profile, base } = await platformProfile();
const hash = b => createHash('sha256').update(b).digest('hex');
const json = async f => JSON.parse(await readFile(path.resolve(root, f), 'utf8'));
const prep = await json(path.join(base, 'prepare.json'));
const ssr = await json(path.join(base, 'ssr-result.json'));
const bundles = await json(path.join(base, 'bundles/result.json'));
const artifact = await auditClientTarball(prep.artifact.file);
assert.equal(artifact.sha256, profile.sha256);
assert.equal(artifact.version, profile.version);
assert.deepEqual(prep.artifact.hashes, artifact.hashes);
assert.equal(prep.node, process.version);
assert.equal(prep.date, profile.date);
assert.ok(prep.commands.every(c => c.code === 0) && prep.productionDependencies.code === 0);
assert.ok(prep.commands[0].args.includes('--frozen-lockfile'));
assert.equal(prep.lock, hash(await readFile(path.join(prep.host, 'pnpm-lock.yaml'))));
const lock = await readFile(path.join(root, profile.installLock));
assert.equal(hash(lock), profile.installLockSha256);
assert.ok(!lock.toString().includes('/Users/'), 'Lock fixture must contain no personal absolute paths');
const seedSession = await json(profile.installLockSource);
assert.equal(seedSession.version, profile.version);
assert.equal(seedSession.artifact.sha256, profile.sha256);
const seedHost = seedSession.hosts.find(h => h.ts);
assert.equal(hash(lock), hash(await readFile(path.join(seedHost.root, 'pnpm-lock.yaml'))));
for (const r of [ssr, bundles]) {
  assert.ok(r.completed && r.stopped && !r.failure);
  assert.equal(r.sha256, profile.sha256);
  assert.equal(r.date, profile.date);
  for (const k of ['activeHttp', 'activeSse', 'activeWs']) assert.equal(r.network[k], 0);
}
assert.equal(ssr.browser.product, bundles.browser.product);
assert.deepEqual(ssr.serverProbe, {
  safeImports: 7,
  generatedImports: 4,
  state: 'uninitialized',
  io: 0,
  reads: 0,
  diagnostic: 'API_PLATFORM_UNSUPPORTED'
});
assert.deepEqual(
  ssr.phases.map(p => p.mode),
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
  assert.ok(phase.warnings.every(w => w.includes('422')));
}
assert.equal(ssr.network.requests.length, 12);
assert.equal(ssr.network.upgrades, 2);
assert.deepEqual(await json(path.join(base, 'ssr-network.json')), ssr.network);
assert.deepEqual(bundles.exceptions, []);
assert.equal(bundles.installations.length, 3);
assert.equal(bundles.builds.length, 3);
assert.equal(bundles.network.requests.length, 9);
assert.equal(bundles.network.upgrades, 0);
assert.equal(new Set(bundles.result.ids).size, 4);
for (const [k, v] of Object.entries(bundles.result)) if (!['ids', 'reads'].includes(k)) assert.equal(v, true, k);
const files = {},
  logs = [];
async function pin(f, log = false) {
  const bytes = await readFile(path.resolve(root, f));
  files[path.relative(root, path.resolve(root, f))] = hash(bytes);
  if (log) logs.push(f + '\n' + bytes);
  return bytes;
}
async function walk(dir) {
  for (const e of await readdir(dir, { withFileTypes: true })) {
    if (e.name === 'node_modules') continue;
    const f = path.join(dir, e.name);
    if (e.isDirectory()) await walk(f);
    else await pin(f);
  }
}
const installations = [
  { folder: prep.host, installed: prep.installed, commands: prep.commands },
  ...bundles.installations
];
assert.equal(new Set(installations.map(i => i.installed)).size, 4);
for (const i of installations) {
  assert.equal(await realpath(path.join(i.folder, 'node_modules/quasar-app-extension-nds-request-api')), i.installed);
  assert.ok(i.installed.startsWith(path.join(i.folder, 'node_modules') + path.sep));
  assert.equal(hash(await readFile(path.join(i.folder, 'vendor/request.tgz'))), profile.sha256);
  for (const [f, d] of Object.entries(artifact.hashes))
    assert.equal(hash(await readFile(path.join(i.installed, f))), d);
  assert.deepEqual(await json(path.join(i.folder, 'api-spec.json')), entryRuntimeSpec());
  for (const c of i.commands) {
    assert.equal(c.code, 0);
    await pin(c.file, true);
  }
  for (const f of ['package.json', 'pnpm-lock.yaml', 'api-spec.json', 'nds-api.config.json', '.gitattributes'])
    await pin(path.join(i.folder, f));
  await walk(path.join(i.folder, 'src/api'));
}
for (const i of bundles.installations) {
  assert.ok(i.commands[0].args.includes('--frozen-lockfile'));
  assert.equal(hash(await readFile(path.join(i.folder, 'pnpm-lock.yaml'))), i.lockSha256);
  assert.ok(i.viteEntry.startsWith(i.folder + path.sep));
  for (const [f, d] of Object.entries(i.generated)) assert.equal(hash(await readFile(path.join(i.folder, f))), d);
  for (const f of ['sample/sample.ts', 'sample/index.ts', 'index.ts', 'factory.ts', 'bind.ts'])
    assert.equal(
      hash(await readFile(path.join(i.folder, 'src/api', f))),
      hash(await readFile(path.join(prep.host, 'src/api', f)))
    );
}
for (const b of bundles.builds) {
  assert.equal(b.types.code, 0);
  await pin(b.types.log, true);
  const f = path.join(base, 'bundles', b.name, 'dist', b.name + '.js'),
    bytes = await pin(f);
  assert.equal(hash(bytes), b.sha256);
  assert.equal(bytes.byteLength, b.bytes);
  assert.ok(bytes.includes(Buffer.from('nds-api.instance-state/1')));
}
const fixtureHashes = {};
for (const [source, targets] of [
  ['platform-client-v3.ts.txt', [path.join(prep.host, 'src/platform-client.ts')]],
  ['platform-page-v3.vue', [path.join(prep.host, 'src/pages/Home.vue')]],
  ['platform-shell-v3.ts.txt', [path.join(base, 'bundles/shell/src/main.ts')]],
  [
    'platform-child-v3.ts.txt',
    ['child-a', 'child-b'].flatMap(n => ['main.ts', 'child.ts'].map(f => path.join(base, 'bundles', n, 'src', f)))
  ]
]) {
  const original = await pin(path.join(root, 'tests/fixtures/platform', source));
  fixtureHashes[source] = hash(original);
  for (const target of targets) assert.equal(hash(await pin(target)), hash(original));
}
const html = {};
for (const mode of ['dev', 'production']) {
  const bytes = await pin(path.join(base, mode + '.html'));
  assert.ok(!bytes.includes(Buffer.from('synthetic-global')));
  html[mode] = { bytes: bytes.length, sha256: hash(bytes) };
}
await walk(path.join(prep.host, 'dist/ssr'));
await pin(prep.productionDependencies.file, true);
for (const name of ['protocol.log', 'ssr-dev.log', 'ssr-production.log']) await pin(path.join(base, name), true);
await pin(path.join(base, 'bundles/protocol.log'), true);
for (const name of ['prepare.json', 'ssr-result.json', 'ssr-network.json', 'bundles/result.json'])
  await pin(path.join(base, name));
for (const part of ['prepare', 'ssr', 'bundles'])
  await pin(path.join(root, '.workbuddy', 'alpha10-platform-' + part + '-20261118.log'), true);
await pin('.workbuddy/alpha10-platform-governance-20261119.log', true);
const portsFile = '.workbuddy/alpha10-platform-ports-20261118.json',
  ports = await json(portsFile);
assert.ok(ports.completed && ports.availableAfterOwnedShutdown && ports.ports.length === 3);
await pin(portsFile);
for (const f of [
  profileFile,
  profile.installLock,
  profile.installLockSource,
  'scripts/verification/records/host/record-platform-hosts-v3.mjs',
  'scripts/verification/host/platform-profile-v3.mjs',
  'scripts/verification/host/platform-bundle-host-v3.mjs',
  'scripts/prepare-platform-v3.mjs',
  'scripts/verify-platform-v3.mjs',
  'scripts/verify-platform-bundles-v3.mjs',
  'scripts/distribution/audit.mjs',
  'scripts/serve-entry-runtime-v3.mjs',
  'scripts/cdp-profile-v3.mjs',
  'scripts/distribution/rebuild-host.mjs'
])
  await pin(f);
const priorFile = 'docs/verification/dev17-alpha9-platform-20261116.json';
assert.equal(
  hash(await readFile(path.join(root, priorFile))),
  hash(execFileSync('git', ['show', 'b272b04:' + priorFile], { cwd: root, maxBuffer: 8 * 1024 * 1024 }))
);
await pin(priorFile);
assert.equal(execFileSync('git', ['diff', 'b272b04', '--name-only', '--', 'ae/'], { cwd: root, encoding: 'utf8' }), '');
const result = {
  version: 1,
  date: profile.date,
  sourceVerificationBase: 'b272b04',
  candidate: { version: artifact.version, sha256: artifact.sha256, criticalHashes: artifact.hashes },
  environment: { node: process.version, platform: process.platform, arch: process.arch, browser: ssr.browser },
  preparation: prep,
  installLockSnapshot: { file: profile.installLock, source: profile.installLockSource, sha256: hash(lock) },
  ssr,
  bundles,
  fixtureHashes,
  html,
  ports,
  files,
  boundary:
    'SSR host client-only, dev and production; server7 SDK+4 generated imports safe, rejected init with0 credentials/I/O, client12HTTP/2WS. Three actual separate frozen installs/generation/typechecked production bundles,9HTTP with borrowed/private isolation, four distinct instances and no default fallback. 69 actual client modules per install match same alpha.10 archive. No source symlink/SDK externalization. No new templ SSR conversion, shared physical-stream/refresh ownership, iframe/realm, full microfrontend framework, server-side SSR requests, platform/browser matrix, naturalGC/long/RSS/full-resource or real backend acceptance. Original alpha.9 evidence preserved. No CI/push/publication.'
};
const clean = s => s.replaceAll(root, '<AE>').replaceAll('/Users/bobliuhuan', '<HOME>');
const tag = 'alpha' + profile.version.match(/alpha\.(\d+)$/u)[1],
  stem = path.join(root, 'docs/verification/dev17-' + tag + '-platform-' + profile.date.replaceAll('-', ''));
await writeFile(stem + '.json', clean(JSON.stringify(result, null, 2)) + '\n');
await writeFile(stem + '.txt', clean(logs.join('\n\n')).trimEnd() + '\n');
console.log(
  JSON.stringify({
    candidate: artifact.version,
    modules: Object.keys(artifact.hashes).length,
    installations: 4,
    ssrModes: 2,
    ssrHttp: 12,
    ssrWs: 2,
    bundleHttp: 9,
    distinctInstanceIds: 4,
    seedHash: hash(lock),
    legacyEvidencePreserved: true
  })
);
