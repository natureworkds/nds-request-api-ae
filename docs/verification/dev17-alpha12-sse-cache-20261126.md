# DEV-17 · 同址 SSE 并发连接修复与 alpha.12

后续同包进度：SSR五版双模式与templ双UI已补验，见[SSR与宿主记录](dev17-alpha12-client-hosts-20261126.md)。下文待验范围保留本专项采集时点，完整资源与平台仍未完成。

alpha.12 在 Firefox 124/161、Chrome 119/158、Safari 27.2 的同页独立生产应用样例通过。基础组在 Firefox 124 额外复验一次，另补五版共享所有权组，总计 11 轮、109 次协议 HTTP、5 次 WS 握手。此结论只覆盖本页专项，DEV-17 仍在开发中。[机器记录](dev17-alpha12-sse-cache-20261126.json)保存浏览器逐轮结果、诊断对照、安装日志与候选摘要。

## 先纠正旧记录

之前把 Firefox 124 的失败描述为“首条 SSE 建连超时”，这个判断是错的。补充观测显示，A 的第一个 SSE 已取得 HTTP 200；B 随后连接相同 URL 时，其 Fetch 到总期限仍未取得响应，服务端没有收到 B 的请求。旧失败记录只看到一条 GET，不能由此认定是第一条失败。[alpha.11 原记录](dev17-alpha11-native-bundles-20261126.md)保留两轮未达标，不改成通过。

本次用 alpha.11 原生产字节，在 Firefox 124 同页并行执行原生 Fetch 对照。SDK 的认证、地址、生成模型和超时均未修改。

| 请求 | 结果 |
| --- | --- |
| SDK A，同 URL、default cache、manual redirect | HTTP 200，连接保持 |
| 原生同 URL、default cache、manual redirect | 2 秒仍未完成，探针主动取消 |
| 原生同 URL、default cache、follow redirect | 2 秒仍未完成，探针主动取消 |
| 原生同 URL、no-store cache、manual redirect | HTTP 200 |
| 原生新增唯一查询参数、default cache | HTTP 200 |
| SDK B，同 URL、default cache、manual redirect | 30 秒总期限结束，未到达服务端 |

原始目录为 `.workbuddy/safari-bundles-rYoCns/`。它证明本场景的停滞随 Fetch 缓存模式变化，单改 redirect 无效；没有验证 Firefox 内部具体锁实现。alpha.11 在仅供诊断的 `--sse-no-store` 覆写下完整基础组通过，目录为 `.workbuddy/safari-bundles-ed2QB5/`。该轮属于实验，不能记为原版 alpha.11 通过。

## 修复和新候选

AE 的每个 SSE 物理握手及重连请求使用 Fetch `cache: 'no-store'`，让同址的独立流取得各自响应。原有实例归属、认证、取消、重定向保护与计量仍经过同一执行链。普通 HTTP 保持其原有缓存策略。新增回归检查最终传给 Fetch 的 Request，并分别验证双连接、重连与普通 HTTP 对照。

新包为 `3.0.0-alpha.12`，SHA256 为 `f612f3387fc3ec71e0f019d378a65e4eb35a06ca20f58908b4354fd931826590`。归档位于 AE 根目录下：

```text
.workbuddy/sse-cache-alpha12-56613703-9079-4298-90ae-2061197ebd5a/artifact/quasar-app-extension-nds-request-api-3.0.0-alpha.12.tgz
```

重新审计旧 alpha.11 的 SHA256 仍为 `55dbee45ed2f32efcbd19243aa26128ec3373c5431adc9c3f76e4a83dcf1e850`。新旧各 69 个发布客户端 JS 模块中，仅 `core/request.js` 与 `version.js` 改变；声明文件仅 `version.d.ts` 改变。没有重新打包旧候选。

新候选已冻结。准备器缺少 `--artifact` 时实测以退出码1拒绝，在新建目录之前阻止重打。包内 README 是打包时的 v1.21，后续仓库文档更新不覆盖归档。完整交付文档仍需在最终候选收口，不能把包内历史说明当成本轮完整验收声明。

## 安装、生成和真实浏览器

在 macOS 26.7.3、Node 22.22.2、pnpm 10.29.2 上，为 shell、child-a、child-b 分别新建宿主、安装同一 tarball，执行真正的 `nds-api pull/apply`、strict 类型检查和 Vite 生产构建。初次升级本地文件依赖时离线刷新三份锁文件，随后三处 `--offline --frozen-lockfile` 安装均通过。没有使用源码 link。

每轮浏览器执行前重新审计三个安装目录全部客户端模块，以及实际服务的生产 JS 摘要。以下均使用普通入口，未启用诊断 Fetch 覆写或额外 SSE 暖场注释。

| 浏览器 | 原始目录后缀 | 生成协议 HTTP | 结果 |
| --- | --- | --- | --- |
| Firefox 124.0，BuildID 20240311145044 | T8MERo | 9 | 通过 |
| Firefox 124.0，重复 | HEb2GZ | 9 | 通过 |
| Firefox 161.0，BuildID 20261118180411 | qWk8YC | 9 | 通过 |
| Chrome 119.0.6045.105 | zxcbPm | 9 | 通过 |
| Chrome 158.0.8127.88 | EcDgyR | 9 | 通过 |
| Safari 27.2 | aCp8Sx | 9 | 通过 |

