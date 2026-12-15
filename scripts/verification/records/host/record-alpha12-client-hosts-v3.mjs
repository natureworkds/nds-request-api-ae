import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFile, writeFile, readdir, realpath } from 'node:fs/promises';
import path from 'node:path';
import { auditClientTarball } from '../../../distribution/audit.mjs';

assert.equal(process.version, 'v22.22.2');
const root = process.cwd(),
  templ = path.resolve('../nds-web-templ');
const load = async file => JSON.parse(await readFile(file, 'utf8'));
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const digest = async file => hash(await readFile(file));
const profile = await load('tests/fixtures/platform/platform-alpha12-profile-v3.json');
const uiProfile = await load('tests/fixtures/platform/candidate-alpha12-browser-profile-v3.json');
const base = path.join(root, profile.output),
  uiBase = path.join(templ, uiProfile.templBuildDirectory);
const archive = await auditClientTarball(path.join(root, profile.artifact));
assert.equal(archive.sha256, 'f612f3387fc3ec71e0f019d378a65e4eb35a06ca20f58908b4354fd931826590');
assert.equal(archive.version, '3.0.0-alpha.12');
const prep = await load(path.join(base, 'prepare.json'));
const uiPrep = await load(path.join(uiBase, 'prepare.json'));
const setup = await load(path.join(uiBase, 'setup.json'));
const frozen = await load(path.join(base, 'frozen-install.json'));
assert.equal(prep.artifact.sha256, archive.sha256);
assert.equal(uiPrep.sha256, archive.sha256);
assert.ok(uiPrep.completed && prep.productionDependencies.code === 0);
assert.equal(setup.runtimeConfigBefore, setup.runtimeConfigAfter);
assert.equal(frozen.code, 0);
assert.equal(frozen.unchanged, true);
assert.equal(await digest(path.join(prep.host, 'pnpm-lock.yaml')), frozen.lockSha256);
const files = {};
async function remember(file) {
  files[path.relative(root, file)] = await digest(file);
}
for (const [folder, installed] of [
  [prep.host, prep.installed],
  [templ, uiPrep.installed]
]) {
  assert.equal(await realpath(path.join(folder, 'node_modules/quasar-app-extension-nds-request-api')), installed);
  for (const [file, expected] of Object.entries(archive.hashes))
    assert.equal(await digest(path.join(installed, file)), expected);
}
assert.equal(await digest(path.join(prep.host, 'vendor/request.tgz')), archive.sha256);
assert.equal(await digest(path.join(templ, 'vendor/nds-request-api-3.0.0-alpha.12.tgz')), archive.sha256);
for (const command of [...prep.commands, ...uiPrep.commands, ...setup.commands]) {
  assert.equal(command.code, 0);
  await remember(command.file ?? command.log);
}
await remember(prep.productionDependencies.file);
await remember(path.join(base, 'frozen-install.log'));
const baseline = await load(path.join(uiBase, 'baseline-before.json'));
assert.equal(Object.keys(baseline).length, 6);
for (const [file, expected] of Object.entries(baseline)) assert.equal(await digest(path.join(templ, file)), expected);
assert.deepEqual(uiPrep.baselineHashes, baseline);
const oldManifest = await load(path.join(uiBase, 'generated-before.json'));
const manifest = await load(path.join(templ, 'src/api/nds-api.manifest.json'));
assert.notDeepEqual(manifest, oldManifest);
assert.deepEqual(Object.keys(manifest.files).sort(), Object.keys(oldManifest.files).sort());
assert.equal(Object.keys(manifest.files).length, 9);
for (const [file, value] of Object.entries(manifest.files)) {
  assert.equal(value.sha256, oldManifest.files[file].sha256);
  assert.equal(await digest(path.join(templ, file)), value.sha256);
}
for (const [file, expected] of Object.entries(uiPrep.generatedHashes))
  assert.equal(await digest(path.join(templ, file)), expected);
