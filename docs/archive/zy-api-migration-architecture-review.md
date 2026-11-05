# zy-api / zy-auth 与 request-api-ae 架构调研及迁移论证

> ⚠️ **已归档（2026-10-24）**：结论已回填到活跃文档，本文**不再维护**，仅供追溯。
> 返回[架构基线入口](../development/request-api-ae-target-architecture-proposal.md)；本目录说明见 [README](./README.md)。


## 文档修订记录

| 版本 | 日期       | 修订内容                                                                               |
| ---- | ---------- | -------------------------------------------------------------------------------------- |
| v1.1 | 2026-10-21 | 依据当前源码校正 OpenAPI/Swagger 实现状态、AE 默认生成方案、审批门禁缺口及候选包证据。 |

## 状态增补：2026-10-21

本文较早章节中的“当前缺失/待完成”反映 2026-10-20 调研快照。当前源码已支持 Swagger 2.0 转换、受限外部 `$ref`、有限规则兼容风险分类及常见请求/响应媒体类型；细节以 [`ae/README.md`](../../ae/README.md)、[`docs/tasks/current.md`](../tasks/current.md) 为准。AE 自有 CLI 已把 OpenAPI 拉取、校验、快照、差异报告和生成连成宿主可用的工具链；尚无独立 approve 命令或强制批准快照门禁。Pont custom template 是可选兼容工作，不是实现通用 codegen 的前提。真实 RuoYi token 成功、分页及下载验收仍待完成。

**当前生成器建议**：以 AE 自有 `nds-api` 为默认工具链。它已让宿主只声明 source、运行 CLI 并调用生成 API，且生成物直接适配 AE runtime；因此不应为了达到“宿主少写接口细节”的目标而强制引入 Pont。Pont 已按用户确认完成 P1 候选比较，custom template 仅作为可选的旧 Pont 配置/生成工作流兼容层继续评估；若后续接入，必须独立于 AE runtime，并验证生成文件、唯一 operation identity 与 AuthProvider/runtime adapter。

- 状态：迁移边界/P0 样本已确认；AE 自有 CLI、generated-client adapter、认证 provider、Swagger 2.0 转换、受限外部引用、媒体类型处理及 Node 22 验收已有实现证据；Pont custom template、批准快照门禁和真实 RuoYi P0 业务验收仍待完成。
- 核对日期：2026-10-21。
- 范围：本地 `zy-api`、`zy-auth-center` 与 `nds-request-api-ae` 源码及文档；Pont、Orval、openapi-typescript/openapi-fetch、oasdiff、Kubb、Hey API 官方资料。

## 1. 结论摘要

建议把目标表述为：**让 `nds-request-api-ae` 承接 `zy-api` 的通用请求运行时与 API 生成接入能力，而不是把 `zy-auth` 整体并入请求 AE。**

迁移分两条线：

1. **运行时线**：AE 保持其已实现的多 origin、HTTP、SSE、WebSocket、取消/并发/生命周期能力；通过生成器适配层让生成 API 调用 AE 的 `http`/`NdsAPI`，并补齐旧业务消费契约（响应包裹、headers、token 注入、分页、加密、下载等）的逐项确认。不要迁移旧 PontCore 单例、全局 `API`、Quasar 路由别名或对 `zy-auth` 的动态依赖。
2. **契约更新线**：AE 自有 CLI 已实现开发期 pull / validate / snapshot / diff / generate：读取本地文件或远端 URL，保留哈希快照并生成 operation 变化报告，再生成按 OpenAPI 推导类型的分组 API。规格更新不是浏览器运行时自动变更。当前由开发者查看 diff 后再执行 generate，但工具尚未实现批准快照或阻止未审查结果生成的强制门禁；这属于后续产品完善项。

调研结论：Pont 与旧系统的配置、工作流和定制资产最接近，适合评估为旧项目迁移适配器。当前默认方案是 AE 自有 CLI/codegen，因为它已直接生成调用 AE runtime 的 API，并能让宿主只声明数据源和凭据变量。若确有 Pont 模板资产需要保留，再验证 Pont custom template；`oasdiff` 等兼容性工具可以增强报告，但不应要求每个宿主自建这条工具链。

**当前决策**：用户确认 Pont 优先进入 P1 评估、测试信息可脱敏使用、可采用具有唯一 identity 的分组 client、AE 必须提供通用注入能力，业务 code/分页 envelope/文件下载作为 P0 样本。P1 比较已完成，AE 自有 CLI/codegen 已作为默认实现；Pont custom template 仅在需要兼容 Pont 资产时继续推进，不把它列作通用 OpenAPI 能力的前置条件。

### 用户对产品边界的补充确认（2026-10-20）

