import assert from 'node:assert/strict';
import { readFile, writeFile, realpath } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { auditTarball } from '../../../distribution/audit.mjs';
import { entryRuntimeSpec } from '../../../../tests/fixtures/resources/cases/entry-runtime-spec-v3.mjs';
assert.equal(process.versions.node, '22.22.2');
const root = path.resolve(import.meta.dirname, '../../../..'),
  base = path.join(root, '.workbuddy/platform-alpha8-20261116');
const json = async file => JSON.parse(await readFile(file, 'utf8'));
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const p = await json(path.join(base, 'prepare.json')),
  ssr = await json(path.join(base, 'ssr-result.json')),
  bundles = await json(path.join(base, 'bundles/result.json'));
const artifact = await auditTarball(p.artifact.file, Object.keys(p.artifact.hashes));
for (const result of [ssr, bundles])
  for (const key of ['activeHttp', 'activeSse', 'activeWs']) assert.equal(result.network[key], 0);
assert.equal(artifact.sha256, '64d10ecb4776d363a10308613d741537810850e276d4b5a92689400e597e1499');
assert.equal(hash(await readFile(path.join(p.host, 'vendor/request.tgz'))), artifact.sha256);
assert.equal(await realpath(path.join(p.host, 'node_modules/quasar-app-extension-nds-request-api')), p.installed);
for (const [f, h] of Object.entries(artifact.hashes)) assert.equal(hash(await readFile(path.join(p.installed, f))), h);
assert.ok(ssr.completed && ssr.stopped && !ssr.failure && bundles.completed && bundles.stopped && !bundles.failure);
assert.equal(ssr.sha256, artifact.sha256);
assert.equal(bundles.sha256, artifact.sha256);
assert.ok(
  p.commands.every(x => x.code === 0) && p.rebuild.every(x => x.code === 0) && p.productionDependencies.code === 0
);
assert.deepEqual(
  ssr.phases.map(x => x.mode),
  ['dev', 'production']
);
for (const phase of ssr.phases) {
  assert.equal(phase.htmlStatus, 200);
  assert.equal(phase.serverProtocolCalls, 0);
  assert.equal(phase.serverState, 'uninitialized');
  for (const k of ['body', 'full', 'http', 'error', 'sse', 'ws']) assert.equal(phase.result[k], true);
  assert.equal(phase.result.configure, 1);
  assert.equal(phase.result.credentials, 5);
  assert.deepEqual(phase.errors, []);
}
assert.deepEqual(ssr.serverProbe, {
  safeImports: 7,
  state: 'uninitialized',
  io: 0,
  reads: 0,
  diagnostic: 'API_PLATFORM_UNSUPPORTED'
});
assert.equal(ssr.network.requests.length, 12);
assert.equal(ssr.network.upgrades, 2);
assert.equal(bundles.network.requests.length, 9);
assert.equal(bundles.builds.length, 3);
for (const k of ['activeHttp', 'activeSse', 'activeWs']) {
  assert.equal(ssr.network[k], 0);
  assert.equal(bundles.network[k], 0);
}
for (const [k, v] of Object.entries(bundles.result)) if (!['reads', 'ids'].includes(k)) assert.equal(v, true, k);
assert.equal(new Set(bundles.result.ids).size, 4);
for (const b of bundles.builds) {
  assert.equal(b.types.code, 0);
  assert.equal(hash(await readFile(path.join(base, 'bundles', b.name, 'dist', b.name + '.js'))), b.sha256);
}
const fixtureHashes = {};
for (const [repo, host] of [
  ['platform-client-v3.ts.txt', 'src/platform-client.ts'],
  ['platform-page-v3.vue', 'src/pages/Home.vue']
]) {
  const a = await readFile(path.join(root, 'tests/fixtures/platform', repo));
  assert.equal(hash(a), hash(await readFile(path.join(p.host, host))));
  fixtureHashes[repo] = hash(a);
}
const generatedHashes = {};
const specBytes = await readFile(path.join(p.host, 'api-spec.json'));
assert.deepEqual(JSON.parse(specBytes), entryRuntimeSpec());
for (const f of ['sample/sample.ts', 'sample/index.ts', 'index.ts', 'factory.ts', 'bind.ts'])
  generatedHashes[f] = hash(await readFile(path.join(p.host, 'src/api', f)));
