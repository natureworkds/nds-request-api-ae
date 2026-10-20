# V1 / V2 范围与实施状态

核对日期：2026-10-20。本文说明请求工程已经实现哪些能力、公开交付还缺什么，以及后续业务接入的边界。阅读不需要真实后端；运行工程按根 README 准备固定工具链。

V1/V2 是实施阶段，package.json 的 2.0.0 是本地候选包版本，两者不能混用。当前结论：**V1 请求核心、宿主基础集成及 Windows/Linux 主要本地验收已完成；本轮又完成 AE 自有 OpenAPI 3.x pull/diff/generate、通用认证 provider 与真实 templ→RuoYi 浏览器联调。完整交付、Pont custom template、Swagger 2.0、外部引用、全部 P0 endpoint 真实响应和公开发行仍未完成。** V2 登录体验、token 存储/刷新、权限仍由业务宿主实现。

## 1. 范围来源

范围依据为工作区原《Quasar 插件化技术方案》v3.14、执行计划 §1.1/§9/§11，以及本仓库 [ADR-0001](../decisions/ADR-0001-request-runtime.md)、[ADR-0002](../decisions/ADR-0002-distribution-boundary.md)。本页独立保留请求工程结论，不要求读者拥有其他仓库。旧记录中的“Linux 未执行”以 2026-10-18 补验为准，旧记录不能当作最新状态。

AE 是 Quasar App Extension（应用扩展）。本工程负责通用请求与插件分发；业务系统负责登录、权限、页面和具体接口。playground 是开发验证宿主，不是完整业务产品，也不随请求包发布。

## 2. V1 已实施范围

| 范围             | 已实现内容                                                                                                                                | 边界与源码/资料                                                                                                                                     |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| 独立工程与双入口 | ae 发布包、playground、测试/分发脚本；JavaScript CLI 入口与浏览器 ESM/类型分离                                                            | 包根、core、sse、ws 入口；见 [分发知识](../knowledge/ae-distribution.md)                                                                            |
| 显式初始化       | 配置校验、ready/失败状态、独立实例、重复初始化约束、销毁后释放                                                                            | boot 仅注册能力/版本，不自动创建业务实例；见 [包使用说明](../../ae/README.md)                                                                       |
| HTTP             | ky 内核、多 origin、可注入 scheme/hooks、查询参数、上传、JSON/二进制响应和错误分类                                                        | 不依赖宿主别名或私有认证包；公共契约见 [运行时知识](../knowledge/request-runtime.md)                                                                |
| 调度与生命周期   | 并发/排队、超时/有限重试、单请求 AbortSignal、显式全量取消、destroy 幂等清理                                                              | 默认 GET/HEAD 最多重试两次，其他方法/上传不默认重试；业务幂等策略由调用方确定                                                                       |
| SSE              | 流解析、多行 data、Last-Event-ID/重连和资源池                                                                                             | 必须显式连接；不在安装/启动时自动请求业务服务                                                                                                       |
| WebSocket        | 连接、有限重试、心跳/pong 超时、订阅及资源池                                                                                              | 连接与 HTTP 保留各自协议边界，不用全能适配器强行合并                                                                                                |
| Vue 使用方式     | http/useApi 及相应状态/生命周期能力，支持显式隔离实例                                                                                     | 实际 API 以 [包说明](../../ae/README.md) 和公开类型为准；不恢复旧 PontCore 兼容表面                                                                 |
| Generated client | `createGeneratedClient` 按 NdsAPI 实例及 datasource 注入 AE 请求管线；`nds-api` CLI 提供 OpenAPI 3.x pull/validate/snapshot/diff/generate | AE 自有 CLI 与 RuoYi 3.1.0 的 2 个 typed operation 已在 templ 浏览器连调；Swagger 2.0、外部引用、breaking-change 分类和 Pont custom template 未完成 |
| 安装与卸载       | CLI 注册 runtime boot、重复 invoke 防重、uninvoke、remove；调用方文件/共享依赖保留                                                        | 若调用方已有 import，须先迁移消费代码；卸载脚本不擅自删除用户 import                                                                                |
| 宿主基础集成     | 配套 templ 保留运行时配置、显式初始化、错误反馈与卸载/HMR 销毁；新增 RuoYi 生成 API 验证面板                                              | 真实验证码成功和受保护接口 401 错误传播已浏览器验证；无有效 token，所以不代表认证成功                                                               |
| 工程治理与文档   | 规则、行数/提交/目录门禁、记忆/知识、CI/发布配置、独立目录/编码要求、架构导读与补丁说明                                                   | 见 [目录要求](./directory-guide.md)、[图解导读](../knowledge/architecture-reading.md)、[补丁说明](../../patches/README.md)                          |