- `request-api-ae` 的产品目标包含 OpenAPI 数据源接入与 API 生成工具链。不能把拉取、校验、差异提示和生成责任转给每个宿主分别实现；AE 应提供开箱可用的完整开发体验。
- 宿主负责声明数据源及环境级凭据：数据源可以是本地静态 OpenAPI/Swagger 文件，也可以是远端规范地址；只要满足支持的 OpenAPI/Swagger 版本与约束即可。AE 负责统一读取、校验、生成和差异提示。
- AE 同时提供开发期工具能力与运行时请求能力。两者可以分成 CLI/dev dependency 与 runtime 子包，但从宿主视角应由 request-api-ae 统一提供和维护；包边界不能变成宿主集成负担。
- 生成代码应由 OpenAPI 自动确定 operationId、分组、method、path、参数位置和类型。业务开发者只调用生成的 typed API 并传入业务参数，不应手写 method/path/参数搬运。
- “生成的 API client”指从 OpenAPI operation 生成的业务调用函数，例如 `api.orders.getById({ id: '123' })`；生成函数将 `id` 放入 path，再调用 AE runtime。它不是另一个需要宿主手工逐个定义 path/method 的 API 层。
- 远端源认证由 AE 提供通用凭据注入契约，具体凭据来源由宿主注入；认证获取/续期、路由跳转和登录 UI 仍归宿主或认证扩展。
- 用户同意认证接入契约需支持三级策略：实例默认 provider、datasource/origin provider 覆盖、单请求 provider/header 覆盖；更具体层优先。datasource 可替换默认 provider 或显式匿名，单请求也可覆盖或匿名。
- 默认 provider 只应用于明确继承该策略的 origin；不同 origin 不应无条件共享同一个 bearer token。provider 默认 header 的优先级低于单请求显式 header；datasource provider 替换默认 provider，避免叠加不同身份的 token。
- 以上为已确认的架构决策。AE 现已实现 instance 默认 provider、显式继承 origin、origin 覆盖/匿名、单请求覆盖/匿名和显式请求 header 优先；token 存储/刷新和登录态仍由宿主/auth extension 决定。
- 规格更新属于开发期/构建期 pull → validate → diff/report → review → generate。运行中的应用消费生成并构建好的 API，不在线拉取 TypeScript 代码或静默改动接口。
- 当前 `createGeneratedClient` 是生成代码接入 runtime 的底层节点；本轮 AE 自有 `nds-api` CLI 已接入 pull/validate/snapshot/diff/generate，宿主可直接消费按 OpenAPI schema 生成的 typed 分组 API，不再手写 `group/define` wrapper。

## 2. 证据边界与术语

- `zy-api` 指 `/zy-api` 仓库中的 Quasar AE `quasar-app-extension-zy-api`（当前 package 版本 1.0.3）。它不是 `zy-auth`。
- `zy-auth` 指 `/zy-auth-center/exts/zy-auth`（当前 package 版本 1.28.0），文档描述的是登录中心/权限/页面/业务管理能力。
- `request-api-ae` 指本仓库 `ae/` 中 `nds-request-api-ae` 包。其 V1/V2 实施边界以 [`v1-v2-scope-and-status.md`](v1-v2-scope-and-status.md)、ADR-0001 和 ADR-0002 为准。
- 本地文档中某些文字描述目标设计；以下能力判断以当前工作区能看到的源码为准。不能从 README 说明推断源码已经完整实现。

## 3. 原 zy-auth：功能、架构与评价

### 3.1 功能面

从 `zy-auth-center/docs/md/start/how-to-use-vue.md`、package 元数据和 `exts/zy-auth/src` 目录可确认其职责至少包括：

| 能力域                 | 源码/文档证据                                                           | 迁移归属建议                                                 |
| ---------------------- | ----------------------------------------------------------------------- | ------------------------------------------------------------ |
| 登录与登录页           | `pages/a-login`、登录方式参数、登录配置                                 | 独立 auth AE / 业务宿主                                      |
| 免登、第三方扫码与 SSO | `pages/fast-login`、`sso-cert-center`、SSO/浙政钉等配置                 | auth AE / 宿主；请求层只提供扩展点                           |
| 会话与 401 后续处理    | lock-screen、lose-perm、登录态 stores；历史文档说明失效后清理路由及跳转 | auth 状态机与 router 归 auth；请求层保留错误并发出可观察事件 |
| 权限与路由/菜单        | permission-type、动态路由与权限指令/组件                                | auth/权限模块；AE 不能直接绑定 router 或权限模型             |
| 统一认证/系统配置页面  | 用户、组织、角色、菜单、权限、会话、字典、日志、资源、系统等 `a-*` 页面 | 独立业务 UI，不进入通用请求包                                |
| API 生成接入           | `zyAuth`/`zySys` Pont datasource 配置，文档要求插件装载后执行 Pont pull | 迁移为 spec source 与生成流水线，不继承 auth 的配置注入职责  |

它的 package 直接 peer Vue/Router/Quasar/Pinia，且 dependencies 同时包含认证加密、表单/树/地图/图表、图片裁剪、签名等 UI 或业务库。这解释了它作为“登录中心 + 系统管理 UI”扩展的完整度，也说明它不是可直接抽入 request AE 的纯认证 SDK。

### 3.2 优点

- **交付完整**：登录页、免登/SSO、会话、权限路由、管理页面和接口联动在同一扩展内，应用装载成本低。
- **对现有 Quasar 业务系统贴合**：扩展参数能选择登录方式、默认路由和权限模式；Pont datasource 与旧模块 API 目录也有既定约定。
- **业务错误/身份流程可落地**：401、锁屏、认证失效、外部认证回调不只是抛异常，而是有页面和流程承接。
- **生成接口减轻手写漂移**：后端 Swagger 更新后可以通过 Pont 更新客户端代码并在 IDE 中消费类型提示。Pont 自身支持 Swagger V2/V3、定制 fetch/preprocess/template、命令行和 VS Code 插件（见第 5 节）。