const expectedProbe = {
  safeImports: 7,
  generatedImports: 4,
  state: 'uninitialized',
  io: 0,
  reads: 0,
  diagnostic: 'API_PLATFORM_UNSUPPORTED'
};
const chromeSsr = await load(path.join(base, 'ssr-result.json'));
assert.equal(chromeSsr.sha256, archive.sha256);
assert.ok(chromeSsr.completed && chromeSsr.stopped && !chromeSsr.failure);
assert.deepEqual(chromeSsr.serverProbe, expectedProbe);
assert.equal(chromeSsr.network.requests.length, 12);
assert.equal(chromeSsr.network.upgrades, 2);
for (const key of ['activeHttp', 'activeSse', 'activeWs']) assert.equal(chromeSsr.network[key], 0);
for (const phase of chromeSsr.phases) {
  assert.equal(phase.htmlStatus, 200);
  assert.equal(phase.serverState, 'uninitialized');
  assert.equal(phase.serverProtocolCalls, 0);
  assert.equal(phase.result.configure, 1);
  assert.deepEqual(phase.errors, []);
  for (const key of ['body', 'full', 'http', 'error', 'sse', 'ws']) assert.equal(phase.result[key], true);
}
const nativeSsr = [];
for (const id of ['cm2oOS', 'jPeVgs', 'jE1cRM', 'bEYftZ']) {
  const file = path.resolve('.workbuddy/safari-ssr-' + id + '/result.json');
  const run = await load(file);
  assert.ok(run.completed && !run.failure);
  assert.equal(run.archiveSha256, archive.sha256);
  assert.equal(run.candidate, archive.version);
  assert.deepEqual(run.serverProbe, expectedProbe);
  assert.deepEqual(
    run.phases.map(phase => phase.mode),
    ['dev', 'production']
  );
  for (const phase of run.phases) {
    assert.equal(phase.htmlStatus, 200);
    assert.equal(phase.serverProtocolCalls, 0);
    assert.equal(phase.protocolHttp, 6);
    assert.equal(phase.result.configure, 1);
    assert.equal(phase.result.state, 'ready');
    assert.deepEqual(phase.observation, { errors: [], warnings: [] });
    for (const key of ['body', 'full', 'http', 'error', 'sse', 'ws']) assert.equal(phase.result[key], true);
    for (const key of ['activeHttp', 'activeSse', 'activeWs']) assert.equal(phase.network[key], 0);
  }
  assert.equal(run.phases[1].network.requests.length, 12);
  assert.equal(run.phases[1].network.upgrades, 2);
  await remember(file);
  nativeSsr.push({ file, ...run });
}
const pointer = await load(uiProfile.pointer),
  uiBrowser = await load(pointer.result);
assert.equal(uiBrowser.sha256, archive.sha256);
assert.ok(uiBrowser.completed && uiBrowser.stopped);
assert.equal(uiBrowser.templ.length, 2);
assert.equal(uiBrowser.independent.length, 0);
for (const ui of uiBrowser.templ) {
  assert.deepEqual(ui.suite, { passed: 8, failed: 0 });
  assert.deepEqual(
    ui.network.map(row => [row.path, row.status]),
    [
      ['/api/echo', 200],
      ['/api/echo', 200],
      ['/api/failure', 422],
      ['/api/file', 200]
    ]
  );
  assert.ok(ui.network.every(row => row.method === 'GET' && !row.authorizationPresent));
  const suite = await load(path.join(pointer.base, ui.ui + '-suite.json'));
  assert.equal(suite.stats.expected, 8);
  assert.equal(suite.stats.unexpected, 0);
  assert.equal(suite.stats.skipped, 0);
  await remember(path.join(pointer.base, ui.ui + '-suite.log'));
}
async function rememberTree(folder) {
  for (const entry of await readdir(folder, { withFileTypes: true })) {
    const file = path.join(folder, entry.name);
    if (entry.isDirectory()) await rememberTree(file);
    else await remember(file);
  }
}
for (const ui of ['naive', 'antd']) await rememberTree(path.join(uiBase, 'dist-' + ui));
await rememberTree(path.join(prep.host, 'dist/ssr/client'));
const old = await auditClientTarball(path.join(templ, 'vendor/nds-request-api-3.0.0-alpha.11.tgz'));
assert.equal(old.sha256, '55dbee45ed2f32efcbd19243aa26128ec3373c5431adc9c3f76e4a83dcf1e850');
const counterexample = 'docs/verification/dev17-alpha11-safari-realm-20261126.json';
await remember(path.resolve(counterexample));
for (const file of [
  'scripts/prepare-platform-v3.mjs',
  'scripts/verify-platform-v3.mjs',
  'scripts/verify-native-ssr-v3.mjs',
  'scripts/verify-templ-candidate-v3.mjs',
  'scripts/verify-candidate-browser-v3.mjs',
  'scripts/verification/records/host/record-alpha12-client-hosts-v3.mjs',
  'scripts/distribution/rebuild-host.mjs',
  'tests/fixtures/platform/platform-alpha12-profile-v3.json',
  'tests/fixtures/platform/candidate-alpha12-browser-profile-v3.json',
  'tests/fixtures/platform/platform-alpha11-install-lock.yaml',
  'tests/fixtures/platform/platform-client-v3.ts.txt',
  'tests/fixtures/platform/platform-page-v3.vue',
  'tests/fixtures/resources/cases/entry-runtime-spec-v3.mjs'
])
  await remember(path.resolve(file));
