import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { alpha12, hash, auditMatrixHost } from '../../resources/resource-matrix-candidate-v3.mjs';
import { verifyPreparedProfile } from '../../resources/candidate-profile-evidence-v3.mjs';

assert.equal(process.version, 'v22.22.2');
const base = '.workbuddy/dev16-alpha12-matrix-audit-20261127';
const stem = 'docs/verification/dev16-alpha12-rl-matrix-20261127';
const json = async file => JSON.parse(await readFile(file, 'utf8'));
const digest = async file => hash(await readFile(file));
const maybeJson = async file => {
  try {
    return await json(file);
  } catch (error) {
    if (error.code === 'ENOENT') return undefined;
    throw error;
  }
};
const host = '.workbuddy/platform-alpha12-ssr-20261126/SSR host with spaces';
await auditMatrixHost(host, alpha12);
const designFile = 'docs/development/request-api-ae-resource-limits.examples.json';
const design = (await json(designFile)).cases;
const mappingFile = 'docs/verification/dev16-alpha11-rl-matrix-20261124.md';
const mapping = (await readFile(mappingFile, 'utf8')).split('\n').filter(line => /^\| RL\d+/u.test(line));
assert.equal(mapping.length, 44);
const rows = mapping.map((line, index) => {
  const [id, , keys, criterion] = line
    .split('|')
    .slice(1, -1)
    .map(cell => cell.trim());
  assert.equal(id, design[index].id);
  return {
    id,
    label: design[index].label,
    keys: keys.split(','),
    criterion: id === 'RL30' ? '本候选templ双UI联合压力、共享缓冲、卸载释放与约定平台矩阵' : criterion
  };
});
const evidence = {},
  failures = {};
const progress = (await maybeJson(base + '/capture-progress.json')) ?? [];
for (const run of progress) if (run.exitCode !== 0) failures[run.group] = run;
let http = 0,
  ws = 0;
