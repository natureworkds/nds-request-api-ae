import assert from 'node:assert/strict';
import { readFile, writeFile, realpath, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { platformProfile } from '../../host/platform-profile-v3.mjs';
import { auditClientTarball } from '../../../distribution/audit.mjs';

assert.equal(process.version, 'v22.22.2');
const root = path.resolve(import.meta.dirname, '../../../..');
const input = name => {
  const i = process.argv.indexOf(name);
  assert.ok(i >= 0 && process.argv[i + 1], 'Use explicit ' + name);
  const f = process.argv[i + 1];
  assert.ok(!path.isAbsolute(f) && !f.split('/').includes('..'));
  return f;
};
const platformFile = input('--platform-profile');
const ownerFile = input('--ownership-profile');
const { profile: platform, base: parent } = await platformProfile();
const json = async f => JSON.parse(await readFile(path.resolve(root, f), 'utf8'));
const hash = b => createHash('sha256').update(b).digest('hex');
const profile = await json(ownerFile);
assert.match(profile.date, /^\d{4}-\d{2}-\d{2}$/u);
assert.match(profile.output, /^[a-z0-9-]+$/u);
const base = path.join(parent, profile.output);
const prep = await json(path.join(parent, 'prepare.json'));
const r = await json(path.join(base, 'result.json'));
const portsFile = '.workbuddy/alpha10-owner-ports-20261119.json';
const ports = await json(portsFile);
assert.equal(ports.availableAfterOwnedShutdown, true);
assert.deepEqual(ports.ports, [9560, 9561, 9570]);
const artifact = await auditClientTarball(prep.artifact.file);
assert.equal(artifact.sha256, platform.sha256);
assert.equal(artifact.version, platform.version);
assert.deepEqual(prep.artifact.hashes, artifact.hashes);
assert.equal(r.sha256, artifact.sha256);
assert.equal(r.date, profile.date);
assert.ok(r.completed && r.stopped && !r.failure);
assert.deepEqual(r.exceptions, []);
for (const [k, v] of Object.entries(r.result)) if (k !== 'ids') assert.equal(v, true, k);
assert.equal(new Set(r.result.ids).size, profile.expectedIds);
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
assert.deepEqual(
  r.builds.map(b => b.name),
  ['child-a', 'child-b', 'legacy', 'shell']
);
assert.equal(r.installations.length, 3);
assert.equal(new Set(r.installations.map(i => i.installed)).size, 3);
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
    const f = path.join(dir, e.name);
    if (e.isDirectory()) await walk(f);
    else await pin(f);
  }
}
for (const i of r.installations) {
  assert.notEqual(i.installed, prep.installed);
  assert.ok(i.installed.startsWith(path.join(i.folder, 'node_modules') + path.sep));
  assert.equal(await realpath(path.join(i.folder, 'node_modules/quasar-app-extension-nds-request-api')), i.installed);
  assert.equal(hash(await readFile(path.join(i.folder, 'vendor/request.tgz'))), artifact.sha256);
  for (const [f, h] of Object.entries(artifact.hashes))
    assert.equal(hash(await readFile(path.join(i.installed, f))), h);
  assert.deepEqual(
    i.commands.map(c => c.args),
    [
      ['install', '--frozen-lockfile'],
      ['exec', 'nds-api', 'pull'],
      ['exec', 'nds-api', 'apply']
    ]
  );
  for (const c of i.commands) {
    assert.equal(c.code, 0);
    await pin(c.file, true);
  }
  assert.equal(hash(await readFile(path.join(i.folder, 'pnpm-lock.yaml'))), i.lockSha256);
  assert.equal(hash(await readFile(path.join(i.folder, 'api-spec.json'))), i.inputSha256);
  assert.equal(i.inputSha256, hash(await readFile(path.join(prep.host, 'api-spec.json'))));
  assert.ok(i.viteEntry.startsWith(i.folder + path.sep));
  for (const [f, h] of Object.entries(i.generated)) assert.equal(hash(await readFile(path.join(i.folder, f))), h);
  for (const f of ['package.json', 'pnpm-lock.yaml', 'api-spec.json', 'nds-api.config.json', '.gitattributes'])
    await pin(path.join(i.folder, f));
}
for (const b of r.builds) {
  const folder = path.join(base, b.name);
  assert.equal(b.types.code, 0);
  await pin(b.types.log, true);
  const bytes = await pin(path.join(folder, 'dist', b.name + '.js'));
  assert.equal(bytes.length, b.bytes);
  assert.equal(hash(bytes), b.sha256);
  if (b.name !== 'legacy') {
    assert.ok(bytes.includes(Buffer.from('nds-api.instance-state/1')));
    const fixture = path.join(root, 'tests/fixtures/platform', b.name === 'shell' ? profile.shell : profile.child);
    assert.deepEqual(await pin(path.join(folder, 'src/main.ts')), await pin(fixture));
    if (b.name !== 'shell') assert.deepEqual(await pin(path.join(folder, 'src/child.ts')), await readFile(fixture));
  }
  for (const f of ['sample/sample.ts', 'sample/index.ts', 'index.ts', 'factory.ts', 'bind.ts']) {
    assert.deepEqual(
      await readFile(path.join(folder, 'src/api', f)),
      await readFile(path.join(prep.host, 'src/api', f))
    );
  }
  await pin(path.join(folder, 'tsconfig.json'));
  await walk(path.join(folder, 'src/api'));
}
assert.deepEqual(
  await pin(path.join(base, 'shell/src/support.ts')),
  await pin(path.join(root, 'tests/fixtures/platform', profile.support))
);
const legacyBytes = await pin(profile.legacy);
assert.equal(hash(legacyBytes), r.legacy.sha256);
assert.equal(r.legacy.version, '2.0.0');
const module = 'package/dist/client/core/api.js';
const extracted = await pin(path.join(base, 'legacy', module));
assert.equal(hash(extracted), r.legacy.moduleSha256);
assert.deepEqual(extracted, execFileSync('tar', ['-xOf', profile.legacy, module], { cwd: root }));
const ky = createRequire(path.join(prep.installed, 'package.json')).resolve('ky');
assert.equal(r.legacy.borrowedKyVersion, '2.0.0');
assert.equal(hash(await readFile(ky)), r.legacy.borrowedKyEntrySha256);
assert.equal(
  await realpath(createRequire(path.join(base, 'legacy/package/package.json')).resolve('ky')),
  await realpath(ky)
);
for (const f of [
  platformFile,
  ownerFile,
  path.join(parent, 'prepare.json'),
  path.join(parent, 'protocol.json'),
  path.join(base, 'result.json'),
  '.workbuddy/platform-alpha10-ownership-20261119.log',
  '.workbuddy/alpha10-owner-sandbox-20261119.txt',
  '.workbuddy/alpha10-owner-governance-before-report-20261119.log',
  '.workbuddy/alpha10-owner-governance-20261119.log',
  portsFile,
  path.join(base, 'protocol.log')
])
  await pin(f, f.endsWith('.log') || f.endsWith('.txt'));
