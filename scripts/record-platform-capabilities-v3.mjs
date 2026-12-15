import assert from 'node:assert/strict';
import { readFile, writeFile, readdir, realpath } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { auditTarball } from './distribution/audit.mjs';
const root = path.resolve(import.meta.dirname, '..');
assert.equal(process.versions.node, '22.22.2');
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const load = async file => JSON.parse(await readFile(path.resolve(root, file), 'utf8'));
const files = {};
const text = async file => {
  const bytes = await readFile(path.resolve(root, file));
  files[file] = { sha256: hash(bytes), bytes: bytes.length };
  return bytes.toString();
};
const prepared = '.workbuddy/platform-alpha9-installed-20261116';
const prep = await load(prepared + '/prepare.json');
assert.equal(prep.sourceBaseline, '461ccf429e1f4d464f365d19dc1296e109436a01');
assert.ok(prep.resumedAfterTypecheck);
const archive = await auditTarball(prep.artifact.file, [
  ...Object.keys(prep.artifact.hashes),
  'README.md',
  'package.json'
]);
assert.equal(archive.version, '3.0.0-alpha.9');
assert.equal(archive.sha256, '0f5471891c0ac7cb6e639f99d05a4366911bc6854b3e3bdad5b823479f9c905b');
assert.equal(archive.sha256, prep.artifact.sha256);
assert.equal(hash(await readFile(path.join(prep.host, 'vendor/request.tgz'))), archive.sha256);
assert.equal(await realpath(path.join(prep.host, 'node_modules/quasar-app-extension-nds-request-api')), prep.installed);
assert.ok(prep.installed.startsWith(path.join(prep.host, 'node_modules') + path.sep));
for (const [file, digest] of Object.entries(archive.hashes))
  assert.equal(hash(await readFile(path.join(prep.installed, file))), digest);
