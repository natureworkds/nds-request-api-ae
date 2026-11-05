> **历史快照：2026-11-03 归档 v2.28。** 以下保留当时全文与修订记录，只修正迁移后的相对链接；其中旧 API/状态/章节说明不再作为实施依据。当前唯一入口为[实施架构方案 v3.0](../development/request-api-ae-target-architecture-proposal.md)。归档版本 v1.0，仅存证，不另行修订旧决定。

# request-api-ae 目标架构方案（架构基线 · 唯一入口）

- 文档版本：v2.28（已确认目标与待明确细节分开）
- 日期：2026-11-03
- 状态：**本文件是本项目架构设计的基线，也是全部设计文档的唯一入口。** Q1–Q13、U14-1–U14-4 已确认；U15-1–U15-3 已按用户确认形成 C33–C35，当前已列 A/U 待补为 0。本文不代表新实现/验收已完成，当前状态见 §0.5、§14。
- 目的：将本轮关于宿主接入减负、API 生成、origin/认证、错误、流式协议、批量请求和无接口元数据的共识整理为下一阶段架构基线。

## 0. 文档地图（从这里进入全部设计文档）

### 0.1 设计文档与宿主手册

**按下表按需阅读，精确机器契约是对应文档的附件。** 历史研讨在 [`docs/archive/`](README.md)（结论已回填，不再维护）。

| 文档 | 角色 | 什么时候读 | 版本 |
| --- | --- | --- | --- |
| **本文（提案）** | **架构基线 + 唯一入口**：目标、边界、决策、验收 | 先读这个 | v2.28 |
| [公共 API 面契约](../development/request-api-ae-api-surface-contract.md) | **宿主可见细节**：格式/manifest、实例/平台、类型/完整响应、加载、认证恢复、幂等与 CLI | 动手实现时；**与本文冲突以契约为准** | v2.21 |
| [配置 schema v1](../development/request-api-ae-config-schema-v1.md) | **`nds-api.config.json` 怎么配**：source、formatting、可选投影及校验 | 写配置时 | 文档 v0.21 |
| [spec 管线](../development/request-api-ae-spec-pipeline.md) | **A2 + A3**：规范化、最终格式出口、输出/manifest 可恢复事务与只读基线生成 | 实现 pull/apply/diff/generate 时 | 文档 v0.20 |
| [决策与验收台账](../development/request-api-ae-open-decisions.md) | **Q1–Q13/U14 均已定**；A 文档待补为 0，U15 三项均已定，当前 A/U 为 0；E1–E22 待本地实测 | 查看剩余补充、实现及验收工作 | v0.24 起随状态滚动 |
| [自定义定义契约及附件](../development/request-api-ae-custom-definition-contract.md) | **U14-4**：简洁 JSON、schema、转换、子集与诊断 | 自愿补定义或实现输入适配时 | v1.0 |
| [宿主接入指南](../development/host-usage-guide.md) | **使用者视角**操作手册 | 接入新架构目标时；旧候选使用说明另看 ae/README | v1.25 |

**不另设 `README` 索引**：多一个"目录页"就会出现两个入口、两处要同步的链接表。**入口只有本文。**

**工程配套文档**（说明现有工程设施，不作为新请求 API 的实现依据）：[目录与功能编码要求](../development/directory-guide.md)（后续实际生成目录按对应宿主治理规则登记）、[分发验收与发布手册](../development/distribution-and-release.md)、[工程治理规范](../development/agent-governance.md)（本文修订记录按其 AR-09 格式）。

### 0.2 阅读路径（按你要做的事选）

| 你要做的事 | 读这些 |
| --- | --- |
| 判断方案对不对、要不要开工 | 本文 §1（结论）→ §2（诉求）→ §14（已定结论、未明确细节与实施边界） |
| **动手写 `nds-api.config.json`** | [配置 schema v1](../development/request-api-ae-config-schema-v1.md) |
| 开始写代码 | 本文 → [契约](../development/request-api-ae-api-surface-contract.md) → [待决策清单](../development/request-api-ae-open-decisions.md)（看实现依赖、待明确项和本地验收） |
| 实现 `pull` / `apply` / `diff` | [spec 管线](../development/request-api-ae-spec-pipeline.md) |
| 想知道"为什么这么定" | [归档的评审](request-api-ae-target-architecture-review.md)与[决策论证](request-api-ae-operation-policy.md) |
| 接入宿主、跑通第一个接口 | [宿主接入指南](../development/host-usage-guide.md)；全部是待新实现验证的目标步骤 |

### 0.3 能力索引：每项要求去哪里实现和验收

这里的 ✅ 只表示设计已成文；代码、宿主和平台是否通过，必须查看 E/AC 的实际证据。

| 内容 | 来源 | 状态 |
| --- | --- | --- |
| CLI 默认路径 `pull → apply`、七命令集、`apply` 唯一推进基线 | Q1 | ✅ 已进 §3.1 / §10 / §12 / 阶段 A / 阶段 B / 阶段 C / §14 |
| `operationPolicy` 进 schema v1（键 `METHOD path`，值 `auth`/`responseType`/`reason`） | Q2 | ✅ 字段 → 配置参考 §3.8；优先级链 + 生成期固化 → 契约 §0.4；论证归档 |
| `nds-api.config.json` schema v1 草案（source 字段、formatting + RuoYi/Petstore 实例） | A1 | ✅ 独立成文（[配置 schema v1](../development/request-api-ae-config-schema-v1.md)），**不再并入 §3.1**——细节量超出提案粒度，提案只留约束 |
| spec 规范化（媒体类型归一、`response.unwrap`、白/黑名单） | A2 | ✅ 独立成文：[spec 管线 §1](../development/request-api-ae-spec-pipeline.md) |
| 变化治理（状态模型、基线入库、canonicalize、L1–L4 diff） | A3 | ✅ 独立成文：[spec 管线 §2](../development/request-api-ae-spec-pipeline.md) |
| 错误继承树（`kind` 枚举 8 类、脱敏规则、重试归属） | A5 | ✅ 已进 §7（7.1–7.6） |
| 保留/重写/忽略清单（三档 + 判据 + 三处必须增补） | A7 | ✅ 已进 §1 边界说明 + §12.1 |
| SSE/WS 契约（fetch 流、ticket、`Last-Event-ID`、`.stream()`） | A9 | ✅ 已进 §8（8.1–8.5） |
| 批处理与队列（两个并发、取小规则、重试不占槽位、幂等键归属） | A10 | ✅ 已进 §9（9.1–9.4）+ §11.1 |
| 受控认证刷新与安全重放 | Q3 | ✅ 已进 §6.3 + 契约 §0.8；C18 已记录，E8 实测待执行 |
| 幂等操作上下文与服务端协议 | Q4 | ✅ 已进 §11.1 + 契约 §0.9；C19 已记录，E9 实测待执行 |
| 静态/source 入口与显式 lazy 预留 | Q5 | ✅ 已进 §4.1 + 契约 §7.2；C20 已记录，lazy 首期排期待 E10 生产构建证据 |
| 准确返回类型与统一完整响应 | Q6 | ✅ 已进 §7.1/§7.6 + 契约 §0.10；C11 已修订，C21/AC-16–AC-20/E11 已记录，实测待执行 |
| 多实例工厂、资源归属与销毁 | Q7 | ✅ 已进 §4.1/§5.2/§8.5 + 契约 §0.11；C22/AC-21–AC-25/E12 已记录，实测待执行 |
| 浏览器、SSR 客户端与同页多应用范围 | Q8 | ✅ 方案 B 已进 §8.5/§8.6 + 契约 §0.12；C23/AC-26–AC-30/E13 已记录，目标已定、实测待执行 |
| 格式化与生成差异分类 | Q9 | ✅ 方案 C 已进 §3.1.1 + 契约 §7.3；C24/AC-31–AC-36/E14 已登记，目标已定、实现待执行 |
| 生成产物清单与 manifest v1 | A4 | ✅ 已补契约 §7.4，完整字段/来源/所有权与部分生成；spec 管线定义输出事务，E14 待执行，不是实现完成 |
| 候选建议目录 | Q11 | ✅ 沿用 .nds-api/suggested/sourceId 既有约定，别名候选不入 Git/不自动生效；细则契约 §9.3，非新增路径选择 |
| 一次性规范检查，不做周期监控 | Q12 | ✅ 已进 §3.1 与契约 §0.2，登记 C28；不提供 --watch，不改变采用流程，实现/本地验证待执行 |
| 宿主可选响应策略与原始响应 | Q13 | ✅ 已进 §7.1/§7.2 与契约 §0.13；C27/AC-37–AC-44/E15 已记录，业务分类/解包独立，默认不猜业务码，实测待执行 |
| 多 servers 检测与条件提示 | U14-1 | ✅ 目标已定：契约 §0.4.2、管线 §1.9；C29/AC-45–AC-52/E16 已登记，诊断不路由，实现未验收 |
| 方向性变化规则、客户端影响与报告 v1 | U14-2 | ✅ 目标已定：管线 §2.7–§2.11 及其 schema/样本；C30/AC-53–AC-60/E17 已登记，引擎版本/分发和实现待验证 |
| 自定义接口定义输入 | U14-4 | ✅ 文档完成：自定义契约/schema/正反例集中维护，转换 OAS3.1 复用主线；C32/AC-71–AC-80/E19 待实现/本地验收 |
| 命名变更与只读生成 | U15-1 | ✅ 目标已定：公共契约 §5/管线 §2.13/命名样本，C33/AC-81–AC-90/E20；实际实现与本地验收待执行 |
| 默认完整响应与可选高级投影 | U15-2 | ✅ 目标已定：配置 §3.9/schema/样本、管线 §1.3.1、公共契约 §0.10.7；C34/AC-91–AC-100/E21；普通宿主不配 unwrap，实际生成/runtime/templ 待验 |
| CLI 读取、source 选择及批次 | U15-3 | ✅ 目标已定：公共契约 §15.9/管线 §2.14/配置 §10、CL01–CL40，C35/AC-101–AC-112/E22；模板 init/pull 建议与整批恢复待新实现验证 |
| 公共 API 面符号清单 | A6/U14-3 | ✅ 文档完成：契约 §15 及八份声明附件冻结符号、认证/boot 与范围；C31/AC-61–AC-70/E18 已登记，实际导出/运行时待验收 |
| 原 zy-api → 新形态映射表 | A8 | ⛔ Q10 已撤销：仅作产品参考，不再编写迁移内容 |
| §14 四项历史问题归并与依据链接 | A11 | ✅ 文档回填完成：§14.1 逐项结论，§14.2 保留 U14 回填结果，§14.4 另列 U15 新发现，不代替实现验收 |

### 0.4 唯一语义来源与文档维护规则

按用户最新确认的决定维护；下表指定每类细节的唯一维护位置。其他文档只概述或引用。若两处互相矛盾，必须定位确认依据后同步修正，不能仅凭文档版本较新就扩张产品承诺；未能据既有决定消解的内容登记 §14.4。

| 内容 | 唯一维护位置 | 其他文档承担什么 |
| --- | --- | --- |
| 产品定位、范围、职责与实施依赖 | 本文 §1–§14 | README 只给新旧入口，宿主指南给操作 |
| 公共函数、运行时类型、认证/恢复/幂等/平台/生命周期 | 公共 API 契约 §0、§15 与八份声明附件 | 本文概述边界，不手写第二套签名 |
| 根 JSON 字段、默认值与配置校验 | 配置参考 | 公共契约和宿主指南给最小示例 |
| 规范化、变化规则、报告、输入快照及恢复事务 | spec 管线与报告 schema/样本 | 不把报告或 manifest 变成运行期注册表 |
| CLI 参数、范围与状态/退出 | 公共 API 契约 §15.9 | 管线 §2.14 实现批次/恢复，配置 §10 只维护建议来源，指南提供操作 |
| 自定义 JSON 结构/语义、转换、子集和输入诊断 | 自定义定义契约与四份 JSON 附件 | 配置仅定义来源位置/格式，管线定义接入位置 |
| 宿主操作路径 | 宿主指南 | 使用已定 API，不从旧候选复制用法 |
| 已确认编号、待明确问题与本地验收状态 | 台账；问题定义集中本文 §14.4 | current.md 只记录按时间发生的事实 |
| 旧设计、Pont 对比和历史验收 | archive、带日期的 verification | 不作为新实现兼容/迁移/回退依据 |

AR-03 抽象评估：Q7/Q8/Q9、认证与 U14 已多次跨文档联动，共同不变量是“单一语义来源、设计/实现/验收分开”。本次收敛重复回填说明和历史调研，保留领域契约、宿主步骤与状态三种必要视角，不建立新的总览入口。所有实质修改记录各自版本/日期，历史修订与旧验收证据保留。

### 0.5 当前状态与剩余工作

| 类别 | 当前结论 | 下一步 |
| --- | --- | --- |
| 已确认产品决策 | Q1–Q13、C1–C35；zy-api 仅参考，A8 迁移撤销 | 不重新征求相同确认，不以旧实现改变要求 |
| 已补齐设计 | A 文档待补为 0；U14-1–U14-4 均已形成目标契约 | 按 §13 的依赖顺序进入后续实施 |
| 当前已列待明确项 | A/U 均为 0；U15 三项已分别形成 C33–C35 | §14.4 留确认记录；实现中新问题另行登记，不冒称所有细节或产品已通过 |
| 尚未开始的交付 | 新运行时、生成链、安装/boot、协议服务与 templ 联调 | E1–E22/AC-1–AC-112 必须由新实现完成 |
| 实验选择 | Orval/转换器/比较引擎具体版本、跨平台分发/资源预算；lazy 首期由 E10 决定 | 做本地实验后记录结果，不冒充已支持 |
| 本轮工作 | 只整理文档、契约引用、历史入口和任务状态 | 不创建实现分支、不启动代码重写、不提交推送 |

“文档待补为 0”表示原 A 清单成文；U14/U15 当前已列细节也均已形成目标，A/U 为 0 与 E/AC 未通过分开计数。规范治理只面向开发环境，不新增 CI、watch、后台轮询或自动采用。

### 0.6 术语消歧（读文档前先看这张表）

这套文档里有几个词**一词多义**，混着读必然出错。凡本文出现下列词，含义固定如下：