for (const f of [
  'scripts/verification/records/host/record-current-ownership-v3.mjs',
  'scripts/verify-platform-bundles-v3.mjs',
  'scripts/verification/host/platform-bundle-host-v3.mjs',
  'scripts/verification/host/platform-profile-v3.mjs',
  'scripts/distribution/audit.mjs',
  'scripts/distribution/rebuild-process.mjs',
  'scripts/serve-entry-runtime-v3.mjs',
  'scripts/cdp-profile-v3.mjs'
])
  await pin(f);
for (const f of [
  'docs/verification/dev17-alpha10-platform-20261118.json',
  'docs/verification/dev17-alpha9-ownership-20261116.json'
]) {
  const bytes = await pin(f);
  assert.equal(
    hash(bytes),
    hash(execFileSync('git', ['show', '7167057:' + f], { cwd: root, maxBuffer: 8 * 1024 * 1024 }))
  );
}
assert.equal(execFileSync('git', ['diff', '7167057', '--name-only', '--', 'ae/'], { cwd: root, encoding: 'utf8' }), '');
const clean = s =>
  s
    .replaceAll(root, '<AE>')
    .replaceAll('/Users/bobliuhuan', '<HOME>')
    .replace(/\u001b\[[0-9;]*[A-Za-z]/gu, '');
const record = {
  version: 1,
  date: profile.date,
  sourceVerificationBase: '7167057',
  candidate: { version: artifact.version, sha256: artifact.sha256, hashes: artifact.hashes },
  environment: { node: process.version, platform: process.platform, arch: process.arch, browser: r.browser },
  profile,
  reusedPreparation: { file: path.relative(root, path.join(parent, 'prepare.json')), date: prep.date, host: prep.host },
  result: r,
  ports,
  files,
  notVerified: [
    'Real refresh HTTP endpoint, backend tokens/tickets and persistence; host callback is a controlled cooperative gate and synthetic store publication',
    'Concurrent private-instance refresh and cross-instance rotating-token coordination; hostile host callbacks; non-idempotent replay',
    'Shared-connection reconnect/overflow/last-all-consumers-without-owner and long-term heap retention; current case retains owner consumers',
    'Other incompatible versions, arbitrary realms, microfrontend frameworks, iframe/cross-window sharing',
    'Windows and minimum/stable browser matrix; long/natural-GC/overnight/background/RSS/full-resource acceptance',
    'No new SSR/templ run; prior alpha.10 evidence preserved. Server-side SSR requests remain out of scope'
  ]
};
const tag = platform.version.match(/alpha\.(\d+)$/u)[1];
const stem = path.join(root, 'docs/verification/dev17-alpha' + tag + '-ownership-' + profile.date.replaceAll('-', ''));
await writeFile(stem + '.json', clean(JSON.stringify(record, null, 2)) + '\n');
await writeFile(stem + '.txt', clean(logs.join('\n\n')).trimEnd() + '\n');
console.log(
  JSON.stringify({
    candidate: artifact.version,
    modules: Object.keys(artifact.hashes).length,
    freshInstalls: 3,
    builds: 4,
    strictTypeChecks: 4,
    http: 11,
    ws: 1,
    refreshCases: 3,
    invalidBinds: 6,
    pinnedFiles: Object.keys(files).length,
    completed: r.completed,
    stopped: r.stopped
  })
);
