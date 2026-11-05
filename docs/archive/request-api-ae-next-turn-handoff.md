# request-api-ae 下一轮对话起点

> ⚠️ **已归档（2026-10-24）**：结论已回填到活跃文档，本文**不再维护**，仅供追溯。
> 返回[架构基线入口](../development/request-api-ae-target-architecture-proposal.md)；本目录说明见 [README](./README.md)。


- 记录日期：2026-10-20；状态复核：2026-10-21
- 分支：`dev`
- 范围：持久化本轮关于 zy-api 使用便利性与 request-api-ae 产品责任边界的用户确认，供下一轮从此处继续。
- 关联文档：[zy-api 迁移架构评审](./zy-api-migration-architecture-review.md)、[当前实施状态](../tasks/current.md)。

## 文档修订记录

| 版本 | 日期       | 修订内容                                                                  |
| ---- | ---------- | ------------------------------------------------------------------------- |
| v1.0 | 2026-10-20 | 保存用户确认的 AE 产品定位、认证覆盖原则与分阶段执行计划。                |
| v1.1 | 2026-10-21 | 更新认证覆盖约定及第一轮纵向实施结果。                                    |
| v1.2 | 2026-10-21 | 用当前 AE CLI、Swagger 支持、生成与认证状态替换过期差距，并重排后续工作。 |

2026-10-20 以下原始规划保留为决策来源；实现状态以本页“当前实现状态与差距”及“2026-10-21 接续实施状态”为准。

## 用户的目标

让业务开发者少写接口路径、HTTP method、参数位置和请求拼装。`request-api-ae` 应提供 zy-api 类似的 OpenAPI 生成 API 体验，同时仍是可独立复用、可由第三方宿主使用的通用请求 AE。

用户进一步明确：Swagger/OpenAPI 数据源接入与 API 生成属于 `request-api-ae` 应提供的能力。宿主不应自行开发拉取器、生成器适配或差异提示流程。宿主提供数据源声明和必要的环境级凭据；数据源支持本地静态规范文件及远端规范地址，并覆盖 AE 声明支持的 OpenAPI/Swagger 规范版本。

## 目标产品体验

开发者只配置数据源并运行 AE 提供的开发期命令；AE 完成读取、校验、差异提示和生成。业务代码使用生成的分组类型化函数，例如：

```ts
const api = createBusinessApi(request);
const order = await api.orders.getById({ id: 'order-123' });
```

`createBusinessApi` 与 `getById` 是生成器根据 OpenAPI 产出的代码，不要求宿主手写接口路径、method、参数映射或 operation wrapper。生成器依据 operation 定义将 path/query/body/header 参数放入正确位置，再交给 AE runtime 发送请求。

运行时请求能力由 `NdsAPI`/`http` 承担，包括 origin、headers、认证 hook、响应与错误处理、取消、超时、重试和 HTTP/SSE/WS 生命周期。Quasar 可提供便捷 boot/plugin 入口；核心消费 API 应保持显式实例注入，以便多实例和非全局依赖场景使用。

## 产品边界与数据流

```text
宿主配置本地/远端 OpenAPI source 和环境凭据
    → request-api-ae tooling 拉取或读取、校验、快照、比较
    → 友好报告呈现变更，由开发者 review
    → request-api-ae tooling 生成 typed 分组 API
    → 业务调用生成 API
    → 生成代码注入 AE runtime 发出请求
```

- tooling 可以作为独立 CLI/dev dependency 与 runtime 分开发包；从产品责任和宿主体验看，它仍属于 request-api-ae，不能成为宿主自建工作。
- 本地和远端 source 使用统一配置契约；远端凭据由 AE 提供通用注入接口，凭据来源由宿主环境提供，不写入快照、报告、生成代码或日志。
- 运行时认证配置采用三级覆盖：实例默认 provider → datasource/origin 覆盖 → 单请求覆盖；更具体一层优先。数据源和单请求都要能明确设为 `none`/匿名。数据源专用 provider 替换默认 provider，不叠加不同身份的 token。
- 认证 header 合并顺序应保证调用方显式单请求 header 可以覆盖 provider 默认值；provider 动态取凭据时收到 origin、接口标识、URL、method 等 context。全局 provider 不应不加区分地把同一 bearer token 发往每个 origin，source 必须显式继承、覆盖或关闭认证。
- 用户已同意将该认证层级/覆盖语义列为后续认证接入契约重点。AE 提供通用 provider/hook 与注入时机；token 存储、获取、刷新策略及登录态由宿主/auth extension 管理。
- OpenAPI 更新是开发期/构建期流程：`pull → validate/snapshot → diff/report → 人工查看 → generate`。当前 CLI 没有独立 review/approve 子命令或强制批准快照门禁；应用运行时使用已生成的代码，不在线拉取规范或静默变更接口。
- 可提供 `api.orders.getById(...)` 等生成式接口；是否增加兼容 zy-api 的全局 `API.*.request(...)` 或 Quasar 注入方式属于便利入口设计，不能让全局变量成为 runtime 唯一消费方式。

