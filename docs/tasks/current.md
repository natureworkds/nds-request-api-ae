# 当前实施状态

## 最新核验：2026-10-21

- 之前下文标成“未完成”的 Swagger 2.0 转换、外部 `$ref`、风险分级和媒体类型处理，当前源码已有实现：Swagger 2.0 转 OAS 3.0；外部引用受目录/origin allowlist 限制并纳入 snapshot hash；diff 以规则归类破坏/复核/兼容；生成器支持多种请求与响应媒体类型。详情以 `ae/README.md` 为当前使用说明，旧段落保留为 2026-10-20 当时状态。
- 2026-10-21 Node 22.22.2 / pnpm 10.29.2 复验：OpenAPI CLI 6/6、runtime 24/24、format check、typecheck、治理硬门禁、治理测试 9/9 与 playground build 均通过。之前 Node 25 的首次 runtime 记录保留为历史；该轮首次发现并修正了测试断言 API 的误用。
- 2026-10-21 收到 `migration-artifacts.zip` 后，包内 tarball 的 SHA256 与 Windows/Linux 原验收包一致（`eb2aca03…0b817d`）；Node 22 下 `pnpm test:distribution <原包>` 在 macOS 通过。该原包不能代表 10-21 最新 AE dev 候选；当前候选 SHA 为 `15dc8cca…9d8efc1`，已在 Templ 生成工程验收通过，详见 [macOS 验收记录](../verification/macos-20261020.md)。
- RuoYi 规范未声明 `securitySchemes` 表示文档没有说明认证方案，不能推断服务公开。CLI 将 security 状态标为未声明并交给宿主 AuthProvider；只有 operation 显式写 `security: []` 才表达匿名。实际 RuoYi 联调未使用有效 token，因此不声称认证成功。
- templ 已包含由 RuoYi spec 生成的四个 typed operation（验证码、用户信息、`rows` 分页列表、`Blob` 下载）；2026-10-21 宿主 `pnpm typecheck`、`pnpm build` 与治理硬门禁通过。浏览器真实调用仍只覆盖验证码与无/无效 token 用户信息错误；分页/下载需要服务端可用账号和有效文件 ID。
- 尚待推进：Pont custom template 到 AE adapter 的集成试点；真实 token 认证成功、RuoYi `rows` 分页/下载调用；Windows/Linux 回归。breaking 分类当前是有限规则实现，不等同完整 oasdiff 兼容性证明。

## 本轮实现与联调：2026-10-20

