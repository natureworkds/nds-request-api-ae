import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { auditClientTarball } from '../../../distribution/audit.mjs';

const base = '.workbuddy/alpha12-signatures-20261127';
const json = async file => JSON.parse(await readFile(file, 'utf8'));
const digest = async file =>
  createHash('sha256')
    .update(await readFile(file))
    .digest('hex');
const result = await json(base + '/types-result.json');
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
  assert.deepEqual(host.clientHashes, artifact.hashes);
  assert.equal(host.compiler, '6.0.3');
  for (const [name, count, skip] of [
    ['contract', 30, false],
    ['generated', 9, false],
    ['quasar', 3, true]
  ]) {
    const suite = host.suites.find(s => s.name === name);
    assert.deepEqual(suite.positive, []);
    assert.deepEqual(suite.missing, []);
    assert.deepEqual(suite.unrelated, []);
    assert.equal(suite.markers.length, count);
    assert.equal(suite.negative.length, count);
    assert.equal(suite.options.skipLibCheck, skip);
  }
  const full = host.suites.find(s => s.name === 'quasar-full');
  assert.equal(full.positive.length, 11);
  assert.ok(full.positive.every(d => d.code === 2307 && d.file.includes('/@quasar/app-vite/types/')));
  assert.equal(session.hosts.find(h => h.root === host.root)?.checks.postRemoveBuild, true);
}
for (const saved of [session, previous])
  for (const host of saved.hosts)
    for (const [file, expected] of Object.entries(host.protectedHashes))
      assert.equal(await digest(path.join(host.root, file)), expected);
const files = {};
const logNames = [
  'install',
  'install-retry',
  'types-first',
  'types-checked',
  'types-scoped',
  'types-final',
  'finish',
  'finish-recovery',
  'finish-retry'
];
const parts = [];
for (const name of logNames) {
  const file = base + '/' + name + '.log';
  files[file] = await digest(file);
  parts.push('=== ' + file + ' ===\n' + (await readFile(file, 'utf8')));
}
assert.match(parts[0], /listen EPERM/u);
const stem = 'docs/verification/dev17-alpha12-signatures-20261127';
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
  base + '/types-result.json',
  base + '/types-skip-lib-check.json',
  base + '/types-combined-full-failed.json',
  base + '/previous-session.json',
  'scripts/verification/host/verify-alpha12-signatures-v3.mjs',
  'scripts/verification/records/host/record-alpha12-signatures-v3.mjs',
  'docs/development/request-api-ae-public-api.examples.ts',
  'tests/fixtures/host/install-signatures-alpha12-v3.ts.txt',
  'tests/fixtures/host/install-quasar-signatures-alpha12-v3.ts.txt',
  'docs/verification/dev17-alpha11-safari-realm-20261126.json'
])
  files[file] = await digest(file);
const failed = await json(base + '/types-combined-full-failed.json');
assert.equal(failed.completed, false);
const record = {
  version: '1.0',
  date: '2026-11-27',
  status: '核心/生成API消费样例已达标，完整Quasar声明检查未达标',
  candidate: { version: artifact.version, sha256: artifact.sha256 },
  environment: { node: process.version, platform: process.platform, arch: process.arch },
  result,
  combinedFirstFailure: failed.hosts.map(h => ({
    ts: h.ts,
    suites: h.suites.map(s => ({ name: s.name, positive: s.positive }))
  })),
  cleanup: session,
  previousProtectedFiles: previous.hosts.map(h => Object.keys(h.protectedHashes).length),
  files,
  pending: [
    '完整Quasar声明检查每宿主11条TS2307未达标，不用skipLibCheck:true结果替代。',
    '30项契约样例含declare抽象模型，9项另用真实生成文件；本轮纯编译，不新增真实HTTP或浏览器调用。',
    'JS宿主中仍用TS消费者验证提示，不代表checkJs或所有JS编辑器验收；完整公共行为/平台未关闭。',
    'Safari iframe旧反例保留，有效token鉴权未验证，Windows最后；归档不重打。'
  ]
};
await writeFile(stem + '.json', JSON.stringify(record, null, 2).replaceAll(process.cwd(), '<AE>') + '\n');
console.log(
  JSON.stringify({
    hosts: 2,
    negativesPerHost: 42,
    fullQuasarDeclarations: '未达标',
    upstreamDiagnosticsPerHost: 11,
    protectedFiles: session.hosts.map(h => Object.keys(h.protectedHashes).length)
  })
);
