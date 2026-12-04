# E3：枚举扩展、nullable 与真实生成调用

后续[alpha.13专项修复与跨候选验证](dev17-alpha13-enum-values-20261204.md)已通过；以下保留alpha.12采集时点的失败和后续任务描述，不将旧归档改称已修复。

本记录补齐验收台账 E3 的本机观测：同一份接口规范里的扩展字段，是否会影响生成 API 的类型和可导入常量。本轮已推送 `ae619a6`，继续使用冻结 alpha.12，SHA256 为 `f612f3387fc3ec71e0f019d378a65e4eb35a06ca20f58908b4354fd931826590`。[机器记录](dev17-alpha12-enum-extensions-20261204.json)包含每组规范、生成摘要、原始结果摘要和首轮失败。

**已达标：**八组生成、严格类型正反例、Chrome 真实调用及采用工作流。**未达标：**公开枚举常量成员改名，没有得到独立客户端比较的值空间 finding。**未验证：**Windows 原生执行及本轮 E3 在其他浏览器/工具版本上的结果。三者分开记录，E3 从待开发转开发中，不宣称整项或 DEV-17 已验收。

## 环境与范围

macOS arm64、Node 22.22.2、TypeScript 6.0.3、Orval 8.46.0、Oxfmt 0.49.0、Chrome 158.0.8127.107。复用此前含空格路径宿主中从真实 tarball 安装的依赖，在新的八个目录中执行已安装 CLI，未把 SDK 源码 link 成安装包。72 份客户端/CLI 文件与冻结归档逐字节核对；另外核对两份 ABI 比较源码的工作区、实际安装包、归档内容一致。

每个目录实际执行 pull、apply、严格正例编译和去掉预期错误标记后的反例编译。输入和输出 DTO 全部来自生成器，未补手写 DTO、泛型或 any。严格检查使用 `skipLibCheck:false`；四个反例逐行命中非法字符串枚举、非法数字枚举、错误 note 类型和缺失必填 note。

本轮共 39 条受控子命令，全部符合各自预期退出码。类型反例的退出 2、reviewing 状态的退出 1、采用后旧消费代码的退出 2 都是预设反向检查，不计为生成成功。

## 八组实际生成结果

| 输入 | state 常量成员 | mode 常量成员 | note 的准确类型 |
| --- | --- | --- | --- |
| OpenAPI 3.0，无枚举命名扩展 | off / on | NUMBER_0 / NUMBER_1 | string |
| OpenAPI 3.0，x-enumNames | Disabled / Enabled | Stopped / Running | string 或 null |
| OpenAPI 3.0，x-enum-varnames | Dormant / Live | Idle / Busy | string 或 null |
| OpenAPI 3.0，两种扩展同时提供不同成员名 | Disabled / Enabled | Stopped / Running | string 或 null |
| OpenAPI 3.0，仅修改 x-enumNames | TurnedOff / TurnedOn | Halted / Started | string 或 null |
| OpenAPI 3.1，x-enumNames | Disabled / Enabled | Stopped / Running | string 或 null |
| Swagger 2，x-enumNames + x-nullable | Disabled / Enabled | Stopped / Running | string 或 null |
| Swagger 2，x-enum-varnames + x-nullable | Dormant / Live | Idle / Busy | string 或 null |

两个命名扩展都会被此固定版本的 Orval 消费，同时存在时本例采用 x-enumNames。该结果是当前组合的实测，不推定其他生成器或版本使用相同优先级。

所有组的 state 类型保持 `'off' | 'on'`，mode 保持 `0 | 1`。OpenAPI 3.0 的 nullable、OpenAPI 3.1 的 string/null 联合，以及 Swagger 2 的 x-nullable 转换都通过实际类型等价断言。Swagger 转换后的 canonical note 是 `{ type: 'string', nullable: true }`，没有将扩展名的消失误认为 nullable 语义丢失。

canonical 保留两个枚举命名扩展的原值。因此不能把它们加入“确认无消费者”的去噪名单，也不能只看线上 JSON 枚举值是否变化来判断生成代码是否兼容。

## 浏览器调用

八组真实生成代码一起构建 ES2022 生产 bundle，每组创建显式实例并发出两次 POST：一次默认返回业务体，一次 withResponse 返回完整响应。共 16 次调用全部核对 state、mode、字符串/null 和 200 状态；同时核对导出常量的实际值为 off/on 与 0/1。

