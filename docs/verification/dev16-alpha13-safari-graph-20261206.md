# alpha.13：Safari 模块依赖图与无 SDK 最小复现

本记录用于区分 SDK 请求失败与浏览器尚未加载入口的失败。结论：已捕获固定 origin 托管 Ant 时返回 Naive 入口 404 的现场，并补齐无 AE、无 UI 框架的恢复对照；尚未确定原 Naive 失败的完整根因。AE `13d7f4b`、templ `9cec55dc` 首次推送因网络及SSH认证失败保留；按用户选择先做本机诊断后，HTTPS恢复，两仓指定提交均已补推送。RL30 保持未达标，Windows 原生最后验收。

[完整机器证据](dev16-alpha13-safari-graph-20261206.json)保存本轮五份真实双 UI 结果、五组最小复现、字节摘要和清理状态；[完整依赖图](dev16-alpha13-safari-graph-20261206-dependencies.json)保存每条边及文件摘要。[前轮模块失败](dev16-alpha13-safari-modules-20261205.md)及其 JSON 不改写。

## 候选与启动前提

继续使用 `3.0.0-alpha.13`，SHA256 `5f6f94854fcb96e8b900cba8f90a78fdca3f5b420dc5e28b1b90155ee1e94cea`。AE/templ 两份归档一致，69个已安装客户端文件与包一致，templ@8aba5b04 的冻结双 UI 生产产物及真实生成 API 不变。没有改 SDK、重打候选、改宿主业务、基线或原15秒入口/100秒回传门槛。

Node22.22.2、Safari27.2。本轮使用用户授权的一次完整退出及普通启动：原驱动启动的 PID79255 退出后用进程查询确认不存在，再普通启动得到 PID486；没有再退出，也没有新建 WebDriver 会话。本轮不能混入前轮自动化进程的结论。

## 真实生成 API：成功和失败分列

| 顺序与条件 | UI结果 | 实际协议调用 |
| --- | --- | --- |
| 普通新进程，固定9560，Ant→Naive两轮 | 4通过 | 144HTTP / 100WS |
| 最小复现之后，固定9560，Ant→Naive两轮，附依赖观察 | Ant两次通过；Naive两次失败 | 72HTTP / 50WS；失败UI协议0 |
| 同进程，每UI独立origin，Ant→Naive | 2通过 | 72HTTP / 50WS |

合计10次UI、8通过/2失败、288HTTP/200WS。成功 UI 沿用原 RL30 断言：32MiB联合接收、额外256KiB拒绝、16连接/64消费者、共享底层64B、卸载前16B及卸载后六项归零。新进程普通模式能通过四次，推翻“普通启动本身必然导致模块失败”的解释；不能用这些通过覆盖后续失败。

两次失败均在15秒后 `runChecks` 未挂载，入口 import 拒绝。事后同 URL 独立 fetch 返回200、360805B、正确 SHA256 `f95a34742052280df89ca86303be411474d3cf02abc049fbf1f763c3fd6d45b7`。同一 iframe 环境中七个直接静态依赖逐一 import 均 fulfilled，入口仍拒绝。观察在原结果和快照之后执行，不重跑 runChecks；额外导入可能执行模块，因此只在显式诊断参数下使用，不能作为原始就绪验收。

重要现场：这两轮**前一阶段托管 Ant 时**，静态日志各记录了一次 `/assets/index-DVXiga1L.js`（Naive入口）404/ENOENT；切回 Naive 后该路径为200。该请求不属于 Ant 的当前构建依赖图。尚未识别发起请求的具体标签/realm，不直接称为已证明的旧标签请求。本轮最小复现也曾复用9560，加载状态存在历史影响，不能把后续失败当作干净冷启动的 SDK 回归，更不能把本轮404倒用于解释所有历史失败。

## 模块图：图上的回指不等于死锁

使用 TypeScript6.0.3 的 JavaScript 语法树读取真实产物，区分静态导入、再导出、字面量动态导入、HTML预加载和 Vite 资源提示；后两者单独记边，不能当作已执行依赖。

| 构建 | JS文件 | 全部记录边 | 静态循环 | 静态加动态回指组 | 解析错误/已识别路径缺失/计算型动态导入 |
| --- | --- | --- | --- | --- | --- |
| Naive | 28 | 132 | 0 | 1组14节点 | 0/0/0 |
| Ant | 27 | 125 | 0 | 1组13节点 | 0/0/0 |

```mermaid
flowchart TD
  H[当前UI的index.html] --> E[当前UI入口JS]
  H -. modulepreload .-> D[公共与UI专用直接依赖]
  E --> D
  E -. 动态import .-> C[runtime-config]
  E -. 动态import .-> A[app]
  E -. 动态import .-> B[quasar-boot]
  C --> E
  A --> E
  B --> E
```

Naive入口直接依赖为 rolldown-runtime、runtime-core、locales、theme、Close、client、preload-helper，共七项；Ant六项。动态启动模块回指入口形成混合连通组，单凭这一结构不能断言运行期死锁。统计仅覆盖所列 JS/HTML 识别范围，不宣称检查了所有 CSS/运行时构造资源。

## 无 SDK 最小复现