原始目录统一为 `.workbuddy/safari-bundles-<后缀>/`。每轮达到两个独立 SSE 物理连接；A 显式卸载后，其 HTTP 取消、SSE 释放，B 仍可请求和接收。专属实例销毁后旧绑定拒绝调用，另一实例继续；重新挂载得到新实例，默认实例保持未初始化。每轮四个实例 ID 唯一，服务端最终活动 HTTP/SSE/WS 都为 0。该基础组没有 WS 握手，不能据此声明 alpha.12 的 WS 浏览器验收通过。

源码回归为 SSE 27/27、HTTP 分类与 WS 运行时 47/47，共 74 项；治理单测另为10/10，治理硬门禁通过；`check:source`、`check:cli` 均通过。初次新增用例误把主动 close 当作异常，修正为既定的正常迭代结束；最初沙箱监听 EPERM 与产品失败分开记录。验收子进程仅隔离已核对的 Sites 配置，未知配置仍拒绝，不修改父环境或 SDK 安全规则。

## 同包共享刷新与物理流所有权

另建三处独立宿主，仍安装同一冻结 alpha.12，执行真实 pull/apply、strict 类型检查和四个生产 bundle 构建。第四个 bundle 是原有 2.0.0 的真实模块，只用于不兼容绑定负例。当前候选六处安装的全部客户端模块均与归档相符。

| 浏览器 | 原始目录后缀 | HTTP / WS 握手 | 结果 |
| --- | --- | --- | --- |
| Firefox 124.0 | YWfGS4 | 11 / 1 | 通过 |
| Firefox 161.0 | srthKa | 11 / 1 | 通过 |
| Chrome 119.0.6045.105 | B2wzWh | 11 / 1 | 通过 |
| Chrome 158.0.8127.88 | fIllUc | 11 / 1 | 通过 |
| Safari 27.2 | 4F0Ri0 | 11 / 1 | 通过 |

每版验证三种刷新时序，每种两条生成请求先取得合成 401，只有一个刷新回调。A 退出时 B 继续安全重放；A/B 都退出后所有者仍能发布凭据，并由所有者主动请求；所有者销毁后迟到回调看到 aborted 和失效上下文，凭据版本保持 0，无新凭据发网。刷新回调由本地门闩控制，真实认证刷新 HTTP 服务尚未验证。

共享流由所有者各创建一条 SSE 和 WS。A 释放消费者后 B 继续收发；B 也释放后所有者仍可收发，随后所有者释放，两端活动连接归零。每版全程只有一次 SSE 物理建连与一次 WS 握手，借用者回调计数为 1 和 2。三次旧版本实例绑定及三次序列化对象绑定均得到 API_INSTANCE_INVALID，非法绑定新增发网为 0，默认实例保持未初始化。

准备阶段直接 Node 调用执行器曾被 pnpm 入口检查拒绝，尚未安装/生成；改用正式 `pnpm test:platform-bundles` 后通过。只读定位及收集器补丁锚点失败分别保留为工具事件，不计为 SDK 失败。

## 如何复验

在 AE 根目录使用 Node 22.22.2，保持回环端口 9560、9561、9570 空闲。使用上文已冻结的 archive，禁止重新打包相同版本。

```sh
base=.workbuddy/sse-cache-alpha12-56613703-9079-4298-90ae-2061197ebd5a
pnpm test:platform-native "$base/bundles" --firefox .workbuddy/firefox-rl30-20261125/mount-124.0/Firefox.app
pnpm test:platform-native "$base/ownership" --firefox .workbuddy/firefox-rl30-20261125/mount-124.0/Firefox.app
node scripts/collect-sse-cache-candidate-v3.mjs "$base" docs/verification/dev17-alpha12-sse-cache-20261126.json
```

基础组应在普通入口完成 9 次请求并归零，所有权组应完成11次HTTP与1次WS握手。浏览器应用路径须先按本机实际安装核对；上面的 Firefox 路径为本轮只读镜像挂载路径。重装独立宿主可调用 `prepare:sse-cache-candidate`，传入旧 prepare JSON 与 `--artifact` 冻结包路径；准备器仅接收本页冻结摘要，不提供重打 alpha.12 的路径。收集器只核对本轮固定原始证据，不会替代重新执行浏览器验证。

## 未完成范围与下一步

alpha.12 尚未复验完整资源矩阵、长期堆稳定性、SSR 客户端、流重连和 templ 双 UI。共享刷新与物理流仅覆盖本页固定场景。alpha.11 各项旧证据保留其版本，不自动升级；下一步优先用同一 alpha.12 补齐 SSR，再推进宿主和资源验证。

Safari iframe DOM 移除反例继续保留，本轮未重测 alpha.12 该范围外行为。真实 RuoYi 有效 token 鉴权未验证。缺少的浏览器版本和 Windows 仍未验证，Windows 留到最后。没有推送、发布 npm 或引入 CI。

## 修订记录

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.1 | 2026-11-26 | 关联后续同包SSR与templ验收，保留本专项原始数据和采集时点边界。 |
| v1.0 | 2026-11-26 | 纠正首条 SSE 误判，保留缓存对照和旧失败，记录 alpha.12 同包六处新安装、十一轮浏览器与共享所有权及 74 项回归，明确版本和未验边界。 |
