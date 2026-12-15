import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { auditClientTarball, auditTarball } from '../../distribution/audit.mjs';

const base = path.resolve(process.argv[2]);
const output = process.argv[3];
const json = async file => JSON.parse(await readFile(file, 'utf8'));
const candidate = await json(path.join(base, 'candidate.json'));
const archive = await auditClientTarball(candidate.artifact.file);
assert.equal(archive.version, '3.0.0-alpha.12');
assert.equal(archive.sha256, 'f612f3387fc3ec71e0f019d378a65e4eb35a06ca20f58908b4354fd931826590');
const previous = await json('.workbuddy/platform-alpha11-ssr-20261125/prepare.json');
const old = await auditClientTarball(previous.artifact.file);
assert.equal(old.sha256, candidate.previousSha256);
assert.deepEqual(Object.keys(archive.hashes).sort(), Object.keys(old.hashes).sort());
const changedJs = Object.keys(archive.hashes).filter(file => archive.hashes[file] !== old.hashes[file]);
assert.deepEqual(changedJs.sort(), ['dist/client/core/request.js', 'dist/client/version.js']);
const declarations = archive.files.filter(file => /\.d\.ts$/u.test(file)).map(file => file.slice(8));
assert.deepEqual(
  declarations.slice().sort(),
  old.files
    .filter(file => /\.d\.ts$/u.test(file))
    .map(file => file.slice(8))
    .sort()
);
const [newTypes, oldTypes] = await Promise.all([
  auditTarball(archive.file, declarations),
  auditTarball(old.file, declarations)
]);
const changedDeclarations = declarations.filter(file => newTypes.hashes[file] !== oldTypes.hashes[file]);
assert.deepEqual(changedDeclarations, ['dist/client/version.d.ts']);
const readme = execFileSync('tar', ['-xOf', archive.file, 'package/README.md'], { encoding: 'utf8' });
assert.ok(readme.includes('| v1.21 |'));
assert.ok(!readme.includes('| v1.22 |'));
const installs = await json(path.join(base, 'bundles/result.json'));
assert.equal(installs.sha256, archive.sha256);
assert.equal(installs.built, true);
assert.equal(installs.installations.length, 3);
for (const install of installs.installations) {
  for (const [file, sha] of Object.entries(archive.hashes)) {
    const bytes = await readFile(path.join(install.installed, file));
    assert.equal(createHash('sha256').update(bytes).digest('hex'), sha);
  }
  for (const command of install.commands) assert.equal(command.code, 0);
}
for (const build of installs.builds) {
  assert.equal(build.types.code, 0);
  const bytes = await readFile(path.join(base, 'bundles', build.name, 'dist', build.name + '.js'));
  assert.equal(createHash('sha256').update(bytes).digest('hex'), build.sha256);
}
const ownershipInstalls = await json(path.join(base, 'ownership/result.json'));
assert.equal(ownershipInstalls.sha256, archive.sha256);
assert.equal(ownershipInstalls.built, true);
assert.equal(ownershipInstalls.installations.length, 3);
for (const install of ownershipInstalls.installations) {
  for (const [file, sha] of Object.entries(archive.hashes)) {
    const bytes = await readFile(path.join(install.installed, file));
    assert.equal(createHash('sha256').update(bytes).digest('hex'), sha);
  }
  for (const command of install.commands) assert.equal(command.code, 0);
}
for (const build of ownershipInstalls.builds) {
  assert.equal(build.types.code, 0);
  const bytes = await readFile(path.join(base, 'ownership', build.name, 'dist', build.name + '.js'));
  assert.equal(createHash('sha256').update(bytes).digest('hex'), build.sha256);
}
const ownershipRuns = [];
for (const id of ['YWfGS4', 'srthKa', 'B2wzWh', 'fIllUc', '4F0Ri0']) {
  const file = '.workbuddy/safari-bundles-' + id + '/result.json';
  const run = await json(file);
  assert.equal(run.archiveSha256, archive.sha256);
  assert.equal(run.completed, true);
  assert.equal(run.diagnoseConnect, false);
  assert.equal(run.forceSseNoStore, false);
  assert.equal(run.network.requests.length, 11);
  assert.equal(run.network.upgrades, 1);
  for (const key of ['activeHttp', 'activeSse', 'activeWs']) assert.equal(run.network[key], 0);
  for (const [key, value] of Object.entries(run.result)) if (key !== 'ids') assert.equal(value, true, key);
  assert.equal(new Set(run.result.ids).size, 4);
  assert.deepEqual(run.diagnostics.streams, [
    { afterA: { sse: 1, ws: 1 }, afterB: { sse: 1, ws: 1 }, wireSse: 1, wireWs: 1, borrowerCallbacks: [1, 2] }
  ]);
  for (const [index, mode] of ['one', 'all', 'owner'].entries()) {
    assert.deepEqual(run.diagnostics.recovery[index], {
      mode,
      refreshes: 1,
      aborted: mode === 'owner',
      current: mode !== 'owner',
      callbackCompleted: true,
      old: 2,
      fresh: mode === 'owner' ? 0 : 1,
      credentialVersion: mode === 'owner' ? 0 : 1
    });
  }
  assert.deepEqual(run.diagnostics.compatibility, [
    { legacyVersion: '2.0.0', realLegacyRejections: 3, serializedRejections: 3, legacyActive: 0, invalidNetwork: 0 }
  ]);
  ownershipRuns.push({ file, ...run });
}
const browserRuns = [];
for (const id of ['T8MERo', 'HEb2GZ', 'qWk8YC', 'zxcbPm', 'EcDgyR', 'aCp8Sx']) {
  const file = '.workbuddy/safari-bundles-' + id + '/result.json';
  const run = await json(file);
  assert.equal(run.archiveSha256, archive.sha256);
  assert.equal(run.candidate, archive.version);
  assert.equal(run.completed, true);
  assert.equal(run.diagnoseConnect, false);
  assert.equal(run.forceSseNoStore, false);
  assert.deepEqual(run.fetchTraces, []);
  assert.equal(run.network.requests.length, 9);
  assert.equal(run.network.peakSse, 2);
  for (const field of ['activeHttp', 'activeSse', 'activeWs', 'upgrades']) assert.equal(run.network[field], 0);
  assert.equal(new Set(run.result.ids).size, 4);
  for (const field of [
    'borrowedCancel',
    'borrowedSubscriptionIsolation',
    'sharedAuthContinues',
    'privateIsolation',
    'oldApiInvalid',
    'remount',
    'defaultsUninitialized'
  ])
    assert.equal(run.result[field], true);
  browserRuns.push({ file, ...run });
}
const diagnosis = await json('.workbuddy/safari-bundles-rYoCns/result.json');
assert.equal(diagnosis.archiveSha256, old.sha256);
const traces = new Map(diagnosis.fetchTraces.map(row => [row.label + (row.scenario ?? ''), row]));
assert.equal(traces.get('sdkapp-a').status, 200);
assert.equal(traces.get('sdkapp-b').state, 'error');
for (const label of ['native-manual-default', 'native-follow-default']) assert.equal(traces.get(label).state, 'error');
for (const label of ['native-manual-no-store', 'native-unique-default']) assert.equal(traces.get(label).status, 200);
const diagnosticOverride = await json('.workbuddy/safari-bundles-ed2QB5/result.json');
assert.equal(diagnosticOverride.archiveSha256, old.sha256);
assert.equal(diagnosticOverride.forceSseNoStore, true);
assert.equal(diagnosticOverride.completed, true);
const logs = {};
for (const [name, count] of [
  ['sse-regression', 27],
  ['runtime-regression', 47]
]) {
  const file = path.join(base, name + '.log');
  const text = await readFile(file, 'utf8');
  assert.match(text, new RegExp('# pass ' + count + '\\b', 'u'));
  assert.match(text, /# fail 0\b/u);
  logs[name] = { file, passed: count, sha256: createHash('sha256').update(text).digest('hex') };
}
for (const name of ['source-check', 'cli-check', 'frozen-installs']) {
  const file = path.join(base, name + '.log');
  const text = await readFile(file, 'utf8');
  assert.ok(!/error TS\d+|ERR_PNPM/u.test(text));
  if (name === 'frozen-installs') assert.equal((text.match(/Lockfile is up to date/gu) ?? []).length, 3);
  logs[name] = { file, sha256: createHash('sha256').update(text).digest('hex') };
}
const guardFile = path.join(base, 'frozen-archive-guard.log');
const guardLog = await readFile(guardFile, 'utf8');
assert.match(guardLog, /alpha\.12 is frozen\. Reuse its archive with --artifact\./u);
logs.frozenArchiveGuard = {
  file: guardFile,
  expectedExit: 1,
  sha256: createHash('sha256').update(guardLog).digest('hex')
};
const record = {
  version: '1.0',
  date: '2026-11-26',
  status: '已达标（专项）',
  artifact: { file: archive.file, version: archive.version, sha256: archive.sha256 },
  previousArtifact: { file: old.file, version: old.version, sha256: old.sha256 },
  changedClientModules: changedJs,
  changedDeclarations,
  archivedReadmeVersion: '1.21',
  independentInstallations: installs,
  diagnosis: { file: '.workbuddy/safari-bundles-rYoCns/result.json', ...diagnosis },
  diagnosticOverride: { file: '.workbuddy/safari-bundles-ed2QB5/result.json', ...diagnosticOverride },
  browserRuns,
  httpRequests: 54,
  ownershipInstallations: ownershipInstalls,
  ownershipRuns,
  totals: { browserRuns: 11, httpRequests: 109, wsUpgrades: 5 },
  nodeRegressionTests: 74,
  logs,
  preservedFailures: ['tlqj6G', 'RtSVPD', 'S4GElN', 'rYoCns'].map(
    id => '.workbuddy/safari-bundles-' + id + '/result.json'
  ),
  limitations: [
    'alpha.12 本轮复验基础同页独立生产应用、生成 API、共享刷新与 SSE/WS 所有权及所列源码回归。',
    '完整 alpha.12 资源矩阵、长期堆、SSR 客户端、流重连和 templ 双 UI 尚未复验；共享刷新及物理流仅覆盖所列固定场景。',
    'alpha.11 Safari iframe DOM 移除反例保留；本轮未验证 alpha.12 该范围外行为。',
    '真实 RuoYi 有效 token 鉴权未验证，Windows 和缺少的浏览器版本留到最后。',
    'alpha.12 归档 README 冻结为 v1.21；仓库后续说明不改写归档，完整候选交付文档仍待收口。'
  ]
};
await writeFile(output, JSON.stringify(record, null, 2) + '\n');
console.log(JSON.stringify({ version: archive.version, browsers: 11, http: 109, ws: 5, tests: 74 }));