| 词 | 在本项目中指 | **不指** | 出现位置 |
| --- | --- | --- | --- |
| **schema**（无修饰） | 见下方三义表，**看上下文** | — | 全文 |
| **`schema v1`** | `nds-api.config.json` 这份**配置文件的结构定义**（JSON Schema），即"哪些字段、什么类型、哪些必填、什么默认值"。v1 是它的第一版冻结版本，对应配置里的 `"version": 1` | ❌ 不是 OpenAPI 的接口数据结构 | §0.3 / 待决策清单 A1 |
| **接口 schema / 响应 schema / 2xx schema** | 后端 OpenAPI 里 `components.schemas` 与各 `responses.*.content.*.schema`，即**接口的数据结构**，来自服务端规范或宿主自定义定义 | ❌ 不是我们的配置结构 | §3.1 / §7 / spec 管线 §1 |
| **JSON Schema** | 描述 JSON 结构的**语言/规范**（`type`/`properties`/`required`/`additionalProperties`…）。"schema v1 的 `$defs`"指用它写的定义片段 | ❌ 不是某一份具体文件 | 配置参考 §3.8 |
| **自定义定义 v1** | ndsApi:1 的简洁输入；经校验转换 OAS3.1，精确语法见自定义契约 | ❌ 不等于根配置 version=1，也不是运行时代码 | U14-4 |
| **`source` / 数据源** | 构建期配置里的一条 `sources[]`：一份原生或自定义接口定义 + 一个逻辑 origin + 一个输出目录 | ❌ 不是 OpenAPI 里的 `servers` | §3.1 |
| **`origin` / 逻辑 origin** | **逻辑标签**（如 `ruoyi`），构建期绑定在 `sources[].origin`，运行期由 `initNdsRequest` 映射到真实 `baseURL` | ❌ 不是 URL，不是 `servers[].url`，不是 CORS 的 Origin 头 | §4.2 / §6 |
| **`group` / 分组** | 命名空间第二层 `api.<source>.<group>.<operation>`，来源是 `operation.tags[0]` → 别名 → path 首段 → `default` | ❌ 不是 OpenAPI 的 `x-tagGroups` | §1 / 契约 §2 |
| **基线 / baseline** | 上次 `apply` 采用并入库的规范快照（`.nds-api/baseline/`），是 `diff` 的比较基准 | ❌ 不是 Git 的 baseline，不是"最新一次 pull" | §3.1 |
| **候选 / candidate** | `pull` 拉下来但**尚未采用**的规范（`.nds-api/candidates/`），随时可 `discard` | ❌ 不是"待发布的版本" | §3.1 |
| **锁定名 / names.json** | 工具生成的全量命名事实（每个 operation 最终叫什么），人只读 | ❌ 不是宿主手写的别名（那是 `operationAliases`，少量可选覆盖） | 契约 §9.1 |

**最容易混的一处**：根配置 version=1、自定义定义 ndsApi=1、报告 reportVersion=1 和文档修订号分别管理。配置结构的破坏性变动按配置 §8 升版；尚未发行的目标草案补齐字段，不代表旧 CLI 已能读取。模型 schema 描述接口数据，不因文档版本递增自动改变；宿主手写配置由宿主维护，AE 不静默迁移。

## 修订记录

| 版本 | 日期 | 修订内容 |
| --- | --- | --- |
| v1.0 | 2026-10-21 | 汇总本轮已确认的产品诉求与建议架构，区分现状、目标和待验证项，补充流程图及分阶段规划。 |
| v1.1 | 2026-10-22 | 澄清“无 AE 定义”和“完全没有接口规范”的区别；补充当前 ky/fetch 传输关系及原生 Fetch 方案建议。 |
| v1.2 | 2026-10-22 | 补充同一 origin 内登录接口的 operation 级匿名认证和 token 获取流程。 |
| v1.3 | 2026-10-22 | 明确公开 operation 的规范标注不等于宿主逐次调用配置；增加规范不可修改时的 operationId 覆盖方向。 |
| v1.4 | 2026-10-22 | 根据用户意见调整 HTTP transport 方向：保留 Ky 作为 AE 内部传输依赖，由 AE 负责稳定的 SDK 策略契约；明确不追求完整复制 Ky API。 |
| v1.5 | 2026-10-22 | 澄清已有 OpenAPI/Swagger 时优先可纳入 AE `nds-api` source 工作流；宿主独立维护 Orval 仅是选择绕开 AE 流程时的可选路径。 |
| v1.6 | 2026-10-22 | 冻结 `nds-api` 为宿主主入口、Orval 为 AE 内部 API 生成支撑工具、Ky 为 HTTP 底层依赖；修正遗留 Fetch/独立 Orval 决策，并补充变更门禁及 source/origin、安全方案边界。 |
| v1.7 | 2026-10-22 | 按用户确认将目标改为从头重做 AE；旧代码可完全忽略，不作为需求来源、迁移/兼容目标或失败回退。仅保留已确认的产品诉求与架构决策。 |
| v1.8 | 2026-10-22 | 将变化治理限定为开发环境：支持发现远端变化和提示；拉取到候选版本后生成变化报告；是否采用并覆盖由使用者决定。固定宿主生成 API 目录为 `src/api/<sourceId>/` 并纳入 Git 管理。 |
| v1.9 | 2026-10-22 | 明确生成 `sourceId` 绑定逻辑 `originTag`，运行时再从部署配置解析浏览器可访问的 `baseURL`；OpenAPI `servers` 不直接决定运行时请求目标。 |
| v2.0 | 2026-10-22 | 固定宿主根目录声明式 JSON 配置作为 source/tag/origin 的单一输入；`nds-api` 据此校验并生成/更新 AE 管理的 API 文件与运行时注册清单，宿主手工配置不被静默改写；实际环境 `baseURL` 仍由部署运行时配置提供。 |
| v2.1 | 2026-10-23 | 将认证目标固定为“宿主提供凭据、AE 按 OpenAPI security scheme 注入”的分层契约；补充 security requirement 解析、浏览器限制、未支持 scheme 的失败行为和阶段验收要求。 |
| v2.2（部分） | 2026-10-24 | ① §3.1 变化治理默认路径改为 **`pull → apply`**：`apply` 是唯一"采用 + 推进基线"入口，`diff` 为独立命令（不作 `apply` 的 flag），`generate` 只读基线、永不读候选，`discard` 为反向操作；② §10/§12 相应表述同步；③ 阶段 A 冻结项补命令集（七条命令），阶段 B 验证补 `tsc --noEmit` 失败不推进基线；④ §14 已固定项补 CLI 默认路径；⑤ §6.1 认证的"规范改不动"逃生口定为 **`operationPolicy` 进 schema v1**（键 `"<METHOD> <path>"`，值 `auth`/`responseType`/`reason`），详见[《`operationPolicy` 设计阐述》](request-api-ae-operation-policy.md)；⑥ **新增 §0 文档地图，本文正式成为全部设计文档的唯一入口**：§0.1 本文与七份配套文档的分工表 + 六份背景参考文档、§0.2 按角色的阅读路径、§0.3 回填状态表（哪些已进正文、哪些还在外部）、§0.4 "结论进正文、论证留外部"的纪律、§0.5 按依赖排序的回填计划（B1 可立即做 / B2 待 Q1–Q3 / B3 待 Q5–Q9 / B4 待 Q10）、§0.6 术语消歧表（`schema` 三义、`schema v1`、`origin`、`group`、基线/候选/锁定名）；头部状态由"确认稿"改为"架构基线 · 唯一入口"；其余六份文档头部统一加"所属体系：入口是本文"的返回指引。⑦ **A1 草案完成**：[配置 schema v1 详解](../development/request-api-ae-config-schema-v1.md)，10 个字段逐项说明 + RuoYi/Petstore 两个完整实例 + 13 条校验清单；纠正一处依赖判断——**A1 不受 Q3/Q4 阻塞**（构建期配置不含运行期认证细节），故从 B3 前移到 B2。其余 v2.2 内容（A1/A4/A6/A8/A11）待 Q 落定后补。 |
| v2.3 | 2026-10-24 | **B1 批次回填完成：四项与 Q 无关的草案全部并入正文**，本文从"索引页"变为真正的基线。① **A5 → §7 重写**：新增 7.1 默认返回业务数据 / 7.2 一个基类 + 八个 `kind` / 7.3 用 `kind` 判定不用 `instanceof`（跨 realm 会失效）/ 7.4 错误上下文与四条脱敏硬规则 / 7.5 重试归属表 / 7.6 完整响应模式（当时仅在 http 提供，已由 v2.12/Q6 修订）；② **A9 → §8 重写**：新增 8.1 分工 / 8.2 SSE 契约（不用 `EventSource` 的唯一原因是不能设 `Authorization`、`Last-Event-ID` 由 AE 维护、退避 `1s/2s/4s/8s/16s/30s`、**不保证不丢事件**必须写进文档）/ 8.3 WS ticket 五步流程 + "只重试一次" / 8.4 `.stream()` 而非普通函数 / 8.5 生命周期与 SSR；③ **A7 → §1 + §12.1**：§1 收敛"旧代码可完全忽略"这句过宽表述（忽略的是 `ae/src/**` 的 API 实现，不是整个仓库），§12.1 当时列出三处增补，其中 `quality.yml` API 门禁已由 v2.5 明确撤销；④ **A10 → §9 + §11.1**：§9 拆为 9.1 两个并发是两回事 / 9.2 取小规则（`min(helper, origin)`，helper 只能收紧不能放宽，含"设了 10 还是 4"的解释义务）/ 9.3 重试重新排队不占槽位 / 9.4 取消与结果形态；§11.1 新增幂等键归属表（谁生成、怎么传、重试沿用同 key、key 属于请求不属于槽位、后端责任）；⑤ §0.3 状态表四项由 ⏳ 改 ✅，§0.5 回填计划 B1 四行标记完成。 |
| v2.4 | 2026-10-24 | **文档收敛：架构文档从 11 份压到 6 份**，本文仍是唯一入口。① 新增 [`docs/archive/`](README.md)：评审（874 行）、`operationPolicy` 论证（430 行）、六项草案增补稿（582 行）、zy-api 调研、v1/v2 状态、handoff 六份移入，加"已归档、不再维护"横幅与去向表——**信息零丢失，只是退出必读范围**；② **`operationPolicy` 的契约级内容正式并入契约 §0.4**（七层优先级链、`auth:'none'` 的表面矛盾、生成期固化），字段定义留在配置参考 §3.8；③ **A2/A3 抽出为独立文档** [`spec 管线`](../development/request-api-ae-spec-pipeline.md)（269 行），不再"待并入 §3.1"——细节量超出基线粒度，硬塞会让基线变成手册；④ §0.1 文档地图改为"五份活跃文档 + 三份治理文档 + 归档区"，§0.2 阅读路径同步，§0.5 由"回填计划"改为"剩余工作"（B1/B2 已清空，只剩 Q 阻塞项）；⑤ 待决策清单从 222 行压到 202 行：Q1/Q2 的论证压成结论 + 一句理由，A 类已完成项一行带过；⑥ 顺手修掉 `.gitignore` 整目录忽略 `.nds-api/` 的 bug（会让基线丢失、`diff` 失效），`host-usage-guide` 同步。 |
| v2.5 | 2026-10-25 | 按用户确认将 `nds-api` 变化发现、报告、采用与生成流程限定为开发者本地工作流。删除 §12.1 的 `.github/workflows/quality.yml` API 检查门禁；生成目录纳入本地 TypeScript 检查范围，不增加 CI 自动检查、批准或门禁。同步配置 schema、API 契约、spec 管线与待决策清单中的相关表述。 |
| v2.6 | 2026-10-25 | 明确首期规范输入支持 Swagger 2.0、OpenAPI 3.0.x 和既有的 OpenAPI 3.1.x；Swagger 2.0 必须先转换为规范化管线使用的 OpenAPI 3.0 形态，转换错误需给出可定位的提示。同步配置说明、spec 管线和宿主指南。 |
| v2.7 | 2026-10-25 | 将 `apply` 的“原子替换”更正为可恢复事务：记录提交阶段与前后 hash，保留旧输出/baseline 备份，命令启动时自动恢复；状态不明时停止写入并保留现场。同步 spec 管线、API 契约和宿主指南。 |
| v2.8 | 2026-10-25 | 重写 WebSocket 认证契约：定义 ticket endpoint 及 `AUTH_EXPIRED`/`AUTH_INVALID`/`FORBIDDEN` 机器码，区分握手期不可判定错误和连接建立后的 4401/4403，明确重试上限、脱敏和宿主错误提示。 |
| v2.9 | 2026-10-25 | 采纳 Q3 受控认证恢复：新增 §6.3，上下文隔离、会话/凭据版本、安全重放及失败处理以契约 §0.8 为唯一细则；同步重试表、SSE/WS、C18/E8 及宿主手册，明确语义已定但尚未实现。 |
| v2.10 | 2026-10-25 | 采纳 Q4：默认不注入、业务确定操作边界、AE 可选 helper，细则集中契约 §0.9；明确服务端并发原子防重、内容冲突、保存结果、故障恢复及过期协议，登记 C19/E9 并同步宿主示例。 |
| v2.11 | 2026-10-25 | 采纳 Q5 默认静态/source 独立入口与无 Proxy 的显式 lazy 预留，细则集中契约 §7.2；E10 用实际生产构建决定首期 lazy，撤销 100 KB 推断；同步依赖/元数据边界、剩余决策及修正 SSE stream 误挂 Q5 的表述。 |
| v2.12 | 2026-10-25 | 按 Q6 撤销“完整响应只在 http”限制，统一默认 TData 与可选 HttpResult（body/data/status/headers/url）；保留原始响应/投影双视图，字段类型提示列 AC-16–AC-20/E11 硬验收，同步 C11/C21 及相关文档。 |
| v2.13 | 2026-10-25 | 按 Q7 正式提供 createGeneratedApi(instance)，默认单实例多 origin；明确执行上下文贯穿/禁止回退、实例资源与销毁/重建、Q5/Q6 兼容，登记 C22/AC-21–AC-25/E12，共享工厂产物纳入项目锁/恢复；Q8 平台范围仍待定，A6 可汇总。 |
| v2.14 | 2026-10-25 | 按 Q8 方案 B 固定现代浏览器目标、SSR 宿主仅客户端接入和显式工厂的同页多应用；明确借用/专属实例所有权，排除首期服务端 SSR 请求与特定框架完整适配，登记 C23/AC-26–AC-30/E13，剩余 Q9–Q13。平台细则集中于契约 §0.12，其余文档分别保留范围摘要、接入步骤和本地验收职责。 |
| v2.15 | 2026-10-25 | Q9 采纳宿主优先/AE 固定 Oxfmt 兜底、最终路径预览格式化、LF/稳定头及保守差异；A4 清单/manifest v1 已进契约 §7.4，generate/preview 不改基线，受管产物同事务；同步 formatting 可选字段及 C24/AC-31–AC-36/E14，剩余 Q10–Q13，不增加 CI。 |
| v2.16 | 2026-10-25 | Q10 明确 zy-api 仅作产品参考、不考虑迁移，撤销 A8 映射表/指南/codemod/旧调用兼容与迁移验收，登记 C25；更新文档地图、边界及剩余工作为 Q11–Q13、A6/A11，不修改新架构既定生成与运行时能力。 |
| v2.17 | 2026-10-25 | Q11 按用户纠正关闭重复决策，候选建议统一沿用 .nds-api/suggested/sourceId；同步契约 §9.3、入库/生效边界及修订地图，登记 C26，剩余 Q12–Q13；A6/A11 和既有验收继续待执行。 |
| v2.18 | 2026-10-26 | Q13 按原始响应优先/宿主可选策略定案，统一运行期配置及局部替换/关闭，分类与解包独立且保持准确类型；修正 HTTP 优先级及原始错误体/日志边界，登记 C27/AC-37–AC-44/E15，仅 Q12 待决策，无 CI；实现未验收。 |
| v2.19 | 2026-10-26 | Q12 采纳首期不做周期检查，保留手动一次性 check；清理可选周期检查/频率待定及待确认表述，同步契约 §0.2、宿主入口和 C28。Q1–Q13 全部已定、待决策项归零，A6/A11、实现与本地验收仍未完成，不进入 CI。 |
| v2.20 | 2026-10-26 | 完成 A11：§14 四项历史问题按最新决策回填结论/契约链接，单列 U14-1–U14-4 未明确细节及归属；清理重复待确认、运行时注册表、过期 source 示例与 discard 图，A 待补文档仅 A6，既有 Q/C/E/AC 和实现验收状态不变。 |
| v2.21 | 2026-11-01 | U14-1 按已确认方案补齐：分层/集合诊断不改变路由，条件前缀提示和 Orval 隔离集中契约 §0.4.2/管线 §1.9；登记 C29/AC-45–AC-52/E16，未明确项剩 U14-2–U14-4，更新地图/状态与配置/宿主入口，仅文档设计完成，无 CI。 |
| v2.22 | 2026-11-02 | U14-2 用户确认：方向性规则/证据、独立生成影响、报告 v1/schema/样本及非敏感复现输入集中 spec 管线 §2.7–§2.11；登记 C30/AC-53–AC-60/E17，剩余 U14-3/U14-4，更新文档地图及状态，无 CI，未启动实现。 |
| v2.23 | 2026-11-02 | U14-3 用户确认：A6/契约 §15 与声明附件确定符号、认证/provider 双链及首期范围、自动客户端 boot 与 manual/所有权；同步地图和指南，清理旧待定/认证键/元数据计数，登记 C31/AC-61–AC-70/E18，A 待补为 0、U 仅余 U14-4，无 CI，未启动实现。 |
| v2.24 | 2026-11-02 | 用户确认 U14-4：自定义 JSON v1/schema/转换与子集/诊断/样本独立为唯一契约；新增 spec.format，复用 OAS3.1/Orval/采用与类型主线；同步地图/宿主指南，登记 C32/AC-71–AC-80/E19，A/U 待补为 0，未开始实现，无 CI。 |
| v2.25 | 2026-11-02 | 完整梳理重构文档：统一阅读入口/语义归属/状态和端到端图，修正两层示例、数据默认值与实施阶段混用；历史调研移归档，补齐 E1–E19 依赖规划；发现 U15 三项口径缺口单列，未新增已确认决策或开始实现，无 CI。 |
| v2.26 | 2026-11-02 | 用户确认 U15-1：显式 alias/命名锁/接受参数与 generate/preview 分工、纯命名候选和双视角报告集中契约 §5/管线 §2.13；同步地图/宿主步骤和状态，登记 C33/AC-81–AC-90/E20，U 仅余 U15-2/U15-3，未实现，无 CI。 |
| v2.27 | 2026-11-03 | 用户确认 U15-2/C34：默认完整响应体及自动类型为主路径，可选高级 unwrap 的精确语法/同源编译/诊断与机器附件已补；登记 AC-91–AC-100/E21，同步文档地图/宿主与状态，仅 U15-3 未明确，无 CI，未实现。 |
| v2.28 | 2026-11-03 | 用户确认 U15-3/C35：CLI 读取/选择默认与状态、模板 init/pull 建议、单 source JSON/退出与批次恢复由唯一契约维护；新增 CL01–CL40/AC-101–AC-112/E22，地图/宿主/状态同步，当前 A/U 为 0，未实现，无 CI。 |

