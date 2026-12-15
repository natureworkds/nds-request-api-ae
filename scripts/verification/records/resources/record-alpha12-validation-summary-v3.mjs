import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';

const read = file => readFile(file, 'utf8');
const longStem = 'dev16-alpha12-long-comparison-20261127';
const entryStem = 'dev16-alpha12-entry-20261127';
const long = JSON.parse(await read('docs/verification/' + longStem + '.json'));
const entry = JSON.parse(await read('docs/verification/' + entryStem + '.json'));
const sha = 'f612f3387fc3ec71e0f019d378a65e4eb35a06ca20f58908b4354fd931826590';
assert.equal(long.candidate.sha256, sha);
assert.equal(entry.sha256, sha);
const labels = { met: '已达标', 'not-met': '已测未达标', unverified: '未验证' };
const longRows = long.groups
  .flatMap(group =>
    group.phase.evaluations.map(e => {
      const r = e.result;
      return `| ${group.name} | ${e.endMs / 1000} | ${r.status} | ${r.slopeBytesPerMinute} | ${r.driftBytes} | ${r.rangeBytes} | ${r.backingRangeBytes} |`;
    })
  )
  .join('\n');
const longText = `# DEV-16 · alpha.12 两组长期堆复验

${long.groups.map(group => `${group.name}：${labels[group.status]}`).join('；')}。本轮使用同一冻结alpha.12，两个独立Chrome进程串行运行，每组暖场至少180秒、正式观察至少720秒，按原600/720秒固定窗口判断。[原始指标及快照摘要](${longStem}.json)与[执行日志](${longStem}.txt)保留全部结果，不覆盖旧候选。

| 组 | 窗口结束s | 判定 | 斜率B/min | 漂移B | 中位数范围B | backing范围B |
| --- | ---: | --- | ---: | ---: | ---: | ---: |
${longRows}

两窗均满足斜率绝对值≤4096B/min、漂移绝对值≤32768B、中位数范围≤65536B、backing范围≤65536B，才认定该组有限窗达标；采样不足为未验证。预算在[采样前登记](dev16-alpha12-long-budget-20261127.md)，没有放宽。

| 组 | 暖场轮数 | 正式轮数 | 正式HTTP / WS | start/middle/end原生Network记录 |
| --- | ---: | ---: | --- | --- |
${long.groups.map(group => `| ${group.name} | ${group.phase.warmup} | ${group.phase.cycles} | ${group.phase.protocolHttp} / ${group.phase.wsUpgrades} | ${group.snapshots.map(s => s.networkRecords).join(' → ')} |`).join('\n')}

候选SHA256：\`${sha}\`。实际浏览器为${long.groups[0].browser.product}，Node22.22.2、macOS arm64。两组独立生成API、7项类型负例及生产字节已核对一致，69个安装客户端模块匹配同包。每轮固定38HTTP/26WS，结束时服务端活动HTTP/SSE/WS归零。观察每轮执行显式GC和既定清理，原生Network记录与JS/backing指标分别计量。

每组保存start/middle/end三张真实堆快照，分析器核对摘要、节点变化及候选指纹；若窗口未达标，按已测未达标保留，不能由候选对象为零推断不存在增长。自然GC、RSS、后台/整夜、其他浏览器平台及真实后端仍未验证。

编排首次在执行日志终态写入前收集过中间摘要，后续日志写入会使该摘要过期。本轮最终摘要已在全部阶段结束后重新收集，核对终态日志SHA；原采样、快照、CSV和阶段日志保留。执行器已将最终收集移到日志最后一次写入之后，该后处理单独复验，没有重跑或覆盖采样。

## 复核方法

在AE根目录使用Node22.22.2执行以下命令可核对持久化CSV和JSON；它们不会重新采样。真实重跑须先改profile输出目录，保留旧结果；两组浏览器串行，暖场180秒和观察720秒不变。

\`\`\`sh
node scripts/verification/heap/verify-long-profile-v3.mjs docs/verification/dev16-alpha12-network-20261127.json
node scripts/verification/heap/verify-long-profile-v3.mjs docs/verification/dev16-alpha12-long-20261127.json
\`\`\`

## 修订记录

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.0 | 2026-11-27 | 同alpha.12两组独立进程完成原定暖场和双窗口；JS/backing与原生记录分列，保留未达标及未验边界。 |
`;
await writeFile('docs/verification/' + longStem + '.md', longText);
const screens = entry.budget.screens;
const lazyMet = entry.budget.lazySizeThresholdMet && screens.lazy.sizeBudgetMet && screens.lazy.latencyBudgetMet;
const entryText = `# DEV-16 · alpha.12 生产入口冷暖复验

${['static', 'source'].map(name => `${name}：${screens[name].sizeBudgetMet && screens[name].latencyBudgetMet ? '已达标' : '已测未达标'}`).join('；')}。实验lazy${lazyMet ? '本轮体积/延迟预算通过，行为等价与正式交付仍需独立验收' : '未达到首期门槛，继续延期，不输出正式lazy入口'}。[完整样本和失败项](${entryStem}.json) · [日志](${entryStem}.txt)。

候选为同一alpha.12，SHA256 \`${sha}\`。重新从固定RuoYi快照的288路径/313操作与3个demo操作生成，核对69个已安装模块，沿用相同Vite生产配置和协议夹具。三方案、两种调用顺序、冷暖各30次，共360次导航，720次计时调用及12次暖场调用，共732次协议请求。

| 入口 | 首屏相对baseline增量B | 首次最大新增gzip B | 最慢组首次P95 ms | 体积通过 | 延迟通过 |
| --- | ---: | ---: | ---: | --- | --- |
${Object.entries(screens)
  .map(
    ([name, value]) =>
      `| ${name} | ${value.initialIncrement} | ${value.largestFirstSource} | ${Math.max(...entry.summaries.filter(s => s.variant === name).map(s => s.firstMs.p95)).toFixed(1)} | ${value.sizeBudgetMet} | ${value.latencyBudgetMet} |`
  )
  .join('\n')}

lazy相对source首屏节省${entry.budget.initialSaving}B（${(entry.budget.fraction * 100).toFixed(2)}%），要求同时≥8192B和≥20%。初始增量与第一次source新增分别≤32768B，首次结果P95≤500ms。[预登记预算](dev16-alpha12-entry-budget-20261127.md)保持不变。按最终磁盘JS计算gzip，冷暖资源计量分列；动态加载后的首次调用新增量包含依赖。

| 入口 | 顺序 | 缓存 | 首次P95 ms | 首屏gzip B | 首次新增gzip B |
| --- | --- | --- | ---: | ---: | ---: |
${entry.summaries.map(row => `| ${row.variant} | ${row.order.join(' → ')} | ${row.mode} | ${row.firstMs.p95.toFixed(1)} | ${row.initialGzip} | ${row.firstNewGzip} |`).join('\n')}

默认静态API与source独立入口仍为主线。实验lazy预算通过也不等于认证/错误/并发/重试行为等价或可直接发布；未达标数据保留。CLI的诊断从本轮生成报告读取，独立strict类型检查不替代全宿主调用兼容性。实验使用本机协议服务，真实网络、有效token鉴权和Windows仍未验证。

## 复核

在AE根目录使用Node22.22.2，保留原采样目录时可执行：

\`\`\`sh
node scripts/verification/records/resources/record-entry-full-v3.mjs tests/fixtures/host/profile-entry-alpha12-full-v3.json .workbuddy/dev16-alpha12-entry-host-20261127
\`\`\`

该命令重新核对实际安装、生产文件与全部样本，不会重启浏览器。重跑采样需改profile输出目录，并依次准备宿主、构建、执行浏览器，保留原始失败。

## 修订记录

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.0 | 2026-11-27 | 同alpha.12重新生成/构建并执行360次冷暖导航，按原预算计算入口结论，不放宽lazy门槛。 |
`;
await writeFile('docs/verification/' + entryStem + '.md', entryText);
console.log(JSON.stringify({ long: long.groups.map(g => [g.name, g.status]), lazyMet, screens }));
