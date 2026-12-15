import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { auditMatrixHost, hash, matrixCandidateForDirectory } from '../../resources/resource-matrix-candidate-v3.mjs';
import { verifyPreparedProfile } from '../../resources/candidate-profile-evidence-v3.mjs';
import { collectLocalRl30 } from '../../browser/resource-matrix-rl30-v3.mjs';

// Collect only matching frozen-candidate evidence. Historical rows supply criteria, never status.
assert.equal(process.version, 'v22.22.2');
const json = async file => JSON.parse(await readFile(file, 'utf8'));
const digest = async file => hash(await readFile(file));
const optional = async file => {
  try { return await json(file); }
  catch (error) { if (error.code === 'ENOENT') return undefined; throw error; }
};
const config = await json(process.argv[2]);
const { base, host, stem, date } = config;
const candidate = matrixCandidateForDirectory(base);
assert.match(stem, /^docs\/verification\/dev16-alpha(?:10|11|12|13)-rl-matrix-\d{8}$/u);
assert.match(date, /^\d{4}-\d{2}-\d{2}$/u);
assert.ok(stem.includes(candidate.version.replace('3.0.0-alpha.', 'alpha')));
const { archive } = await auditMatrixHost(host, candidate);
const designFile = 'docs/development/request-api-ae-resource-limits.examples.json';
const design = (await json(designFile)).cases;
const mappingFile = 'docs/verification/dev16-alpha11-rl-matrix-20261124.md';
const lines = (await readFile(mappingFile, 'utf8')).split('\n').filter(line => /^\| RL\d+/u.test(line));
assert.equal(lines.length, 44);
const rows = lines.map((line, index) => {
  const [id, , keys, criterion] = line.split('|').slice(1, -1).map(cell => cell.trim());
  assert.equal(id, design[index].id);
  return { id, label: design[index].label, keys: keys.split(','), criterion: id === 'RL30' ? '本候选templ双UI联合压力、共享缓冲、卸载释放与约定平台矩阵' : criterion };
});
const evidence = {}, failures = {};
let http = 0, ws = 0;
for (const group of new Set(rows.flatMap(row => row.keys))) {
  if (['node', 'parser', 'templ', 'safari', 'firefox', 'chromium'].includes(group)) continue;
  const directory = base + '/' + group;
  const capture = await optional(directory + '/capture.json');
  if (capture && !capture.completed) {
    failures[group] = { file: directory + '/capture.json', sha256: await digest(directory + '/capture.json'), failure: capture.failure };
    continue;
  }
  const checked = await optional(directory + '/checked.json');
  if (!checked) continue;
  const verified = await verifyPreparedProfile(process.cwd(), directory + '/profile.json', candidate);
  assert.deepEqual(checked.candidate, candidate);
  assert.deepEqual(checked.result, verified.capture.result);
  assert.deepEqual(checked.generated, verified.prep.generated);
  assert.deepEqual(verified.capture.exceptions, []);
  for (const [file, expected] of Object.entries(checked.raw)) assert.equal(await digest(directory + '/' + file), expected);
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
  if (group === 'parser-storage') {
    for (const sample of checked.result.shared) {
      assert.equal(sample.peak, sample.requiredPeak);
      assert.deepEqual(sample.charges, [64, 0]);
    }
  }
  evidence[group] = { directory, ...checked };
  http += net.requests.length; ws += net.upgrades;
}
const parserFile = base + '/components.json';
const parser = await optional(parserFile);
if (parser) {
  assert.equal(parser.sha256, candidate.sha256); assert.equal(parser.componentOnly, true);
  evidence.parser = { file: parserFile, sha256: await digest(parserFile), result: parser };
}
const node = await optional(base + '/node-lifecycle/checked.json');
if (node) {
  assert.equal(node.sha256, candidate.sha256); assert.ok(node.passed > 0);
  assert.equal(node.tapSha256, await digest(base + '/node-lifecycle/passed.tap'));
  for (const [file, expected] of Object.entries(node.files)) assert.equal(await digest(file), expected);
  evidence.node = { directory: base + '/node-lifecycle', ...node };
}
const localRl30 = config.localRl30 ? await collectLocalRl30(config.localRl30, candidate, config.additionalRl30) : undefined;
if (localRl30) {
  if (Object.keys(localRl30.runs).length) evidence.templ = { scope: localRl30.scope, totals: localRl30.totals };
  for (const family of localRl30.families) evidence[family] = { runs: Object.keys(localRl30.runs).filter(name => family === 'chromium' ? /^(chrome|edge)/u.test(name) : name.startsWith(family)), scope: localRl30.scope };
  if (Object.keys(localRl30.failures).length) {
    failures.templ = localRl30.failures;
    for (const [name, failure] of Object.entries(localRl30.failures)) {
      const family = name.startsWith('safari') ? 'safari' : name.startsWith('firefox') ? 'firefox' : 'chromium';
      (failures[family] ??= []).push(failure);
    }
  }
}
for (const row of rows) {
  row.missing = row.keys.filter(key => !evidence[key] && !failures[key]);
  if (row.id === 'RL30') row.missing.push('Windows/完整浏览器平台矩阵');
  row.failed = row.keys.filter(key => failures[key]);
  row.status = row.failed.length ? '未达标' : row.missing.length ? '未验证' : '已达标';
}
const counts = Object.fromEntries(['已达标', '未达标', '未验证'].map(status => [status, rows.filter(row => row.status === status).length]));
const preserved = 'docs/verification/dev17-alpha11-safari-realm-20261126.json';
const record = {
  version: '1.0', date, candidate, config,
  environment: { node: process.version, platform: process.platform, arch: process.arch },
  mappingSource: { file: mappingFile, sha256: await digest(mappingFile), scope: '仅复用已审核样例映射和判据，不继承旧状态或证据' },
  design: { file: designFile, sha256: await digest(designFile) },
  counts, browserGroups: Object.keys(evidence).filter(key => !['node', 'parser', 'templ', 'safari', 'firefox', 'chromium'].includes(key)).length,
  auditedClientModules: Object.keys(archive.hashes).length, http, ws, nodeTests: node?.passed ?? 0,
  evidence, failures, rows, localRl30,
  preservedSafariCounterexample: { file: preserved, sha256: await digest(preserved) },
  limitations: [localRl30 ? 'RL30本机通过/失败单列，重试或诊断不自动抹除未解释的失败；Windows及约定完整平台未验证。' : 'RL30本候选templ双UI联合压力与约定完整平台未验证；普通UI或旧候选不替代。', '固定P0样例，不代表生产容量校准；长期堆与入口性能另验。', '真实RuoYi/token不在本轮复验范围，旧候选成功证据按其版本保留。', 'Safari原iframe反例和Firefox headers-only失败保留，Windows原生执行最后。'],
  revisionHistory: [{ version: '1.0', date, summary: '重新核验同包44项资源规则，不继承旧候选通过状态。' }]
};
const md = `# DEV-16 · ${candidate.version} RL01–RL44 资源复验

按同一冻结归档重新核对44项：**已达标${counts['已达标']}、未达标${counts['未达标']}、未验证${counts['未验证']}**。逐项结果及原始摘要见[机器记录](${stem.split('/').at(-1)}.json)。DEV-16/17继续开发中，Windows原生留到最后。

候选SHA256：\`${candidate.sha256}\`。使用已安装的含空格路径SSR宿主，核验${record.auditedClientModules}个已发布客户端模块；没有重打归档、替换SDK源码或自动采用远端变更。探针复用其真实安装依赖，执行pull/apply、严格类型检查及生产构建，再发出生成API请求。alpha.11表格仅提供判据和证据键，alpha.12成功状态不继承。

## 同包实测

${record.browserGroups}组Chrome浏览器样例共${http} HTTP/${ws} WS握手，具体版本在JSON各组browser中。通过组未捕获异常0，结束活动HTTP/SSE/WS均0。解析器组件及${record.nodeTests}项安装包Node回环/生命周期检查单列，不冒充浏览器。P0限额是固定试验配置，不能据此宣称已完成真实业务容量校准。

${localRl30 ? `RL30另以同包templ生产构建通过${localRl30.totals.browserVersions}版浏览器/${localRl30.totals.uiRuns}组UI压力（${localRl30.totals.http} HTTP/${localRl30.totals.ws} WS），具体通过/失败逐组留在localRl30。通过组核对实际32MiB、共享64B→0、带16B缓冲卸载后六项资源归零；Firefox仅initial-byte，原headers-only失败保留。额外重试/诊断单列observations，不自动抹除首轮失败，该计数不并入上述24组。` : 'RL30本候选templ联合压力尚未执行。'}

| 规则 | 状态 | 同包证据键 | 判据 | 待补或失败 |
| --- | --- | --- | --- | --- |
${rows.map(row => `| ${row.id} | ${row.status} | ${row.keys.join(',')} | ${row.criterion} | ${[row.failed.length ? '失败：' + row.failed.join(',') : '', row.missing.length ? '未验证：' + row.missing.join(',') : ''].filter(Boolean).join('；') || '—'} |`).join('\n')}

默认32MiB总接收预算、共享底层存储及30秒停滞由total/stream-budget/parser-storage分别留证；本轮实际停滞计时为${evidence['stream-budget']?.result.stall.elapsedMs.toFixed(1) ?? '未验证'}ms。RL44若达标，需同时核对89个阳性对象ID在宿主释放和销毁后消失；有限快照不证明长期堆稳定。

## 失败和范围

原始capture、日志、堆快照不覆盖；失败的规则标未达标，缺少执行证据标未验证。RL30完整平台继续未验，普通页面调用不替代压力。Safari原DOM-only iframe反例、Firefox headers-only失败和lazy体积失败均保留；真实RuoYi/token按旧候选独立记录，不声称本轮复验。长期堆稳定、生产入口性能及Windows原生仍未验证，不引入CI或发布。

## 本机复现

AE根目录、Node22.22.2。将本页JSON的config对象保存为本机profile文件后交给收集器；重跑须更换全新base/stem，不覆盖旧证据。需要Chrome及空闲回环端口9560/9561，先prepare后capture；可追加单组名。

\`\`\`sh
node scripts/run-resource-matrix-v3.mjs prepare ${base} '${host}'
node scripts/run-resource-matrix-v3.mjs capture ${base} '${host}'
node scripts/verification/host/check-installed-resource-parser-v3.mjs '${host}' ${candidate.version.replace('3.0.0-', '')}
node scripts/verification/host/check-installed-resource-lifecycle-v3.mjs '${host}' ${base}
node scripts/verification/records/resources/record-resource-matrix-v3.mjs <profile.json>
\`\`\`

解析器标准输出需存为base/components.json；生命周期执行器保存TAP。收集器只核对证据，不重新执行测试，也不自动将未验证判为成功。

## 修订记录

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.0 | ${date} | 建立同包44项新矩阵，分列实测、失败及平台未验。 |
`;
await writeFile(stem + '.json', JSON.stringify(record, null, 2) + '\n', { flag: 'wx' });
await writeFile(stem + '.md', md, { flag: 'wx' });
console.log(JSON.stringify({ counts, groups: record.browserGroups, http, ws }));