## 当前实现状态与差距

- AE 保留独立 `NdsAPI`/`http` runtime、HTTP/SSE/WS、多 origin、生命周期和错误能力；认证 provider 可按实例默认、origin 和单请求覆盖或匿名。token 存储、登录与刷新由宿主负责。
- `nds-api` 支持本地 JSON/YAML 文件和远端 URL；远端 header 可映射到环境变量。支持 OpenAPI 3.0/3.1、Swagger 2.0 转换及受限外部 `$ref`；验证 operation/schema/path 约束，保存哈希快照并报告 operation 变化。变更风险分类是有限规则，不等价于完整兼容性证明。
- CLI 命令为 `pull`、`diff`、`generate`。开发者查看 diff 后自行决定是否生成；没有独立 review/approve 子命令或强制批准快照门禁。
- 生成代码按 tag 分组并从 schema 派生参数/返回类型，处理 path/query/header/body、query style/explode/deepObject 和常见请求/响应媒体类型。生成函数不要求宿主手写 path/method/参数映射；client 显式绑定 `NdsAPI`、sourceId 和 origin。
- `nds-web-templ` 已从本机 RuoYi OpenAPI 生成验证码、用户信息、`rows` 分页与 `Blob` 下载四个 operation；Naive/Ant 宿主生成工程 typecheck/build、治理和浏览器验收通过。RuoYi 浏览器真实请求目前验证验证码成功及无/无效 token 的业务错误传播；有效 token、分页和文件下载真实调用仍待账号/数据条件。
- Node 22.22.2 下 AE runtime 24/24、OpenAPI CLI 6/6、格式/类型/治理和 playground build 通过。Windows/Linux 原验收 tarball 的 macOS 同包验收通过；Templ 集成使用另一份同版本号但 SHA/API 不同的 AE 候选，必须按摘要区分。具体证据见 [当前任务](../tasks/current.md) 与 [macOS 验收记录](../verification/macos-20261020.md)。
- 后续工作：补显式批准快照/生成门禁的产品决策；确认 Pont custom template 是否值得作为旧资产适配；在有效凭据和服务数据可用时验证 RuoYi 认证成功、分页与下载；修复 CI commit-scope 检查并完成当前候选的 Windows/Linux 回归和交付收口。

## 下一轮建议从这里继续

1. 冻结 AE tooling 对宿主暴露的配置和命令契约：source kind、路径/URL、版本、认证凭据注入、生成输出目录、baseline 与报告位置。
2. 冻结生成 client 的消费契约：默认采用显式 `createXApi(request)` factory 和类型化分组函数；method/path/参数位置全部由生成器产生；评估是否提供可选 Quasar 注入/旧 API 兼容层。
3. 冻结认证契约：全局默认、datasource provider 替换/匿名、单请求 provider/header 覆盖/匿名，及 origin 安全边界；按“单请求 > datasource > 实例默认”决议 provider，provider 默认头由显式单请求 header 覆盖。
4. 选择已确认的脱敏多操作 OpenAPI 与 P0 合成演变样本，完成单 datasource 的纵向闭环：source → validate → baseline/diff → review → generate → AE runtime → 业务调用。
5. 在该闭环中验证业务 code、`rows` 分页 envelope、文件下载、动态 token provider、各层认证覆盖/匿名、路径/query/body 参数和错误提示。
6. 再扩展到多 datasource、远端鉴权、Swagger 版本覆盖、跨平台及旧 zy-api 使用面迁移。

## 本轮执行计划与实时验收目标

用户要求按本 handoff 实现 AE 并与 `nds-web-templ` 连调，允许使用本机 RuoYi-Vue-Plus 服务 `http://127.0.0.1:8080/v3/api-docs`。按以下阶段实施，逐阶段记录真实结果，不用旧验收替代本轮证据：

