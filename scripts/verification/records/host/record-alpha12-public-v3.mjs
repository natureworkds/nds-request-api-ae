import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { auditClientTarball } from '../../../distribution/audit.mjs';

const base = '.workbuddy/alpha12-public-20261127';
const json = async file => JSON.parse(await readFile(file, 'utf8'));
const digest = async file =>
  createHash('sha256')
    .update(await readFile(file))
    .digest('hex');
const raw = await json(base + '/public-result.json');
assert.equal(raw.completed, true);
const artifact = await auditClientTarball(raw.candidate.file);
assert.equal(artifact.sha256, 'f612f3387fc3ec71e0f019d378a65e4eb35a06ca20f58908b4354fd931826590');
const session = await json('.workbuddy/install-v3/session.json');
assert.equal(session.phase, 'finished');
assert.equal(session.artifact.sha256, artifact.sha256);
const files = {};
const previous = await json(base + '/previous-session.json');
assert.equal(previous.phase, 'finished');
assert.equal(previous.artifact.sha256, artifact.sha256);
for (const host of previous.hosts)
  for (const [file, expected] of Object.entries(host.protectedHashes))
    assert.equal(await digest(path.join(host.root, file)), expected);
for (const host of raw.hosts) {
  assert.equal(Object.keys(host.values.modules).length, 11);
  assert.deepEqual([host.values.network, host.values.reads, host.values.configured], [0, 0, 0]);
  assert.equal(host.types.length, 7);
  for (const row of host.types) {
    assert.deepEqual(row.missing, []);
    row.extra = row.actual.filter(
      name => !row.required.includes(name) && !host.values.modules[row.entry].includes(name)
    );
    assert.deepEqual(row.extra, []);
  }
  assert.equal(host.hookTests, 9);
  assert.deepEqual(
    host.commands.map(row => row.expected),
    ['failure', 'failure', 0]
  );
  for (const command of host.commands) files[command.log] = await digest(command.log);
  const tapFile = base + '/' + host.label + '-hooks.tap';
  const tap = await readFile(tapFile, 'utf8');
  assert.match(tap, /# pass 9\b/u);
  assert.match(tap, /# fail 0\b/u);
  files[tapFile] = await digest(tapFile);
  const own = session.hosts.find(item => item.root === host.root);
  assert.ok(own.checks.removePreserves && own.checks.uninvokePreserves && own.checks.postRemoveBuild);
  for (const [file, expected] of Object.entries(own.protectedHashes))
    assert.equal(await digest(path.join(own.root, file)), expected);
}
const originalFailure = await readFile(base + '/verify.log', 'utf8');
assert.match(originalFailure, /# pass 8/u);
assert.match(originalFailure, /# fail 1/u);
for (const file of [
  base + '/verify.log',
  base + '/verify-retry.log',
  base + '/public-result.json',
  'scripts/verification/host/verify-alpha12-public-v3.mjs',
  'tests/fixtures/host/install-public-alpha12-v3.mjs.txt',
  'tests/integration/integration-v3-files.test.mjs',
  'docs/development/request-api-ae-api-surface-contract.md',
  'docs/verification/dev17-alpha11-safari-realm-20261126.json'
])
  files[file] = await digest(file);
for (const name of ['core', 'errors', 'policies', 'helpers', 'auth', 'streams', 'generated', 'quasar']) {
  const file = 'docs/development/request-api-ae-public-' + name + '.d.ts';
  files[file] = await digest(file);
}
const logPaths = [
  base + '/verify.log',
  base + '/verify-retry.log',
  ...raw.hosts.flatMap(host => [base + '/' + host.label + '-hooks.tap', ...host.commands.map(command => command.log)])
];
const logParts = [];
for (const file of logPaths) logParts.push('=== ' + file + ' ===\n' + (await readFile(file, 'utf8')));
const logsFile = 'docs/verification/dev17-alpha12-public-20261127.txt';
await writeFile(logsFile, logParts.join('\n').replaceAll(process.cwd(), '<AE>').trimEnd() + '\n');
files[logsFile] = await digest(logsFile);
files[base + '/previous-session.json'] = await digest(base + '/previous-session.json');
const record = {
  version: '1.0',
  date: '2026-11-27',
  candidate: { version: artifact.version, sha256: artifact.sha256 },
  status: '值符号/类型名称与本机双后缀诊断已达标',
  public: raw,
  cleanup: session,
  previousSession: {
    phase: previous.phase,
    protectedFiles: previous.hosts.map(host => Object.keys(host.protectedHashes).length)
  },
  files,
  limitations: [
    '类型名称清单一致不代表全部泛型/重载/结构语义已验证；本轮不是所有公共函数行为测试。',
    'quasar/boot在Node只解析不执行，真实boot已有独立同包记录；本轮无浏览器验证。',
    '安装钩子为真实包配合模拟Quasar API，双后缀另由真实Quasar CLI验证；平台仅macOS/Node22。',
    '首轮路径夹具8通过1失败保留；修正URL.pathname与真实文件路径混用，SDK未改。',
    '有效token未验证，Safari iframe旧反例保留，Windows最后。'
  ]
};
await writeFile(
  'docs/verification/dev17-alpha12-public-20261127.json',
  JSON.stringify(record, null, 2).replaceAll(process.cwd(), '<AE>') + '\n'
);
console.log(
  JSON.stringify({
    hosts: raw.hosts.length,
    valueEntriesPerHost: 11,
    typeEntriesPerHost: 7,
    hookTests: 18,
    realNegativeCommands: 4
  })
);
