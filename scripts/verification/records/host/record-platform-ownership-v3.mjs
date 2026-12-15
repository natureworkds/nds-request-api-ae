import assert from 'node:assert/strict';
import { readFile, writeFile, realpath } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { platformProfile } from '../../host/platform-profile-v3.mjs';
import { auditTarball } from '../../../distribution/audit.mjs';
assert.equal(process.versions.node, '22.22.2');
const root = path.resolve(import.meta.dirname, '../../../..');
const { profile: platform, base: parent } = await platformProfile();
const prep = JSON.parse(await readFile(path.join(parent, 'prepare.json'), 'utf8'));
const r = JSON.parse(await readFile(path.join(parent, 'ownership/result.json'), 'utf8'));
const profileFile = 'tests/fixtures/platform/platform-ownership-profile-v3.json';
const profile = JSON.parse(await readFile(path.join(root, profileFile), 'utf8'));
const hash = b => createHash('sha256').update(b).digest('hex');
const artifact = await auditTarball(prep.artifact.file, [
  'dist/client/runtime.js',
  'dist/client/auth.js',
  'dist/client/core/state.js',
  'dist/client/core/recovery-task.js',
  'dist/client/streams/consumers.js',
  'dist/client/sse.js',
  'dist/client/ws.js'
]);
assert.equal(artifact.sha256, platform.sha256);
assert.equal(r.sha256, artifact.sha256);
assert.equal(hash(await readFile(path.join(prep.host, 'vendor/request.tgz'))), artifact.sha256);
assert.equal(await realpath(path.join(prep.host, 'node_modules/quasar-app-extension-nds-request-api')), prep.installed);
assert.ok(prep.installed.startsWith(path.join(prep.host, 'node_modules') + path.sep));
assert.ok(r.completed && r.stopped && !r.failure);
assert.deepEqual(r.exceptions, []);
for (const [f, h] of Object.entries(artifact.hashes))
  assert.equal(hash(await readFile(path.join(prep.installed, f))), h);
const resultKeys = [
  'oneBorrowerUnmount',
  'lastBorrowerUnmount',
  'ownerRevokesLatePublish',
  'sharedSse',
  'sharedWs',
  'legacyRejected',
  'noDefaultFallback'
];
for (const k of resultKeys) assert.equal(r.result[k], true);
assert.equal(new Set(r.result.ids).size, 4);
assert.deepEqual(r.diagnostics.recovery, [
  {
    mode: 'one',
    refreshes: 1,
    aborted: false,
    current: true,
    callbackCompleted: true,
    old: 2,
    fresh: 1,
    credentialVersion: 1
  },
  {
    mode: 'all',
    refreshes: 1,
    aborted: false,
    current: true,
    callbackCompleted: true,
    old: 2,
    fresh: 1,
    credentialVersion: 1
  },
  {
    mode: 'owner',
    refreshes: 1,
    aborted: true,
    current: false,
    callbackCompleted: true,
    old: 2,
    fresh: 0,
    credentialVersion: 0
  }
]);
assert.deepEqual(r.diagnostics.streams, [
  { afterA: { sse: 1, ws: 1 }, afterB: { sse: 1, ws: 1 }, wireSse: 1, wireWs: 1, borrowerCallbacks: [1, 2] }
]);
assert.deepEqual(r.diagnostics.compatibility, [
  { legacyVersion: '2.0.0', realLegacyRejections: 3, serializedRejections: 3, legacyActive: 0, invalidNetwork: 0 }
]);
assert.equal(r.network.requests.length, 11);
assert.equal(r.network.upgrades, 1);
for (const k of ['activeHttp', 'activeSse', 'activeWs']) assert.equal(r.network[k], 0);
const old = path.join(root, profile.legacy);
assert.equal(hash(await readFile(old)), r.legacy.sha256);
const module = 'package/dist/client/core/api.js';
const bytes = execFileSync('tar', ['-xOf', old, module]);
assert.equal(hash(bytes), r.legacy.moduleSha256);
const extracted = path.join(parent, 'ownership/legacy', module);
assert.deepEqual(await readFile(extracted), bytes);
const ky = createRequire(path.join(prep.installed, 'package.json')).resolve('ky');
assert.equal(hash(await readFile(ky)), r.legacy.borrowedKyEntrySha256);
assert.equal(r.legacy.borrowedKyVersion, '2.0.0');
assert.equal(
  await realpath(createRequire(path.join(parent, 'ownership/legacy/package/package.json')).resolve('ky')),
  await realpath(ky)
);
const files = {};
for (const b of r.builds) {
  assert.equal(b.types.code, 0);
  const file = path.join(parent, 'ownership', b.name, 'dist', b.name + '.js');
  const bytes = await readFile(file);
  assert.equal(bytes.length, b.bytes);
  assert.equal(hash(bytes), b.sha256);
  files[b.name] = b.sha256;
  if (b.name !== 'legacy') {
    const source = b.name === 'shell' ? profile.shell : profile.child;
    assert.deepEqual(
      await readFile(path.join(parent, 'ownership', b.name, 'src/main.ts')),
      await readFile(path.join(root, 'tests/fixtures/platform', source))
    );
  }
  for (const f of ['sample/sample.ts', 'sample/index.ts', 'index.ts', 'factory.ts', 'bind.ts'])
    assert.deepEqual(
      await readFile(path.join(parent, 'ownership', b.name, 'src/api', f)),
      await readFile(path.join(prep.host, 'src/api', f))
    );
}
assert.deepEqual(
  r.builds.map(b => b.name),
  ['child-a', 'child-b', 'legacy', 'shell']
);
assert.deepEqual(
  await readFile(path.join(parent, 'ownership/shell/src/support.ts')),
  await readFile(path.join(root, 'tests/fixtures/platform', profile.support))
);
if (platform.separateBundleInstalls) {
  assert.equal(r.installations.length, 3);
  assert.equal(new Set(r.installations.map(i => i.installed)).size, 3);
  for (const i of r.installations) {
    assert.ok(i.installed.startsWith(path.join(i.folder, 'node_modules') + path.sep));
    assert.equal(await realpath(path.join(i.folder, 'node_modules/quasar-app-extension-nds-request-api')), i.installed);
    for (const [file, digest] of Object.entries(artifact.hashes))
      assert.equal(hash(await readFile(path.join(i.installed, file))), digest);
    assert.equal(hash(await readFile(path.join(i.folder, 'vendor/request.tgz'))), artifact.sha256);
    for (const cmd of i.commands) assert.equal(cmd.code, 0);
  }
}
const scripts = [
  'scripts/verify-platform-bundles-v3.mjs',
  'scripts/verification/records/host/record-platform-ownership-v3.mjs',
  'scripts/serve-entry-runtime-v3.mjs',
  'scripts/cdp-profile-v3.mjs',
  profileFile,
  'tests/fixtures/platform/' + profile.child,
  'tests/fixtures/platform/' + profile.shell,
  'tests/fixtures/platform/' + profile.support
];
const scriptHashes = Object.fromEntries(
  await Promise.all(scripts.map(async f => [f, hash(await readFile(path.join(root, f)))]))
);
const logs = platform.separateBundleInstalls
  ? ['platform-alpha9-ownership-20261116.log']
  : [
      'platform-ownership-20261116.log',
      'platform-ownership-retry-20261116.log',
      'platform-ownership-final-20261116.log',
      'platform-ownership-pass-20261116.log',
      'platform-ownership-complete-20261116.log'
    ];