const revision = cwd => execFileSync('git', ['rev-parse', 'HEAD'], { cwd, encoding: 'utf8' }).trim();
const record = {
  version: '1.0',
  date: '2026-11-26',
  status: '已达标（本机专项）',
  candidate: { version: archive.version, sha256: archive.sha256, criticalHashes: archive.hashes },
  environment: { node: process.version, platform: process.platform, arch: process.arch },
  verificationBase: { ae: revision(root), templ: revision(templ) },
  ssr: {
    preparation: prep,
    frozenInstall: frozen,
    chrome: chromeSsr,
    native: nativeSsr,
    firefoxImages: await load(path.join(base, 'firefox-images.json')),
    protocolHttp: 60,
    wsUpgrades: 10
  },
  templ: {
    setup,
    preparation: uiPrep,
    browser: uiBrowser,
    baselineHashes: baseline,
    generatedTypeScriptFilesUnchanged: 9,
    manifestChanged: true,
    protocolHttp: 8
  },
  files,
  limitations: [
    '本轮使用本地协议夹具，templ 仅验证 Chrome158；完整浏览器/平台矩阵仍待验。',
    'HOST_VUE_CHECKER_PENDING/HOST_TYPECHECK_UNAVAILABLE 与 CLIENT_TYPE_PROBE_LIMIT 保留；Vue 类型由独立 vue-tsc 验证。',
    'alpha.11 Safari iframe DOM移除反例保持原样，本轮不验证该范围外行为。',
    '真实 RuoYi 有效 token 鉴权未验证；Windows留到最后。',
    'alpha.12 完整资源、长期堆、生产入口预算和其余生命周期仍待同包复验，旧候选证据不自动升级。',
    'alpha.12 归档 README v1.21 冻结；本轮仓库文档更新不重打归档。'
  ]
};
await writeFile('docs/verification/dev17-alpha12-client-hosts-20261126.json', JSON.stringify(record, null, 2) + '\n');
await writeFile(
  path.join(templ, 'docs/verification/request-api-alpha12-20261126.json'),
  JSON.stringify(
    {
      version: record.version,
      date: record.date,
      candidate: record.candidate,
      environment: record.environment,
      verificationBase: record.verificationBase,
      templ: record.templ,
      ssrSummary: { browsers: 5, phases: 10, http: 60, ws: 10 },
      limitations: record.limitations,
      files: Object.fromEntries(Object.entries(files).filter(([file]) => file.startsWith('../nds-web-templ/')))
    },
    null,
    2
  ) + '\n'
);
console.log(
  JSON.stringify({ ssrBrowsers: 5, ssrPhases: 10, http: 68, ws: 10, uiTests: 16, unchangedGeneratedFiles: 9 })
);