### 3.3 缺点与风险

- **关注点过载**：transport、认证、权限、路由、基础平台管理页面和业务接口在一个包的集成边界中；认证规则变化或 UI 依赖升级会影响消费端。
- **强宿主绑定**：Quasar/Router/Pinia/全局 `$z`/别名及插件模板约定使其不易用于 Vue 外宿主，也难做 headless 或 SSR。
- **请求与认证有隐藏耦合**：`zy-api` 的 ky scheme 通过动态 `require('zy-auth/core/...')` 读取 `APIConfig`，并调用宿主 router；错误提示/跳转不是纯请求层行为。生成的 Pont 方法又引用全局 PontCore。插件顺序、路径和运行时解析问题不容易在静态类型检查中暴露。
- **旧生成链强调“拉取与覆盖”，缺少明确的变更批准门**：安装说明要求更新配置后再 pull，但未发现仓库内明确的 baseline、语义 breaking diff、变更级别、审批记录及受管文件保护协议。开发者能收到类型变化提示，不等于能在 pull 前看懂影响范围。
- **失败模式不够精细**：旧 ky 配置对 GET/HEAD/OPTIONS/POST 都启用最多 3 次重试，POST 自动重试有重复副作用风险；异常消息与状态码映射较粗，业务错误 envelope 假设 `code === 200`。实际行为需结合后端逐项迁移，不能把旧默认当规范。
- **依赖与发布面较大**：认证扩展引入大量 UI/图表/地图相关依赖；增加安装体积、升级兼容矩阵与安全审计压力。
- **“一处配置完成”掩盖多模块版本耦合**：`zy-auth` 配置 `zyAuth/zySys` 数据源后再由 Pont 生成接口，生成代码和运行时 PontCore、业务包版本必须一致。

总体评价：旧方案的长处是**面向单一 Quasar 业务产品的集成效率**；短处是**层次边界与可移植性不足、生成变更治理弱、基础请求层依赖业务认证实现**。迁移应保留其可用业务体验，拆解而不是复刻打包边界。

## 4. zy-api 和 request-api-ae 的能力差距

### 4.1 zy-api 已有能力（按源码确认）

- Pont 生成模板将方法生成为 `PontCore.fetch(PontCore.getUrl(...))`；`transformPont.ts` 根据 datasource 的 `basePath` 改写路径；`pontFetch.ts` 支持远端 URL 与本地文件读取。
- Quasar boot 导入 `@/api`、`pont-config.json` 和宿主 `PontCore`，再以 origins/version 初始化 `ZyAPI`。HTTP adapter manager 通过 `PontCore.useFetch` 注册请求处理。
- ky scheme 实现默认 headers、same-origin credentials、15 秒 timeout、业务 envelope `code===200` 解包、文本/文件响应处理、HTTP 状态提示、宿主 `finalCatchApi` 回调和重试策略；还能从用户 `zy-api-configs` 读取 schemes。
- package 导出入口源码实际包含 SSE/WS API；文档有心跳、重连等描述，但具体行为要以对应实现和现有测试为准。
- 关键历史依赖：生成 API → PontCore → ZyAPI/adapter → ky；失败处理 → 动态加载 zy-auth config/router。`design-plan.md` 同时保留了历史架构图和后续“ZyAPI/ProtocolFactory 已取消”的注释，说明文档存在设计迭代痕迹。

### 4.2 request-api-ae 已有能力（按当前状态文档/源码）

- 显式初始化、独立实例和 destroy 生命周期；配置校验、多 origin、tag/name/alias、按 origin 并发队列。
- Fetch/ky HTTP 传输、参数序列化、FormData 上传、响应解析、业务 envelope 配置、超时/有限且按方法约束的重试、单请求取消/全量取消、hooks/events/error 分类。
- 原生 SSE/WS，独立协议资源池、重连/心跳、实例 disposable 管理。
- HTTP 默认 scheme / custom scheme 与 `createHttp`、`useApi` 的公共入口。
- **当前缺失**：OpenAPI/Swagger data source 配置、spec 拉取/认证/缓存、baseline 快照、规范化 diff 和 breaking-change 说明、代码生成、受管目录策略、生成变更到业务使用处的友好提示。2026-10-20 已新增生成 client 的通用运行时接入节点 [`ae/src/client/generated.ts`](../../ae/src/client/generated.ts)，支持生成 wrapper 显式绑定 NdsAPI/source/origin，并拒绝重复 operationId；typecheck、client build、package exports 和候选打包通过，尚无 runtime 行为验收，也未与实际生成器联调。
- **待回迁核对**：M7 代表 API 需求（分页 rows、加密、下载、headers/token、重复提交）；需要从当前业务代码和后端契约抽样验证，不能仅由旧包源码推断完成。

### 4.3 能力矩阵