V1 不内置登录、token 刷新、权限判断、SSO、中台业务、具体业务 API、业务页面或 nds-docs。认证/错误反馈可以通过宿主注入的钩子接入；预留钩子不代表认证实现已经完成。

## 3. 已有验收证据

| 验证                  | 已有结果                                                                                                                                                                | 证据                                                                                                                                  |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Windows 请求候选      | 19 项运行时/配置/协议/生命周期；公开类型、CLI 检查、构建；同包独立宿主全生命周期                                                                                        | [Windows 摘要](../verification/acceptance-windows.json)                                                                               |
| 本机 Linux            | 现有 Docker Desktop/WSL2 容器下固定工具链安装、19 项运行时、类型/治理/构建、同包独立宿主全生命周期                                                                      | [Linux 摘要](../verification/acceptance-linux.json)、[10-18 补验](../verification/environment-20261018.md)                            |
| 真实包消费            | workspace 外含空格宿主从自己的 node_modules 解析各入口；安装/prepare/types/build、三协议浏览器、销毁/HMR、重复 invoke、uninvoke 留包、remove 后文件/依赖保留及构建      | 同上；两平台验收同一 2.0.0 tarball，未以 link 或源码依赖替代                                                                          |
| 本轮 OpenAPI/宿主纵切 | RuoYi 3.1.0 远端 pull/diff/generate、AE 认证 provider、typed API、templ 浏览器验证码成功及业务 401 映射；runtime 22/22、CLI 2/2、两边 typecheck、templ production build | [当前任务](../tasks/current.md) 与 [验证记录](../verification/macos-20261020.md)；Node 25.6.0，未取得有效凭据，未覆盖全部 P0 endpoint |
| 目录政策              | 治理测试 9/9；目录职责进入规则与检查器                                                                                                                                  | [目录验收](../verification/directory-policy-20261018.md)；不代表本次重跑协议                                                          |
| 三工具基础读取        | Codex/Cursor/OpenCode 根/子目录基础规则和记忆检索完成，Cursor 为用户人工结果复核                                                                                        | [工具记录](../verification/native-tools-20261018.md)、[当前任务](../tasks/current.md)；完整修改/治理情景待验                          |

两平台共同候选包 SHA256 为 eb2aca03decfe8ddddc006e6afaa566588c70ef340fa357d363deb51ff0b817d。SHA256 是用于确认文件内容相同的校验值，不是公开发布证明。

固定验收组合为 Node 22.22.2、pnpm 10.29.2、app-vite 3.10.2 加补丁、Quasar 2.35.0、Vue 3.5.34。peer 的版本范围不是整个范围都已验收。Windows Sass shim 历史警告仍按 [MEM-0003](../memory/errors/MEM-0003.md) 记录为缓解、根因未确认，不能因构建通过称为彻底修复。

## 4. V1 尚未闭合的交付事项

1. 三工具完整治理/修改情景与全项目用户验收；基础只读验证不替代整体验收。
2. 最终候选提交、版本/tag、更新日志、来源/权属/许可证与公开资料确认。历史清理已做，不等于最终公开审查完成。
3. 托管质量 CI 尚未通过：Quality run 39379836513 的 pack job 成功，但 Windows/Ubuntu jobs 在 `check:commits` 因无法读取新提交范围失败，后续双平台分发验收跳过。修复后须重新运行并取得整体成功。
4. 维护者完成账号与 2FA，从 ae/ 首次发布 npm；再在全新独立宿主验证公开 registry 安装，并补齐配套生成工程的正式依赖路径。
5. 配置 OIDC（短期身份授权的可信发布）后，用后续真实版本发布验证 provenance（发布来源证明）。配置存在不等于闭环完成。

已确认公开节奏为“先请求 AE、后稳定宿主”。2026-10-20 用户明确远端并授权后，main/dev 基线已推送 GitHub，远端 SHA 曾与本地核对一致；本地当前工作树有新的未提交迁移改动。最新托管 CI 已运行但失败，尚未执行 npm 发布或变更可见性。本地候选验收、Git 迁移、公开交付和后续可信发布实证分别记录，不将它们合并成“V1 已全部完成”。操作要求见 [分发发布手册](./distribution-and-release.md)。