for (const group of new Set(rows.flatMap(row => row.keys))) {
  if (['parser', 'node', 'templ', 'safari', 'firefox', 'chromium'].includes(group)) continue;
  const directory = base + '/' + group;
  const checked = await maybeJson(directory + '/checked.json');
  if (!checked || failures[group]) continue;
  const { prep, capture } = await verifyPreparedProfile(process.cwd(), directory + '/profile.json', alpha12);
  assert.deepEqual(checked.candidate, alpha12);
  assert.deepEqual(checked.result, capture.result);
  assert.deepEqual(checked.generated, prep.generated);
  assert.deepEqual(capture.exceptions, []);
  for (const [file, expected] of Object.entries(checked.raw))
    assert.equal(await digest(directory + '/' + file), expected);
  const net = await json(directory + '/network.json');
  assert.deepEqual([net.activeHttp, net.activeSse, net.activeWs], [0, 0, 0]);
  assert.equal(net.requests.length, checked.requests);
  assert.equal(net.upgrades, checked.upgrades);
  if (group === 'rl44') {
    const heap = await json(directory + '/heap-analysis.json');
    assert.equal(heap.distinctPositiveIds, 89);
    assert.equal(heap.presentAfterRelease, 0);
    assert.equal(heap.presentAfterDestroy, 0);
    checked.heap = heap;
  }
  evidence[group] = { directory, ...checked };
  http += net.requests.length;
  ws += net.upgrades;
}
const parser = await json(base + '/components.json');
assert.equal(parser.sha256, alpha12.sha256);
assert.equal(parser.componentOnly, true);
evidence.parser = { file: base + '/components.json', sha256: await digest(base + '/components.json'), result: parser };
const node = await json(base + '/node-lifecycle/checked.json');
assert.equal(node.sha256, alpha12.sha256);
assert.equal(node.passed, 55);
assert.equal(node.tapSha256, await digest(base + '/node-lifecycle/passed.tap'));
for (const [file, expected] of Object.entries(node.files)) assert.equal(await digest(file), expected);
evidence.node = { directory: base + '/node-lifecycle', ...node };
const localRl30File = 'docs/verification/dev16-alpha12-templ-rl30-20261127.json';
const localRl30 = await maybeJson(localRl30File);
if (localRl30) {
  assert.equal(localRl30.candidate.sha256, alpha12.sha256);
  assert.deepEqual(localRl30.totals, { browserVersions: 5, uiRuns: 10, http: 360, ws: 250 });
  for (const key of ['templ', 'safari', 'firefox', 'chromium'])
    evidence[key] = {
      file: localRl30File,
      sha256: await digest(localRl30File),
      scope: '本机五版双UI压力；完整平台未验'
    };
}
for (const row of rows) {
  row.missing = row.keys.filter(key => !evidence[key]);
  if (row.id === 'RL30') row.missing.push('Windows/完整浏览器平台矩阵');
  row.failed = row.keys.filter(key => failures[key]);
  row.status = row.failed.length ? '未达标' : row.missing.length ? '未验证' : '已达标';
}
const counts = Object.fromEntries(
  ['已达标', '未达标', '未验证'].map(status => [status, rows.filter(row => row.status === status).length])
);
const preserved = 'docs/verification/dev17-alpha11-safari-realm-20261126.json';
const record = {
  version: localRl30 ? '1.1' : '1.0',
  date: '2026-11-27',
  candidate: alpha12,
  environment: { node: process.version, platform: process.platform, arch: process.arch },
  mappingSource: {
    file: mappingFile,
    sha256: await digest(mappingFile),
    scope: '仅复用已审核样例映射和判据，不继承旧状态或证据'
  },
  design: { file: designFile, sha256: await digest(designFile) },
  counts,
  browserGroups: Object.keys(evidence).filter(
    key => !['node', 'parser', 'templ', 'safari', 'firefox', 'chromium'].includes(key)
  ).length,
  http,
  ws,
  nodeTests: node.passed,
  evidence,
  failures,
  rows,
  preservedSafariCounterexample: { file: preserved, sha256: await digest(preserved) },
  limitations: [
    localRl30
      ? 'RL30 本机五版双UI联合压力已达标；Windows及约定完整浏览器平台仍未验证。'
      : 'RL30 的 alpha.12 templ 双 UI 联合压力及完整平台矩阵尚未验证。',
    '本轮是固定资源样例，长期堆稳定性和生产入口预算仍待同包复验。',
    '有效 RuoYi token 鉴权未验证，Safari iframe 原反例保留，Windows 留到最后。'
  ]
};
await writeFile(stem + '.json', JSON.stringify(record, null, 2) + '\n');
const text = `# DEV-16 · alpha.12 RL01–RL44 同包资源复验

按同一冻结 alpha.12 重新核对全部44项。当前已达标${counts['已达标']}项，未达标${counts['未达标']}项，未验证${counts['未验证']}项。DEV-16/DEV-17保持开发中。[机器证据](${stem.split('/').at(-1)}.json)保存每组真实生成、生产字节、类型断言、协议计数及资源清理结果。

候选SHA256为 \`${alpha12.sha256}\`，版本为 \`${alpha12.version}\`。使用已实际安装的含空格路径SSR宿主，逐一核对69个客户端模块。探针复用该安装包依赖，独立执行pull/apply、严格类型检查和生产构建。没有源码SDK替换，没有重打归档。历史alpha.11只用于44行判据及证据键映射，不继承通过状态。

本机Node22.22.2、macOS arm64。这里验证固定P0样例，不将其当作实际业务生产容量已校准。已重新执行${record.browserGroups}组Chrome生成API场景，共${http}次协议HTTP、${ws}次WS握手；通过组的未捕获异常为0，最终服务端活动HTTP/SSE/WS为0。安装包解析器组件与55项Node回环/生命周期用例单列，不冒充浏览器结果。具体Chrome构建号逐组保存在JSON中。

| 规则 | 状态 | 同包证据键 | 验收判据摘要 | 待补/失败 |
| --- | --- | --- | --- | --- |
${rows.map(row => `| ${row.id} | ${row.status} | ${row.keys.join(',')} | ${row.criterion} | ${row.failed.length ? '失败：' + row.failed.join(',') : row.missing.join(',') || '—'} |`).join('\n')}

本轮默认总接收上限为32MiB，满额后额外256KiB被拒并仅关闭受影响句柄；空闲同伴继续。默认停滞实测${evidence['stream-budget']?.result.stall.elapsedMs.toFixed(1) ?? '待验'}ms，空闲对照继续收消息。RL44的89个阳性ID在宿主释放后与销毁后均为0；有限快照不作长期堆稳定结论。

## 结果边界

只有本轮checked.json及其原始摘要核对成功的组才进入通过证据；失败保留原始capture和日志，未执行的组列未验证。${localRl30 ? 'RL30已补本机五版双UI联合压力，剩余Windows及约定完整浏览器平台未验；证据单列，不计入上方24组请求数。' : 'RL30仍缺本候选的templ联合压力与完整平台验证，不能用普通UI调用或旧候选结果代替。'}RL44若通过，另核对三阶段堆快照中89个阳性对象ID在宿主释放后消失；该有限样例不等于长期堆稳定。

Safari iframe旧反例保持原样，有效token鉴权未验证，Windows最后。长期堆、性能预算和缺少的浏览器平台仍待验，不进入CI，没有推送或发布。

## 本机复现

在AE根目录使用Node22.22.2。以下目录须为空，重跑时换新目录并更新收集器输入，保留旧失败。先prepare，再capture；capture需要回环端口9560/9561空闲及本机Chrome。可在末尾追加组名只执行指定组。

\`\`\`sh
node scripts/run-resource-matrix-v3.mjs prepare ${base} '${host}'
node scripts/run-resource-matrix-v3.mjs capture ${base} '${host}'
node scripts/verification/host/check-installed-resource-parser-v3.mjs '${host}' alpha.12
node scripts/verification/host/check-installed-resource-lifecycle-v3.mjs '${host}' ${base}
node scripts/verification/records/resources/record-alpha12-resource-matrix-v3.mjs
\`\`\`

解析器输出需保存为本目录components.json；生命周期执行器自动保存TAP。收集器只读核对固定采集目录，不替代重新测试。

## 修订记录

| 版本 | 日期 | 修订 |
| --- | --- | --- |
${localRl30 ? '| v1.1 | 2026-11-27 | 纳入本机五版双UI RL30压力证据，剩余完整平台仍列未验证，原24组及计数不变。 |' : ''}
| v1.0 | 2026-11-27 | 建立alpha.12同包44项矩阵，按实际重跑结果分列达标、未达标、未验证，保留平台与真实鉴权边界。 |
`;
await writeFile(stem + '.md', text);
console.log(JSON.stringify({ counts, groups: record.browserGroups, http, ws }));