| 能力              | zy-api                                                | request-api-ae                      | 缺口/处理                                                                    |
| ----------------- | ----------------------------------------------------- | ----------------------------------- | ---------------------------------------------------------------------------- |
| HTTP 基础调用     | PontCore + ky adapter                                 | 已有独立 NdsAPI/http                | 用 AE 适配器承接生成调用；保留响应/错误能力，不复制旧核心                    |
| SSE / WS          | 独立 adapter/hooks                                    | 已实现独立协议生命周期              | 对照代表业务场景验收，保持协议语义分离                                       |
| 多数据源/路径变换 | Pont origins + datasource basePath                    | 多 origin/tag/name/alias            | 把 spec source 的文档 URL、业务 basePath、运行时 origin 分开建模             |
| Swagger pull      | Pont CLI/VSCode/自定义 fetch                          | 无                                  | 新增开发期 source 拉取和凭据策略                                             |
| 动态变更发现      | Pont 文档宣传实时发现；旧仓库未见可审查的 change gate | 无                                  | baseline + semantic diff + friendly report + 用户确认                        |
| 生成 API          | Pont 模板 + 全局 API/PontCore                         | runtime adapter 已有候选            | AE 产品内提供生成工具；产出 typed 分组 API 并显式注入 AE runtime             |
| Auth/token/401    | zy-api 依赖 zy-auth                                   | 支持基础 headers/custom scheme hook | 后续按实例默认→origin→单请求三级策略注入；匿名覆盖、优先级和刷新契约仍待实现 |
| 业务 UI/权限      | zy-auth 承担很多                                      | 明确不承担                          | 不迁入 AE                                                                    |

## 5. 相近开源方案调研与选择