- 按 [执行 handoff](../development/request-api-ae-next-turn-handoff.md) 完成 AE 到 templ 到本机 RuoYi 的纵向链路：宿主配置远端 `/v3/api-docs` → AE `nds-api pull/diff/generate` → typed operation → 显式绑定 `NdsAPI` → 浏览器调用。
- AE 随包提供 Node CLI：source 支持本地 JSON/YAML 文件与远端 URL，远端 header 只从环境变量注入；校验 OpenAPI 3.x、唯一 operationId、参数位置/路径参数和内部 `$ref`；按原始内容 SHA 保存快照；中文 diff 展示新增/修改/删除 operation；review 与 generate 为独立命令。生成器从 schema 推导输入/输出类型，处理 path/query/header/body、query style/explode/deepObject 和 Blob 二进制响应。
- runtime 新增 `AuthProvider` 与三级决议：请求 provider/`none` → origin provider/`none` → 明确允许继承的实例默认 provider。来源按 origin 隔离；单请求显式 headers 覆盖 provider 默认头。宿主管理 token 存储/刷新/登录状态。
- templ 已接入由 RuoYi OpenAPI 生成的验证码与用户信息 API；开发环境注册本机 `ruoyi-local` origin，并从 localStorage 动态读取 Authorization。真实浏览器：验证码接口成功返回；用户信息在无 token/无效 token 时以 `ApiBusinessError` 到达 UI，错误文案为“登录状态异常，请重新登录”。认证成功路径未测，因为本轮没有可用有效 token。
- 验收：AE `pnpm typecheck` 通过；runtime 22/22；OpenAPI CLI 2/2；host `pnpm typecheck` 与 production build 通过；真实源为 OpenAPI 3.1.0、313 operations，CORS 预检通过；远端 CLI pull/diff/generate 成功，SHA256 `56f6dfea92ec88f67016a5ec0fffcd7be4eed8dde69f9a38ea69bcc644c8331a` 与前次一致、diff 为 0。host 浏览器运行于 `http://127.0.0.1:9527/home`，RuoYi 为 `http://127.0.0.1:8080`；最终页面复验公开验证码成功、无 token 用户信息显示业务 401，并清除临时 token。Node v25.6.0 与项目要求 Node 22 不一致；两个仓库的治理门禁已通过。
- 当前 AE 候选包已重打并用于宿主连调，位于忽略目录 `.workbuddy/ci-artifacts/`，SHA256 `15dc8cca287873ae4ecbe17062b736b5015e34a6f76f0d0f458bca0329d8efc1`；宿主锁文件的 tarball integrity 已与该包一致。该候选仍是本地未发布产物。
- 当前限制：Swagger 2.0、外部 `$ref` 解析、breaking-change 分级、完整媒体类型转换、Pont custom template 未在本轮完成；不将上述范围宣称为已支持。真实服务无 securitySchemes，所以 token 约定来自 RuoYi 的 `Authorization` 配置；没有有效 token 就不声称鉴权成功。

## request-api-ae 产品目标澄清：2026-10-20

- 用户确认：OpenAPI/Swagger source 接入、校验、变更提示和 API 生成属于 request-api-ae 产品要提供的能力；宿主只配置本地/远端数据源及必要的环境凭据，不自行搭建生成工具链。
- 目标消费体验为 AE 根据 OpenAPI 自动生成分组、类型化函数；调用方传业务参数，不手写 endpoint path、HTTP method 或 path/query/body 参数搬运。生成 client 显式注入 AE runtime，Quasar/global API 可作为可选便利入口。
- tooling 可与 runtime 分开发包，但对宿主仍由 request-api-ae 统一维护和交付。规范变更在开发期/构建期经过 pull、校验、diff、review、generate；应用运行时调用已生成 API。
- （需求澄清时的状态）用户同意将认证覆盖策略列为后续接入契约；当前状态以本文开头“本轮实现与联调”和 handoff 的执行结果为准。
- （需求澄清时的状态）当时 `generated-client` 仅提供 runtime 接入底座；当前新增的 AE CLI 和生成 API 的实际消费状态以本轮结果为准。详细架构原则见[迁移架构评审](../development/zy-api-migration-architecture-review.md)。

## zy-api 能力迁移调研：2026-10-20