夹具仅包含浏览器原生模块、iframe 和本机 HTTP。无 AE、Quasar、Naive 或 Ant 依赖。三种健康模块形态（无环、静态环、动态启动回指）每组均正确执行一次，共15个健康图控制通过；这证明所构造的循环形态可以运行，不证明任意模块环都安全。

| 组 | 首次状态 | 修复后同iframe | 修复后新iframe |
| --- | --- | --- | --- |
| Safari，9560，故意让依赖404 | 拒绝 | 拒绝 | 拒绝 |
| Safari，同9560，新顶层页面，所有文件从开始即200 | 仍拒绝 | 拒绝 | 拒绝 |
| Safari，新origin，同样健康文件 | 成功 | 成功 | 成功 |
| 独立Chrome，新origin，故意让依赖404 | 预期拒绝 | 成功 | 成功 |
| Safari，新origin，故意让入口404 | 预期拒绝 | 拒绝 | 成功 |

依赖404恢复后，Safari的入口/依赖独立 fetch 均为200、JavaScript、no-store且字节正确，模块 import 仍拒绝；更换 origin 后成功。同一场景 Chrome 能恢复。**入口404与依赖404的恢复边界不同**：入口404在新iframe可恢复，不能仅凭真实现场的入口404就解释实际 Naive 在后续新iframe持续失败。尚未定位浏览器内部模块状态或旧页面发起链，不将“缓存损坏”写成已确认根因。

故障注入的首次拒绝是预期校准，不计为 SDK 失败；健康固定origin的拒绝则是待解释的实际对照结果。五组本机服务器均关闭，Chrome专用进程已释放；Safari用户进程保留。没有清缓存或修改用户设置来制造通过。

## 本机重现步骤

在 AE 根目录选择 Node22.22.2，先保留本机冻结样本 `.workbuddy/dev16-alpha13-rl30-joint-20261204`。以下输出路径须不存在；重复时更换后缀。最小复现使用端口0避免污染原9560；固定origin历史影响实验应单独规划，不能与验收混跑。

```sh
mkdir -p .workbuddy/safari-graph-next
node scripts/inspect-rl30-module-graph-v3.mjs .workbuddy/dev16-alpha13-rl30-joint-20261204 .workbuddy/safari-graph-next/graph.json
node scripts/verify-browser-module-repro-v3.mjs .workbuddy/safari-graph-next/minimal-safari 0 fault safari dependency
node scripts/verify-browser-module-repro-v3.mjs .workbuddy/safari-graph-next/minimal-chrome 0 fault chrome dependency
node scripts/verify-browser-module-repro-v3.mjs .workbuddy/safari-graph-next/minimal-entry 0 fault safari entry
node scripts/run-templ-rl30-safari-v3.mjs joint-20261204 alpha.13 --antd-first --fresh-origin --trace-static --module-diagnostics --dependency-diagnostics
```

`--dependency-diagnostics` 必须同时启用 `--module-diagnostics`，至多观察8个直接依赖，且仅在入口拒绝后执行。不能据其后续成功改写原结果；若 CSP 拒绝观察，保留 observer-error，不放宽 CSP。真实固定origin复验应保留其独立结果，不能用 `--fresh-origin` 的通过替换。

## 工程检查与待办

20项 Node22 回归通过，新增语法图测试区分静态环/动态回指及注释/计算导入。首次回归的沙箱监听拒绝与错误的测试字段引用保留，修正为已存在的 edges 字段并在本机监听权限下重跑；不把首轮当作通过。首次最小复现的监听 EPERM 也单列为未执行，之后使用新目录完成授权执行。

两仓治理各10/10及硬检查通过；候选审计25个导出目标、8份公共声明、157份唯一证据且缺失0，最终记录见机器证据 `finalChecks`。这些检查不替代 SDK、浏览器或 Windows 验收。台账升至v1.157，RL01–RL44仍43已达标/1未达标（RL30），DEV-16/17/18保持开发中。原 Safari iframe、Firefox headers-only、lazy 失败保留；有效token、完整平台、Windows原生及本轮未重测的alpha.13长期堆/入口预算继续明确未验证。

后续应优先捕获跨阶段模块请求的发起者及完整404链，并在稳定托管资源、不改冻结产物的对照中重复固定origin。先区分测试服务器换树/历史页面影响与 SDK 代码，再决定是否需要修复。不能为退出用户 Safari 再次复用已消耗的一次授权。

首次推送失败：HTTPS连接443超时，严格校验 GitHub 主机密钥后 SSH 返回 publickey拒绝。收口时10秒有界探测恢复HTTP200，40秒有界HTTPS重试两仓均exit0，远端跟踪引用与指定本地提交相同；本轮新成果另行本地提交，不混称已推送。使用[GitHub官方指纹](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/githubs-ssh-key-fingerprints)校验任务专用 known_hosts，未改全局配置或关闭校验。此处为连接/认证限制，不是 automatic approval 拒绝；不重复索要已提供的仓库推送授权。

## 修订记录

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.0 | 2026-12-06 | 冻结模块图、普通进程10UI及五组最小复现；捕获Ant阶段Naive入口404，保留不同恢复边界及最终补推送。 |