每个实例 finally 中 destroy 后状态为 destroyed；服务端结束 active 为 0。运行时关闭实例、服务端活动归零和类型检查分别留证，本轮没有采集资源预算或堆快照，不替代 RL 矩阵。

## 成员改名与报告

在已采用 x-enumNames 的 source 中，仅将 Disabled/Enabled 改成 TurnedOff/TurnedOn，Stopped/Running 改成 Halted/Started，线上枚举值不变：

1. 旧宿主代码读取 PayloadState.Disabled、PayloadMode.Stopped，原先严格编译 0 错误。
2. ready/synced 状态的 generate --preview 成功，基线与正式生成树摘要不变。
3. pull 后执行 diff --code：API 为 partial，产生两条 SCHEMA_SEMANTICS_REVIEW；代码为 CODE_REVIEW；宿主影响准确提示两条 HOST_CALL_INCOMPATIBLE/TS2339。
4. reviewing 状态执行 generate --preview 被 CLI_SOURCE_STATE_INVALID 拒绝，基线与正式代码仍不变。预演新候选应使用 diff --code，不能绕过既定 source planner。
5. 显式 apply 仍可采用，未把 REVIEW 或宿主错误升级为采用门禁。随后旧代码真实编译产生两条 TS2339，确认成员改名会破坏这种调用。

## 值空间比较缺口：已测未达标

上述报告的 clientComparison 仍为 complete、findings 为 0，三个公开类型和 operation 的类型联合确实未变，但公开常量对象的四个成员已改名，其中两个旧消费位置确实失效。整体报告没有静默宣告兼容，不过不能把这个局部 complete 解释为“所有导出都兼容”。未使用这些成员的宿主也不能依赖现有宿主检查来发现其他消费者的影响。

根因已定位到同冻结包一致的源码：[client-type-surface.js 第90行](https://github.com/natureworkds/nds-request-api-ae/blob/f7dbac0/ae/src/cli/client-type-surface.js#L90)按 Type 标志收集模型，[client-type-compare.js 第167–172行](https://github.com/natureworkds/nds-request-api-ae/blob/f7dbac0/ae/src/cli/client-type-compare.js#L167)读取 declared type。同名枚举类型和值对象的类型联合不变，值对象成员形状未被单独比较。

下一项本机优先工作是补公开生成常量的值空间比较，与 operation/DTO 分开识别；在没有宿主消费代码时，也要得到成员删除/改名的事实与提示，并用旧调用正反例证明。涉及 SDK 生成/比较逻辑的修复须进入新候选，不能重打 alpha.12。本轮只固化可复现证据与任务，不改冻结包。

## 首轮失败与复现

首轮八组生成、类型和浏览器均已完成，但夹具错误期望 reviewing 状态 generate 成功，实际命令退出 1 后执行器失败。目录 `.workbuddy/e3-enum-formal-20261204` 原样保留，没有当作 SDK 故障。修正后在全新 `.workbuddy/e3-enum-formal-20261204-r2` 重跑全链，验证 ready 成功和 reviewing 明确拒绝，未放宽产品规则。

在 AE 根目录、Node 22.22.2 下，指定具有 vendor/request.tgz、node_modules 和 .gitattributes 的已安装 alpha.12 宿主：

```sh
pnpm test:enum-extensions --host '<已安装的独立宿主>' --output .workbuddy/e3-enum-new-run
```

输出目录必须不存在，结果在 result.json 和 browser-result.json。该命令完成观测和消费检查，不代表已修复上述值空间缺口。输入样本在 tests/fixtures/enum-extensions-v3.mjs；执行器复用已安装 CLI、归档审计、受控 Git 环境及原生 Chrome 管理。未改 SDK/templ 默认依赖，没有新增 CI 或发布流程。

Windows 原生执行保持未验证，完整 RL30 平台矩阵不变。Quasar 原声明失败、Safari DOM-only iframe 原反例、Firefox headers-only 失败及 lazy 延期均保留。DEV-11/16/17/18 继续开发中。

治理硬门禁及10项治理单测通过，保留4项既有拆分提示。台账v1.148的148个唯一证据路径零缺失，25项入口与8份公开声明仍与冻结包一致。

## 修订记录

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.1 | 2026-12-04 | 关联alpha.13修复，旧源码定位改为f7dbac0固定链接；alpha.12未达标和原JSON保持。 |
| v1.0 | 2026-12-04 | 同 alpha.12 补齐 E3 八组生成/32类型反例/16HTTP及成员改名工作流，保留首轮夹具失败，登记公开常量值空间比较未达标与 Windows 未验证。 |