assert.equal(hash(await readFile(path.join(root, 'ae/README.md'))), archive.hashes['README.md']);
assert.equal((await load('ae/package.json')).version, archive.version); // pnpm resolves catalog entries when packing.
const oldPrep = await load('.workbuddy/platform-alpha8-20261116/prepare.json');
const oldArchive = await auditTarball(oldPrep.artifact.file);
assert.equal(oldArchive.sha256, '64d10ecb4776d363a10308613d741537810850e276d4b5a92689400e597e1499');
const groups = {};
for (const [id, dir, expected] of [
  ['alpha8', 'platform-alpha8-capabilities-20261116', 5],
  ['source', 'platform-source-capabilities-20261116', 23],
  ['alpha9', 'platform-alpha9-capabilities-20261116', 23]
]) {
  const file = `.workbuddy/${dir}/result.json`;
  const result = JSON.parse(await text(file));
  assert.ok(result.completed && result.stopped && !result.failure);
  assert.equal(result.cases.length, 23);
  assert.equal(result.cases.filter(x => x.passed).length, expected);
  assert.equal(result.types.code, 0);
  for (const key of ['activeHttp', 'activeSse', 'activeWs']) assert.equal(result.network[key], 0);
  assert.equal(hash(await readFile(path.join(root, '.workbuddy', dir, 'dist/probe.js'))), result.production.sha256);
  groups[id] = result;
}
assert.equal(groups.alpha8.sha256, oldArchive.sha256);
assert.equal(groups.source.sha256, null);
assert.equal(groups.alpha9.sha256, archive.sha256);
const definitions = group => group.cases.map(({ mask, mode, positive }) => ({ mask, mode, positive }));
assert.deepEqual(definitions(groups.alpha8), definitions(groups.alpha9));
assert.deepEqual(definitions(groups.source), definitions(groups.alpha9));
for (const row of groups.alpha9.cases.filter(x => !x.positive)) {
  assert.equal(row.observation.error.code, 'API_CAPABILITY_MISSING');
  assert.equal(row.observation.error.kind, 'config');
  assert.deepEqual(row.observation.metrics, { credentials: 0, fetches: 0, sockets: 0 });
  if (row.mode !== 'http') assert.equal(row.observation.healthyHttp, true);
}
const safari = await load('.workbuddy/platform-native-safari-20261116/result.json');
assert.ok(!safari.sessionCreated && safari.stopped && safari.sessionStatus === 500);
assert.match(safari.session.value.message, /Allow remote automation/);
const unit = await text('.workbuddy/platform-capability-unit-pass-20261116.log');
const regression = await text('.workbuddy/platform-capability-regression-20261116.log');
assert.match(unit, /# tests 17\s+# suites 0\s+# pass 17\s+# fail 0/);
assert.match(regression, /# tests 656\s+# suites 0\s+# pass 656\s+# fail 0/);
const logs = {};
for (const name of [
  'platform-capability-unit-20261116.log',
  'platform-alpha9-prepare-20261116.log',
  'platform-alpha9-prepare-resume-20261116.log',
  'platform-alpha9-capabilities-20261116.log'
])
  logs[name] = await text('.workbuddy/' + name);
assert.match(logs['platform-alpha9-prepare-20261116.log'], /TS5112/);
for (const cmd of prep.commands) {
  assert.equal(cmd.code, 0);
  await text(path.relative(root, cmd.file));
}
const firstLogs = {};
for (const name of await readdir(path.join(root, prepared, 'logs')))
  if (name.startsWith('1794813489535-')) firstLogs[name] = await text(prepared + '/logs/' + name);
const sourceHashes = {};
for (const file of ['capabilities.ts', 'state.ts', 'request-input.ts']) {
  const relative = 'ae/src/client/core/' + file;
  const current = file === 'request-input.ts' ? 'ae/src/client/core/http/request-input.ts' : relative;
  const bytes = await readFile(path.join(root, current));
  assert.deepEqual(bytes, execFileSync('git', ['show', `${prep.sourceBaseline}:${relative}`], { cwd: root }));
  sourceHashes[relative] = hash(bytes);
}
const ts = await load(path.join(prep.host, 'node_modules/typescript/package.json'));
const manifest = await text(path.relative(root, path.join(prep.host, 'src/api/nds-api.manifest.json')));
const result = {
  version: 1,
  date: '2026-11-16',
  node: process.version,
  sourceBaseline: prep.sourceBaseline,
  artifact: { file: archive.file, version: archive.version, sha256: archive.sha256, hashes: archive.hashes },
  frozenAlpha8: { version: oldArchive.version, sha256: oldArchive.sha256, unchanged: true },
  installed: {
    host: prep.host,
    path: prep.installed,
    typescript: ts.version,
    commands: prep.commands,
    lockSha256: prep.lock,
    resumedAfterTypecheck: true
  },
  groups,
  safari,
  sourceHashes,
  generatedManifest: JSON.parse(manifest),
  files,
  checks: { targeted: 17, regression: 656, candidateCases: 23, archiveMatchesInstalled: true },
  unverified: [
    'alpha.9 templ/JS/SSR/HMR/uninstall/full resource profile',
    'Windows',
    'Chrome/Edge119 Firefox124 Safari17.4 and acceptance-time stable matrix',
    'Safari native session blocked by remote automation setting',
    'real backend authentication/ticket/idempotency'
  ]
};
const sanitize = value => value.replaceAll(root, '<ae>').replaceAll('/Users/bobliuhuan', '<home>');
const stem = path.join(root, 'docs/verification/dev17-capabilities-20261116');
await writeFile(stem + '.json', sanitize(JSON.stringify(result, null, 2)) + '\n');
await writeFile(
  stem + '.txt',
  sanitize(
    [
      'Source targeted tests (17)\n' + unit,
      'Source full regression tail (656)\n' + regression.slice(-1400),
      ...Object.entries(logs).map(([file, data]) => file + '\n' + data),
      ...Object.entries(firstLogs).map(([file, data]) => file + '\n' + data),
      'Native Safari session\n' + JSON.stringify(safari, null, 2)
    ].join('\n\n')
  )
);
console.log(
  JSON.stringify({
    version: archive.version,
    sha256: archive.sha256,
    cases: 23,
    groups: Object.fromEntries(Object.entries(groups).map(([id, r]) => [id, r.cases.filter(c => c.passed).length]))
  })
);
