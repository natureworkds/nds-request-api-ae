# 生成 SSE 的客户端类型差异比较

用途：补齐上一轮生成 `.stream` 后的客户端比较缺口。开发者查看 `nds-api diff --code` 时，应能看到旧调用是否失效，而不是因为 source 含 SSE 就只得到“ABI 未识别”。本文不代表完整 DEV-12、候选安装或平台验收完成。

## 修订记录

| 版本 | 日期 | 修订内容 |
| --- | --- | --- |
| v1.0 | 2026-11-08 | 新增 HTTP/SSE 分协议比较、真实旧调用和消息泛型消费探针；同步规则 profile、正式 CLI、未验边界及文档地图修复。 |

## 1. 开发者会看到什么

例如旧生成 API 接收：

```ts
api.push.events.watch.stream(
  'orders',
  { filter: { name: 'active' } },
  { 'X-Trace': 'page-events' }
);
```

规范把 query 参数 `since` 改为必填后，本轮报告可定位 `api.push.events.watch.stream`，给出 `CLIENT_INPUT_REQUIRED` 和旧调用不再通过 TypeScript 的证据。宿主需要补齐新参数；是否采用候选仍由使用者决定，工具不修改业务源码，不增加 CI 或严重度门禁。

| 实际类型变化 | 报告行为 |
| --- | --- |
| 参数变为必填、参数/嵌套属性类型不兼容 | parameters 分面；明确必填路径时为 CLIENT_INPUT_REQUIRED，否则按实际旧调用/赋值证据判断 |
| 删除可选参数，旧对象字面量带已删除字段 | 真实 `.stream` 字面量调用检查；不能因对象结构赋值通过而漏报 |
| 接收参数 enum 放宽 | 对旧调用兼容的变化为 INFO；公开 DTO 自身构造/消费另行比较 |
| 相同 method/path 从普通 HTTP 改为 SSE 或反向切换 | signature 分面、OPERATION_PROTOCOL_CHANGED；旧函数调用与 `.stream` 入口不能互换 |
| 显式可靠 TEvent 变化 | stream-event 分面，比较新消息能否被旧消费者使用；同时保留可选字段读取/写入证据 |
| 规范只改整条 HTTP 响应 schema，生成 SSE 仍为 unknown | 可报告真实公开模型变化，不伪造 stream-event 数据变化或可靠消息类型 |
| any、未知 ABI、无法解析的类型结构、预算/依赖/历史缺口 | 仍明确 partial/failed 与原因，不能直接宣布兼容 |

这里的 complete 只表示**本次同一依赖环境下、被识别的生成类型分面完成比较**，不代表后端语义、业务消息无丢失、整个宿主或平台验收完成。analysis/clientComparison 与宿主诊断保持各自边界。

## 2. 技术路线与真实反例

```mermaid
flowchart TD
  A[读取正式G与候选G的受管TS字节] --> B[同一TS程序解析静态/source/工厂实际类型]
  B --> C{识别的生成ABI}
  C -->|HTTP| D[参数/默认数据/原体/完整响应/错误]
  C -->|SSE| E[参数/.stream签名/TEvent]
  C -->|未知| F[保留partial与原因]
  D --> G[旧参数元组/对象字面量/字段消费探针]
  E --> G
  G --> H[生成位置/类型摘要/TS诊断进入报告v1]
  H --> I[开发者自主采用]
```

AR-03 职责评估：`client-type-compare.js` 在多轮扩展后，本轮将 HTTP 的响应/错误专属逻辑抽到 `client-type-http.js`；参数、签名、公开模型、预算和消费证据仍由同一编排器/探针维护。SSE 不伪装成 HttpResult，也不建立第二套完整比较引擎。各源码格式化后均低于300非空行，无新增豁免。

