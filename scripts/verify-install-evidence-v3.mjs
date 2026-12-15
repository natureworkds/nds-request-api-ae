import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, writeFile, readdir, realpath } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Collect an already finished local run; never run an installer or browser here.
const root = fileURLToPath(new URL('../', import.meta.url)).replace(/\/$/u, '');
const base = path.join(root, '.workbuddy/install-v3');
const read = async file => JSON.parse(await readFile(file, 'utf8'));
const hash = async file =>
  createHash('sha256')
    .update(await readFile(file))
    .digest('hex');
const state = await read(path.join(base, 'session.json'));
assert.equal(state.version, '3.0.0-alpha.6', 'This collector preserves the registered 20261107 run only');
assert.equal(state.phase, 'finished');
assert.equal(await hash(state.artifact.file), state.artifact.sha256);
const relative = file => path.relative(root, file).split(path.sep).join('/');
const browser = {};
for (const name of ['ts-before', 'ts-hmr', 'ts-late', 'ts-destroy', 'js-auto', 'js-manual', 'js-manual-hmr'])
  browser[name] = await read(path.join(base, `a6-${name}.json`));
const before = browser['ts-before'];
const hmr = browser['ts-hmr'];
assert.equal(before.result, 'v1');
assert.equal(hmr.result, 'v2');
assert.notEqual(hmr.instance, before.instance);
assert.equal(hmr.previous, 'destroyed');
for (const name of ['ts-before', 'ts-hmr', 'ts-late', 'ts-destroy']) assert.equal(browser[name].isolated, 'isolated');
assert.equal(browser['ts-late'].result, 'v3');
assert.equal(browser['ts-late'].configuring, 'v3');
assert.equal(browser['ts-destroy'].instance, 'none');
assert.equal(browser['ts-destroy'].error, 'API_DEFAULT_NOT_READY');
assert.equal(browser['js-auto'].result, 'v1');
assert.equal(browser['js-manual'].result, 'manual');
assert.equal(browser['js-manual-hmr'].result, 'manual');
assert.equal(browser['js-manual'].instance, browser['js-manual-hmr'].instance);
const requests = await read(path.join(state.directory, 'requests.json'));
assert.deepEqual(
  requests.map(r => r.path),
  [
    '/v1/read',
    '/isolated/read',
    '/v2/read',
    '/v3/read',
    '/v3/read',
    '/isolated/read',
    '/v1/read',
    '/manual/read',
    '/manual/read'
  ]
);
assert.ok(requests.every(r => r.method === 'GET'));
const consoleLogs = {};
for (const kind of ['ts', 'js']) {
  consoleLogs[kind] = await readFile(path.join(base, `a6-console-${kind}.txt`), 'utf8');
  assert.match(consoleLogs[kind], /Errors: 0, Warnings: 0/u);
}
let logs = '';
let generated = '';
const hosts = [];
for (const host of state.hosts) {
  assert.equal(Object.keys(host.checks).length, 7);
  assert.ok(Object.values(host.checks).every(v => v === true));
  assert.equal(await hash(path.join(host.root, 'vendor/request.tgz')), state.artifact.sha256);
  assert.ok(host.installed.startsWith(path.join(host.root, 'node_modules') + path.sep));
  assert.equal(await realpath(host.root), host.root);
  for (const [file, expected] of Object.entries(host.protectedHashes))
    assert.equal(await hash(path.join(host.root, file)), expected, file);
  const exports = await read(path.join(host.logs, 'exports.json'));
  assert.equal(exports.version, state.version);
  assert.ok(exports.importSafe && exports.noServerRequest && exports.pendingStreamsNotAdvertised);
  for (const file of (await readdir(host.logs)).filter(f => f.endsWith('.txt')).sort()) {
    const text = await readFile(path.join(host.logs, file), 'utf8');
    logs += `\n=== ${host.ts ? 'TS' : 'JS'}/${file} ===\n` + text;
  }
  for (const file of ['src/api/sample/sample.ts', 'src/api/factory.ts', 'src/typed-usage.ts'])
    generated += `\n=== ${host.ts ? 'TS' : 'JS'}/${file} ===\n` + (await readFile(path.join(host.root, file), 'utf8'));
  hosts.push({
    language: host.ts ? 'TS' : 'JS',
    root: relative(host.root),
    installation: 'actual file tarball under host node_modules; no source link',
    checks: host.checks,
    exports,
    afterExplicitMigrationRetainedHashes: host.protectedHashes,
    postRemovalLockSha256: await hash(path.join(host.root, 'pnpm-lock.yaml'))
  });
}
logs = logs.replace(/\u001b\[[0-9;]*[A-Za-z]/gu, '');
for (const host of state.hosts) logs = logs.split(host.root).join(`{${host.ts ? 'TS' : 'JS'}_HOST}`);
logs = logs.split(root).join('{WORKSPACE}');
const output = path.join(root, 'docs/verification/rebuild-install-20261107');
await writeFile(output + '-hosts.txt', logs);
await writeFile(output + '-generated.txt', generated);
const suites = [];
for (const [suffix, count] of [
  ['-focused', 20],
  ['', 448],
  ['-governance', 10]
]) {
  const file = output + suffix + '.txt';
  const text = await readFile(file, 'utf8');
  assert.match(text, new RegExp(`# tests ${count}\\b`, 'u'));
  assert.match(text, /# fail 0\b/u);
  suites.push({ path: relative(file), sha256: await hash(file), passed: count });
}
const candidates = await read(path.join(base, 'candidates.json'));
candidates.push({
  version: state.version,
  sha256: state.artifact.sha256,
  file: relative(state.artifact.file),
  status: 'locally-verified-partial-candidate',
  reason:
    'Same archive installed in JS/TS hosts, real Chrome HMR/HTTP and real uninvoke/remove; complete SDK and platform acceptance pending.'
});
for (const candidate of candidates) assert.equal(await hash(path.join(root, candidate.file)), candidate.sha256);
const sources = {};
const files = [
  'package.json',
  'pnpm-lock.yaml',
  'ae/package.json',
  'ae/tsconfig.build.json',
  'ae/src/client/runtime.ts',
  'ae/src/client/quasar.ts',
  'ae/src/client/quasar-setup.ts',
  'ae/src/client/quasar-owner.ts',
  'ae/src/client/quasar-boot.ts',
  'ae/src/index.js',
  'ae/src/install.js',
  'ae/src/uninstall.js',
  'ae/src/runtime/host-config.js',
  'ae/src/runtime/extension-boot.js',
  'scripts/verify-install-v3.mjs',
  'scripts/verify-distribution.mjs',
  'scripts/verify-install-evidence-v3.mjs',
  'scripts/serve-install-v3.mjs',
  'scripts/change-install-v3.mjs',
  'scripts/finish-install-v3.mjs',
  'scripts/distribution/rebuild-host.mjs',
  'scripts/distribution/rebuild-process.mjs',
  'scripts/distribution/audit.mjs',
  'tests/integration/integration-v3-files.test.mjs',
  'tests/integration/integration-v3-owner.test.mjs',
  'tests/fixtures/host/install-exports-v3.mjs.txt'
];
for (const file of files) sources[file] = await hash(path.join(root, file));
await writeFile(
  output + '.json',
  JSON.stringify(
    {
      schemaVersion: 1,
      date: '2026-11-07',
      platform: process.platform,
      arch: process.arch,
      node: process.version,
      pnpm: '10.29.2',
      phase: state.phase,
      artifact: { file: relative(state.artifact.file), version: state.version, sha256: state.artifact.sha256 },
      candidates,
      hosts,
      browser,
      consoleLogs,
      requests,
      suites,
      sourceSha256: sources,
      hostsLog: { path: relative(output + '-hosts.txt'), sha256: await hash(output + '-hosts.txt') },
      generatedLog: { path: relative(output + '-generated.txt'), sha256: await hash(output + '-generated.txt') },
      limits: [
        'Observed HeadlessChrome 156 on macOS only; no minimum browser or stable-version matrix.',
        'Strict host/generated source checks with skipLibCheck for pinned upstream framework declarations.',
        'No post-remove typecheck: retained host configuration/generated source still imports removed SDK.',
        'No Windows, real SSR client host, templ, real backend token, SSE/WS or complete E/AC acceptance.'
      ]
    },
    null,
    2
  ) + '\n'
);
console.log(
  JSON.stringify({
    version: state.version,
    sha256: state.artifact.sha256,
    hosts: hosts.length,
    requests: requests.length,
    suites
  })
);