| 项目                                                                             | 适合的部分                                                                                                                                              | 对本项目的判断                                                                                                                                                     |
| -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [Pont](https://github.com/alibaba/pont)                                          | Swagger V2/V3 与其他平台 datasource 转换；可定制 fetch、预处理、模板；CLI、VS Code 支持、mock                                                           | 最接近旧系统资产、较利于保留现有 `API.group.method.request` 使用习惯。需实测现代工具链/活跃度、source auth、semantic diff 与友好报告；不应把 PontCore 带入运行时。 |
| [Orval](https://orval.dev/docs/)                                                 | 从 OpenAPI v3/Swagger v2 生成类型、请求函数、MSW mock；custom mutator 可注入请求客户端                                                                  | 更现代的 TS 客户端生成方案；mutator 可成为 AE adapter 边界。要验证输出形状、文件变化提示、Quasar/AE 集成与生成版本锁定。                                           |
| [openapi-typescript + openapi-fetch](https://openapi-ts.dev/openapi-fetch/)      | 生成 paths 类型；轻量类型安全 fetch client；路径、参数、body、response 推导；可换底层 call                                                              | 非常薄，易与请求适配器组合；更偏 schema + path 调用，不直接复刻 Pont 的分组 API/自动 mock/IDE 拉取 UX。可作为最小依赖路线。                                        |
| [oasdiff](https://github.com/oasdiff/oasdiff/blob/main/docs/BREAKING-CHANGES.md) | 比较两个 OpenAPI spec；`breaking`、消费者 `changelog`、完整 diff；ERR/WARN/INFO 级别；text/JSON/YAML/Markdown/HTML/GitHub Actions 输出，可用于本地与 CI | 解决“友好变更提示”和门禁，不生成客户端。适合无论选择 Pont 还是 Orval 都作为差异治理层候选；分类是契约规则推断，不等同后端运行时兼容证明。                          |
| [Kubb](https://kubb.dev/)                                                        | 插件式从 API schema 生成类型/客户端/React Query 等，TS 配置扩展                                                                                         | 插件生态/可组合性较强，但需验证 Vue/Quasar 和自定义 transport 接入的成熟度；目前不是旧 Pont 配置的低成本迁移目标。                                                 |
| [Hey API](https://github.com/hey-api/hey-api)                                    | 插件式生成 clients、validators、mocks 等 SDK                                                                                                            | 能力覆盖广，适合后续比较；初期不建议同时引入多套生成体系，先用一份真实 Swagger 做定量试点。                                                                        |

项目不是只选“谁会生成 TS”。完整能力至少是：**source 获取与认证、输入校验、规范化/快照、语义 diff、人工变更报告、代码生成、生成物类型检查、运行时 adapter、业务使用处诊断**。Pont 擅长其中的 source/模板/IDE 流；Orval/OpenAPI TS 擅长类型与客户端生成；oasdiff 擅长对比及兼容性分类。没有证据表明任一个工具单独覆盖整个闭环。

### 推荐试点评分维度

对 Pont 与 Orval 两个候选使用同一份真实 Swagger spec（至少两个 datasource、一个带鉴权源、一个有 breaking/non-breaking 演变样本）打分：旧 API 形状保留程度、HTTP 参数/响应类型准确度、AE adapter 接入复杂度、生成差异可读性、spec pull 可复现性、鉴权/代理、Swagger V2/V3 支持、生成代码可审计性、Node/pnpm/Windows/Linux 兼容、依赖/许可与维护风险。`openapi-typescript` 可作为低复杂度对照组；oasdiff 单独评估，不与客户端生成器混为一项。

## 6. 建议目标架构

```mermaid
flowchart LR
  S[Swagger/OpenAPI URL 或本地 spec] --> F[Source Fetcher: headers/凭据/超时]
  F --> V[Parse / Resolve refs / Validate]
  V --> N[Normalize + SHA256 + immutable snapshot]
  N --> D[Semantic Diff against approved baseline]
  D --> R[CLI / IDE / CI friendly report: ERR WARN INFO]
  R -->|人工确认| G[Generator: Pont 或 Orval]
  G --> A[Generated API adapter / mutator]
  A --> H[request-api-ae http/NdsAPI instance]
  H --> B[Business host]
  R -->|拒绝或需修改| N
```

### 6.1 分层职责

- **AE runtime（发布依赖）**：通用 transport、origin 与 headers/options、认证 provider hook、错误/event 生命周期、cancel、SSE/WS。运行时不拉 swagger、不读本机凭据、不写生成文件。
- **dev tooling（request-api-ae 提供的开发依赖/CLI）**：source fetcher、凭据输入（环境变量/本机忽略文件/CI secret）、spec validate/normalize/snapshot、oasdiff 或等价规则、human-friendly formatter、生成器调度与输出目录保护。它属于 request-api-ae 的产品能力；即使独立发包，也必须由 AE 官方配置和接入流程统一提供，不能要求宿主自建。认证字段不得被写入仓库或日志。
- **generated API（宿主源码）**：operationId/分组类型与 endpoint wrapper，只经显式的 AE-backed client/mutator 请求；输出文件顶部标明生成器与 spec hash；手写扩展文件独立于生成目录。
- **auth extension / host**：token 获取、刷新并发协调、登出、SSO、router redirect、权限 UI；通过 AE 的 `beforeRequest`/`onError`/认证 provider 等明示契约注入。不得让 AE import auth 包。

### 6.2 Swagger 更新与友好提示流程

1. `pull` 读取 datasource 配置，抓取到临时文件；报告 source 名称、URL（遮蔽 query/凭据）、时间、HTTP 状态、ETag/Last-Modified、大小和 SHA256。任何失败均不碰 approved snapshot 和生成目录。
2. 解析 OpenAPI/Swagger、解析本地/远端 `$ref`，验证支持格式/版本、operationId 冲突、无效 schema；错误定位到 JSON Pointer 和源文件。
3. Canonicalize 后与已批准 baseline 比较。忽略排序/无意义格式差异；保留文档变更在完整 diff 中。
4. 报告“新增/移除接口、HTTP method/path、必填参数、请求体/响应字段和类型、枚举/nullable、安全方案、deprecated、描述变化”，每项包含旧→新、operationId、breaking 判断、影响原因及文件/JSON Pointer。摘要分为 **阻断/需人工判断/兼容新增/文档变更**，支持简明中文；阈值配置化。
5. Breaking 或不确定差异只提示并由开发者选择更新 baseline/接受生成/拒绝；新增/兼容变化也必须显示摘要后才能写出新代码。支持 `--check` 只检查、不写文件，CI 可设置 breaking fail。
6. 生成至 staging/temp 目录，生成成功且类型/语法检查通过后再原子替换受管生成目录；不删除未受管文件，不覆盖用户手写文件。记录工具版本、配置 hash、spec hash。
7. 对旧业务调用代码的“友好提示”：先依赖 TS 类型检查定位破坏的调用，再对移除/改名 operationId 提供旧→新 operation 映射建议。自动语义映射只做候选，不能静默改业务代码。

“动态变更”因此指开发期 pull/watch/CI 中及时发现文档和生成契约变化；不代表前端应用运行时在线重载 TypeScript API。运行时服务与 OpenAPI 漂移可另做契约 smoke/监控，属于独立需求。

### 6.3 安全与稳健性原则

- 默认本地 spec；远端支持 HTTPS，可配置 allowlist、timeout、最大字节、redirect 策略；外部 `$ref` 需显式允许以控制 SSRF/供应链风险。
- source token 由环境变量/secret store/不跟踪的本地配置提供；禁止进 spec cache、diff、错误日志、生成文件和提交。
- `pull` 与 `generate` 分开命令；用户可 inspect diff 再 apply。baseline 与生成物分开 version control 审核。
- 生成器与比较器版本锁定，CI、本机和 IDE 使用同一配置；缓存按 URL+header 去敏哈希、ETag 与内容 hash 失效。

## 7. 迁移范围映射

### 7.1 建议迁入 request-api-ae

1. **生成调用 adapter 契约**：用一实例一配置的 AE client/mutator，注入当前 `NdsAPI`；支持 `origin`、path/basePath、method、query/path params、body、responseType、signal、headers 与 operation metadata。
2. **公共请求迁移缺口**：按 M7 代表接口补齐经过验证的 rows 分页、header/token 注入、下载文件名、加密序列化、重复提交控制的 hook/utility（仅通用且有多个业务消费者的机制放 AE；业务参数规则留宿主）。
3. **认证扩展点（用户已确认进入后续契约）**：实例默认 provider → origin 覆盖 → 单请求 provider/header 覆盖；各层可显式匿名，单请求 header 高于 provider 默认 header，origin 默认不得造成 token 跨数据源泄漏。定义 provider context、动态凭据读取、request hook、并发刷新 single-flight、一次性 401 刷新/重试和 401/403/418 通知；token 存储、刷新策略与认证 UI 仍由宿主/auth extension 管理。当前实现没有完整 provider 层级，需在 ADR/API 契约中冻结后开发。
4. **错误友好化**：保留机器可读 status/code/payload/operationId/origin，并给宿主反馈 hook 机会；默认文案可本地化，错误消息不包含敏感 header/body。
5. **Pont/OpenAPI dev workflow**：spec source schema、baseline/diff、CLI/Quasar 命令挂钩、生成器 adapter、生成物边界与说明文档。此部分属于 request-api-ae 的交付范围，可作为 companion CLI/dev dependency 与 runtime 分开发包，但宿主只需配置数据源、按环境注入凭据并调用 AE 命令。

### 7.2 留在宿主或单独 auth AE

登录/锁屏/SSO/第三方扫码、token 持久化与刷新策略的业务选择、router redirect、菜单/权限/指令、认证中心管理 UI、用户/组织/角色等业务管理页面、具体 API 的分页模型与密钥/加密策略。request AE 只保持可组合 hook 与 transport。

### 7.3 不按旧形态迁移

PontCore 全局单例、window/global API、`@/router` 别名、动态加载 `zy-auth/core`、插件加载顺序隐式注入、旧 ky 全部 method 重试默认值、自动运行时拉取 spec、生成文件和手写代码混写。

## 8. 分阶段执行计划与验收门

| 阶段                               | 交付                                                                                                                                           | 退出条件                                                                                                       |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| P0 需求盘点                        | 选 1 个真实 Swagger（V2 或 V3）、列 datasource 数、鉴权方式、旧 API 调用范式、M7 代表接口/业务页面、当前错误/分页/加密契约                     | 需求样本与业务所有者确认；spec 可脱敏用于原型                                                                  |
| P1 生成器 spike（无 runtime 改动） | 同一 spec 用 Pont、Orval（openapi-typescript 作对照）生成，记录代码、类型、输出 diff、执行时间和 Node 22/pnpm/跨平台结果；oasdiff 比较演变样本 | 首轮桌面试跑完成；生产生成器结论仍需真实 spec、跨平台和自定义 template/mutator 联调证据                        |
| P2 冻结 ADR/API 契约               | 冻结 source config、baseline、报告格式/级别、生成目录、adapter 签名、错误/认证边界与兼容路线                                                   | 本架构稿结论更新为“采纳”；ADR 状态由待定变为 accepted                                                          |
| P3 最小纵切                        | 1 datasource → pull → validate → snapshot/diff → review → generate → AE generated-client 接入节点 → 1 宿主页面调用                             | 重复 pull 无变化；breaking/non-breaking/文档变更报告正确；错误源不覆写旧文件；typecheck/build 与浏览器请求通过 |
| P4 zy-api 使用面迁移               | 分模块将旧 `API.*` 调用替换或兼容映射到生成 API；先迁 GET，后写操作，再下载/加密/长连接                                                        | 用真实业务场景对照响应包裹、分页、取消、token 刷新、错误提示、重复提交；没有 auth/router 反向依赖              |
| P5 公开与稳定性                    | docs/changelog、跨平台 CI、包体/依赖审查、回退旧接口方案、版本和升级说明                                                                       | 新宿主从 tarball 安装，完成生成与运行闭环；发布/回滚明确                                                       |

建议顺序：P1 首轮已提供生成输出和差异报告证据；下一步冻结 P2 source/baseline/report/adapter 契约，然后继续 P3/P4。测试结果仅代表脱敏 fixture，不替代真实后端业务验收。

2026-10-20 进度：AE workspace 没有原始 Swagger/OpenAPI 文件；相邻 `zy-auth-center` 先发现一份单操作 OpenAPI 3.0.1 文档，并将它转换为 [`openapi-auth-derived-sanitized.json`](../../tests/fixtures/openapi-auth-derived-sanitized.json)，作为故意包含缺失本地 `$ref` 的 validator 错误输入。之后从旧授权模块完整的 OpenAPI 3.0.3 文件另行生成 [`openapi-auth-multioperation-sanitized.json`](../../tests/fixtures/openapi-auth-multioperation-sanitized.json)，供成功拉取/生成评估使用。另有无业务数据的合成 P0 base/revision 对照输入，覆盖业务 envelope、`rows` 分页、文件响应及 breaking/non-breaking 变化。固定版本 Pont、Orval 与 oasdiff 的执行结果见下一节；脱敏样本仍不替代真实后端验收。

## 9. P1 首轮固定版本对比结果

执行日期：2026-10-20。工具在 `/private/tmp` 临时目录运行，没有加入 AE 依赖或锁文件。输入是合成的 `openapi-p0-base.yaml` 与 `openapi-p0-revision.yaml`。

| 工具                            | 实际输出                                                                                                                                                                                                                  | 迁移适配观察                                                                                                                                                                                                                                                                                                                                          |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Pont `pont-engine@1.6.3`        | 将 YAML 规范转为 JSON 后从本地只读 HTTP source 拉取成功；按 tag 生成 orders/files 两组接口、类型、`PontCore` 和 lock；输出目录 10 个文件、约 44 KiB。`pont diff` 清缓存后报告新增 endpoint 和基类字段变化，中文摘要可读。 | 默认模板直接依赖 PontCore；需要自定义 template，把生成文件改成显式接收 `GeneratedApiClient`，并让声明类型匹配 AE 解包后的 payload。diff 没有 ERR/WARN/INFO 或兼容影响分类。使用首次生成残留 `.pont` cache 时，更新同源 spec 后首次 diff 未刷新 source；清除运行时 cache 后才读取新 spec 并报告变化，因此新工作流应自主管理 baseline/hash 并显式刷新。 |
| Orval `orval@8.43.0`            | 同一 YAML 输入成功生成单个约 4 KiB TS 文件，含 schema、query/path 参数、status response union 和 fetch endpoint functions；下载函数保留 `Blob` 类型。                                                                     | 默认输出直接调用 fetch，返回值含 HTTP status/headers/body 包装；要使用 AE 必须接入 custom mutator 并统一 envelope/headers。普通 fetch mutator 收到 URL/options，不含 OpenAPI operationId；唯一 identity 需要额外生成阶段校验/包装。官方支持 custom mutator，但本次未完成 mutator 联调。                                                               |
| oasdiff `tufin/oasdiff:v1.34.0` | 对同一 base/revision 输出 Markdown changelog：识别新增 GET `/orders/{orderId}`、`size` 最大值 200→100、响应 enum 新增值及必填属性变化；并指出 breaking change 与 major 版本未提升。                                       | 能补消费者影响差异和兼容级别，但不生成 client。与 Pont 组合更合适。对只读挂载的旧 spec 派生样本验证时，错误为缺失 schema map key；JSON Pointer 定位还需上层 formatter 补足。                                                                                                                                                                          |

Pont 1.6.3 临时安装报告 `request@2.88.2`、`har-validator`、旧 `uuid` 等过期子依赖；这是安全维护与隔离方式的评估项，不能单独作为否决依据。Orval 生成成功，pnpm 提示未运行 esbuild install script；没有影响本次代码生成。Pont 官方说明 CLI `diff` 用于远程/本地数据比较但命令较基础；oasdiff 官方将 breaking、消费者 changelog 和完整 diff 分开。首轮建议为 **Pont custom template + AE generated client + oasdiff report**，不使用 Pont 默认 PontCore 作为 AE runtime。

追加真实结构样本：从相邻旧授权模块的一份 OpenAPI 3.0.3 文件重新生成完整脱敏 fixture [`openapi-auth-multioperation-sanitized.json`](../../tests/fixtures/openapi-auth-multioperation-sanitized.json)。保留 54 个操作、61 个 schema、105 个 schema `$ref` 和 7 个 tag；路径、operationId、分组、schema/property/parameter 名、说明、服务器、认证项、样例和默认值均移除或泛化。结构检查确认 operationId 唯一、引用均可解析、路径参数结构一致；与源文档的路径/操作/标签/schema/property 标识扫描没有发现业务标识残留（`name`、`type` 等标准 OpenAPI 字段不计为业务标识）。

同一份脱敏结构样本现已通过 Pont `pont-engine@1.6.3` HTTP pull 与默认 fetch 模板生成：67 个文件、约 512 KiB，其中 54 个操作文件；55 个输出文件引用 PontCore。Orval `8.43.0` 同样生成成功：单文件 108,103 bytes、54 个 endpoint function。Pont 的分组/多文件 IDE 体验较好，但默认模板 runtime 耦合显著；Orval 输出集中且 OpenAPI 类型细节充分，但仍需 custom mutator 接入 AE。两边均未实现 Pont custom template / Orval custom mutator 的 AE 联调。oasdiff `tufin/oasdiff:v1.34.0` 的 breaking-change/changelog 比较仍以 P0 base/revision fixture 为输入，未声称对这份单版本真实结构样本做差异分析。

限制：尚未测 Swagger V2、多数据源、真实远端/鉴权拉取、Windows/Linux、Pont custom template 编译、Orval custom mutator 或宿主浏览器调用。oasdiff 容器复验在本环境受 Docker socket 权限阻断；前述 P0 diff 输出来自此前已完成的容器试跑。该证据可支持冻结 P2 契约并开展 P3 纵切，不能视作生产工具链验收。

## 10. 已确认决策与待完成事项

| 决策          | 用户选择                                                   | 本稿落地解释                                                                                                                                                                                           |
| ------------- | ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| P1 生成器对比 | 接受 Pont 优先，对 Orval 做同 spec 比较                    | Pont 是试点评估优先项，不代表已选定最终生成器；openapi-typescript 作为轻量对照                                                                                                                         |
| 测试资料      | 所有信息经脱敏后均可进入测试                               | 敏感字段先做稳定脱敏并检查 fixture、日志、生成物无真实域名、账号、token 或业务实体                                                                                                                     |
| 调用 API 形态 | 可采用新的分组 client API，并要求 API 唯一                 | client 显式绑定一个 NdsAPI 实例；一个 datasource 下 operation identity 唯一，跨 datasource 用 `sourceId + operationId` 命名空间；冲突时生成失败，不静默覆盖。分组只是代码组织方式，不改变唯一 identity |
| 通用注入      | request SDK 要提供通用注入能力及后续接入规范和接入节点实现 | generated-client adapter 将生成 operation 绑定到显式 NdsAPI 实例；请求继续走 AE 的认证、响应、错误和生命周期管线。认证按实例/origin/单请求覆盖；Quasar boot 与普通 TS 模块均可显式创建 client          |
| 认证覆盖      | 同意将统一认证、数据源覆盖、单请求覆盖列入后续认证接入契约 | 实例默认 provider → origin provider 覆盖 → 单请求 provider/header 覆盖；支持显式匿名；单请求显式 header 胜过 provider 默认值；默认 token 按 origin 隔离；具体 token 生命周期由宿主/auth extension 管理 |
| P0 代表契约   | 业务 code、分页 envelope、文件下载                         | P0 样本覆盖成功/失败业务 code、rows/page 元信息及二进制响应/Content-Disposition；加密和重复提交不作为第一轮必测样本                                                                                    |

**待完成事项**：确定是否需要 Pont custom template 兼容旧 Pont 资产；评估是否增加显式批准快照/生成门禁及更完整的兼容性工具；协调 AE 与宿主按相同候选 SHA 交付（相同 2.0.0 版本号不保证相同 API）；取得真实 token 验证认证成功，并调用 RuoYi `rows` 分页和文件下载。现有有限规则分类不等价于完整兼容性证明；单操作脱敏 fixture 和 P0 合成样本不替代真实业务验收。

这些选择进一步确认了技术边界：**AE 提供围绕显式 NdsAPI 实例的、通用且可组合的注入与接入机制；生成 client 拥有稳定唯一 identity；认证 provider 由宿主注入但默认/origin/单请求的统一覆盖规则由 AE 定义并实现；zy-auth UI 和 PontCore 不进入运行时。**

## 本轮实现补充（2026-10-20）

- AE 包新增 `nds-api` Node CLI：本地 file/远端 URL pull、环境变量凭据头、OpenAPI 3.x/内部 `$ref`/operationId/path 参数校验、不可变哈希快照、operation 级中文 diff、独立 generate；生成 API 参数/响应类型来自 OpenAPI schema，按 tag 分组并注入 `createGeneratedClient`。
- AE runtime 的认证 provider 已实现 instance/origin/request 覆盖、显式匿名、按 origin 显式继承和 request header 优先级。AE runtime 21 项测试、CLI 2 项测试通过。
- `nds-web-templ` 用配置拉取 RuoYi-Vue-Plus 3.1.0 文档（313 operations），生成验证码与用户信息 API。Playwright 验证验证码成功；无效 token 的用户信息业务 401 到达宿主页面。未使用有效 token，不将认证成功记为通过。
- 本轮以 AE 自有 codegen 先完成宿主无需手写路径/method 的纵切。Pont custom template 尚未联调；OpenAPI 3.x 接受标准输入不等于完整支持 Swagger 2.0、远端 `$ref` 或所有媒体类型转换。

## 实施状态复核（2026-10-21）

- 当前默认交付由 AE 自有 `nds-api` CLI 提供：宿主在 `nds-api.config.json` 声明本地 `file` 或远端 `url` source、headers 环境变量映射、tag 筛选和输出目录；宿主运行 pull、检查 diff，再手动决定是否 generate。CLI 当前没有 `review`/`approve` 子命令，生成门禁由开发流程负责。
- 支持 OpenAPI 3.0/3.1 与 Swagger 2.0 转换；支持受限制的本地/远端外部 `$ref`，防止目录逃逸和跨 origin 凭据转发；差异以有限规则区分兼容、疑似 breaking 和需复核项，不宣称等价于 oasdiff 全量分析。
- Node 22.22.2 / pnpm 10.29.2 验证：runtime 24/24、OpenAPI CLI 6/6、类型/格式/治理、build 通过。Windows/Linux 原包 SHA `eb2aca03…0b817d` 在 macOS 独立 AE 分发验收通过；当前 AE 候选 SHA `15dc8cca…9d8efc1` 在 Templ Naive/Ant 生成工程集成通过。
- 旧包与当前候选均为 2.0.0，但 Templ 当前生成代码使用的 `generated`/`AuthProvider` API 不存在于旧 tarball；宿主与 AE 候选必须按 SHA 协调。真实 RuoYi 验收目前覆盖验证码与无效 token 业务错误，真实 token 成功、分页和下载仍待业务条件。

## 11. 调研链接

- Alibaba Pont README、Swagger V2/V3、自定义 fetch/模板及 IDE/CLI 能力：[github.com/alibaba/pont](https://github.com/alibaba/pont)
- Orval OpenAPI/Swagger client generation：[orval.dev/docs](https://orval.dev/docs/)
- Orval custom client/mutator：[Custom HTTP Client](https://orval.dev/docs/guides/custom-client/)
- openapi-typescript/openapi-fetch 类型客户端与可替换 fetch：[openapi-ts.dev/openapi-fetch](https://openapi-ts.dev/openapi-fetch/)
- oasdiff breaking/changelog/diff、级别和输出格式：[BREAKING-CHANGES.md](https://github.com/oasdiff/oasdiff/blob/main/docs/BREAKING-CHANGES.md)
- Kubb：[kubb.dev](https://kubb.dev/)
- Hey API：[github.com/hey-api/hey-api](https://github.com/hey-api/hey-api)