## 1. 先看结论

`nds-request-api-ae` 的首要价值应是**减少宿主接入业务接口的工作量**。面向普通宿主，目标体验是：宿主配置 API 服务和认证，AE 读取 OpenAPI/Swagger 或可选的自定义定义，生成按分组组织的类型化 API；AE 在宿主启动时创建并管理请求运行时，业务代码直接调用生成函数。

```ts
// 目标调用：source=orders、group=order、operation=getOrder；尚待新实现验收。
const order = await api.orders.order.getOrder('123');
```

宿主不应为每个 operation 手写 URL、method、path/query/body 参数搬运和重复的认证处理。直接 HTTP 仍作为无元数据、特殊协议和低层控制场景的自由入口。

Q10 范围已定：zy-api 仅作产品功能、调用便利性和开发体验的参考；不提供旧项目迁移映射、迁移指南、codemod、旧调用兼容层或迁移验收。A8 撤销，不作为阶段交付条件；新架构自身的稳定名字、变化报告和类型能力继续按当前契约实现，范围唯一细则见[公共 API 契约 §1.1](../development/request-api-ae-api-surface-contract.md)。

**"旧代码可完全忽略"要说准边界**（v1.7 的措辞过宽，此处收敛）：忽略的是 `ae/src/**` 里的 **API 实现**——它不作为需求来源、兼容目标或失败回退。仓库里还有一批与接口生成无关的基础设施（发布流水线、提交治理、Quasar patch、diff 夹具）必须保留，丢掉等于自毁发布能力。三档划分与判据见 §12.1。

### 1.1 从定义到业务调用的整体架构

```mermaid
flowchart TD
  subgraph DEV[开发者本地：发现、比较与采用]
    A[nds-api.config.json：source/逻辑 origin/生成策略] --> C[AE nds-api CLI]
    B[Swagger2 / OAS3.0、3.1 / 自定义 JSON v1] --> C
    C --> D[校验、转换、规范化、候选/报告/预演]
    D --> E[开发者执行 apply 采用]
    E --> F[Orval 模型与函数 + AE 门面/实例适配]
    F --> G[src/api/sourceId/ + 受管共用文件，入 Git]
  end
  subgraph RUN[浏览器客户端：按已生成定义执行]
    H[src/nds-request.config.ts 或 js] --> I[AE boot await 初始化；默认一个实例、多 origin]
    G --> J[api.source.group.operation：只传业务参数]
    I --> K[所选实例：认证、队列、取消、响应与错误]
    J --> K
    L[无定义时的 http 自由请求] --> K
    K --> M[HTTP：Ky]
    K --> N[SSE：Fetch 流；WS：原生 WebSocket/ticket]
  end
```

生成来源和运行时环境独立。宿主拥有地址/代理、凭据来源与业务策略；AE 拥有生成工具链及通用执行机制；服务端落实认证、ticket/恢复和幂等契约。Orval、manifest、原规范和 CLI 不进入浏览器执行链。高级场景通过 createGeneratedApi(instance) 绑定实例，不切换全局“当前实例”。

## 2. 用户诉求与本稿方案

| 用户诉求 | 本稿方案 |
| --- | --- |
| AE 最大价值是减少宿主接口接入工作 | AE 提供从规范读取、变化提示到类型化 API 生成及运行时调用的完整主路径。普通业务模块调用生成函数。 |
| 一个宿主配置多个 origin，可共享认证，也可在 origin 覆盖或关闭 | 一个宿主通常使用一个运行时实例和多个逻辑 origin。生成 `sourceId` 绑定逻辑 origin；每个环境在运行时分别解析该 origin 的真实 `baseURL`。认证可从统一 provider 继承；敏感或匿名服务可按 origin 覆盖/关闭。默认 token 不应无意发送到未授权 origin。 |
| 支持 OpenAPI/Swagger 和符合定义规范的宿主自定义定义 | 首期接受 Swagger 2.0、OpenAPI 3.0.x 和 OpenAPI 3.1.x。Swagger 2.0 在进入统一接口中间表示及后续规范化/生成前转换为 OpenAPI 3.0 形态；AE 自定义定义是可选补充，精确 JSON v1/转换/子集见[自定义契约](../development/request-api-ae-custom-definition-contract.md)，目标已定、实现未验收。 |
| 选择新架构的生成工具 | `nds-api` 是宿主唯一主入口；Orval 是 AE 内部的 OpenAPI API 生成支撑工具，由 AE 管理调用和适配。宿主配置 source；AE 固定输出到宿主 `src/api/<sourceId>/`，不要求宿主配置第二套 Orval 参数。Pont 仅作为技术选型的历史背景，不进入新实现。 |
| 希望宿主只维护一份集中的接入配置 | 宿主根目录的 `nds-api.config.json` 是 source、tag、逻辑 origin 及绑定关系的声明式事实来源。AE 读取它，不要求宿主重复填写 Orval 配置或手动维护生成 API 注册表；AE 只创建/更新明确标记为 AE 管理的生成产物，不静默编辑宿主手写文件。 |
| SSE/WS 要有清晰宿主接入和通信规范 | 由 AE 统一生命周期、认证接入、错误观察和连接管理；分别约定 SSE 事件与 WS 消息协议，保留原始协议接入方式。 |
| 生成 API 能方便取得数据或异常信息 | 默认返回原始解码响应体，显式 unwrap 后返回对应投影；可选完整响应同时保留 body/data/HTTP 元信息；失败以结构化错误 reject，不默认判业务码。 |
| 处理一次调用多个接口 | 区分客户端并发编排与服务端 batch operation。AE 可提供限并发、可取消、逐项结果 helper；不宣称客户端并发具备事务或减少网络往返。 |
| 没有 AE 接口定义时不强迫先补定义 | 有 OpenAPI/Swagger 时优先登记为 `nds-api` source 并走 AE 主路径；完全没有规范时，宿主可直接请求或自愿补定义。宿主只有明确绕开 AE 主路径时才自行运行 Orval。 |
| 防抖和重复提交 | UI 防抖/按钮状态由宿主决定；AE 提供可选的并发去重、取消、受控重试和幂等键接入。可靠防止写入副作用重复需要后端支持。 |

## 3. 产品边界：接口生成与运行时调用是两个阶段

### 3.1 开发/构建阶段

这个阶段读取接口定义、发现远端变化、提示使用者、生成变化报告，并在使用者明确采用后更新 TypeScript 文件。目标仅覆盖开发环境：不在浏览器运行时拉取 Swagger，也不设计 CI 自动采用或 CI 门禁流程。

```mermaid
flowchart LR
  HostConfig[宿主根目录 nds-api.config.json<br/>声明 source、筛选条件与 source→origin 绑定]
  Source[本地/远端 OpenAPI、Swagger<br/>或自定义 JSON v1]
  CLI[AE nds-api 开发工具]
  Check[检查远端版本或内容摘要]
  Notice[提示发现远端变化]
  Pull[拉取为候选版本]
  Validate[读取、校验、规范化]
  Diff[与已采用版本比较并生成报告]
  Decide{使用者决定是否采用}
  Generator[AE 内部 Orval 生成器适配层]
  Output[src/api/sourceId 下的分组 API 和类型<br/>纳入宿主 Git 管理]
  Binding[生成的 mutator 与 source/index/factory 绑定模块<br/>不另建运行时注册表]

  HostConfig --> CLI
  Source --> CLI
  CLI --> Check
  Check -->|有变化| Notice
  Notice -->|按提示拉取| Pull
  CLI -->|主动拉取| Pull
  Pull --> Validate --> Diff --> Decide
  Decide -->|采用并覆盖（apply）| Generator --> Output
  HostConfig -->|校验配置并确定绑定| Generator
  Generator --> Binding
  Decide -->|暂不采用| Candidate[保留候选版本和报告]
  Decide -->|丢弃候选（discard）| Discard[删除候选<br/>保留已采用基线与报告]
```

目标产品提供开发环境工作流：`check` 发现远端文档变化并提示；使用者可按提示拉取，也可主动执行 `pull`。拉取只保存候选版本，不改变已采用的基线或生成文件。`diff` 对比候选版本与已采用版本，报告新增、删除、修改及规则判断。

**默认路径是 `pull → apply` 两步**：`apply` 一次完成"打印摘要 → 生成 → 可恢复提交 → 推进基线"；显式执行 apply 就是采用意图，不因风险标签新增审批或二次确认门禁，是唯一推进基线的命令，也是唯一"采用"入口。`diff` 保留为独立命令而非 `apply` 的一个 flag——它是变化治理的主入口，摘要里出现 `BREAKING` 或需要逐字段核对时用它（`--code` 可追加生成物预演）。`generate` 保留为"按**已采用基线**重生成"（改了别名、升级了生成器时用），**永不读候选**。`discard` 是 `apply` 的反向操作：丢弃候选、基线不动。pull/diff 不改正式代码；显式 generate 可以按基线＋当前配置改产物，仍不改基线。命名锁仅由 apply 更新，纯命名声明变化也能形成候选，详见契约 §5/管线 §2.13。差异分类是帮助使用者判断的提示，不等价于后端运行时兼容性证明，也不替使用者做业务决策。工具不纳入 CI 自动检查、审批或门禁设计。

U14-2/C30 的规则与报告唯一见[spec 管线 §2.7–§2.11](../development/request-api-ae-spec-pipeline.md)：分别评估 API 契约和生成客户端影响，无法判断明确 REVIEW/partial，servers 旁路展示。优先验证本地 oasdiff 适配，具体版本/分发待 E17 锁定；Orval 仍负责内部生成、Ky 仍是 HTTP 底层。报告 v1 带规则/工具版本和原文位置，BREAKING 不增加采用门禁；目标已定不等于新 CLI 已支持。

远端检查优先使用 ETag/Last-Modified 等版本信息；远端未提供或信息不足时，对规范化后的文档内容计算摘要并比较。首期由使用者手动执行一次性 check，打印结果后退出；不提供 --watch、后台轮询或周期提示，具体边界见[契约 §0.2](../development/request-api-ae-api-surface-contract.md)。远端不可达时明确报告检查失败，不把失败当作“没有变化”。

