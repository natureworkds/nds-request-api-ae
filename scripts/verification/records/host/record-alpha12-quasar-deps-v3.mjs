import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { auditClientTarball } from '../../../distribution/audit.mjs';

assert.equal(process.version, 'v22.22.2');
const base = '.workbuddy/alpha12-quasar-deps-20261201';
const json = async file => JSON.parse(await readFile(file, 'utf8'));
const digest = async file =>
  createHash('sha256')
    .update(await readFile(file))
    .digest('hex');

const result = await json(base + '/result.json');
assert.equal(result.completed, true);
const artifact = await auditClientTarball(result.candidate.file);
assert.equal(artifact.sha256, 'f612f3387fc3ec71e0f019d378a65e4eb35a06ca20f58908b4354fd931826590');

const session = await json('.workbuddy/install-v3/session.json');
const previous = await json(base + '/previous-session.json');
assert.equal(session.phase, 'finished');
assert.equal(previous.phase, 'finished');
assert.equal(session.artifact.sha256, artifact.sha256);
assert.equal(result.hosts.length, 2);

for (const host of result.hosts) {
  assert.equal(host.compiler, '6.0.3');
  assert.equal(host.appViteVersion, '3.10.2');
  assert.equal(host.quasarGeneratedSkipLibCheck, true);
  assert.equal(host.suites.quasarOnlyFull.total, 11);
  assert.equal(host.suites.aeAllEntriesFull.aeOwnedCount, 0);
  assert.equal(host.suites.aeAllEntriesFull.consumerPositiveCount, 0);
  assert.equal(host.suites.aeAllEntriesFull.appViteCount, 11);
  assert.equal(host.suites.aeAllEntriesFull.exactOneToOneMatchWithQuasarOnly, true);
  assert.deepEqual(host.suites.aeAllEntriesFull.missingNegativeLines, []);
  assert.equal(host.suites.aeNonQuasarFull.total, 0);
  assert.equal(host.suites.hostRealQuasarConfig.exitCode, 0);
  assert.equal(session.hosts.find(h => h.root === host.root)?.checks.postRemoveBuild, true);
}

for (const saved of [session, previous]) {
  for (const host of saved.hosts) {
    for (const [file, expected] of Object.entries(host.protectedHashes)) {
      assert.equal(await digest(path.join(host.root, file)), expected);
    }
  }
}

const files = {};
const parts = [];
for (const name of ['install', 'verify', 'finish']) {
  const file = base + '/' + name + '.log';
  files[file] = await digest(file);
  parts.push('=== ' + file + ' ===\n' + (await readFile(file, 'utf8')));
}

const stem = 'docs/verification/dev17-alpha12-quasar-deps-20261201';
await writeFile(
  stem + '.txt',
  parts
    .join('\n')
    .replaceAll(process.cwd(), '<AE>')
    .replace(/[\t ]+$/gmu, '')
    .trimEnd() + '\n'
);
files[stem + '.txt'] = await digest(stem + '.txt');

for (const file of [
  base + '/result.json',
  base + '/previous-session.json',
  'scripts/verification/host/verify-alpha12-quasar-deps-v3.mjs',
  'scripts/verification/records/host/record-alpha12-quasar-deps-v3.mjs',
  'tests/fixtures/host/install-quasar-signatures-alpha12-v3.ts.txt',
  'docs/verification/dev17-alpha12-signatures-20261127.json'
]) {
  files[file] = await digest(file);
}

const record = {
  version: '1.0',
  date: '2026-12-01',
  status:
    '已定位11条TS2307全部归属@quasar/app-vite@3.10.2自身桶导出；AE全部自有声明在skipLibCheck:false下0错误，Quasar完整声明仍受上游可选依赖约束未达标',
  candidate: { version: artifact.version, sha256: artifact.sha256 },
  environment: { node: process.version, platform: process.platform, arch: process.arch },
  result,
  cleanup: session,
  previousProtectedFiles: previous.hosts.map(h => Object.keys(h.protectedHashes).length),
  files,
  preservedPriorFailure: 'docs/verification/dev17-alpha12-signatures-20261127.json',
  pending: [
    'skipLibCheck:false下@quasar/app-vite@3.10.2/types/**的11条TS2307（7个未安装可选peer/dev模块）由上游类型定义引入，本轮未重打归档或伪造声明。',
    '真实RuoYi有效token鉴权保持未验证；Windows留到最后；Safari iframe旧反例仍待同包复验。'
  ]
};

await writeFile(stem + '.json', JSON.stringify(record, null, 2).replaceAll(process.cwd(), '<AE>') + '\n');
console.log(
  JSON.stringify({
    hosts: result.hosts.length,
    quasarOnlyUpstreamErrors: 11,
    aeOwnedErrors: 0,
    aeNonQuasarFullErrors: 0,
    vueTscExit: 0,
    fullQuasarDeclarations: '上游依赖未达标(已定位归属)',
    protectedFiles: session.hosts.map(h => Object.keys(h.protectedHashes).length)
  })
);