- 用户已确认：Pont 优先进入 P1 并与 Orval 比较；资料可脱敏用于测试；可以使用新的分组 client，但 API identity 必须唯一；SDK 需要通用注入能力、接入规范和接入节点实现；P0 先覆盖业务 code、分页 envelope、文件下载。
- 架构稿已更新；除保留一个故意缺失 `$ref` 的单操作校验 fixture 外，还从旧授权模块 OpenAPI 3.0.3 文档生成完整脱敏多操作样本（54 operations / 61 schemas / 105 refs / 7 tags），唯一性、引用、路径参数及业务标识扫描通过。见[调研与迁移论证](../development/zy-api-migration-architecture-review.md)。另有合成 P0 base/revision 对照 spec，覆盖 code envelope、`rows` 分页和文件响应演变。
- 已新增生成 client 接入节点 `ae/src/client/generated.ts`，提供实例/source 唯一 client、分组 operation 定义、operationId 冲突检查和路径参数校验；同步公开入口/子路径与 README。格式检查、`pnpm typecheck`、`pnpm build:client`、候选打包与 `./generated` export 核对通过；治理硬门禁通过。候选 tarball SHA256：`77e221a8e40fdeb773313a447fcdcaf21ca709aa4afbf800ba3ffa764f1fe10d`。未新增或执行运行时测试。
- P1 首轮合成 P0 spec 的 Pont / Orval / oasdiff 对比已完成；追加真实结构的脱敏 OpenAPI 样本后，Pont HTTP pull/default fetch template 生成 67 个文件（约 512 KiB，55 个文件引用 PontCore），Orval 生成单文件 108,103 bytes / 54 endpoint functions。建议 Pont custom template 生成分组 wrapper，oasdiff 负责兼容级别；custom template/mutator 联调、Swagger V2、多源和跨平台仍待完成，详情见架构稿。未把这些工具加成运行时依赖。
- AE generated-client 接入节点已实现，格式/typecheck/client build/candidate pack 与治理检查通过；本轮没有新增或执行运行时测试。P1 结果允许进入 P2 契约冻结，再实现 Pont pull/diff/generate 纵切。
- 本机开发服务已复核 HTTP 200：`nds-web-templ` 在 9527，`nds-request-api-ae` 在 9528；两个 watcher 使用较高文件描述符上限运行。Node v25.6.0 与仓库要求的 Node 22 不符，pnpm 发出 engine warning。

## macOS 接续初验：2026-10-20

- `dev` 分支已在 Mac 完成本地安装、格式/类型/治理检查、19 项运行时测试及 playground 构建；分支提交 `741aa85fb24d332115835d37bbd5b042c109a85b`。服务运行于 `http://127.0.0.1:9528/`，机器与命令记录见 [macOS 初验](../verification/macos-20261020.md)。
- 原验收 tarball 不在本机，重新打包候选 SHA 与交接记录不同；Node 版本也不符合严格分发脚本要求。T-01 的同包复验仍待原包及 Node 22.22.2 环境，不宣称 Mac 验收完成。

## 提交署名更正：2026-10-20

- 用户指定 natureworkds <natureworkds@gmail.com>；本仓 12 个实施提交（含初始化）已更正作者/提交者，保留内容、说明、时间与历史关系。main 初始化 SHA 随之改变；旧、新映射及内容核对见 [署名记录](../verification/author-attribution-20261020.md)。
- 仅设置本仓本地 Git 身份并写入 AGENTS.md，Mac 克隆后按交接清单设置。远端以明确旧 SHA 的 --force-with-lease 同步，不覆盖别人新增提交；后文首次上传 SHA 为更正前历史，不表示协议或发行重验。

## GitHub 首次上传完成：2026-10-20

- main/dev 已成功非强制推送，远端完整 SHA 已重新核对一致。首次核对点：main=89a48f69a18afea92c549df247c5b973338b217f，dev=fd57a9e8f1d7d873dc4301639368ae37c0d99c2d；本记录随后形成新提交，最新 dev 以远端为准。已跟踪 origin 对应分支，当前工作分支 dev。
- Mac 克隆命令为 git clone --branch dev https://github.com/natureworkds/nds-request-api-ae.git。实际托管 CI 结果、Mac 验收和 npm/OIDC 发行仍未验证；下方未建仓/未推送是历史记录。

## GitHub 连接恢复：2026-10-20

- Git 直连仍失败，但本机系统代理 127.0.0.1:7890 可用；单次 Git 指定该代理后，本仓库明确目标的 ls-remote 退出 0 且无 refs，确认当时为空。网络阻塞解除，未修改个人/Git 全局设置。
- 按既有授权上传 main/dev；dev 包含最新成果。实际 push 后须比对远端完整 SHA，GitHub CI 结果单独判断，不包含 npm 发布、可见性变更或所有历史 refs 的上传。

## GitHub 推送授权与网络阻塞：2026-10-20