生成文件固定写入宿主工程的 `src/api/<sourceId>/`，并随宿主代码提交到 Git。`sourceId` 必须稳定、唯一且可安全用作目录名；source 的接口文件和类型集中在自己的子目录中，避免多个 source 互相覆盖。生成文件标明由工具维护，宿主通过规范或生成配置调整接口，不直接编辑生成文件。AE 不在宿主外维护一份运行时生成目录，也不默认把生成代码写入 `node_modules`。

宿主根目录的 `nds-api.config.json` 是**开发期**声明式配置的唯一输入，负责列出 source（本地文件或远端规范）、纳入生成的筛选条件，以及每个 source 到**逻辑 origin** 的绑定。以下摘要使用已成文的[配置参考 §2/§3](../development/request-api-ae-config-schema-v1.md)字段；运行期接入的精确符号与安装装配已在契约 §15/声明附件确定，不能把生成配置当运行配置：

```json
{
  "version": 1,
  "sources": [
    {
      "id": "orders",
      "spec": { "type": "url", "url": "https://docs.example.test/orders/openapi.json" },
      "include": { "tags": ["orders"] },
      "origin": "orders",
      "output": "src/api/orders"
    }
  ]
}
```

**不单独列 `origins[]`**：`sources[].origin` 已经表达了绑定，再列一遍没有独立信息；而且运行期 `initNdsRequest({ origins: [{ tag, baseURL }] })` 里也有 `origins`，同名不同义会造成混淆。构建期只校验 `sources[].origin` 是非空合法标识符。

`nds-api init` 可以创建这份文件的初始模板；后续命令读取并校验它，不把 AE 推导出的内容反向写回宿主维护的 JSON。AE 根据该输入生成/更新 `src/api/<sourceId>/` 下的 API、类型及共用绑定模块：source→origin 由 mutator 常量持有，source/root index 与 factory 负责门面组装，不另建 registry.ts。宿主在客户端 boot 中 await initNdsRequest 一次，随后直接使用默认静态 api；高级实例用已定 createGeneratedApi(instance)。产物 manifest 只记录生成来源/所有权，不由运行时导入。具体符号由[公共契约 §0.2/§0.3/§0.11/§7](../development/request-api-ae-api-surface-contract.md)限定，普通宿主由 AE 自动注册客户端 boot，读取 src/nds-request.config.ts/js；精确装配见契约 §15。

配置校验至少拒绝重复或不安全的 `sourceId`、缺失或非法的 `origin`、重复的 `output` 目录，以及无法匹配的 tag/筛选条件；不得静默跳过或覆盖。文档下载凭据通过环境变量引用等方式提供，不能把密钥写入被 Git 管理的配置或生成文件。

### 3.1.1 Q9/A4：格式、生成清单与升级差异

首期按方案 C：宿主格式优先，AE 提供固定 Oxfmt 兜底；根配置可选 formatting.engine，默认无需补配置。具体字段由配置参考 §3.11 定义；受控格式化与完整产物/manifest 唯一细则在[公共 API 契约 §7.3/§7.4](../development/request-api-ae-api-surface-contract.md)，不在提案重复字段表。

| 项 | 冻结约束 |
| --- | --- |
| 最终路径预览格式化 | Orval 与 AE 模板输出按宿主正式路径解析格式规则，在 preview 完成格式化/检查后才进入事务；失败不替换正式代码/清单 |
| Orval 边界 | 允许受控格式化，禁止语义后处理、正则改名/签名或业务自动修复；宿主风格不能成为改写请求逻辑的理由 |
| 稳定输出 | LF、稳定头、相对路径；不把工具版本/全量 spec hash/时间写进每个文件，不静默修改宿主根规范 |
| A4 清单 | src/api/nds-api.manifest.json 与产物纳入 Git，记录实际生成 profile、source 输入和逐文件字节 hash；不进入运行时，部分生成不误标其他 source |
| 差异与升级 | 保留 L1–L4，L4 保守区分代码待复核/可确认格式/元信息；工具版本不证明等价，不能隐藏真实签名/类型/请求变化 |
| generate | 只读恢复完成后的 baseline，新增 --preview 只预览；正式生成只更新受管产物/manifest，旧采用历史不重写、不读 candidate，不新增第八个命令 |
| 事务与本地验证 | source/共用根/manifest 同项目锁及可恢复写入；最终字节 hash 不用去噪 hash 替代；AC-31–AC-36/E14 待本地执行，无 CI |

### 3.2 应用运行阶段

应用使用已生成代码。生成函数知道接口操作的 method、路径和参数类型；宿主将生成 `sourceId` 绑定到逻辑 `originTag`，AE Runtime 在启动时从当前部署的运行时配置解析该 origin 的 `baseURL`，并提供认证、取消、超时、响应/错误处理等运行能力。生成代码不包含开发、测试或生产环境的真实地址。

```mermaid
sequenceDiagram
  participant Page as 页面/业务模块
  participant API as 生成的分组 API
  participant Adapter as AE 生成器适配层
  participant Runtime as AE 请求运行时
  participant Server as 后端服务

  Page->>API: api.orders.system.getOrderById('123')
  API->>Adapter: operation、参数及请求选项
  Adapter->>Runtime: 相对路径和结构化请求
  Runtime->>Runtime: 按 sourceId 选择逻辑 originTag
  Runtime->>Runtime: 从当前环境配置解析 baseURL、认证和请求策略
  Runtime->>Server: HTTP / SSE / WS 请求
  Server-->>Runtime: 响应或协议消息
  Runtime-->>Adapter: 解析后的数据或结构化错误
  Adapter-->>API: 类型化返回值
  API-->>Page: Promise<T> 或可识别异常
```

## 4. 组件职责与宿主/AE 协作

| 参与方 | 负责内容 |
| --- | --- |
| 宿主开发者 | **构建期**：在根目录 `nds-api.config.json` 声明 source、筛选条件与 `source → origin` 绑定。**运行期**：维护 src/nds-request.config.ts/js，由 AE 客户端 boot await initNdsRequest，为部署提供 baseURL 和 provider。两阶段配置互不重叠。另负责编写业务 UI 和业务交互策略。 |
| AE `nds-api` | 读取并校验声明配置、保护远端凭据、保存本地快照、展示变化；在使用者采用后调用生成器，更新 AE 管理的 API/类型及 mutator/index/factory 绑定模块。不得静默改写宿主手工维护的配置。 |
| AE 内部 Orval 适配层 | 由 `nds-api` 调用 Orval，将 OpenAPI operation 转成 TypeScript schema、参数类型和 API 函数；生成代码通过 AE mutator/绑定契约进入 AE Runtime。普通宿主不维护 Orval 配置。 |
| AE Runtime | 管理 HTTP、origin、认证 provider、错误、超时/重试/取消/队列，以及 SSE/WS 资源生命周期。 |
| 后端 | 提供真实的接口契约；实现 CORS 或被服务端代理；对需要防重复副作用的操作实现幂等键等服务端机制。 |

### 4.1 普通宿主不应手动创建运行时

生成的 API 仍需要一个运行时实例来取得服务地址、认证和请求策略，但**普通宿主不应被迫手动调用 `createNdsAPI()`**。目标体验是宿主提供 src/nds-request.config.ts/js，由 AE 注册的客户端 boot 一次 await initNdsRequest 创建/复用实例；业务模块直接静态 `import { api }`，**不需要绑定或注入**——生成的函数在请求时才向运行时解析 origin/baseURL。

```mermaid
flowchart TD
  Config[宿主 src/nds-request.config.ts/js<br/>origins + auth]
  Boot[AE 自动客户端 boot<br/>await initNdsRequest]
  Runtime[创建/复用 NdsAPI 单例]
  Call[业务代码静态 import api 并调用<br/>api.orders.system.getOrderById]

  Config --> Boot --> Runtime
  Call -.请求时读取单例.-> Runtime
```

`createNdsAPI()` 保留为高级运行时创建入口。普通宿主通过 AE 自动 boot 一次 initNdsRequest 使用默认 api，不逐 source 手工接线；高级调用方正式通过 createGeneratedApi(instance) 一次绑定独立实例，继续使用生成函数。非 Quasar 不自动意味着需要多个实例，默认/显式路径均须完成所选 runtime 的初始化。以上目标尚未实现，不标记为已完成。

**Q7 已定的实例边界**，完整规则唯一来源为[公共 API 契约 §0.11](../development/request-api-ae-api-surface-contract.md)：

- 默认一个实例配置多个 origin；高级工厂正式输出于 `src/api/factory.ts`，复用同一份 DTO、参数/返回/错误及 Q6 完整响应能力，不要求手写 URL/method。
- 默认门面在调用开始解析并固定默认实例；显式工厂始终固定传入实例，不创建或切换默认 runtime。无效/未 ready/已销毁/缺 origin 在 I/O 前失败，禁止回退默认实例。
- 实例身份必须贯穿生成函数、mutator、认证、队列、transport 和流连接；不通过临时改全局 currentInstance 绑定。source/lazy 路径保留所选实例，模块缓存共享不代表已绑定门面可跨实例复用。
- 运行时创建者负责销毁；门面不拥有实例。销毁 A 只取消 A 的 pending 请求、私有刷新/重试、连接与监听器，不修改 B 或共享 token store；旧显式门面永久失效，新实例须重新绑定。
- 共享凭据服务须由宿主明确协调；多实例不自动隔离 Cookie/共享 store，不提供后端跨实例总并发上限，也不代替租户权限校验。平台范围按 Q8/§8.6：首期浏览器、SSR 客户端路径与同页多应用；不外推服务端 SSR 或特定框架完整适配。

**Q5 已确定的加载边界**（完整细则见[公共 API 契约 §7.2](../development/request-api-ae-api-surface-contract.md)）：

- 首期保留总入口 `import { api } from 'src/api'`，`api` 是普通静态对象；同时提供 `import { ruoyi } from 'src/api/ruoyi'` 等稳定 source 独立入口。
- 预留独立显式 lazy loader，宿主先 await source 再调用其分组 API；不引入 Proxy、不把原 source 属性变成 Promise。lazy 只有实际实现/验收后输出，不提供假 loader。
- source/lazy 入口不反向依赖静态总入口；boot 只初始化 runtime，不强迫导入全量 source。加载代码不创建另一实例、不提前固定 token，也不自动发业务请求或建长连接。
- 类型提示及 `$meta` 保持语义；轻量 `$sources` 是登记清单而非加载状态。模块加载错误与业务 HTTP/认证错误区别处理，沿用契约定义。
- E10 在新架构验收宿主生产构建中比较静态总入口、延迟路由的 source 入口和显式 lazy；按事先登记预算、真实 chunk、压缩体积及冷暖缓存耗时决定 lazy 首期排期。不把“约 100 KB”估算或旧生成器构建当结论，不进入 CI。

### 4.2 运行期配置：origin 地址与认证