const failures = await Promise.all(
  logs.slice(0, -1).map(async f => ({ file: f, sha256: hash(await readFile(path.join(root, '.workbuddy', f))) }))
);
const clean = s =>
  s
    .replaceAll(root, '<AE>')
    .replace(/\/Users\/[^/]+\//gu, '<USER_HOME>/')
    .replace(/\u001b\[[0-9;]*[A-Za-z]/gu, '');
const record = {
  version: 1,
  date: '2026-11-16',
  node: process.version,
  candidate: { version: artifact.version, sha256: artifact.sha256, hashes: artifact.hashes },
  profile,
  result: r,
  files,
  generatedInput: {
    sourceSha256: hash(await readFile(path.join(prep.host, 'api-spec.json'))),
    sampleSha256: hash(await readFile(path.join(prep.host, 'src/api/sample/sample.ts'))),
    provenance: platform.separateBundleInstalls
      ? 'Three separate alpha.9 installations and CLI pull/apply trees, plus extracted legacy negative fixture; no new SSR run'
      : 'Reused actual alpha8 CLI-generated tree from the separately recorded SSR host; not a new pull/apply or SSR run'
  },
  scriptHashes,
  failures,
  notVerified: [
    'Other incompatible releases, arbitrary instances/realms and framework-specific integration',
    'Cross-instance coordination of rotating refresh tokens; non-idempotent write replay',
    'Minimum/stable browser and Windows matrix, background/natural-GC/overnight/RSS',
    'Real backend authentication/ticket/persistence; server-side SSR requests remain out of scope'
  ]
};
const output = path.join(root, `docs/verification/dev17-alpha${platform.version.split('.').at(-1)}-ownership-20261116`);
await writeFile(output + '.json', clean(JSON.stringify(record, null, 2)) + '\n');
let text = '';
for (const file of logs)
  text += '\n=== ' + file + ' ===\n' + (await readFile(path.join(root, '.workbuddy', file), 'utf8'));
for (const b of r.builds) text += '\n=== ' + b.name + ' strict types ===\n' + (await readFile(b.types.log, 'utf8'));
for (const i of r.installations ?? [])
  for (const c of i.commands) text += '\n=== independent application ===\n' + (await readFile(c.file, 'utf8'));
await writeFile(output + '.txt', clean(text).trimEnd() + '\n');
console.log(
  JSON.stringify({
    candidate: artifact.sha256,
    oldCandidate: r.legacy.sha256,
    builds: 4,
    http: 11,
    ws: 1,
    refreshCases: 3,
    invalidBinds: 6,
    allStopped: r.stopped,
    scope: 'Local Chrome installed bundle ownership cases; not full platform acceptance'
  })
);
