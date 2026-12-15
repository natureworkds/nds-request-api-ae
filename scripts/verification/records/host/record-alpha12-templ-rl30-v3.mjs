import assert from 'node:assert/strict';
import { readFile, writeFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { auditClientTarball } from '../../../distribution/audit.mjs';
import { alpha12, hash } from '../../resources/resource-matrix-candidate-v3.mjs';

assert.equal(process.version, 'v22.22.2');
const base = '.workbuddy/dev16-alpha12-rl30-joint-20261127';
const json = async file => JSON.parse(await readFile(file, 'utf8'));
const digest = async file => hash(await readFile(file));
const artifact = await auditClientTarball('../nds-web-templ/vendor/nds-request-api-3.0.0-alpha.12.tgz');
assert.equal(artifact.sha256, alpha12.sha256);
assert.equal(artifact.version, alpha12.version);
const candidate = await json(base + '/candidate.json');
assert.equal(candidate.sha256, artifact.sha256);
assert.equal(candidate.version, artifact.version);
assert.equal(candidate.generated, await digest(base + '/host/src/api/sample/sample.ts'));
for (const [file, expected] of Object.entries(artifact.hashes))
  assert.equal(await digest(path.join(base, 'host/node_modules/quasar-app-extension-nds-request-api', file)), expected);
const progress = await json(base + '/progress.json');
assert.deepEqual(
  progress.map(run => run.name),
  ['chrome119', 'chrome158', 'safari', 'firefox124', 'firefox161']
);
const files = {};
async function tree(folder) {
  for (const entry of await readdir(folder, { withFileTypes: true })) {
    const file = path.join(folder, entry.name);
    if (entry.isDirectory()) await tree(file);
    else files[file] = await digest(file);
  }
}
const builds = {};
for (const ui of ['naive', 'antd']) {
  builds[ui] = await json(path.join(base, ui, 'build.json'));
  assert.equal(builds[ui].indexHtmlSha256, await digest(path.join(base, ui, 'dist/index.html')));
  await tree(path.join(base, ui, 'dist'));
}
const runs = {};
for (const run of progress) {
  assert.equal(run.code, 0);
  const log = await readFile(run.log, 'utf8');
  const directory = log.split('\n').find(line => line.startsWith('.workbuddy/dev16-rl30-'));
  assert.ok(directory && !directory.split('/').includes('..'));
  const file = directory + '/summary.json',
    result = await json(file);
  assert.deepEqual(result.candidate, candidate);
  for (const ui of ['naive', 'antd']) {
    const row = result.runs[ui],
      value = row.result;
    assert.ok(!row.failure);
    assert.equal(value.uiLibrary, ui);
    assert.equal(value.budget.defaultInstanceBytes, 33554432);
    assert.equal(value.budget.atLimitOpen, true);
    assert.equal(value.budget.excessBytesRejected, 262144);
    assert.equal(value.budget.capacityReused, true);
    assert.deepEqual(value.quota.occupied, { sse: 2, ws: 14 });
    assert.equal(value.quota.rejected17thBeforeTicket, true);
    assert.equal(value.consumers.perConnection, 16);
    assert.equal(value.consumers.instanceTotal, 64);
    assert.equal(value.backing.peak, 64);
    assert.deepEqual(value.backing.charges, [64, 0]);
    assert.equal(value.sharedFrame.bytes, 16);
    assert.equal(value.sharedFrame.consumers, 3);
    assert.equal(value.before.bytes, 16);
    assert.equal(value.before.consumers, 2);
    assert.equal(value.unmounts, 1);
    for (const key of ['bytes', 'connections', 'consumers', 'retained', 'sharedWork', 'active'])
      assert.equal(value.after[key], 0);
    assert.equal(value.after.destroyed, true);
    assert.deepEqual(row.network, { http: 36, ws: 25, active: [0, 0, 0] });
    assert.equal(row.indexHtmlSha256, builds[ui].indexHtmlSha256);
    await tree(path.join(directory, ui, 'dist'));
    files[directory + '/' + ui + '/profile.json'] = await digest(directory + '/' + ui + '/profile.json');
  }
  files[file] = await digest(file);
  files[run.log] = await digest(run.log);
  runs[run.name] = { file, ...result };
}
for (const file of ['prepare-host', 'pull', 'apply', 'typecheck', 'build-naive', 'build-antd'])
  files[base + '/' + file + '.log'] = await digest(base + '/' + file + '.log');
const counterexample = 'docs/verification/dev17-alpha11-safari-realm-20261126.json';
files[counterexample] = await digest(counterexample);
const record = {
  version: '1.0',
  date: '2026-11-27',
  status: '本机五版双UI已达标；完整RL30未验证',
  candidate,
  builds,
  runs,
  files,
  firefoxImages: await json(base + '/firefox-images.json'),
  totals: { browserVersions: 5, uiRuns: 10, http: 360, ws: 250 },
  limitations: [
    '复用templ已安装的同包依赖，在当前提交的隔离副本添加既有压力组件；不是新业务页面或新安装验收。',
    'Firefox使用服务端立即发送SSE首字节的协议对照；本轮未重跑仅响应头反例。',
    'Windows、Edge119/稳定版和Safari17.4等平台仍未验证，RL30整项不关闭。',
    'Safari iframe DOM移除原反例保留；本轮显式Vue组件卸载不证明自动iframe卸载。',
    '有效token鉴权未验证；长期堆与生产入口预算另待同包复验，Windows最后。'
  ]
};
await writeFile('docs/verification/dev16-alpha12-templ-rl30-20261127.json', JSON.stringify(record, null, 2) + '\n');
console.log(JSON.stringify(record.totals));