宿主开发者在根目录维护上一节的 `nds-api.config.json`，其中的 origin 是稳定的逻辑标识和认证策略边界，不是某个部署环境的 URL。AE 通过生成的 mutator 常量与 index/factory 将 API 绑定到所选 runtime，宿主无需手动逐项注册函数，也不读取另一份运行时注册清单。下方是**运行期**配置的示意（与构建期配置互不重叠，端到端流程见[契约 §0](../development/request-api-ae-api-surface-contract.md#0-端到端流程先读这一节)）：

```ts
// manual/非 Quasar 时由宿主执行并 await；普通 Quasar 由 AE boot 执行
await initNdsRequest({
  origins: [
    { tag: 'orders', baseURL: runtimeConfig.apiBaseUrl },
    { tag: 'reports', baseURL: runtimeConfig.reportsBaseUrl },
    { tag: 'public', baseURL: runtimeConfig.publicApiBaseUrl, auth: 'none' }
  ],
  auth: { provider: hostAuthProvider, inheritOrigins: ['orders', 'reports'], fallback: { type: 'http', scheme: 'bearer' } }
});

// 业务代码：静态 import 生成的 api，调用点不再涉及初始化
const order = await api.orders.system.getOrderById('123');
```

`source` 只负责开发期的接口定义和 API 生成；`sourceId` 是生成 API 的稳定身份。宿主运行时把 `sourceId` 绑定到逻辑 `originTag`，再由当前环境配置提供实际 `baseURL`。例如，开发环境可将 `orders` 配置为 `/api/orders/v1` 并由 Quasar 开发代理转发；生产环境可以使用同一路径并由 Nginx 转发，也可以配置生产环境公开的 API 域名。浏览器请求地址必须是浏览器可访问的公开地址，不能填写 Nginx 后端的容器名、内网地址或服务发现地址。

`baseURL` 是浏览器可访问的**运行时根地址**（origin + 可选的反代前缀），**不含业务路径**；生成 API 用字符串拼接把 OpenAPI operation path 接在后面。三条硬规则：

1. **禁止用 `new URL(path, baseURL)` 拼接**——它会丢掉 baseURL 的路径部分（`new URL('/orders','https://h/api')` → `https://h/orders`）。必须 `trimTrailingSlash(baseURL) + path`。
2. 保持原始 operation path，由宿主的部署根地址/代理前缀承接；避免无意重复，但不能仅凭规范中的同名段自动删改路径或要求 baseURL 包含/排除它。条件提示见契约 §0.4.2。
3. `baseURL` 可以是 dev-proxy 的代理前缀（如 `/api` 配合 `devServer.proxy`）——**推荐做法**：开发期同源无 CORS，生产用 nginx 反代同一前缀，同一构建产物可直接部署。但 dev proxy 的 `rewrite` 与 nginx 的 `proxy_pass` 必须同语义，否则"本地好、线上 404"。

若应用需要把同一构建产物部署到不同环境，应在 AE 初始化前从部署配置加载 `baseURL`；按环境分别构建时也可由构建配置注入。两种方式都不把环境真实地址写入 OpenAPI 生成文件。完整规则（四种可填形态、不能填的值、多环境三方案、运行期校验）见[契约 §0.4.1](../development/request-api-ae-api-surface-contract.md#041-baseurl-怎么填)。

OpenAPI `servers` 用于描述规范中的服务地址，不作为 AE 的运行时路由来源。AE 可在变化报告中提示它发生了变化，但请求始终依据宿主的 `sourceId → originTag → baseURL` 配置。同一规范确需不同运行时 origin 时由宿主拆 source；若一个网关能按路径承接，不因物理服务或 servers 数量强制拆分。U14-1 按[公共 API §0.4.2](../development/request-api-ae-api-surface-contract.md)提供分层/集合事实及非阻断提示，不猜 operation 的实际目标。

## 5. Orval、Pont 和 AE 自有入口的选择

### 5.1 已选方向与职责

- **`nds-api` 是主线和宿主唯一入口：**宿主登记本地/远端 source；由 `nds-api` 负责远端变化检查与提示、拉取候选版本、校验、快照、差异报告、使用者显式采用/覆盖和写入固定的 `src/api/<sourceId>/` 目录。宿主在运行时配置中把生成 `sourceId` 绑定到逻辑 `originTag`，再为各环境提供实际 `baseURL`。宿主不应另写 Orval 配置或平行维护生成流水线。
- **Orval 是 AE 内部生成支撑工具：**`nds-api` 内部调用 Orval 完成 OpenAPI 到类型化 API 的生成，再由 AE 维护生成模板/适配层，将操作绑定到显式 AE Runtime。Orval 版本、生成选项及 mutator 接口由 AE 固定和验证，不暴露为普通宿主必须理解的配置面。Orval 官方文档列出 OpenAPI/Swagger 输入、Fetch client 和 custom mutator 能力；真实 AE 集成兼容性仍需纵向试点验证。[Orval 文档](https://orval.dev/docs/)、[custom client/mutator](https://orval.dev/docs/guides/custom-client/)
- **Pont 不进入新实现：**Pont 只作为本次架构调研的历史参照，不作为运行依赖、生成后端或兼容目标。
- **AE 按本方案从头实现：**现有代码不作为新实现基线、需求来源、行为参考、兼容目标或验收对照；可整体忽略并在实施时替换。新实现仅依据用户已确认的产品诉求、本稿冻结的契约和后续验收标准独立设计。Orval 纵向试点失败时，重新评估 AE 内部生成支撑工具或适配方案，不回退到旧实现。

### 5.2 mutator 的职责和集成门槛

Orval custom mutator 是生成函数调用的定制 HTTP 实现。它属于 AE 内部适配，不是宿主入口。AE mutator 将生成代码给出的 operation、URL/参数、body 和请求选项转换为 AE Runtime 请求，使认证、origin、错误和生命周期配置继续由 AE 管理。

只配置 Orval mutator 路径不够。按 Q7，默认门面通过明确 resolver 在调用开始选定实例，显式工厂通过闭包/内部执行上下文固定所传实例；两者之后都沿同一请求链传递该引用，内层不能再自行取默认实例。工厂由 AE 正式生成，宿主不逐 operation 接线。阶段 B/E11/E12 验证 Orval 参数、响应双视图/重载、文件和异步认证，不满足时给出可定位失败，不生成表面成功而实例串用的代码。

### 5.3 HTTP 传输层：保留 Ky，封装 AE 自己的 SDK 契约

当前 `NdsAPI` 的 SDK 策略与 HTTP 传输库是分开的：AE 自己处理 origin 选择、认证 headers、并发队列、重试判定、错误/响应转换；底层 [`transport.ts`](../../ae/src/client/core/transport.ts) 通过动态导入 `ky` 发 HTTP 请求。Ky 是基于 Fetch 的 HTTP 客户端，提供请求方法快捷入口、JSON body、超时、重试、实例默认值和 hooks 等通用便利能力。[Ky 官方说明](https://github.com/sindresorhus/ky/blob/v2.0.0/readme.md)

**已选方向：保留 Ky 作为 AE 内部默认 HTTP transport，由 AE 维持稳定、与传输库解耦的 SDK 策略契约。**这样 AE 能复用 Ky 已有的 Fetch 传输、JSON 序列化、超时和网络错误识别，减少重复实现及维护面。宿主仍通过 AE 的 `NdsAPI`/生成 API 调用服务，无需直接依赖或理解 Ky。

职责边界需要明确：

- **Ky 负责底层传输实现**：发出 Fetch 请求、应用请求超时、序列化 JSON body，并提供 AE 识别网络/超时错误所需的信息。
- **AE 负责宿主可依赖的 SDK 行为**：origin 选择、认证注入、每 origin 并发队列、参数与响应类型契约、业务 envelope、统一错误/事件、取消和受限重试。
- **不要求完整覆盖或透传 Ky API**：新 runtime 按已定 SDK 契约统一接管 HTTP 错误与受控重试，由 AE 按自身契约处理；宿主也不能假设可直接使用 Ky 的全部方法快捷入口、`extend`、hooks 或细粒度重试参数。若后续有普遍需求，应先定义 AE 层稳定选项，再决定是否映射到底层 Ky，避免把 Ky 类型泄漏到宿主 API。

保留 Ky 不代表当前已用到 Ky 的全部能力，也不意味着 AE 自己不再需要响应读取、宿主可选策略分类和受控重试逻辑。新实现的 Ky 版本及关键行为须锁定并进行升级回归，不能用旧依赖版本证明新实现已完成；SSE 与 WS 仍分别使用 Fetch 流和原生 WebSocket，不由 Ky 承担。

**术语澄清（避免把两个 "http" 读成一件事）**：HTTP 传输层是 Ky 的内部适配；公共 http 门面是无元数据时的宿主请求入口，与生成 API 共用所绑定 NdsAPI 的执行机制。精确 options/返回类型见公共契约 §15/core 声明；这里不指定旧 transport.ts 的物理组织或复制旧快捷方法签名。

```text
api.<source>.<group>.<op>()   ← 生成入口（path/method 来自规范）
http.get('/x', { ... })       ← 手写入口（path/method 由调用处写）
        └──────┬──────────────┘
            NdsAPI            ← origin / 认证 / 队列 / 重试 / 错误 / 取消
               │
          transport.ts  ──动态 import──>  ky   ← 唯一底层传输库
```

## 6. 多 origin、认证和代理地址

### 6.1 origin 和认证

- 默认单实例多 origin；实际地址始终来自宿主，不从规范 servers 推导。默认 provider 只用于 inheritOrigins，专用 provider 和命名引用须有明确目标许可。
- U14-3/C31 将要求链与材料来源链分开：前者保留规范/operationPolicy 的已定优先级，后者允许单次/命名/origin 覆盖；origin 匿名默认低于规范，provider:false 关闭继承但不把 protected 接口变匿名。完整规则见[契约 §15.5/§15.6](../development/request-api-ae-api-surface-contract.md)。
- provider 对象的 resolve 返回类型化快照，AE scheme adapter 编码 header/query/credentials。单请求手工认证覆盖不再冒用 provider 上下文刷新；JWT/scopes/Cookie 不凭字符串猜测，Q3 恢复要求一致上下文/订阅和条件发布。
- 首期支持矩阵：Bearer/header key、显式许可 query key、明确编码 Basic、browser-cookie、宿主已有 OAuth/OIDC access token；不自动登录/PKCE/discovery/mTLS/任意握手。不能满足分支时在发送前错误，AND 不丢项，HTTP 失败后不换 OR 分支试探。
- 登录可与 protected API 共用 origin，operation.security:[] 或 operationPolicy.auth='none' 一次标注；未声明认证时使用明确 fallback，否则诊断。不恢复按 sourceId+operationId 的旧 map，policy 已固定为 METHOD/path，生成期固化引用、不运行时反查 URL。
- 普通宿主提供 src/nds-request.config.ts/js，AE 自动客户端 boot 初始化；手动模式/显式工厂及销毁保持 Q7/Q8。精确符号、errorCode/业务 code、声明和本地安装验收见契约 §15/E18，目标已定不等于实现完成。

同一服务的登录与受保护 API 示例：

```yaml
paths:
  /auth/login:
    post:
      operationId: login
      security: [] # 明确该 operation 不带 origin 默认 token
      # requestBody / responses 按服务契约定义
  /users/me:
    get:
      operationId: getCurrentUser
      # 没有局部 security 时继承文档顶层 security；provider 提供凭据
```

调用顺序如下：

```mermaid
sequenceDiagram
  participant Page as 宿主页面
  participant Login as 生成的 login API
  participant Runtime as AE Runtime
  participant HostAuth as 宿主认证状态
  participant User as 生成的 getCurrentUser API
  participant Server as 同一后端 origin

  Page->>Login: 提交账号和密码
  Login->>Runtime: auth: none
  Runtime->>Server: POST /auth/login（不附带旧 access token）
  Server-->>Page: 返回 access token
  Page->>HostAuth: 保存 token（宿主负责）
  Page->>User: 调用受保护接口
  User->>Runtime: 沿用 origin 默认认证
  Runtime->>HostAuth: 每次请求读取当前 token
  HostAuth-->>Runtime: Authorization header
  Runtime->>Server: GET /users/me（附带新 access token）
  Server-->>Page: 返回当前用户
```

因此不需要为了登录接口另建一个 origin。origin 代表服务地址；operation 的安全声明代表该具体操作是否需要认证。provider 应每次读取宿主当前认证状态，使登录成功保存 token 后的后续调用立即使用新 token。

### 6.2 `baseURL` 与跨域

`baseURL` 是浏览器运行时可访问的 API 地址。若同域网关/反向代理负责转发，优先配公开代理路径，例如 `/api`；宿主开发代理和生产网关都需要建立相应路由。Quasar `devServer.proxy` 只覆盖开发服务器配置，不会自动配置生产代理。[Quasar API 代理](https://quasar.dev/quasar-cli-vite/api-proxying/)

也可直接使用 `https://api.example.com`，但后端要正确允许宿主页面 origin 的 CORS 请求，包括必要的预检和认证 headers。[MDN CORS 指南](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS)

baseURL `/api` 加原始 operation path `/orders/{id}` 得到 `/api/orders/{id}`。宿主避免误配重复段；检测只展示字面结果核实，不由规范 server 声明强制推导 baseURL 或删除 path。SSE/WS 走代理时也要验证生产代理的流式响应/WebSocket Upgrade 配置。

### 6.3 可选受控刷新：默认关闭（Q3 已决策）

完整细则唯一来源为[公共 API 契约 §0.8](../development/request-api-ae-api-surface-contract.md)。以下是架构约束，均为待实现目标：

- 宿主提供实际 refresh 与凭据发布回调；AE 只对明确映射为可恢复的认证失败启动协调。未知 `401`、匿名请求、`403` 不自动刷新；业务 envelope 中的认证失败须显式映射。
- 开启后强制 single-flight：同一认证上下文/会话的同一失败版本只刷新一次；共享认证的多个 origin 可以共用，专用 provider 和单请求覆盖必须隔离。会话切换后拒绝旧请求；旧 token 的延迟失败先比较版本，不能再刷新已经更新的凭据。
- 刷新有有限超时、不占业务并发槽位、不递归；单请求取消不取消共享刷新；失败版本不自动连续刷新；登出或超时后的迟到结果不得发布。宿主负责凭据发布前的会话检查、登录跳转和跨标签页协调。
- 刷新成功后独立判断重放：默认只读 `GET/HEAD` 可按条件重放，写请求默认关闭。显式允许其他 operation 时须有未执行业务或幂等依据，且输入可重建；仅传幂等键 header 不能代替服务端实现。每调用认证重放最多一次，不叠加底层自动重试。
- HTTP/SSE/WS 可共享凭据刷新；一次性 WS ticket 各连接分别获取，SSE POST 也遵守写请求重放条件。具体类型已在契约 §15/auth 声明冻结，本地验收见 E8，不纳入 CI。

## 7. 返回数据、响应元信息和异常

### 7.1 默认返回准确类型的数据（Q6 已决策）

```ts
// 假设规范声明 { code, msg, data: SysUserVo }；不配 unwrap
const body = await api.ruoyi.system.sysUserGet(1);
body.code;
body.data.userName; // 自动提示完整响应体的嵌套字段
```

**普通接入不配置 response/unwrap，AE 自动生成完整响应体及准确字段提示。** HTTP 元信息与服务端完整 body 是两个层面，code/msg 等仍是 body 的业务字段。仅主动改变默认返回形状时才使用可选高级 unwrap；配置后默认返回准确的投影类型。生成期保留原始响应 `TBody` 并派生 `TData` 与投影规则，运行时按已生成规则解码/投影，不嗅探任意对象的 data 字段。不能只覆盖 2xx schema 后丢掉原始模型。

OpenAPI 明确声明的结构、原始响应及投影都必须在真实调用处提供嵌套字段、数组、required/optional、nullable、枚举、组合/ref 与分页提示，不能要求宿主补泛型或断言。类型是核心，JSDoc/$meta 补充说明；缺声明保持可定位的 unknown，已声明但不支持须明确诊断，不能静默 any。唯一细则见[公共 API 契约 §0.10](../development/request-api-ae-api-surface-contract.md)，AC-16–AC-20/E11 是实现硬要求。

### 7.1.1 原始响应优先，宿主可选业务策略（Q13 已定）

默认不理解业务码；HTTP 200 的 code:500 也保留原始对象。宿主在运行期实例统一注入 responsePolicies，按需对 source/operation/单次调用替换或 false 关闭；策略只分类，通过/业务失败/认证失败/协议不符，不改 body/返回类型、不直接刷新或重试。可选声明式 helper 只是宿主表达规则的便利方式，不成为 AE 默认业务语义。

显式 unwrap 独立控制投影，策略开关不影响 Q6 原始模型、TData 及 withResponse 重载；复杂业务转换由宿主有类型封装完成。HTTP/网络/超时/取消等核心失败不被业务策略改成成功，401 可恢复原因须明确映射并满足 Q3。原始错误响应供宿主内存读取，日志脱敏另行处理。完整契约及流程图见[公共 API §0.13](../development/request-api-ae-api-surface-contract.md)，AC-37–AC-44/E15 本地验收待执行，不进入 CI。

### 7.2 错误类型：一个基类 + 八个 `kind`

```text
ApiError                              // 抽象基类，带 kind 与 context
├─ kind: 'config'    ApiConfigError    缺 sourceId/origin、baseURL 非法、未 await initNdsRequest
├─ kind: 'auth'      ApiAuthError      401/403、缺凭据、不支持的 security scheme
├─ kind: 'http'      ApiHttpError      非 2xx（401/403 按 auth 分类），不能被业务成功码覆盖
├─ kind: 'business'  ApiBusinessError  2xx 且宿主可选策略明确判定业务失败
├─ kind: 'network'   ApiNetworkError   fetch 失败、CORS、offline、连接重置
├─ kind: 'timeout'   ApiTimeoutError   ky TimeoutError
├─ kind: 'abort'     ApiAbortError     AbortSignal（区分 queued / inflight）
└─ kind: 'parse'     ApiParseError     解码失败、显式投影/已启用策略声明的协议不符
```

```ts
try {
  await api.ruoyi.system.sysUserGet(1);
} catch (e) {
  if (ApiError.is(e, 'business')) {          // 宿主策略已明确判定失败
    console.warn(e.code, e.message);
  } else if (ApiError.is(e, 'auth')) {       // 401/403/缺凭据
    // 跳登录
  }
}
```

### 7.3 用 `kind` 判定，不用 `instanceof`

跨 realm（iframe / 微前端 / 双 bundle）时 `instanceof` 会失效——两个 realm 的 `ApiError` 是不同的构造函数。所以判定入口固定为：

```ts
ApiError.is(e, kind)                 // 类型守卫：unknown → 指定 kind 的 AE 错误
ApiError.from(e, ctx): ApiError      // 幂等转换，transport 层的唯一出口
```

**ky 的 `HTTPError` / `TimeoutError` 不得外泄**，必须在 `transport.ts` 内转成 `ApiError` 子类。

类型守卫还须校验 AE 错误的公共标识/基本形状，不仅看任意对象的 kind 字符串；它只收窄错误外壳，response.body 仍从 unknown 开始。精确公共签名见契约 §15/errors 声明，Q13/E15 联合 E11 检查错误字段提示，不把跨 realm 判定当作业务体 schema 验证。

### 7.4 错误上下文与脱敏

| 字段 | 来源 | 说明 |
| --- | --- | --- |
| `sourceId` / `origin` | mutator 常量 | 构建期固定 |
| `operation` | `bind` 的 `$meta` | 人读名，如 `sysUserAdd` |
| `operationId` | `$meta` | 仅展示，不参与判定 |
| `method` / `path` | `$meta` | `POST` / `/system/user` |
| `url` | 实际请求 | **query 里 token 类参数替换为 `***`** |
| `status` | 响应 | 无响应时 undefined |
| `requestId` | 响应头（`x-request-id` / `traceparent` 等，可配） | 便于和后端对日志 |

脱敏是硬规则，不是建议：

1. `toJSON()` 只输出白名单字段（`name`/`kind`/`errorCode`/`message`/`status`/`requestId`/`operation`/`method`/`path`/`code`）。
2. 日志、toJSON 和报告**绝不默认包含**任何请求/响应 header、请求体或响应体原文。宿主内存中的 `error.response` 保留可用原始体与 HTTP 元信息，见契约 §0.13.6；日志摘要截断/脱敏与原始响应分开，不能静默把宿主 body 截成 2 KB。
3. `url` 的 query 中命中 `/token|key|secret|password|sign|ticket/i` 的键，值替换为 `***`。
4. 日志摘要的格式固定，宿主业务 message 仍须脱敏，不直接拼接敏感正文：`[ruoyi] sysUserAdd POST /system/user → 500 (requestId=abc123)`。

### 7.5 重试归属

| 触发 | 是否重试 | 归属 |
| --- | --- | --- |
| `ApiNetworkError` | 是（指数退避 + jitter，上限可配） | transport |
| `ApiTimeoutError` | 是（**仅幂等方法**） | transport |
| `ApiHttpError` 5xx | 是（**仅幂等方法**，且未禁用 retry） | transport |
| `ApiHttpError` 4xx | 否 | 直接抛 |
| 可恢复 `ApiAuthError` | 仅显式启用 §6.3/契约 §0.8 后协调刷新；安全条件满足才重放一次；未知 401/403 不自动刷新 | auth；认证重放不叠加 transport 重试 |
| `ApiBusinessError` | 否 | 直接抛 |
| `ApiAbortError` / `ApiParseError` | 否 | 直接抛 |

### 7.6 生成 API 与 http 的统一完整响应模式

生成 API 与手写 `http` 都支持同一 `withResponse` 模式；无需为了取响应头而手写已有 operation 的路径：

```ts
// 新架构目标示例，当前候选包尚未按 Q6 实现
const res = await api.ruoyi.system.sysUserGet(1, { withResponse: true });
res.body.data.userName; // 原始 envelope 内字段（假设该接口定义此结构）
res.data.userName;      // /data 投影结果
res.status;            // HTTP 状态
res.headers.get('X-Request-Id');
```

- 默认/false 返回 `TData`；字面量 true 返回 `HttpResult<TBody, TData, TStatus>`，含 `{ body, data, status, headers, url }`；动态 boolean 返回联合。没有解包时 TData=TBody；body 始终是解码后、解包前的数据，不是原生 Response。
- `http.request` 及快捷方法使用相同语义，无规范时数据默认 unknown；生成接口从规范自动推导。`withResponse` 由 AE 消费，不透传 Ky/fetch，不新增 http.raw。
- 一次响应只请求/解码一次，保留原始 body 且不被投影改写；两种模式都保持 HTTP/业务/认证/解析失败 reject 以及 Q3/Q4、取消规则。
- 多成功响应保持 status/body/data 类型关联，声明错误模型须可生成并在受控收窄后使用；204、Blob/text、分页和媒体变体按真实契约表达。字段/返回类型提示必须经 Orval、mutator、bind 和各入口完整传递。

以上最新语义以[公共 API 契约 §0.10](../development/request-api-ae-api-surface-contract.md)和 [spec 双视图管线](../development/request-api-ae-spec-pipeline.md)为准；归档增补稿中的“完整响应仅 http”是被 Q6 修订的历史意见。当前尚未实现/完成 E11 验收。

## 8. SSE 与 WebSocket

两者共享 origin、认证 provider、错误类型和 `destroy()`，但连接与消息协议分别定义。

### 8.1 分工

| 能力 | SSE | WebSocket |
| --- | --- | --- |
| 通信方向 | 服务端 → 客户端 | 双向 |
| 实现 | **`fetch` + `ReadableStream` 手工解析，不用 `EventSource`** | 原生 `WebSocket` |
| AE 负责 | typed event、连接状态、重连、`Last-Event-ID`、取消、销毁 | typed message、连接状态、重连、心跳、发送、销毁 |
| 认证 | 与普通请求同一套 provider/header 注入 | 浏览器不能设任意 header → **短期 ticket**（§8.3） |
| 业务责任 | 决定订阅哪些事件、如何更新界面 | 与服务端约定 event 类型、correlation、ack/error、去重 |

不用 `EventSource` 的唯一原因很硬：它不能设置 `Authorization` 头。而 RuoYi 这类后端恰恰只有 header 认证。

### 8.2 SSE 契约

| 项 | 契约 |
| --- | --- |
| 解析 | 按 SSE 规范切 `id` / `event` / `data` / `retry`；多行 `data` 以 `\n` 拼接 |
| `Last-Event-ID` | **由 AE 维护**：记录最后一次收到的非空 `id`，重连时作为请求头带上；宿主可用 `resumeFrom` 覆盖（仅首次连接） |
| 重连 | 指数退避 + jitter：`1s, 2s, 4s, 8s, 16s, 30s`（封顶）；服务端 `retry:` 优先；收到任意事件后重置退避 |
| 不重连 | `AbortSignal` 取消；首次连接 4xx（除 401）→ `ApiHttpError`，停止 |
| 认证失败 | 仅显式可恢复映射且启用 §6.3 时共享刷新协调；重新订阅须符合重放规则，POST 不自动豁免；失败 → `ApiAuthError`，停止重连 |
| 恢复语义 | **不保证不丢事件**。断线期间服务端不会补发，除非服务端支持 `Last-Event-ID` replay |

RuoYi 实测有 2 个 SSE operation（`POST /api/snail/chat/completions`、`GET /resource/message`），所以这不是纸面能力。

### 8.3 WebSocket：ticket、握手错误与重新认证契约

浏览器 `WebSocket` 构造器不能设置任意 HTTP header；并且非 `101 Switching Protocols` 的握手只会令连接失败，浏览器向脚本暴露 `error`/`close`，不暴露握手 HTTP status。因此 AE **不得**把握手阶段的 `401/403` 当作可识别的认证错误，也不得据此自动刷新 token。[WHATWG WebSocket opening handshake](https://websockets.spec.whatwg.org/#opening-handshake)、[MDN WebSocket constructor](https://developer.mozilla.org/en-US/docs/Web/API/WebSocket/WebSocket)

#### AE 的连接流程与重试边界

1. AE 通过普通 HTTP 请求调用配置的 ticket endpoint；认证、HTTP 错误、超时和取消都沿用 AE HTTP 链路。
2. ticket endpoint 返回成功后，AE 用短期 ticket 建立 WebSocket。每次新建连接（包括断线重连）都重新取票，不复用旧 ticket。
3. ticket HTTP 请求返回 `401` 时，AE 根据服务端稳定错误码区分凭据过期与其他认证失败：`AUTH_EXPIRED` 才允许按宿主 refresh policy 刷新一次并重试 ticket 请求一次；`AUTH_INVALID` 或缺少/未知错误码映射为 `ApiAuthError(reason: 'rejected')`，不自动刷新。返回 `403` 映射为 `ApiAuthError(reason: 'forbidden')`，不刷新、不重试。
4. 握手在 `open` 前失败时，AE 返回 `ApiNetworkError`（`kind: 'network'`，`transport: 'websocket'`、`phase: 'handshake'`），附 `connectionId`、浏览器可见的 close code/`wasClean`（若有）及脱敏 endpoint；错误不含 ticket，也不声称是认证失败。默认不做握手认证刷新。宿主可选配置有限次连接重试；每次都必须获取新 ticket，并使用独立的指数退避上限。
5. 连接 `open` 后，服务端以 close code `4401` 表示认证已过期/撤销；AE 可依宿主 refresh policy 刷新一次、取新 ticket 并重连一次。重连后同一连接生命周期再次收到 `4401`，停止并抛 `ApiAuthError(reason='rejected')`。
6. close code `4403` 表示已认证但无权访问；AE 不刷新 token、不自动重连，直接抛 `ApiAuthError(reason='forbidden')`。其他关闭/网络错误按普通断线策略处理，不归类为认证失败。

#### 服务端必须实现的协议

服务端使用普通 HTTP endpoint 在升级连接前完成身份与权限检查；路由可以按服务配置，但请求/响应语义应符合以下契约：

```http
POST /auth/ws-ticket
Authorization: Bearer <host-access-token>
Content-Type: application/json

{"audience":"<configured-ws-service>","resource":"<optional-channel-or-resource>","connectionId":"<opaque-id>"}
```

成功返回 `200 application/json`，且响应带 `Cache-Control: no-store`：

```http
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: no-store

{"ticket":"<short-lived-one-time-ticket>","expiresAt":"2026-10-25T12:00:30Z"}
```

失败响应也必须有稳定机器码，不能只靠 HTTP 状态推断“过期”：

```http
HTTP/1.1 401 Unauthorized
Content-Type: application/json
Cache-Control: no-store

{"code":"AUTH_EXPIRED","message":"Authentication expired"}
```

`401` 的 `code` 使用 `AUTH_EXPIRED` 或 `AUTH_INVALID`；`403` 使用 `FORBIDDEN`。响应不得包含 token、ticket 或内部认证细节。客户端只对明确的 `AUTH_EXPIRED` 执行一次 refresh；未知码按认证拒绝处理。

服务端要求：

- `audience` 必须绑定到一个明确的 WebSocket 服务/权限范围；当权限细分到频道、房间或资源时，使用 `resource` 标识目标。签发前校验访问凭据、用户身份和目标权限。认证失败返回 HTTP `401` 及稳定错误码 `AUTH_EXPIRED` 或 `AUTH_INVALID`；已认证但无权限返回 HTTP `403`/`FORBIDDEN`，均不得签发 ticket。
- ticket 至少满足一次性使用、短 TTL（不超过 60 秒）、绑定用户与 audience；不能把 access token 本身当 ticket。签发和握手验证错误不得在响应体中泄露凭据或安全细节。
- WebSocket URL 只允许携带 ticket 与非敏感 `connectionId`，不得携带 access/refresh token。服务端、反向代理和访问日志必须对 ticket 参数脱敏；ticket 不得进入 AE 错误对象、报告或普通日志。
- 握手时校验 ticket。若握手被拒，服务端可返回 HTTP `401/403`，但 AE 端只能报告通用 handshake failure；服务端应以 `connectionId` 关联日志，供开发者排障。若要在第一次连接前给出可识别的权限提示，必须在 ticket endpoint 完成相同权限校验并返回 HTTP `403`。
- `101` 成功后，若认证过期或撤销，服务端发送 WebSocket close frame `4401`；若用户无权执行某项订阅/操作，发送 `4403`。这两个码属于应用约定的私有码，服务端和客户端必须保持一致；close reason 只放非敏感、可展示的短说明。
- 服务器不得用 `4401/4403` 表示握手失败，因为握手未成功时浏览器没有可供 AE 读取的 WebSocket close event。

`4401/4403` 使用 RFC 6455 为应用私用保留的 `4000–4999` 范围。[RFC 6455 §7.4.2](https://www.rfc-editor.org/rfc/rfc6455.html#section-7.4.2)

| 其他项 | 契约 |
| --- | --- |
| 心跳 | 客户端每 30s 发 ping（可配）；连续 2 个周期未收到任何帧 → 判定断线并重连 |
| 消息 envelope | `{ version: 1, type, id?, data?, error?: { code, message }, ts? }`；`version` 不匹配 → 丢弃并 warn，**不抛**（避免一条坏消息打断连接） |
| 发送 | `send(type, data)` 自动补 `version`/`ts`/自增 `id`；另有 `sendRaw` |
| 恢复语义 | 不保证 exactly-once。需要时服务端提供 offset/ack，AE 只透传 `resumeFrom` 并在重连后重放**未 ack 的发送队列**（可选，默认关闭） |

### 8.4 与生成 API 的关系

SSE operation 出现在 OpenAPI 里（2xx 的 `text/event-stream`），但**不能生成成普通函数**——返回类型不是 `Promise<T>`：

- 生成期识别到 `text/event-stream` → 该 operation 进 `api.<source>.<group>.<op>.stream(...)`（返回 `AsyncIterable<Event>` 或 `{ close() }`），不进普通函数位；
- 若某 stream 变体尚未实现，则从生成中**排除并在报告里列出**"N 个 SSE operation 未生成，需手工用 `http.stream()`"，不静默跳过。该协议能力的覆盖验收不属于 Q5 的静态/lazy 模块加载决策。

### 8.5 生命周期

| 项 | 契约 |
| --- | --- |
| `destroy()` | 同步标记本实例终止，结束所属 pending 请求和私有刷新/重试，关闭所属 SSE/WS/定时器/监听器；不影响其他实例或清空共享认证态 |
| 重复销毁 | 安全幂等；不因等待 close 事件继续接受请求，不承诺回滚已发送的后端写操作 |
| 重建 | 默认可重新 init；高级新建 runtime 后重新 createGeneratedApi。旧绑定永久失效，不跟随默认替换，不按相同名称复活 |
| SSR/同页多应用 | Q8 方案 B 已定，平台验收待 E13；SSR 只在客户端初始化，多应用按显式绑定与所有权卸载，不创建跨用户的服务端默认实例 |

最新实例归属/禁止回退规则以[公共 API 契约 §0.11](../development/request-api-ae-api-surface-contract.md)为准；归档增补稿只保留历史论证。硬验收见 AC-21–AC-25/E12。

### 8.6 平台范围（Q8 已定：方案 B）

首期以减少浏览器宿主接入工作为主；平台细则唯一来源为[公共 API 契约 §0.12](../development/request-api-ae-api-surface-contract.md)。以下是目标，不代表当前候选已支持。

| 场景 | 首期约定 |
| --- | --- |
| 现代桌面浏览器 | 兼容目标 Chrome/Edge 119+、Firefox 124+、Safari 17.4+；最低目标与稳定版须真实验证，AE 对输出语法、实际依赖与运行时能力负责，不要求常规宿主自行拼装 polyfill |
| SSR 宿主 | 仅客户端接入：公共/生成入口无初始化副作用，实际初始化 boot 仅客户端执行；服务器渲染不创建实例或调用 AE |
| 同页多应用 | 主应用注入已绑定 API，或专属实例 + createGeneratedApi；借用者只释放自身工作，专属实例由明确所有者销毁/重建；跨应用不切换默认实例 |
| 首期范围外 | 服务端 SSR 请求/预取、特定微前端框架完整适配、跨 iframe/窗口透明共享；移动端/WebView/Electron 等不按内核名称自动纳入 |

多应用复用 Q7 隔离能力，新增装配/生命周期样例与独立 bundle 验证；完整 SSR 还需另定请求级认证、可信服务端地址及数据交接，因此暂缓。浏览器/SSR 客户端/多应用的本地硬验收为 AC-26–AC-30/E13，复用 E11/E12；Node CLI 可用不代表服务端请求已支持。

## 9. 多接口请求、批量和取消

先区分客户端编排与服务端批量接口：

1. **客户端并发调用多个 operation：**AE 提供限并发、可取消、逐项结果的 helper（`allSettledLimited`）。不减少接口往返，也不提供跨接口事务。
2. **服务端真正的 batch operation：**后端提供批量端点时，把它当作一个普通 OpenAPI operation 生成，与客户端编排无关。

### 9.1 两个并发是两回事

混起来是"配置看起来没生效"投诉的根源，所以分开定义：

| 层 | 管什么 | 默认值 | 归属 |
| --- | --- | --- | --- |
| **origin 队列** | 同一实例内、同一逻辑 origin 的在途请求数 | `8` | 该 NdsAPI 实例内共享；不同实例独立计数，不承诺后端总上限 |
| **batch helper** | 一次批量编排里"同时在途的任务数" | 跟随 origin（不额外限制） | 调用处（`allSettledLimited`） |

### 9.2 取小规则：helper 只能收紧，不能放宽

```text
effectiveConcurrency = min(helper.concurrency ?? origin.concurrency, origin.concurrency)
```

**"设了 10 还是 4"必须被文档写死**，否则每次都会有人问：`allSettledLimited(tasks, { concurrency: 10 })` 表示"我最多同时推 10 个任务"，但它们进 origin 队列后仍受 `origin.concurrency` 限制；实际在途数是二者取小。

`origin.concurrency` 默认 8 的理由：浏览器同域 HTTP/1.1 上限是 6，HTTP/2 多路复用下可更高；8 是"HTTP/1.1 不排队、HTTP/2 不浪费"的折中。后端明确支持 HTTP/2 且无限流可调高；后端有限流调到 4 或 2。

### 9.3 重试重新排队，不占原槽位

否则一个 30s 退避的重试会白占一个并发位，把整个队列拖慢。

```text
请求完成（含失败）→ 释放槽位 → 若判定需重试，把任务重新 push 到队尾（带 attempt+1）
```

副作用：重试不保证公平（可能被新请求插队）——这是有意的，**不让失败请求阻塞健康请求**。哪些错误该重试见 §7.5。

### 9.4 取消与结果形态

| 项 | 契约 |
| --- | --- |
| 总 signal 取消 | 未开始的任务直接 reject `ApiAbortError(stage='queued')`；在途的 abort → `stage='inflight'` |
| 结果形态 | 默认 `Promise.allSettled` 语义，**保序**：下标与输入一致 |
| `failFast: true` | 切换为 `Promise.all` 语义：首个失败立即 reject，其余在途请求 abort |
| 单项重试 | helper 不重试；重试由 transport 按 §7.5 决定 |

取消只表明客户端停止等待/读取；不能推断服务端没有收到或执行请求。

## 10. 无接口元数据时的可选路线

这里需要区分两个含义：

- **已有 OpenAPI/Swagger，但尚未配置为 AE source：**无需额外维护一套 Orval 配置。宿主只需在 AE 配置中登记这份本地文件或远端文档作为 source，然后跑 `nds-api pull` 看摘要、`nds-api apply` 落地（需要逐字段核对时插入 `nds-api diff`）；这些是 AE 自己的 source 变更与生成工作流，Orval 由 AE 内部调用。只有宿主明确选择绕开 AE 主路径时，才自行维护 Orval 配置和生成命令；不要同时维护两套重复 source/生成配置。
- **完全没有 OpenAPI/Swagger 或其他接口定义：**Orval 无法推导 method、path、参数和响应类型。宿主可先直接发请求，也可以自愿编写 AE 自定义定义（或先编写 OpenAPI 再交给 Orval）。AE 不强制先补定义。

根据实际情况，宿主可选：

| 路线 | 宿主选择 | 类型/运行时边界 |
| --- | --- | --- |
| AE `nds-api` 主路径 | 宿主把现有本地/远端 OpenAPI/Swagger 登记为一条 AE source，然后 `pull` 看摘要、`apply` 落地（需要细节时插入 `diff`） | AE 管 source、校验、已采用/候选快照、diff 和显式采用（`apply` 是唯一推进基线的命令）；Orval 是 AE 内部生成支撑工具，生成结果绑定 AE Runtime 并写入 `src/api/<sourceId>/`。宿主声明文档位置和 origin 映射，无需另配 Orval。 |
| 独立 Orval 旁路 | 宿主明确选择绕开 AE 主路径 | 宿主自行维护 Orval 配置和生成命令；若函数直接调用宿主 fetch/axios，认证/错误等由宿主负责；若接 AE mutator，则需使用 AE 支持的显式绑定接入点。此路径不属于 AE 的统一治理承诺。 |
| AE 自定义接口定义 | 宿主自愿声明简洁 JSON v1（METHOD/path/参数/响应 schema） | 统一转 OAS3.1 后复用 Orval 与 AE source/diff/runtime；[精确契约/样本](../development/request-api-ae-custom-definition-contract.md)已定，E19 待执行。 |
| AE `http` 门面 | 临时接口、少量特殊调用 | 使用 AE 请求能力，但路径、method 和业务类型由调用处负责。 |
| 宿主 fetch/axios | 宿主需要完全自定传输和拦截 | 最自由；不继承 AE Runtime 的认证、队列、错误和生命周期契约。 |

类型未知时应保留 `unknown`，由调用方验证或逐步补充契约，不虚构类型。该选择不构成对自定义 schema 的强制要求。

## 11. 防抖、重复提交和幂等

- **输入防抖/节流：**属于页面交互策略，由宿主决定延迟、取消旧请求和 loading 展示。AE 提供取消机制或可选通用 helper，不默认延迟业务请求。
- **短时间重复点击：**宿主保持提交状态并禁用按钮。AE 可提供显式请求去重（相同 operation + 宿主提供的 key 可 join/reject），默认不按 body 自动猜测重复。
- **写操作重试：**AE 不应仅根据 method 以外的猜测自动重试非幂等请求。RFC 9110 说明客户端不应在不能确认语义幂等或未执行的情况下自动重试非幂等操作。[RFC 9110 §9.2.2](https://www.rfc-editor.org/rfc/rfc9110.html)
- **可靠防副作用重复：**默认不自动注入 key；宿主决定一次操作的边界，可选 AE helper 生成上下文，或显式传入后端约定的 key。服务端须实现防并发重复执行和结果复用；同一操作重试保留 key，新意图才新建。支持凭据刷新不等于服务端支持幂等。

### 11.1 幂等键、操作上下文与服务端职责（Q4 已决策）

完整细则唯一来源为[公共 API 契约 §0.9](../development/request-api-ae-api-surface-contract.md)，以下为架构约束，当前尚未实现/联调：

| 项 | 契约 |
| --- | --- |
| 谁定边界 | 宿主确定一次业务操作的开始、复用和结束；AE 不按相同 body、调用栈或点击间隔猜测意图 |
| 谁生成 | 宿主可手动提供稳定业务 key，或在开始一次操作时使用 AE 可选 helper 生成 key；不是每次 HTTP 发送重新生成 |
| 怎么传 | helper 通过已有请求选项绑定，或手工单请求 `options.headers`；默认 `Idempotency-Key`，不做全局注入；两处值冲突在发出前报错 |
| 重试时 | 允许的网络重试、认证重放、显式跨调用“重试上次提交”保留原上下文/key/输入；新操作新建上下文；超时、取消不能证明服务端未执行 |
| 作用域 | 上下文绑定业务主体、目标后端/环境和 operation；与队列槽位无关；持久化/跨页面恢复由宿主显式选择 |
| 重试资格 | key 本身不启用写请求自动重试；仍须服务端支持、输入可重建及明确运行期策略，遵守 Q3 重放上限 |
| 后端要求 | 已鉴权的租户/主体/operation/key 隔离，原子防并发执行、内容冲突校验、结果保存/重放，业务写入与结果一致提交；未知结果先查询恢复，不能锁过期后重做 |
| 过期与错误 | 明确保证窗口、400/409 机器码和查询协议；完整记录清理后旧 key 可能不再被识别，客户端不能自动换 key 重试；不承诺跨系统 exactly-once |

helper 精确类型已在契约 §15/helpers 声明冻结；C19 已记录，本地验收见 E9。RuoYi 当前是否支持此协议未验证，不以文档约定替代服务端证据。

## 12. 新实现验收边界

本方案不把旧代码的现有能力或缺陷作为基准。新实现按以下契约独立设计、实现和验收：

| 领域 | 新实现必须满足的验收要求 |
| --- | --- |
| API 生成 | 宿主通过根目录单一 `nds-api.config.json` 声明 source/筛选条件/source→origin 绑定并调用唯一的 `nds-api` 主入口；Orval 在 AE 内部支撑生成；代码固定写入 `src/api/<sourceId>/`，并生成 mutator/index/factory 共用绑定模块；产物纳入 Git，宿主一次初始化后直接使用生成门面，不新增运行时注册表。配置校验失败时不得静默忽略。 |
| Runtime 与 origin | 新 Runtime 支持多个逻辑 origin；生成模块固化 `sourceId→originTag`，宿主运行时为该逻辑 origin 从当前部署配置读取浏览器可访问的 `baseURL`。OpenAPI `servers` 不直接决定路由；生成结果不含环境地址。 |
| 认证 | 凭据来源与 scheme 注入分层；按 OpenAPI requirement 的 operation/document 优先级和 AND/OR 语义解析；支持 origin 继承/覆盖/匿名；不支持项检查时提示、运行时 fail closed；SSE/WS 有独立且明确的认证契约。 |
| 请求与结果 | 以 Ky 为 HTTP 底层；生成 API 支持宿主友好的数据、完整响应和结构化错误获取方式。 |
| 变化治理 | 开发环境可检查远端变化并提示；拉取形成候选版本，报告与已采用版本的差异；只有使用者明确采用后才更新基线并覆盖生成结果。 |
| 批量和重复控制 | 提供有界并发、逐项结果、取消、显式去重和幂等键接入；不默认重试非幂等写操作。 |
| 无元数据 | 保留不依赖接口定义的自由请求路径；宿主可选择 AE 请求能力、原生工具或自定义定义。 |

任何功能均以本稿冻结后的契约和独立验收样例为准。旧代码中的实现、测试结果或 API 名称不能替代新实现的验收证据。

### 12.1 与现有仓库的关系：保留 / 重写 / 忽略

三档定义：

| 档 | 含义 |
| --- | --- |
| **保留** | 与 API 生成/运行时契约无关的基础设施，直接沿用，不改（仅三处必须增补，见下） |
| **重写** | 保留"意图/行为清单"，实现按新契约重做 |
| **忽略** | 明确不作为设计输入，也不迁移 |

**判据一句话**：这段代码的知识是否来自"我们的架构选择"？来自架构选择的（四参数 `request(url, options, origin, inter)`、`inter`、单文件 `generated.ts`、旧配置 schema）一律重写或忽略；来自外部世界的（ky 的坑、SSE 解析、Quasar patch、发布流水线）一律保留。

#### 保留（按类别）

| 类别 | 对象 | 备注 |
| --- | --- | --- |
| 提交/发布治理 | `scripts/governance/`、`check-governance.mjs`、`verify-ci-commits.mjs`、`verify-commit-msg.mjs`、`setup-hooks.mjs`、`config/commit-policy.json`、`governance-exceptions.json` | 与 API 无关 |
| 发布流水线 | `scripts/pack-candidate.mjs`、`run-distribution-ci.mjs`、`verify-distribution.mjs`、`verify-candidate-hash.mjs`、`verify-release.mjs`、`scripts/distribution/` | 与 API 无关 |
| 宿主集成 patch | `patches/@quasar__app-vite@3.10.2.patch`、`patches/README.md` | 升级 Quasar 时复核 |
| 格式与 TS 基线 | `.oxfmtrc.json`、`.editorconfig`、`.gitattributes`（LF 强制是 Q9 的前提）、`ae/tsconfig.json`、`ae/tsconfig.build.json`、`tests/tsconfig.json` | — |
| **diff / 认证夹具** | `tests/fixtures/openapi-p0-base.yaml`、`openapi-p0-revision.yaml`（A3 的最小可回归样例）、`openapi-auth-derived-sanitized.json`、`openapi-auth-multioperation-sanitized.json` | 直接复用，是"基线→候选"的最小样例 |
| 验收宿主 | `playground/` | 忽略其 `node_modules/`、`dist/`、`.quasar/` |
| 仓库基础 | `LICENSE`、`NOTICE`、`.npmrc`、`pnpm-workspace.yaml`、`pnpm-lock.yaml` | — |

**保留不等于原样不动，三处必须增补：**

1. `config/directory-policy.json` 新增一条：登记 `src/api/<sourceId>/` 为"生成目录，禁手改"（阶段 A 已要求）。
2. 三份 `tsconfig` 确认 `include`/`exclude` 覆盖新生成目录，供开发者在本地运行类型检查；本项目不为 `nds-api` 增加 CI 检查、生成一致性门禁或采用审批。

#### 重写（保留意图，不保留实现）

| 对象 | 保留什么 | 不保留什么 |
| --- | --- | --- |
| `ae/src/cli/*` | "宿主根目录找单一配置文件"这个入口约定 | 命令集（按 Q1 重做）、`codegen.js`、`openapi-model.js` 的自研模型 |
| `ae/src/client/http.ts`、`core.ts` | ky 用法经验、错误语义结论 | 四参数签名、`inter` 概念 |
| `ae/src/client/sse.ts`、`ws.ts` | SSE 解析/重连、WS 心跳的踩坑结论 | 认证集成方式（按 §8 重做） |
| `ae/src/client/runtime-config.ts`、`runtime.ts` | "运行期才拿到地址与凭据"这个分层 | `configureNdsRequest` 命名（统一为 `initNdsRequest`） |
| `ae/src/runtime/boot.register.ts`、`index.js`、`install.js`、`uninstall.js`、`prompts.js` | Quasar AE 集成点 | 注入机制细节（按 §4 重做） |
| `tests/http.test.ts`、`lifecycle.test.ts`、`streams.test.ts`、`config.test.ts`、`public-types.ts` | **当作行为清单逐条重写**：每个 case 转成 AC-xx | 断言细节（错误字段会变） |
| `docs/development/host-usage-guide.md`、`ae/README.md` | 章节骨架 | 全部命令块与配置示例（旧 schema） |

#### 忽略（不迁移、不作设计输入）

| 对象 | 理由 |
| --- | --- |
| `ae/src/cli/codegen.js` | 自研 codegen，已由 Orval 取代（C2） |
| `ae/src/client/generated.ts`（单文件产物） | 新形态是 `src/api/<sourceId>/` 目录 + barrel（契约 §7） |
| `request(url, options, origin, inter)` 四参数签名与 `inter` 概念 | 新契约是 mutator `(url, init)` + `bind` 元数据（C4） |
| 旧 `nds-api.config.json`（单数 `source` + `kind`/`location` + `includeTags` + 无 `version`） | 旧 schema，新 CLI 直接落地 `sources[]`（契约 §9.2 已声明不留兼容） |
| `.nds-api/snapshots/ruoyi_local/*` | 旧快照格式（`latest.json` 的 `previous` 链），新模型是 baseline/candidate 双份 |
| `playground/node_modules/`、`playground/dist/`、`playground/.quasar/` | 构建产物 |

逐路径备注（每个文件为什么保留/重写）见[归档的增补稿 §4](request-api-ae-design-supplements.md)；两者冲突时以本节为准。

## 13. 后续实施顺序与本地完成证据

本节是实施依赖安排，不表示本轮开始执行。真正开工须按用户要求新开分支；从适用提交保留工程设施，忽略旧请求 API 实现，不引入迁移兼容或旧生成器回退。阶段可按能力并行设计，但不能在其依赖未成立时标完成。

| 阶段 | 目标与依赖 | 对应本地验收 | 完成证据 |
| --- | --- | --- | --- |
| A 契约核对与实施准备 | 以 Q/C 为边界核对 §14.4 已定 U15，当前 A/U 为 0；核对新分支起点、保留设施、Node22/锁定工具与模板/生成物职责 | 文档一致性；不算产品 E 已通过 | 确定的契约、分支与工具选择记录；本轮未建分支 |
| B 输入、生成与最小执行闭环 | 原生 Swagger2/OAS、自定义 v1→统一规范；命名/参数/完整响应类型→Orval+AE 门面，按显式配置编译可选投影；最小实例、origin 和 HTTP 执行先打通 | E1–E5、E11、E19/E21；联合 E16/E18 | 实际生成并编译宿主调用，业务不写 method/path；无解包配置也有完整提示，原始/完整/显式投影/错误/下载类型与真实请求一致 |
| C 开发环境变化与受管输出 | 在 B 上实现七命令、候选/基线、方向报告、最终路径格式/manifest、项目锁/恢复；generation 只读 adopted | E6/E14/E16/E17/E20/E22，联合 E19/E21 | 失败/中断注入、输出与 baseline hash、投影/版本/原文位置可追溯；使用者自主采用，技术失败不伪装兼容 |
| D 实例、认证与宿主装配 | 最小执行闭环上补齐默认/显式工厂、scheme/resolver、受控恢复；自动客户端 boot/manual、所有权、SSR 客户端和双 bundle | E8/E12/E13/E18，复用 E11/E15 | 新 tarball 的首次 prepare、重复 invoke/HMR/卸载，凭据/请求去向与取消销毁证据；不回退默认实例 |
| E 协议、编排与幂等 | 在选定实例/认证上接入 SSE、WS ticket/4401/4403；batch/显式去重/Q4 上下文及服务端协议；Q13 可选业务策略 | E7/E8/E9/E12/E13/E15/E18，对应 AC 与协议样本 | 真实或本地协议服务的消息/重连/恢复/去重/取消与幂等证据；不把客户端发送成功视为服务端确认 |
| F 构建取舍与 templ 收尾 | 汇总 B–E，在真实生产构建比较静态/source/lazy；完成 templ 接入与跨系统、最低浏览器证据，更新宿主操作文档 | E10 及 E1–E22 未完成项 | 每项记录实际版本、命令、网络/文件/类型结果与缺口；未具环境保持未验证，不以旧候选或文档检查替代 |

新手主路径保持“安装 → 填开发期 JSON 和运行期模块 → pull/apply → 业务调用”；不要求普通宿主手动 createNdsAPI，不额外维护 Orval 配置。默认静态 API 与 source 独立入口为必需，lazy 是否首期交付只由 E10 证据决定。当前 A/E/AC 状态唯一在台账；规范检查/变化治理不进入 CI。

## 14. 已确认结论与实施前待明确细节（A11 文档回填完成）

本节把四项历史确认问题归并为当前结论及其依据，属于文档收尾；Q1–Q13 的已定决策无需重复征求确认。以用户最新决定和现行契约为准，归档评审只保留论证历史，不能用其中旧建议补成“已经确认”。以下区分已定 U14 结论、本轮新增 U15 问题与尚未完成的实现/验收。

### 14.1 四项历史问题的明确结论与依据

| 历史问题 | 按最新决策回填的结论 | 对应契约与正文 |
| --- | --- | --- |
| 一份规范描述多个后端时，是否拆分 source？ | 一个 source 绑定一个逻辑 origin，多个 source 可共享 origin。确需不同运行时 origin 的 operation 按 source 拆分并明确纳入范围；单 source 内 operation 级多 origin 路由不在本期既定模型内。拆分依据是宿主的逻辑路由需求，不是规范 servers 的条目数或路径前缀；不自动拆分或改宿主配置。生成来源与实际 baseURL/代理独立，servers 不直接决定请求地址。 | [配置契约 §3.4/§3.10](../development/request-api-ae-config-schema-v1.md)；[公共 API §0.1/§0.4.1/§0.11](../development/request-api-ae-api-surface-contract.md)；本文 §3.1/§4/§6 |
| 如何发现变化、展示报告，谁决定采用？ | 开发者手动执行一次 check，或直接 pull；首期不做 watch、后台轮询或周期提示，不进入 CI。报告保留 BREAKING/REVIEW/INFO 标签及 L1 摘要、L2 operation 影响、L3 行级差异、L4 代码预演，便于定位影响和决定下一步。用户自主选择采用，默认 pull → apply；只有 apply 推进已采用基线，generate 只按基线重生成，discard 删除候选并保留基线。完整方向性规则与报告 v1 已按 U14-2 冻结为目标，仍待新实现/E17 验证。 | [公共 API §0.2/§7.3/§7.4](../development/request-api-ae-api-surface-contract.md)；[spec 管线 §2.2–§2.11](../development/request-api-ae-spec-pipeline.md)；本文 §3.1 |
| SSE/WS、batch、去重、幂等如何分工？ | AE 提供通用传输、认证注入、连接/队列/取消/销毁、逐项结果和显式接入点；宿主决定订阅、业务状态、请求去重意图及幂等操作生命周期；服务端落实 ticket、事件恢复、确认和真实幂等协议。认证恢复是默认关闭的 Q3 受控能力，幂等按 Q4，不把业务重放/跨接口事务/事件不丢失作为自动保证。Q13 的宿主可选业务分类与解包独立，不自动接管 SSE/WS 消息。 | [公共 API §0.7–§0.9/§0.11–§0.13](../development/request-api-ae-api-surface-contract.md)；本文 §8/§9/§11 为协议及编排细则，公共符号已由契约 §15/A6 汇总 |
| 完全没有接口元数据时，宿主怎样调用？ | 保留可直接使用的自由请求方向：AE http 共享所绑定实例的运行机制，宿主自行维护路径/method；宿主也可直接使用 fetch/axios，自行承担未接入 AE 的认证/错误/生命周期。补 AE 自定义定义或 OpenAPI 由宿主自愿选择，不强制先补。没有规范时返回类型从 unknown 开始，不虚构提示；已有 OpenAPI/Swagger 可直接登记 AE source，不要求另配一套 Orval。自定义定义 JSON v1/schema/转换与诊断已按 U14-4/C32 冻结为目标，见[精确契约](../development/request-api-ae-custom-definition-contract.md)；E19 未执行，不能写成当前可用接口。 | [公共 API §0.10.3/§0.13](../development/request-api-ae-api-surface-contract.md)；[配置契约 §2/§3.3](../development/request-api-ae-config-schema-v1.md)；本文 §10/§7.1.1 |

nds-api 是宿主生成主线，Orval 负责内部生成支撑，Ky 是 HTTP 底层；API 输出仍在 src/api/<sourceId>/ 并入 Git。source→origin 放在既定生成模块中，不恢复 registry.ts；生成 manifest 不参与运行时注册。原始响应、准确类型、可选完整响应及宿主策略按 Q6/Q13，默认不判业务码，不退回旧评审的“完整响应仅在 http”或默认 envelope 嗅探方案。

### 14.2 实施前细节的回填结果

U14-1–U14-4 均已按用户确认形成目标契约，A6/A11 文档完成；原 A 文档待补为 0，U14 剩余为 0。U15 三项均已定，§14.4 保留确认记录；当前 A/U 为 0 不表示新实现或实验已完成。

| 编号 | 已确定的唯一语义来源 | 实施/验收归属 |
| --- | --- | --- |
| U14-1 | 公共契约 §0.4.2、管线 §1.9：多 servers 诊断与运行路由分开 | C29/AC-45–AC-52/E16 待执行 |
| U14-2 | 管线 §2.7–§2.11、报告 schema/样本：方向规则、报告与复现 | C30/AC-53–AC-60/E17 待执行 |
| U14-3 | 公共契约 §15、声明附件：A6、认证和安装/boot | C31/AC-61–AC-70/E18 待执行 |
| U14-4 | [自定义定义契约及 schema/样本](../development/request-api-ae-custom-definition-contract.md)：精确 JSON v1、映射、子集与诊断；来源字段在配置 §3.3、集成在管线 §1.10/公共契约 §16 | C32/AC-71–AC-80/E19 待执行；自由 http 不以补定义为前置 |

新增/改变承诺仍需记录；lazy 首期排期、引擎版本/跨平台交付、资源预算和实际生成/安装行为继续由相应 E 项验证，不将实验选择伪装成已交付。

### 14.3 实施与验收边界

- A11 的完成只表示四项历史问题已归并、证据链接齐备、未明确细节已单列；A6 与 U14-4 文档已补齐；U14-1–U14-4 转入实现/E16–E19 跟踪，不表示新实现或生产能力已验收。
- E1–E22 及 AC-1–AC-112 仍须用新实现执行本地验证；lazy 首期是否交付由 E10 生产构建证据决定。旧候选测试、文档检查或类型片段通过不能替代新运行时、生成器或 templ 联调验收，不引入 CI。
- 后续实施遵循用户已提出的全新分支重做要求；新分支起点、改造路径与保留的工程设施需在实施准备时核对记录。当前任务仅更新文档，不创建实现分支或启动重写，也不要求用户重新确认已经确认的 Q 项。旧 ae/src API 代码不作为兼容/迁移要求或失败回退，按本文 §12.1 保留与请求契约无关的工程设施。

### 14.4 U15 的已确认结论（当前已列 U 为 0）

U14 的文档完成记录保持。2026-11-02 用户确认 U15-1/C33/E20；2026-11-03 确认 U15-2/C34/E21 和 U15-3/C35/E22。当前已列 A/U 为 0；下表记录目标及唯一依据，文档完成不表示新 CLI/生成器/runtime 或 templ 通过。

| 编号 | 已确认目标与唯一依据 | 实现/验收边界 |
| --- | --- | --- |
| U15-1 命名变更与只读生成（已定） | [公共契约 §5](../development/request-api-ae-api-surface-contract.md)唯一维护 N/G/D、alias/接受参数/锁定；[管线 §2.13](../development/request-api-ae-spec-pipeline.md)维护纯命名候选、冻结/报告/事务；固定命名样本为设计附件 | C33/AC-81–AC-90/E20 待执行；generate 不写基线，只有 apply 锁定；不新增 runtime API、命令或 CI |
| U15-2 默认完整响应与可选投影（已定） | [配置 §3.9/schema/样本](../development/request-api-ae-config-schema-v1.md)维护高级语法；[管线 §1.3.1](../development/request-api-ae-spec-pipeline.md)维护生成期匹配/同源计划、类型/失败和报告；公共契约 §0.10.7 维护宿主边界 | C34/AC-91–AC-100/E21 待执行；默认完整 body 和类型自动生成、无需 unwrap；仅宿主主动改变默认返回时配置，不改基线/命名/业务策略边界 |
| U15-3 CLI 读取与 source 选择（已定） | [公共契约 §15.9](../development/request-api-ae-api-surface-contract.md)维护参数/默认范围/读取/状态/退出；[管线 §2.14](../development/request-api-ae-spec-pipeline.md)维护整批输入/发布/恢复和部分输出；[配置 §10](../development/request-api-ae-config-schema-v1.md)维护建议来源有效性，CL01–CL40 为设计附件 | C35/AC-101–AC-112/E22 待执行；init 只建模板，pull 出建议、六命令 --source、单源 JSON，用户自主采用/基线只读及 Q9/C33/C34 保持，无 CI |

U15 三项已分别转 E20–E22，当前无已列 U 待明确；工具版本/分发/预算、lazy 首期等实验仍由对应 E 项据实确定。实现中新发现必须单列、论证并记录，不能用“U 为 0”否认未知风险，也不能据此重开已经确认的 nds-api/Orval/Ky、origin/认证或默认完整响应目标。本轮不启动实现分支或代码重写。