## 5. V2 与请求工程的关系

V2 已确定的整体方向是认证/权限、业务接口与页面恢复，以及后续自研认证中台。请求工程只提供其中通用的请求支持，不把完整业务系统塞进 ae。

| 后续方向          | 请求工程承担的工作                                                                   | 宿主/业务侧负责与准备                                                                | 状态                           |
| ----------------- | ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------ | ------------------------------ |
| M6 认证与权限     | 按已确定契约验证 hook/scheme 对登录、刷新、登出和 401 的支持；发现通用缺口再设计修改 | 登录态、页面跳转、菜单/按钮权限、后端及测试角色；沿用 RuoYi 方向，不接旧私有 zy-auth | 未实施，接口与中台边界待冻结   |
| M7 API 回迁       | 验证新 http/useApi 对分页 rows、加密、下载、header/token、重复提交的消费契约         | 按源提交清单恢复业务 API/页面；旧 141 API 等统计须重新扫描，不作为当前完成数量       | 未实施，需要实际接口与验收数据 |
| M8 账户与业务页面 | 配合代表性页面验证请求错误、取消与组件销毁                                           | 登录/社交回调/用户中心、custom/advanced、字典/通知等按需回迁                         | 未实施；页面代码不进入请求包   |
| 自研认证中台      | 保持通用注入边界，按约定验证复用能力                                                 | SSO/免登/统一权限及按需 module-code 的具体实现                                       | 方向已确认，详细任务包尚未确定 |
| M9 nds-docs       | 与请求扩展保持独立                                                                   | 可选独立文档 AE、Vite 插件及 only-dev 约束                                           | 是否实施和公开范围另定         |
| M10 灰度          | 支持真实业务回归、故障定位与版本回退                                                 | 关键用户、测试/灰度环境、并跑一周窗口及无 P0/P1 严重问题的标准                       | 未实施                         |

## 6. Pont：已完成 P1 评估，接入实现仍未完成

Pont 用接口描述生成调用代码。[ADR-0002](../decisions/ADR-0002-distribution-boundary.md) 明确本 V1 不直接携带旧 PontCore、旧生成模板或 pont-config；这个运行时边界不排除后续加入独立开发工具链。

用户已确认 Pont 优先进入 P1，并与 Orval 比较；这表示先评估 Pont，不等于最终生成器已选定。当前完成：同一合成 P0 spec 的 Pont/Orval 生成与 oasdiff 差异试跑；同一份完整脱敏旧授权 OpenAPI 3.0.3 样本的 Pont HTTP pull/default template 生成（54 operations）与 Orval 单文件生成；AE generated-client runtime adapter。详细数量、观察和限制见[架构评审](./zy-api-migration-architecture-review.md)。

目前没有完成 Pont custom template 到 adapter 的联调，也没有 pull → validate → snapshot → diff/review → generate 的产品工作流。因此直接 HTTP、useApi、SSE/WS 可以独立使用；基础宿主接通和工具单独生成都不代表 Pont 生成业务链已经打通。下一阶段需确定并实现：

1. 使用的 Pont 工具版本、多数据源及接口描述格式。
2. 配置和生成目录、生成文件与手写代码的保护边界。
3. 新模板如何调用 http/useApi，如何映射返回值、错误、参数和分页。
4. 模板是否由包发布，模板路径与 types/exports 在真实 tarball 中能否使用。
5. 友好变更提示与兼容级别；真实生成 → 类型/构建 → 配套宿主调用 → 测试后端返回的完整链路，并验证重复生成和升级。

不能直接复制旧模板便宣称兼容新运行时。Node 24、pnpm 11、新版 CLI/Quasar、SSR 和其他工具链升级同样不自动纳入 V2，需独立兼容验证。

## 7. 接下来需要准备什么

近期先收口当前未提交迁移改动，修复 `check:commits` 的提交范围读取失败并重跑托管 CI；随后完成 Pont custom template 与 pull/diff/generate 纵切。V2 认证/业务回迁仍需准备登录/刷新/登出/401 契约、测试账号/角色、真实分页/加密/下载接口、关键流程数据和 SSO 目标。无需为已完成的本机 Linux 验收另买测试机。

失效条件：范围决定、公开 API、工具链、候选包或发布状态变化时同步更新本页和 [当前任务](../tasks/current.md)。