`client-type-surface.js` 识别 SDK 真实的 GeneratedOperation 和 GeneratedStreamOperation，分别提取实际泛型及可调用入口；校验总静态、source 静态、source 工厂和总工厂的实际成员一致。协议转换独立报告，不能只比较参数后忽略返回入口从函数变成对象。

本轮首次专项出现 **14/15**：新增必填参数时，SSE 的 method 类型赋值仍可被 TypeScript 接受，原签名替换检查漏报，但旧 `.stream(...oldArgs)` 已无法编译。现保留真实方法赋值结果，并增加旧调用编译证据，修复后同一专项通过；不能为了得到 BREAKING 而把赋值证据由 true 改成 false。此反例已成为回归断言。

`client-type-probes.js` 的整元组/对象字面量检查同时适用于 HTTP/SSE，消息消费者通过 SDK 公共 TEvent 泛型取型；不打印原始类型字面量进报告。原始规范位置与生成 TS 文件行列仍分开。

规则集进入 `ae-compat/1.4.0+源码摘要`，新增 HTTP 分面模块纳入 profile。reportVersion 仍为1，增加的 `evidence.facet=stream-event` 与“SSE消息数据”说明沿现有开放证据字段输出；无新宿主配置、CLI 命令或运行期 SDK 入口。

## 3. 复现与证据分层

基线：`feat/nds-api-rebuild@66f30f5`；源码仍为未打包的 `3.0.0-alpha.7`。本机 Node22.22.2、pnpm10.29.2、TypeScript6.0.3、Orval8.46.0、Ky2.0.0，macOS arm64。

在 AE 根目录执行 `pnpm test:stream-types` 运行15项组合专项，`pnpm test:rebuild` 运行完整回归。最终结果/源码摘要见[机器记录](./rebuild-stream-types-20261108.json)，原始日志在 `.workbuddy/stream-types-v3/`。

最终专项 **15/15**、完整回归 **487/487**，无跳过/取消；构建、CLI及安装装配检查通过。首轮完整回归的21项失败来自同一旧规则版本断言（20子项及父项），同步精确1.4版本后通过，没有放宽方向性语义检查。扩大严格项目检查仍未通过：基线与本轮均36项，新增0。

[实际比较样例](./rebuild-stream-types-samples-20261108.json)保留参数、协议及显式消息声明三组完整类型事实/位置/消费者证据；每组注明真实生成或仅声明探针，不能混计运行期验收。

- **真实生成与调用：**9项新增测试中6项使用实际 Orval 产物比较参数、协议转换、公开模型及 unknown；沿用6项生成/宿主/正式CLI测试，验证实际 SSE 调用和规范更新后的 clientComparison complete、宿主不兼容提示、采用及只读基线。已有 HTTP/资源/安装等在完整回归中继续验证。
- **仅声明层泛型探针：**另3项显式把真实 Orval 模型作为 TEvent，使用不可执行的测试绑定器验证消息放宽、可选字段撤回、known/unknown 转换及 any 保守失败。它们不生成手写 DTO，也不执行该绑定器，**不证明 SDK 已实现类型化消息生成、推送 schema 推断或 decoder 接入**。普通生成 SSE 仍是 SseClient&lt;unknown&gt;。
- 全部比较读取冻结文件和当前受控依赖，不执行宿主模块/回调；probe 预算、依赖变化及历史状态保护继续沿原实现。

## 4. 仍未完成

独立200以外的 SSE 协议适配、可靠消息 schema/decoder 的生成接入、WS/ticket/关闭码/发送/心跳及跨流认证恢复，仍按任务继续。alpha.7未打包；templ原alpha.6不变；独立安装、真实浏览器/templ/RuoYi推送、Windows/浏览器版本矩阵和容量校准未验。扩大严格项目检查仍有既有36项诊断，不以局部检查成功覆盖。

文档核对还发现前两轮 v3.17/v3.18 修订行误插进架构 §0.1 阅读地图；本轮将其移回 §15，校正地图版本和日期，并增加该表列数/修订位置核对，保留历史修订内容。