const html = {};
for (const mode of ['dev', 'production']) {
  const b = await readFile(path.join(base, mode + '.html'));
  assert.ok(!b.includes(Buffer.from('synthetic-global')));
  html[mode] = { sha256: hash(b), bytes: b.length };
}
const failures = [];
for (const folder of [
  'first-production-missing-deps',
  'attempt2-network-failed',
  'attempt3-expected-error-log',
  'attempt4-csp-confirmed'
]) {
  const r = await json(path.join(base, folder, 'ssr-result.json'));
  assert.equal(r.completed, false);
  failures.push({
    folder,
    failure: r.failure,
    observations: r.observations ?? [],
    http: r.network.requests.length,
    ws: r.network.upgrades
  });
}
const authDiagnostic = await json(path.join(root, '.workbuddy/platform-auth-preflight-diagnostic.json'));
assert.equal(authDiagnostic.errorCode, 'AUTH_PROVIDER_MISSING');
assert.equal(authDiagnostic.io, 0);
const scripts = [
  'scripts/prepare-platform-v3.mjs',
  'scripts/verify-platform-v3.mjs',
  'scripts/verify-platform-bundles-v3.mjs',
  'scripts/verification/records/host/record-platform-v3.mjs',
  'scripts/serve-entry-runtime-v3.mjs',
  'scripts/cdp-profile-v3.mjs',
  'tests/fixtures/resources/cases/entry-runtime-spec-v3.mjs',
  'tests/fixtures/platform/platform-client-v3.ts.txt',
  'tests/fixtures/platform/platform-page-v3.vue',
  'tests/fixtures/platform/platform-child-v3.ts.txt',
  'tests/fixtures/platform/platform-shell-v3.ts.txt'
];
const scriptHashes = Object.fromEntries(
  await Promise.all(scripts.map(async f => [f, hash(await readFile(path.join(root, f)))]))
);
const clean = s =>
  s
    .replaceAll(root, '<AE>')
    .replace(/\/Users\/[^/]+\//gu, '<USER_HOME>/')
    .replace(/\u001b\[[0-9;]*[A-Za-z]/gu, '');
const record = {
  version: 1,
  date: '2026-11-16',
  candidate: { version: artifact.version, sha256: artifact.sha256, hashes: artifact.hashes },
  preparation: p,
  ssr,
  bundles,
  fixtureHashes,
  generatedHashes,
  inputSha256: hash(specBytes),
  html,
  failures,
  authDiagnostic,
  scriptHashes,
  notVerified: [
    'Minimum/stable browser and Windows matrix',
    'In-flight shared refresh during child unmount, shared connection consumers, incompatible SDK versions/realms',
    'SSR server requests/prefetch and framework-specific microfrontend adaptation remain outside first-release scope',
    'Overnight/natural-GC/background/RSS resource work and real backend authentication/persistence'
  ]
};
const out = path.join(root, 'docs/verification/dev17-alpha8-platform-20261116');
await writeFile(out + '.json', clean(JSON.stringify(record, null, 2)) + '\n');
const logFiles = [
  'platform-prepare-20261116.log',
  'platform-prepare-corrected-20261116.log',
  'platform-ssr-run-20261116.log',
  'platform-ssr-csp-confirm-20261116.log',
  'platform-final-ssr-20261116.log',
  'platform-bundles-20261116.log',
  'platform-bundles-pass-20261116.log'
];
let logs = '';
for (const f of logFiles) logs += '\n=== ' + f + ' ===\n' + (await readFile(path.join(root, '.workbuddy', f), 'utf8'));
for (const c of [...p.commands, ...p.rebuild])
  logs += '\n=== actual host command ===\n' + (await readFile(c.file, 'utf8'));
logs += '\n=== production output install ===\n' + (await readFile(p.productionDependencies.file, 'utf8'));
for (const b of bundles.builds) logs += '\n=== bundle strict types ===\n' + (await readFile(b.types.log, 'utf8'));
await writeFile(out + '.txt', clean(logs).trimEnd() + '\n');
console.log(
  JSON.stringify({
    candidate: artifact.sha256,
    ssr: ['dev', 'production'],
    http: 12,
    ws: 2,
    bundles: 3,
    bundleHttp: 9,
    sourceAndInstalledHashesVerified: true,
    failuresPreserved: failures.length
  })
);