1. **冻结契约**：确定本地/远端 OpenAPI source 配置、运行时 origin 映射、唯一 operation identity、生成函数形状，以及认证三级继承/匿名/覆盖/header 优先级。
2. **AE 工具链纵切**：实现 source 读取与凭据注入、OpenAPI 解析校验、不可变快照、友好 diff、review 后生成 typed 分组 API；运行时继续保持独立 HTTP/SSE/WS 与显式实例注入。
3. **AE runtime 认证落地**：实现全局 provider → origin 覆盖/匿名 → 单请求 provider/header 覆盖/匿名；按请求 origin 获取凭据，保证显式单请求 header 优先且不向非授权 origin 泄漏 token；同步错误与 401 边界。
4. **templ 宿主接入**：以 AE 提供的配置/命令生成真实 API，业务页面调用生成函数，不手写 endpoint/method；宿主只提供环境凭据和业务 UI 反馈。
5. **RuoYi 真实连调**：当前本地 endpoint 返回 OpenAPI 3.1.0、288 paths、313 operations、49 tags，未声明 securitySchemes。先验证拉取/生成和公开接口，再按服务实际 token 契约验证认证及分页调用。原始服务描述留在本机临时目录，脱敏 fixture/汇总结果才可入 Git。
6. **回归与交付记录**：覆盖 source/diff/generate、认证覆盖、业务 envelope/分页/下载和真实宿主调用；执行格式、治理、类型、runtime、构建及与本轮变更相称的宿主浏览器验收；同步 README、范围状态、任务台账和验证记录。不要提交或推送，除非另有授权。

## 本轮执行结果（2026-10-20）

- AE `pnpm typecheck` 通过；runtime 测试 22/22；OpenAPI CLI 测试 2/2。templ typecheck 和 production build 通过。两个仓库的目录治理检查也通过；当前 Node v25.6.0，仍应在项目固定 Node 22.22.x 环境复核。
- 本地和远端 RuoYi OpenAPI CLI 均拉取 3.1.0 / 313 operations；连续 pull/diff 显示无变化；typed client 已生成并被宿主页调用。
- 浏览器实际调用公开验证码成功；用户信息请求无 token 和临时无效 token 都收到 RuoYi 的业务 401，错误 `ApiBusinessError` 到达页面；CORS preflight 已确认允许 `Authorization` 请求头。
- 本轮为优先交付 AE 自有通用 CLI/codegen，未引入 Pont runtime dependency；先前 Pont custom template 建议仍未验证，应单独决策/验收，不把它记作完成。

### 本轮起始状态（2026-10-20）

- AE 工作区：`dev`，存在先前用户要求保留的未提交改动。不得清理/覆盖这些改动。
- templ 工作区：`dev`，存在先前的 package/lock/docs/macOS 交接未提交改动；保持既有本地 tarball 依赖约定，集成验证前再由 AE 构建的新候选替换。
- 本机 Java RuoYi PID 14108 正监听 8080；templ 与 AE Node 服务分别监听 9527、9528。普通沙箱无法访问 loopback；已获准从本机请求 Swagger，HTTP 200，原始文档保存在 `/tmp/ruoyi-openapi-doc.json`，不纳入版本库。
- 当前 spec 摘要：OpenAPI 3.1.0、288 paths、313 operations、49 tags、无 `components.securitySchemes`。这是本机当前服务快照，生成/验证前需重新拉取并核对哈希，不把它称为通用 RuoYi 契约。

## 接续实施状态：2026-10-21

- 用户要求按推荐顺序继续完成剩余项。已核实原先状态记录中的 Swagger 2.0、外部 `$ref`、变更风险和媒体类型支持已由当前源码实现：Swagger 2.0 转换、外部 ref 受目录/origin allowlist 约束并将依赖 hash 纳入快照；差异报告含兼容/破坏/复核规则；生成器支持多请求/响应媒体类型及自动响应检测。具体限制写在 `ae/README.md`。
- RuoYi `securitySchemes` 缺失指 OpenAPI 没有记录认证方案；不等价于服务公开，也不等价于 runtime 不需要 Authorization。CLI 会保留“未声明”状态并告警，生成 operation 把 security context 传给宿主 AuthProvider；显式 `security: []` 才会生成匿名覆盖。AE 不读取或推断宿主 token。
- 2026-10-21 验证：AE format check、typecheck、OpenAPI CLI 6/6、runtime 24/24、governance hard gate 和治理测试 9/9 通过。首轮 runtime 用例断言方式错误，修正为同步 throw 断言后重跑全过。Node v25.6.0 与仓库 Node 22.22.x 基线不匹配；typecheck 在此工作区需要 workspace 自引用 node_modules 链接，未通过全量 pnpm install 替换现有 modules。
- 下一步顺序：先确认 Pont custom template 是否作为可选 legacy adapter 保留（现有 AE 自有 CLI/codegen 已提供 source→diff→generate 主链，不依赖 Pont）；然后补真实 rows 分页/下载场景，取得有效宿主 token 后再验认证成功；最后在 Node 22.22.x 和 Windows/Linux 上重跑分发及宿主回归。无有效 token 时只记录 401/错误呈现，不得写成认证成功。

## 2026-10-20 工作树历史说明

本段说明创建交接文档时的历史状态；2026-10-21 的实施与测试结果以上文“接续实施状态”为准。本仓仍保留已有未提交修改，本轮未提交或推送。