- 用户明确目标 https://github.com/natureworkds/nds-request-api-ae，已完成本机 Git Credential Manager 设备授权，并已授权 main/dev 推送；同范围无需重复授权，不包含 npm 发布或改变可见性。
- 本轮 GitHub 查询连接重置/443 超时，HTTP/1.1 重试仍失败，尚未执行 push。不能确认远端内容/默认分支、写权限或 CI 结果。接续时先重验 ls-remote 和远端历史，再非强制推送并比对完整 SHA；认证使用单次 manager 助手，不修改个人全局配置。

## 分批本地提交：2026-10-20

- 用户明确要求分批本地提交，明确远端地址提供后再推送；按目录治理/补丁说明、上游核验、跨平台与工具证据、范围及 Mac 交接四批整理。提交标识以 git log 为准，保留 dev，不改 main 或远端配置。
- 提交前全仓格式、治理硬门禁及 9 项治理/提交范围/目录回归通过；本轮没有重跑协议、浏览器、Linux 或 Mac 产品验收。
- 提交不代表已上传 GitHub，外部验收候选 zip 也不随 Git 提交；按交接清单另行迁移。较早“未提交成果”为本轮提交前快照。

## Mac 交接状态复核：2026-10-20

- [Mac 交接清单](./mac-handoff.md)已按证据更新：H-02 基线远端上传和 R-02 配套宿主集成完成；R-01、R-03、R-04、R-09、R-10 部分完成，其余候选收口、发行和 V2 项未完成。Mac 初验不是全量完成。
- 只读检查发现当前 `dev` 工作树包含未提交改动；基线 HEAD 与 `origin/dev` 均为 `741aa85fb24d332115835d37bbd5b042c109a85b`。最新候选 SHA256 `77e221a8e40fdeb773313a447fcdcaf21ca709aa4afbf800ba3ffa764f1fe10d` 来自未提交工作树，不能称为远端已交付包。
- 只读查询 GitHub Actions：Quality run [39379836513](https://github.com/natureworkds/nds-request-api-ae/actions/runs/39379836513) 的 pack job 成功；Windows 与 Ubuntu jobs 在 `check:commits` 因无法读取新提交范围失败，后续分发步骤跳过。CI 门未通过。
- 只读确认 Mac 上配套宿主与请求扩展服务分别在 `9527`、`9528` 返回 HTTP 200。没有在本轮重跑协议、Mac 同包分发、npm/OIDC 或真实业务验收。原验收 tgz 在 Mac 工作区不可用，见 [macOS 初验](../verification/macos-20261020.md)。

## 范围与状态复核：2026-10-20

- 本轮范围说明及导航完成格式化，本仓库治理硬门禁通过；以上为文档/治理检查，不代表协议、分发或产品测试重跑。

- 已整理本仓库独立的 [V1 / V2 范围与实施状态](../development/v1-v2-scope-and-status.md)：请求核心、宿主基础集成、同包 Windows/Linux 本地验收已完成；完整治理情景、全项目用户验收、真实托管 CI、registry 消费和发行仍待完成。V2 认证/业务接入未实施，页面/权限归业务宿主，不进入请求包。
- 当前 V1 不含 PontCore/旧生成模板或 pont-config。用户已确认 Pont 优先做 P1 评估；generated-client runtime adapter 已实现，但 custom template 与 pull/diff/generate 业务链未打通。基础协议/默认模板生成通过不代表 AE 中 Pont 业务链通过；本轮只核对既有证据与远端 CI 状态，未重跑产品测试或执行公开动作。

## 最新补验：2026-10-18

- 官方 npm 最新 app-vite 3.10.3 已核对发布包完整性、源码差异及六组路径风格用例；扩展 Windows 路径问题仍存在，见 [上游核验](../verification/app-vite-upstream-20261018.md)。撤补丁升级的前提未满足，本次保留 3.10.2、兼容门禁与补丁，未改依赖/锁文件或宣称新版分发通过。

- 已补 [patches 详细说明](../../patches/README.md)：安装注入链、playground 与外部宿主的补丁前提、发布包不自动携带 workspace 政策；本次只读确认当前依赖与既有生成入口含修复，没有重跑分发或构建。

- 目录与编码要求按用户更正独立维护在本仓库；内容覆盖包源码、验证宿主及公开接口/错误/生命周期约束，不要求调用方采用其他仓库的目录结构。

- 已补 [请求工程目录说明](../development/directory-guide.md) 与根目录、ae/src、ae/src/client 边界检查；README、规则和治理入口已接入。治理测试 9/9 通过，见 [目录验收](../verification/directory-policy-20261018.md)；不包含本次协议或分发重验。

- 已完成 [配套架构图解](../knowledge/architecture-reading.md)：插件安装/构建/运行接入时序与 HTTP 内部调用，连同宿主整体/启动图共四图；源码溯源与 Chrome 图表检查通过。本次没有据此重记协议测试或发布验收。

- 已利用现有 Docker Desktop/WSL2 完成 Linux：固定工具链安装、19 项运行时、类型/构建/治理、同一候选 tarball 的真实完整生命周期通过，见 [补验记录](../verification/environment-20261018.md)。
- 用户已明确批准约定内容的模型只读验证；Codex 根/子目录独立会话均完成，AE 子目录正确检索 MEM-0003。OpenCode 根/子目录与新增政策情景完成；Cursor 输入仍受自动化限制，未提交提示。三工具全矩阵尚未完成，见 [原生工具记录](../verification/native-tools-20261018.md)。
- Cursor 宿主根目录手动验证已按用户提供结果复核通过；本工程 ae 子目录第二次新会话尚待结果，不能记作已通过。
- 最新：Cursor ae 子目录第二次结果已提供，父级规则及 MEM-0003 检索复核通过；三工具基础只读根/子目录验证范围完成，前述待验已解除。完整治理/修改情景与桌面自动化修复不包含在此结论中。
- 托管 Actions、registry 安装、账户/权属及公开发布仍待完成；不创建远端、不 push、不发布。以下 10-16 快照保留历史意义，Linux 当前状态以本节为准。

- HTTP/SSE/WS、配置/初始化、取消/销毁/资源池及双入口已实现；19项运行时/配置/生命周期、公开类型和CLI checkJs/playground类型通过。
- 最终2.0.0 archive在Windows独立含空格宿主的实际安装/prepare/exports/types/build、重复invoke、浏览器三协议/destroy/HMR、uninvoke留包、remove文件/依赖保留及构建通过；见../verification/acceptance-windows.json。
- CI一次pack/双平台共享archive/核验SHA256已配置，真实GitHub Actions和Linux未执行。
- main/dev仅本地，未创建GitHub仓库或联系AE远端；未push/npm发布。OIDC只有未启用模板，首版仍需维护者登录与2FA。
- V1不保留PontCore/旧业务模板，直接HTTP不依赖Pont；见ADR-0002。源仓库只读，未给旧仓库修复/回写。
- 下一阶段为Linux、权属/公开内容、账户/2FA、真实CI、首版及registry/后续OIDC；统一用户准备清单在工作区docs。

本地实现提交：76756ea914b1fc8bfedf9a00a19ae8de41b72d17（dev）；main保留初始化种子，未合入本候选/创建发布tag。详见../verification/checkpoints.json。

## 2026-10-16：A 方案历史清理

目标历史已按用户授权完成清理和逐提交核对；原始六仓库只读，不创建远端、不推送、不发布。AR-08 已加入入口/规范/模板，所有新写或修改文档须新手友好。范围、签名限制、复核与后续步骤见 [历史清理记录](../verification/history-cleanup.md)。Linux/托管 CI 等原有门禁仍待完成。
