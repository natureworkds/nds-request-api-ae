import assert from 'node:assert/strict';
import { readFile, writeFile, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { candidateLifecycle } from '../../resources/candidate-lifecycle-evidence-v3.mjs';
import { alpha12 } from '../../resources/resource-matrix-candidate-v3.mjs';

assert.equal(process.version, 'v22.22.2');
const root = process.cwd();
const json = async file => JSON.parse(await readFile(file, 'utf8'));
const digest = async file =>
  createHash('sha256')
    .update(await readFile(file))
    .digest('hex');
const previousSession = '.workbuddy/alpha12-lifecycle-20261127/previous-session.json';
const lifecycle = await candidateLifecycle(root, {
  version: alpha12.version,
  sha256: alpha12.sha256,
  pointer: '.workbuddy/alpha12-lifecycle-result.json',
  previousSession
});
const bootFile = '.workbuddy/dev16-alpha12-boot-20261127/result.json';
const boot = await json(bootFile);
assert.ok(boot.completed && boot.stopped && !boot.failure);
assert.equal(boot.candidate.sha256, alpha12.sha256);
assert.equal(boot.hosts.length, 2);
assert.equal(boot.requests.length, 4);
assert.deepEqual(boot.exceptions, []);
const prior = await json(previousSession);
const files = {};
for (const file of [
  previousSession,
  bootFile,
  '.workbuddy/dev16-alpha12-boot-20261127/server.txt',
  '.workbuddy/alpha12-lifecycle-20261127/stopped-after-boot.json',
  lifecycle.location.result,
  lifecycle.result.finish.log,
  'scripts/verify-install-v3.mjs',
  'scripts/verify-installed-lifecycle-v3.mjs',
  'scripts/verification/resources/candidate-lifecycle-evidence-v3.mjs',
  'scripts/verification/browser/lifecycle-browser-v3.mjs',
  'scripts/finish-install-v3.mjs',
  'scripts/run-installed-boot-v3.mjs',
  'tests/fixtures/platform/candidate-alpha12-boot-profile-v3.json'
])
  files[file] = await digest(file);
for (const host of lifecycle.result.session.hosts)
  for (const file of await readdir(host.logs)) {
    const full = path.join(host.logs, file);
    files[full] = await digest(full);
  }
const record = {
  version: '1.0',
  date: '2026-11-27',
  status: '本机JS/TS安装生命周期专项已达标',
  candidate: { version: alpha12.version, sha256: alpha12.sha256 },
  environment: {
    node: process.version,
    platform: process.platform,
    arch: process.arch,
    browser: lifecycle.result.browser
  },
  boot,
  lifecycle,
  files,
  previousSession: {
    version: prior.version,
    phase: prior.phase,
    protectedFiles: prior.hosts.map(host => Object.keys(host.protectedHashes).length)
  },
  protectedFiles: lifecycle.result.session.hosts.map(host => Object.keys(host.protectedHashes).length),
  pending: [
    '实际安装/生成/构建与Chrome生命周期通过；其他浏览器和Windows仍未验证。',
    'uninvoke保留SDK后构建；remove前显式迁移演示消费者，保留源码仍可含SDK引用，未宣称移除后全工程类型检查通过。',
    '本轮没有新增templ/SSR/SSE/WS或长期压力测试，相关alpha.12证据各自独立。',
    'Safari iframe原反例保留，有效token鉴权未验证，Windows最后。'
  ]
};
const text = JSON.stringify(record, null, 2).replaceAll(root, '<AE>');
await writeFile('docs/verification/dev17-alpha12-lifecycle-20261127.json', text + '\n');
console.log(
  JSON.stringify({
    bootHttp: boot.requests.length,
    lifecycleHttp: lifecycle.result.requests.length,
    protectedFiles: record.protectedFiles,
    priorProtectedFiles: record.previousSession.protectedFiles
  })
);
