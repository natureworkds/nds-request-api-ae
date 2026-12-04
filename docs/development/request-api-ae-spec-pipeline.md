# spec 管线：规范化与变化治理

alpha.13补公开常量public-value读空间，与DTO类型独立；新增兼容、改名/删除/值变化有旧读取证据，报告1兼容扩展，无宿主也比较，不新增采用门禁。 [新候选记录](../verification/dev17-alpha13-enum-values-20261204.md)。

E3实测确认x-enumNames/x-enum-varnames有生成消费者，不能去噪；独立值空间比较缺口与REVIEW/宿主提示分列，未改冻结协议。 [E3证据与复现](../verification/dev17-alpha12-enum-extensions-20261204.md)。

> **所属体系**：入口是[目标架构方案](./request-api-ae-target-architecture-proposal.md)（架构基线 · 唯一入口）。本文独立承载 **A2（spec 规范化）+ A3（变化治理）**，是 `nds-api pull / apply / diff` 的内部机理；提案 §3.1 保留结论与约束，不依赖运行期刷新决策 Q3。

- 文档版本：v0.39。
- 状态：**独立设计契约**（B2 已成文；实现状态以任务台账为准）
- 日期：2026-11-08
- 为什么单独一份：这两项的细节量远超提案能承载的粒度。提案 §3.1 只写结论与约束，实现照本文做。
- 关联：[契约](./request-api-ae-api-surface-contract.md)（命令语义与状态转移）、[配置参考](./request-api-ae-config-schema-v1.md)（`response.unwrap` 字段定义）

实施进度：[生成SSE](../verification/rebuild-stream-generated-20261108.md)已接Orval、生成硬检查和采用事务；SSE生成`.stream`，不按普通HTTP文本缓冲。200独立媒体之外的技术适配有定位诊断。[SSE类型比较](../verification/rebuild-stream-types-20261108.md)已补已知ABI；未知结构、any、预算/依赖/历史不足仍保留partial/failed，不能据规范比较宣布客户端完整兼容。

## 文档修订记录

| 版本 | 日期 | 修订内容 |
| --- | --- | --- |
| v0.41 | 2026-12-04 | alpha.13补公开常量public-value读空间，与DTO类型独立；新增兼容、改名/删除/值变化有旧读取证据，报告1兼容扩展，无宿主也比较，不新增采用门禁。 |
| v0.40 | 2026-12-04 | E3实测确认x-enumNames/x-enum-varnames有生成消费者，不能去噪；独立值空间比较缺口与REVIEW/宿主提示分列，未改冻结协议。 |
| v0.39 | 2026-11-08 | 共享嵌套节点先选分支再读输出字段，候选相关组合总量128前置限制；真实严格类型/协议调用补验，完整E21仍待验。 |
| v0.38 | 2026-11-08 | C34生成期匹配、同源类型/计划、路径检查与报告进入实际链路；独立遮蔽预算和嵌套相关性拒绝留证，E21仍开发中。 |
| v0.37 | 2026-11-08 | 已知HTTP/SSE ABI比较与真实.stream旧调用补齐，stream-event分面及协议转换，规则profile1.4；未知仍partial，无CI。 |
| v0.36 | 2026-11-08 | 独立200 event-stream生成/三入口/CLI留证；SSE客户端比较仍partial，混合协议缺口不作为新架构排除决定。 |
| v0.35 | 2026-11-07 | 认证metadata按原始冻结引用记录scheme来源，两个source不共用材料键；生成/宿主/HTTP留证，不新增宿主配置。 |
| v0.34 | 2026-11-07 | E17本地F01–F38逐项证据、多方言/读写上下文与真实生成宿主调用；补历史快照读取和方言上下文诊断，禁网与引擎失败留证；跨平台/新包仍未验收。 |
| v0.33 | 2026-11-07 | 已知HTTP生成ABI的完整客户端比较接入真实G/候选字节：签名/参数、数据/原体/完整响应、错误和公开模型，补真实消费者与环境/历史边界；223项本机回归，非全部E17或安装验收。 |
| v0.32 | 2026-11-06 | 方向性规则升级为带源码摘要的ae-compat/1.1.0，补有界包含证明/反例、具体REVIEW、共享方向聚合、认证与状态覆盖、原文位置和报告语义校验；真实CLI/Orval/类型/HTTP留证，完整验收仍未完成。 |
| v0.31 | 2026-11-06 | 请求encoding/参数序列化的受控矩阵、确定codec与隔离Orval视图落地；保留全模型/原始声明，明确诊断位置、私有query绑定和真实生成/协议/CLI证据，完整验收未完成。 |
| v0.30 | 2026-11-06 | R1/Q6逐状态保留全部响应媒体并按真实解码关联类型，明确无体/错误守卫、参数化声明与SSE阻断边界；关联局部Orval/CLI/HTTP证据，完整验收未完成。 |
| v0.29 | 2026-11-06 | Git LF持久化/实际规则进入代码和状态生成，属性输入并入只读事务、恢复不运行Git；关联真实checkout/漂移/无Git恢复证据，完整E6/E14待验。 |
| v0.28 | 2026-11-06 | 用户确认规范化R3的内部全路径ID/公开分组短名分离；实现来源记录、共享上下文与隔离校验/生成视图，关联真实CLI/Orval，完整交付仍未完成。 |
| v0.27 | 2026-11-06 | 关联R7集合、稳定外部引用标识与原文对象坐标联动的本机证据；原始/规范摘要分开，R3及完整方向/平台验收仍未完成，不改既定语义。 |
| v0.26 | 2026-11-06 | 关联C36的本机TS/JS双视图实现证据，真实拟提交字节、非阻断宿主诊断与partial/不可用边界保持；不改变设计语义，不计完整E23/安装/templ。 |
| v0.25 | 2026-11-05 | 用户采纳 R3-3/C39：浏览器统一阻断、Node 默认拒绝及显式同源逐跳读取；同步错误/宿主/服务端与 RD01–RD28、AC-143–AC-154/E26，持久化协议探针并区分待验收，不开始 SDK 实现或 CI。 |
| v0.24 | 2026-11-04 | 关联用户采纳的 C38 三项收敛，运行期计量/生命周期归资源契约；模型证据与实现状态分开，C36/CLI/基线只读保持，无 CI。 |
| v0.23 | 2026-11-04 | 关联 C37 资源限制的单一语义来源，纠正红队剩余项为仅 R3-3；运行期容量不进入生成/基线，C36/只读 generate 和 report/manifest v1 保持，无实现或 CI。 |
| v0.2 | 2026-10-25 | 明确变化治理和生成检查属于开发者本地工作流；报告 JSON 面向本地脚本/工具，不作为 CI 门禁输入。 |
| v0.3 | 2026-10-25 | 将 Swagger 2.0 纳入首期支持：转换到 OpenAPI 3.0 规范形态后再进入共享规范化管线；定义转换失败的定位诊断要求。 |
| v0.4 | 2026-10-25 | 将 `apply` 定义为带事务日志、旧版本备份和自动恢复的可恢复提交；定义中断后的状态判定与不确定状态保护。 |
| v0.5 | 2026-10-25 | Q3 确定后清理“等 Q3 并入/归档”的过期状态；与架构地图对齐为独立 spec 管线契约，运行期刷新不影响构建期管线。 |
| v0.6 | 2026-10-25 | 按 Q6 保留完整响应契约并派生数据投影，禁止覆盖后丢失原始 body/非默认媒体模型；关联 TBody/TData/status/media，保证变化报告和完整响应类型不受解包丢失影响，纳入 E11 硬验收。 |
| v0.7 | 2026-10-25 | Q7 正式实例工厂及共用适配作为受管输出纳入 apply；项目级写锁协调跨 source 的共享根文件，事务记录逐路径旧/新 hash、备份与安装状态，防止工厂/总入口与基线不一致。 |
| v0.8 | 2026-10-25 | 补充 Q8 生成出口边界：公共生成模块可安全导入、无运行期初始化副作用，产物语法/依赖按已定浏览器目标验收；生成器不把 spec/Node 环境推导为服务端 SSR 或微前端框架适配，不新增平台配置。 |
| v0.9 | 2026-10-25 | Q9/A4 纳入最终路径预览格式化、稳定头与受管 manifest，最终字节 hash 在格式化后计算；apply/generate 共用输出恢复机制，generate 不写基线，增加 baseline-only preview 与保守 L4 分类，登记 E14 本地验收，无 CI。 |
| v0.10 | 2026-10-25 | 按 Q11 既有决策补齐 suggested/sourceId 入库表和精确忽略示例，区分配置建议、规范候选与 adopted baseline；不改变规范状态、采用/生成或事务规则。 |
| v0.11 | 2026-10-26 | 同步 Q13：生成链仅透传 source/operation/实例上下文，不执行宿主策略或生成业务码语义；策略与 unwrap/双类型视图独立，运行期闭包不进入规范、生成指纹或 manifest；E15 待本地验证，既有事务/只读基线规则不变。 |
| v0.12 | 2026-10-26 | A11 核对发现完整严重度规则/方向性样本与报告 JSON schema 尚未独立冻结，纠正“沿用旧评审 12 条”及示例定级误解，指向 U14-2；保留已定 RENAME/R9/Q9 L4 与事务/基线规则，不新增分类决策或实现验收。 |
| v0.13 | 2026-11-01 | 同步 U14-1：R8/B6 与 §1.9 明确 canonical/server 元数据、引用来源、旁路比较摘要和 Orval 隔离生成视图分工；防止仅 server 变化漏报/误采用，保留 DTO 同名字段，引用 AC-45–AC-52/E16，事务/只读基线不变，无 CI。 |
| v0.14 | 2026-11-02 | 用户确认 U14-2：§2.7–§2.11 冻结方向性规则/证据与边界样本、独立客户端影响、报告 v1/schema 和可复现输入；优先验证本地 oasdiff 适配，具体版本/分发待 E17；C30/AC-53–AC-60 登记，用户自主采用、Q9/R9/事务/只读基线不变，无 CI，未计实现验收。 |
| v0.15 | 2026-11-02 | 同步 U14-3/A6：公共精确符号/认证/boot 已定于契约 §15，生成绑定传稳定身份而不执行宿主配置；保留 U14-2 的规则/report v1/输入复现，只增加 E18 验收关联，不改基线/CLI 状态，无 CI。 |
| v0.16 | 2026-11-02 | U14-4/C32 增加 §1.10 输入适配集成：严格自定义 JSON v1 转 OAS3.1 后复用八步；原文/转换位置映射及 inputAdapter 来源记录进入既有候选/采用事务，generate 只读 adopted；E19 未验收，无 CI。 |
| v0.17 | 2026-11-02 | 全量梳理：按 U14-3 保留 security 声明顺序、仅比较视图按集合分析；统一 canonical/比较去噪与 R9、对象键/原始模型规则，明确 responseType 显式有效适配及跨平台安全报告路径；U15 的匹配/命名/CLI 缺口另列，不开始实现。 |
| v0.18 | 2026-11-02 | 用户确认 U15-1/C33，§2.13 补规范＋命名声明的候选等同性、输入冻结/双比较视角和历史不足；与 §5 N/G/D 分工，修正 spec-only noop、候选/生成状态、接受参数和事务/实际 G 记录，新增 E20，未实现，无 CI。 |
| v0.19 | 2026-11-03 | 用户确认 U15-2/C34，§1.3.1 收敛默认 identity/完整类型，显式高级投影的生成期匹配、方言/组合/optional/null/map、同源计划及失败报告；新增 E21，修正无命中即类型错误与按名字误投影成 void 的说法，仅 U15-3 未明确，无 CI，未实现。 |
| v0.20 | 2026-11-03 | 用户确认 U15-3/C35：§2.14 冻结选定读取/批次输入、统一准备发布、部分输出真实来源与多 source 恢复；init 不体检、pull 产建议，纠正单 source 日志/恢复叙述，新增 E22；A/U 为 0，report/manifest v1 不变，无 CI，未实现。 |
| v0.21 | 2026-11-03 | 再次一致性核对后接入实施架构 v3.0，§2.12 区分已定决策和未运行实验；生成/报告/事务唯一语义仍在本文，report/manifest v1、样本及 C/E/AC 不变，无实现验收或 CI。 |
| v0.22 | 2026-11-03 | 用户采纳红队第一项，新增 §2.15/C36：生成物完整性强制阻断，宿主调用影响仅报告；统一 preview/apply/generate、批次与退出规则，修正笼统“类型失败不提交”；新增 TV01–TV10/AC-113–AC-118/E23 待本地验证，report/manifest v1 不变，无实现或 CI。 |

## 1. spec 规范化：白名单 / 黑名单 / 落盘

### 1.1 为什么必须规范化（两个硬依赖）

| 依赖 | 说明 |
| --- | --- |
| **类型与运行时同源** | 保留完整响应 `TBody`，再由显式 unwrap 派生 `TData`；默认返回后者，完整模式同时返回两者。没有 unwrap 时两者相同；不能只替换/删除 envelope 后再虚构原始响应类型 |
| **可 diff** | 若基线存原始 spec，每次后端只改 `description` 或 media type 顺序，diff 就爆；而真正影响代码的字段变化被淹没（评审 P0-2 缺陷二） |

### 1.2 管线固定顺序（8 步，不可换序）

```text
normalize(rawSpec, sourceConfig):
  1. 校验并统一版本  按 spec.format 识别；接受 Swagger 2.0、OpenAPI 3.0.x / 3.1.x，以及 ndsApi:1；Swagger 2.0 先转 OAS3.0，自定义 JSON 经严格结构/语义校验后转 OAS3.1（§1.10），再进入以下步骤；其他版本拒绝
  2. 补 operationId 仅缺失时，按契约 §3.3.1 的完整路径模式写内部 ID；公开短名仍按实际分组派生；已存在则原样保留
  3. 响应契约      保留每个 status/media 的原始响应体模型，派生媒体选择/解析适配视图（见 R1）
  4. 数据投影      按 response.unwrap 派生 2xx 数据视图，关联 TBody/TData/status/media，不覆盖原始模型（见 R2）
  5. 比较去噪      仅在比较视图移除 example/examples、确认无消费者的 x-* 等；保留生成模型/字段提示需要的契约信息
  6. 排序          只排"无语义顺序"的集合（见 §2.4）
  7. 序列化        2 空格缩进、LF、末尾换行、UTF-8 无 BOM、键按字典序
  8. 摘要          契约 sha256 及影响生成的配置/投影摘要 → meta.json
```

Swagger 2.0 转换必须保留可映射的 operation、参数位置、请求/响应 schema、认证定义及服务地址语义。转换器无法表达或验证器发现语义无法安全保留时，`pull` 必须失败并报告原规范中的 JSON Pointer/路径和原因；不得静默丢字段后继续生成。转换后的 OpenAPI 3.0 规范作为 canonical spec 参与后续 `diff` 和 baseline 管理。转换器的具体依赖在阶段 A 锁定，并用 Swagger 2.0 固定样本验证。

2026-11-06 规范化 R3 已细化并进入[本机实现验证](../verification/rebuild-operation-ids-20261106.md)：缺省 HTTP path ID 与公开名分离；共享 Path Item 保留原目标/独立引用上下文，新增字段定位原 operation 对象。root paths/webhooks/components.pathItems 的专用校验视图解决固定校验器对合法引用相邻字段的误拒，并明确拒绝重叠字段；仅 Orval 隔离视图展开非 schema 引用，canonical 不因此丢引用。回调/webhook 既有 ID 保留并占位，不自动生成入站客户端。报告 v1 兼容增加 operationIdDerivations，meta 增加 operationIds；工具输入摘要包含实际算法文件。generate 不重新规范化或写基线，完整媒体/方向/平台验收仍未完成。

第 3 步必须在第 4 步之前：先建立原始 media 到有效解析方式的映射，再对选定响应视图计算投影；不能为了找到 JSON 而删除其他响应契约。

**Q6 的双类型视图是硬要求**：baseline 保留可生成原始响应模型的完整规范化契约，不把解包后视图当成唯一规范。每个 operation/status/media 记录原始/有效 body 类型、投影规则与数据类型的关系；Orval 可使用隔离的模型/数据视图，AE 只生成类型关联和包装，不手改 Orval 输出。具体产物目录随 A4/A6 冻结，必须确保所有已声明响应模型可供宿主类型导入，不能因为投影视图未引用某 envelope 就把它剪掉。

响应解码/`operationPolicy.responseType` 等显式适配作为有效 body 类型的来源也须记录；后端原始文档缺失声明的事实不能被抹掉。`withResponse: true` 的 body 指解码后、投影前的数据，并不要求重放原生 Response 字节流。完整语义见[公共 API 契约 §0.10](./request-api-ae-api-surface-contract.md)。

diff 以完整契约为基础，并单列配置/投影变化：例如外层 `code`/`msg` 或非默认媒体 schema 改了，即使默认 `TData` 不变也不能漏报。原始规范与派生视图都须可追溯，不能只在快照中保存一份永不参与类型生成的原文来冒充已保留类型。

### 1.3 白名单：允许的变换

| # | 规则 | 依据 | 备注 |
| --- | --- | --- | --- |
| R1 | 完整契约保留所有声明的 media/schema；在生成/解析适配视图将适用的 `*/*` 对应到 JSON，多个媒体可显式优先 JSON，不能删掉其他媒体的模型 | 既有 RuoYi 快照 289/313 个 2xx 为 `*/*`；Petstore 有 JSON/XML 并存，说明媒体选择与模型保留是两个问题 | 保留来源/适配映射；不能把未支持媒体静默丢弃或用 JSON 类型冒充；适配行为须在 E11 按锁定 Orval 实测 |
| R2 | 按 `response.unwrap` 为 2xx 派生数据 schema，原始 body schema/模型及逐状态映射完整保留 | RuoYi envelope 与分页需要不同投影；完整模式必须同时有 `TBody` 与 `TData` | 规则用结构匹配；不直接删改原始契约，见 §1.3.1 |
| R3 | 仅缺失时按完整路径模式写规范内部 ID，记录 AE 派生来源 | 用户确认的契约 §3.3.1；与公开分组短名分开，真实 Orval 导出仍只读核对绑定 | **只补不改**：原 ID 保留；先核对全局唯一，真冲突失败，不自动追加编号；公开 G 继续 alias/N/D |
| R4 | 比较视图移除 `example` / `examples` | 减少 diff 噪声 | 原始契约仍保留，生成所需信息不能因比较去噪丢失 |
| R5 | 删除确认无消费者的 `x-*` 扩展 | 减少噪声 | 只作用于比较视图，保留完整契约；不是“删所有 x-*”，见本文 §2.3 与 U14-2 规则 |
| R6 | 仅统一 JSON/YAML 语法层的等价表示（如数字 `1.0`→`1`） | 规范文本差异不能污染类型 | 不得把字符串 `"true"`/`"1"` 转成 boolean/number，不得改变 enum/default/const 的值或类型 |
| R7 | 键按字典序、`required` 数组排序、`parameters` 按 `(in,name)` 排序 | 无语义顺序的集合 | 见 §2.4 的边界 |
| R8 | 规范 server 元数据保留在 canonical 中，移出 API 兼容性比较视图 | servers 不参与运行时路由 | 按契约 §0.4.2/本文 §1.9 做独立诊断，不漏报纯 server 变化，不删除原文或混用完整规范 hash |
| R9 | `operation.summary` 保留作接口说明；operation.description 移出比较范围但保留原文；响应字段说明保留供模型生成 | 既有 RuoYi 快照的短 summary 适合接口 hover，完整 HTML 文本需净化后使用 | 字段/返回结构提示来自 schema→TypeScript 类型，JSDoc 和 `$meta` 补来源与说明；不得把 summary 当作结构提示的替代 |

2026-11-06 R1[局部实现记录](../verification/rebuild-response-media-20261106.md)：生成元数据不再仅选首媒体，Orval逐状态/媒体类型与运行期解码、错误守卫联合验证；完整规范及XML等原始模型保留。HEAD/204/205无体优先；参数化或大小写重复声明明确失败。未完成的请求encoding/参数搬运、投影和完整规则仍待开发，不计E11已验收。

#### 1.3.1 可选投影的编译与执行（U15-2/C34）

**主路径是从完整规范生成完整响应体类型，不要求 unwrap。** 不配置时直接建立 identity 关联 TData=TBody；保留 code/msg/分页/数组等所有声明字段，不进行 envelope 识别，更不要求宿主为了获得提示重复写结构。完整结果按 Q6 提供 HTTP status/headers/url 及 body/data，业务字段不是 HTTP 状态；原始返回类型生成失败与可选投影失败分别诊断。

本节唯一维护匹配计算、类型推导、内部计划与运行时行为；字段/glob/名称来源/Pointer 的精确语法唯一见[配置 §3.9](./request-api-ae-config-schema-v1.md)，机器附件是[response 子 schema](./request-api-ae-response.schema.json)和[固定样本](./request-api-ae-response.examples.json)。其中固定规则/语义/运行样例已有[源码执行记录](../verification/rebuild-projection-20261108.md)；E21完整新包/templ/平台仍未验收。

```mermaid
flowchart TD
    A[完整响应契约与媒体解析视图] --> B[生成原始模型 TBody]
    B --> C{宿主是否显式配置 unwrap}
    C -->|否| D[identity：TData 等于 TBody]
    C -->|是| E[生成期按序匹配并验证选中路径]
    E -->|无匹配| D
    E -->|可确定| F[同一中间表示生成 TData 类型关联及投影计划]
    E -->|非法或无法证明| X[定位诊断；不提交受影响产物]
    D --> G[绑定 operation 与具体实例]
    F --> G
    G --> H[一次请求与一次解码；保留 body]
    H --> I[核心错误检查及宿主可选业务策略]
    I -->|成功| J[执行 identity 或已编译计划]
    I -->|失败| K[结构化异常；保留可用原始体]
    J --> L[TData 或完整 HttpResult]
```

**A. 生成期匹配与作用范围。** 对每个 operation 的有效成功响应 status/media 视图单独计算；只处理已建立 JSON 解析映射的成功 body（包括适配后的 JSON/+json），不凭原始 */* 就假定任意字节可解码。非 2xx 模型、Blob/text/无 body、HEAD/204 以及 SSE/WS 不进入 JSON 解包；声明自相矛盾仍按既有输入规则报错，不被“跳过”掩盖。多个成功状态/媒体仍保持 Q6 的联合与 status/body/data 关联，范围/default 不虚构精确状态。

先全量检查规则语法，再按顺序匹配。hasProperties 检查响应方向的有效 schema 所声明的顶层属性，而非实际 JSON 对象；可选属性也算声明。动态 additionalProperties 不等于明确声明了任意特定字段。响应方向 readOnly/writeOnly、nullable/ref 由对应 OAS 方言解析，不能套请求模型或用 JS Object.assign 合并 schema。

结构条件要求每个可成立的非 null 根分支均为对象并明确声明全部指定属性；有可证明不具备属性/不是对象的分支则为 false，纯 null 也为 false。存在不能解析证明的分支且不能据其他条件确定 false 时为 indeterminate；AND 任一确定 false 可判整体 false，否则不确定不能跳过。首个 true 选中；更早 indeterminate 报 UNWRAP_MATCH_INDETERMINATE，不猜测跳到后续兜底。根 null 分支不用于结构命中，但参与最终类型/取值传播。

名字条件按配置定义的直接命名根 ref 与原名来源计算。inline/根组合没有直接命名身份时为 false；未解析引用仍先按既有 ref 错误处理。不能拿 Orval 名称、AE alias、运行时对象的字段来重选规则。

**B. 投影类型与空值。** 对选中的 Pointer，每一非 null、可成立分支都须有明确声明的可达属性；未声明/仅由字典推测的路径报 UNWRAP_PATH_NOT_DECLARED。允许整根 identity 和返回已声明 unknown 叶子；不能从 unknown 内继续证明字段存在。允许返回整个数组，不穿数组取元素；复杂结构无法安全分析报 UNWRAP_UNSUPPORTED。合法递归按引用图及有界解析处理，不全树展开，超预算明确诊断。

| 原始 body 类型示意 | path / map | 精确 TData |
| --- | --- | --- |
| `{data:User}` | /data | User |
| `{data:User或null}` | /data | User 或 null |
| `{data?:User}` | /data | User 或 undefined |
| `{data?:{user:User}或null}` | /data/user | User 或 null 或 undefined |
| `{data:User}或null` | /data | User 或 null |
| `{data:User[]}` | /data | User[] |
| `{rows?:User[],total:number}` | map 为 items→/rows、total→/total | `{items:User[]或undefined,total:number}`；items 键必有 |

表中“或”为 TypeScript 联合。中间属性按契约合法省略则传播 undefined，合法 null 则停止遍历并传播 null；不补默认值、不把省略改成 null。OAS3.0 nullable 按同一 Schema Object 的显式 type 等语义解析，3.1 按其 JSON Schema 方言处理，不能简单全局替换 nullable。[OAS3.0 Schema Object](https://spec.openapis.org/oas/v3.0.4.html#schema-object)

map 对非 null body 构造新顶层对象，每个输出键都创建，即使值是 undefined；整体可为 null 的根 body 实际是 null 时，整个投影仍为 null，不构造伪分页对象。各值可复用原对象引用，不默认深复制；只读取自身属性，使用安全的数据属性写入，不能因 __proto__/constructor 等字面字段触发原型读写。

allOf 必须按约束交集分析，不能简单覆盖属性或忽略封闭对象限制。oneOf/anyOf 仅在同一已选计划对各分支均成立时，逐分支求完整结果再组成联合；map 不独立打散各字段联合而丢相关性。可证明的普通对象组合支持；条件/动态引用/无法证明的组合报 unsupported。不对实际 body 动态选择“data 壳”或“rows 壳”；异形联合可保持原始联合，或由宿主在已生成准确类型上封装。[JSON Schema 组合语义](https://json-schema.org/understanding-json-schema/reference/combining)

**C. 类型与运行时同源。** 同一投影中间表示派生 TypeScript 类型关联和运行时常量计划；原始模型由 Orval 生成，AE 输出关联/包装，不文本修补 Orval 产物，也不要求宿主逐接口补 DTO。JSON Schema 没有 undefined 值类型，因此 optional 传播不能仅靠把 Orval 响应 schema 替换成叶子来冒充准确；必须在真实生成签名验证联合及 map 的“必有键、值可 undefined”。物理输出方式随阶段 B 探针确定，但 Q6/C34 精确性要求不能降级。

计划只包含稳定 operation/status/media 上下文、解码后的字段路径及必要的 optional/null/容器信息；不内嵌真实业务值或凭据，不带完整规范或 glob 引擎到浏览器，不从 URL 反查 source，不用 manifest 注册运行时。静态/source/显式工厂及已交付的 lazy 均使用同一已编译定义并绑定所选实例，不改变 Q7 所有权或新增公共配置字段。

运行时一次解码后先保存 body，执行核心 HTTP/认证检查与宿主可选业务策略，成功后才执行计划。只对投影所需路径检查自身属性、可访问容器及许可的 missing/null；必填缺失/禁止 null/中途遇不允许的标量等可确定违约时报错。联合分支无法凭计划区分时，只检查所有可行分支均违反的条件，不声称完成整个 DTO 或 oneOf 排他校验；类型正确性的前提仍是服务端遵守规范。无 unwrap 不额外引入完整响应 schema 校验。无元数据的自由 http 不嗅探响应字段、不自动套 source 解包。

当前源码物理实现：生成器在Orval变换前分析规范，保留直接ref原名；同一selector与guard IR分别输出类型关联和运行期常量。匹配/遮蔽分析与已选计划编译使用独立预算，后续规则不能耗尽已选计划额度。候选分析上限为8192扩展节点、48层展开、128组合分支；选中路径最多64层/256字段，glob DP最多100万状态转移，均为技术预算而非生产性能校准结果。

根联合及嵌套map均逐完整分支关联输出；共享中间节点先选定联合/缺失/null分支，再读取其所有输出字段。只拆解中间节点，不把叶子值联合无谓展开；可选中间值缺失使受影响的map键同时为undefined，合法null使其同时为null，键本身仍存在。Orval的原始模型不改写。独立中间节点的候选分支相乘、根分支相加；保守计入optional/null分支，总计超过128即在类型输出前报UNWRAP_UNSUPPORTED，不新增调高预算的宿主配置。[真实Orval和严格宿主验证](../verification/rebuild-nested-projection-20261108.md)覆盖OAS3.0/3.1、exactOptionalPropertyTypes开/关、独立节点和128分支编译/256分支拒绝；这不是任意组合或生产性能保证。运行时仍只检查所选路径，不能把它当成完整JSON Schema/oneOf排他验证。

**D. 诊断与报告。** 以下是 C34 的机器码目标，产品实现待 E21；不新增错误 kind 或异常继承层。

| 机器码 | 条件 / 行为 |
| --- | --- |
| UNWRAP_RULE_INVALID | response/rule/glob/Pointer 通用语法或 always 顺序非法；配置阶段拒绝 |
| UNWRAP_MATCH_INDETERMINATE | 尚未有规则命中而更早条件无法确定；明确无法证明之处，停止受影响生成 |
| UNWRAP_PATH_NOT_DECLARED | 已选路径在某可成立分支无明确声明/无法继续进入 unknown；不能改为可选字段或静默原样 |
| UNWRAP_UNSUPPORTED | 数组内部遍历、无法安全处理的组合/方言结构或预算限制；列出限制，不静默 any |
| API_RESPONSE_PROJECTION_INVALID | 运行时可确定的投影路径违约：ApiParseError，kind=parse、phase=parse；保留可用原始 body/HTTP 上下文，日志脱敏 |

默认/完整模式对同一失败都 reject，不在投影失败后谎称成功并退回 TBody，不二次读取 Response。生成诊断含 source、规则索引/config Pointer；适用时加 METHOD/path、status/media、原文 Pointer及建议，原文映射复用 Swagger/自定义适配。重复 JSON 键沿既有严格配置解析错误处理。

配置为空时报告写“identity，未启用投影”，不输出要求配置的警告。有规则时逐响应视图记录选中规则及理由，区分 path/map/identity、未匹配原样、非适用跳过及失败；计数单位明确为响应视图，不混用 schema/operation 个数。晚于首选且可确定命中的规则标遮蔽，零选中规则提示未使用，均不阻断、不强迫补配；未知的后续条件不影响已选规则，不能冒充“已命中”。既有 report v1 findings/evidence 引用承载摘要，完整定位留安全报告，不另改协议字段或版本。

投影变化独立报告真实 TData/导出变化，原始 TBody 变化仍不漏报，不归为 FORMAT_ONLY；实际字节/格式/元信息按 Q9/U14-2 判定。generate/preview 使用 adopted 完整契约加当前合法投影配置，保持 synced 状态约束及基线只读；候选 diff --code 使用已冻结输入，只有 apply 推进基线。unwrap 配置变化继续 L4，不扩张 C33 纯命名候选判等，不自动读取远端、回写配置或采用建议。

**E. 后续实施顺序与验收。** 先完成结构 schema/严格语法，再实现有原名来源的方言/ref 响应视图，随后编译投影 IR→类型关联/计划，最后接入统一执行器、报告与本地宿主。固定 UP/UN/US/UR/UI 样本、AC-91–AC-100/E21 联合 E11/E12/E14/E15/E17–E20；必须用真实 CLI/Orval/生成调用类型正反例和协议服务验证，不以本轮 JSON/schema 文档检查计完成。Node22/macOS/Windows、真实新包/templ 留证，缺环境明确未验证，无 CI。

#### 1.3.2 一个不能靠规范解决的缺口：二进制下载

RuoYi 有 **22 个 2xx 完全没有 `content`**，抽样全部是导出/模板下载（`POST /workflow/leave/export`、`POST /system/user/importTemplate`、`POST /workflow/category/export` …）。spec 里没有 `application/octet-stream`，任何规范化都推不出"这是 blob"。

处理方式（**Q2 已决策 A，`operationPolicy` 进 schema v1**，字段见[配置参考 §3.8](./request-api-ae-config-schema-v1.md)，论证见[归档的《`operationPolicy` 设计阐述》](../archive/request-api-ae-operation-policy.md)）：

- operationPolicy.responseType 只有显式设置才覆盖有效解析/类型视图；blob 在 OAS3.0 可用 binary schema，在 OAS3.1 使用对应原始二进制媒体语义；void 只使有效响应无数据。完整原声明/原模型和覆盖来源保留，不把适配写成原文事实，不因缺省把所有响应改成 JSON；
- 不配时默认 `json`，生成返回类型 `void`，并在报告里单列一行"22 个 operation 无响应声明，多为导出接口，如需 blob 请配 `operationPolicy.responseType`"；
- 仅 `pull` 会把这类接口及需人工确认的匿名候选建议写进 `.nds-api/suggested/<sourceId>/operation-policy.suggested.json`，形状与配置一致、可直接粘贴；分级规则与报告格式见[配置参考 §10](./request-api-ae-config-schema-v1.md)。

这是"规范改不动后端"的又一例，也说明 Q2 的收益不止 auth。

#### 1.3.3 请求 encoding、参数序列化与单一编码计划

本节是当前受控实现范围，验证和宿主例子见[请求编码记录](../verification/rebuild-request-input-20261106.md)；未覆盖范围不宣称已支持。输入仍走完整canonical、同一Orval和实际生成树强检查，不另写DTO/模板后处理补类型。

| 范围 | 现行规则 |
| --- | --- |
| 请求媒体 | JSON→urlencoded→multipart→text→其他二进制，同级按媒体键排序；函数仅采用所选媒体的实际类型，其他原始模型保留，无运行期codec切换新选项 |
| JSON/text/binary | JSON单次序列化；文本使用string，二进制使用Blob/File；显式具体媒体与Blob.type冲突时失败，通用octet-stream不做文件内容嗅探 |
| urlencoded | 无style时按字段contentType（含默认）编码：对象JSON、标量文本、数组重复字段；显式style/explode/allowReserved按query式规则，contentType不再改变其结构规则 |
| multipart | 原生FormData边界；数组重复分部、对象JSON Blob、文件及文件数组；明确contentType/允许列表/范围，保留File.name；禁止宿主篡改Content-Type，不伪造分部头 |
| 参数 | path simple/label/matrix；query form/平面deepObject/spaceDelimited/pipeDelimited；header simple；单媒体JSON/text/plain content沿schema生成类型后实际编码 |
| 省略与错误 | 不注入default，保留0/false；可选空数组省略，required/minItems违规拒绝；无声明nullable、稀疏数组、嵌套样式/不可序列化值、含糊分隔或展开冲突在发网前失败 |
| 原生限制 | Cookie参数、自定义multipart分部头、raw urlencoded Blob、multipart传输编码、不可证明的表单组合，以及当前不支持的媒体/content形式明确失败，不猜测或静默降级 |

数据先编码，再插入结构分隔符；label/explode的数据点号单独转义。allowReserved保留适用字符/合法percent triples，仍保护查询结构字符。结果走私有generated绑定；SDK追加query认证时不重新打印整份query，所有同名已有值必须一致。运行路由依旧只由origin/baseURL决定。

原始模型完整生成；私有Orval视图将请求inline schema提升为稳定名字，以便选择一个媒体仍保留其余模型。参数content的等价schema只给Orval生成类型，原content与编码计划继续保留；Accept/Content-Type/Authorization参数声明按OAS忽略。不能拿这个适配回写canonical、丢掉其他模型或扩张公开API。

生成诊断使用有效规范Pointer，保留path级声明和operation覆盖的位置；没有显式encoding时定位schema，不编造不存在的配置字段或原文件行号。准备失败为ApiConfigError，关联source/operation和具体参数/字段；未知额外字段不把业务键/原始值暴露到默认错误序列化。完整schema/业务校验仍由服务端负责。

仅在准备完成、生成物强检查等全部成功后进入原事务；失败不发布代码/基线或清掉候选。generate仍只读已采用基线，JSON配置/CLI/format/manifest/变化报告协议不增加字段，不引入CI。

### 1.4 黑名单：禁止的变换

| # | 禁止 | 为什么危险 |
| --- | --- | --- |
| B1 | 改 `path` 或 `method` | 破坏 operation 身份（契约 C5：身份 = method + path），等于所有历史基线失效 |
| B2 | 增删改 `parameters`（名称、位置、required、类型） | 生成签名直接变形；且会让"后端没变但前端类型变了"无法归因 |
| B3 | 改 `requestBody` | 同上 |
| B4 | 改 `operation.tags` 或 `tags[0]` 的顺序 | `tags[0]` 决定分组（契约 C7）。重排 = 静默改变命名空间，是 BREAKING 却不报 BREAKING |
| B5 | 改 `components.schemas` 的键名 | 会改掉 Orval 生成的类型名，宿主 `import type` 全断 |
| B6 | 改 canonical/原始规范中的 server 声明来迎合部署 | 运行期地址由宿主配置；原始元数据要供诊断。仅隔离生成视图可按 §1.9 屏蔽生成器的地址提取，不改变规范事实或模型同名字段 |
| B7 | 删 operation 来做 tag 筛选 | 筛选是 Orval 的 `filters.tags` 职责；改 spec 会让"这个接口不存在"和"这个接口被过滤"无法区分 |
| B8 | 改 `security`（除 `operationPolicy` 显式注入 `security: []`） | 认证语义是后端契约，前端不能猜 |
| B9 | 改非 2xx 的 `responses` | 错误体类型由后端决定，改了就与真实响应不符 |
| B10 | 内联 `$ref` | 单个 schema 改动会放大成几十处 diff（评审已列） |

### 1.5 落盘与幂等约束

| 约束 | 内容 |
| --- | --- |
| 位置 | `.nds-api/normalized/<sourceId>/openapi.json`（由 `pull` 写，`generate` 只读） |
| 幂等 | `normalize(normalize(x))` 必须逐字节相等——这是"排序/去噪规则写全了"的唯一可验证判据 |
| 确定性 | 同一输入两次运行输出相同（不依赖时间、不依赖 Map 迭代顺序、不写 `fetchedAt` 进正文） |
| 与 baseline 的关系 | baseline 存的就是**规范化后的** spec，不是原始 spec；原始 spec 只在候选里留一份供排查（`.nds-api/candidates/<id>/openapi.raw.json`，不入 Git） |

### 1.6 与 `operationPolicy` 的边界

| 能力 | 归谁 | 说明 |
| --- | --- | --- |
| 解包、媒体类型归一、排序、去噪 | A2（本文 §1） | 纯机械，无判断 |
| 强制匿名、换 provider、blob/void 响应 | `operationPolicy`（**Q2 已决策 A**） | 需要人声明，因为规范里没有事实 |

A2 不读 `operationPolicy`；`operationPolicy` 作为**规范化之后**的第二遍改写，单独产出 `normalized/policy.json`，与 `openapi.json` 分离，便于 diff 时区分"后端变了"和"我们自己的覆盖变了"。字段定义见[配置参考 §3.8](./request-api-ae-config-schema-v1.md)，优先级链与生成期固化见[契约 §0.4](./request-api-ae-api-surface-contract.md)。

Q13 已明确业务分类不属于规范化或 operationPolicy：编译产物仅透传 sourceId、逻辑 origin 与稳定 METHOD/path 到选定 runtime，由运行期策略判定。不得修改 Orval 业务返回逻辑、按字段名猜业务码或让 CLI 执行宿主策略函数；运行期 default/source/operation/单次覆盖统一见[公共 API §0.13](./request-api-ae-api-surface-contract.md)。source 独立入口不反向导入总门面验证其他 source，factory 仍按 Q7 绑定实例。

生成期 TBody/TData/status/media 关联与 unwrap 规则保持；策略开关只影响 resolve/reject，不缩窄 code/nullable、不删错误模型、不变更原始契约或另造业务 schema。运行期策略代码/闭包不进入 spec/config hash、snapshot 或 manifest，修改它不要求重新生成；unwrap 等生成配置变化仍进入既有 L4，generate 不改基线。共用适配模板本身升级则按实际最终字节/模板 profile 记录并审阅，不能冒充纯元信息变化。E15 联合 E11/E12 验证透传和类型，当前未实现，不进入 CI。

### 1.7 生成出口的平台边界（Q8 已定）

本管线在 Node 开发工具中生成代码，不在生成时创建运行期实例或固化当前用户凭据。按[公共 API 契约 §0.12](./request-api-ae-api-surface-contract.md)，api/factory/source/DTO 及传递依赖在 import 时不得触发浏览器全局访问、初始化、认证读取或网络/连接副作用；实例选择仍遵守 Q7。产物语法与锁定依赖须满足 Q8 浏览器目标，通过本地 E13 验证，不能用生成/类型检查成功替代平台验收。

SSR 客户端 boot 和同页多应用所有权属于宿主运行期装配，不从 source URL、OpenAPI servers 或 CLI 所在 Node 环境自动推导；不为每个子应用复制 source/DTO，不为服务端 SSR 请求或特定框架生成未经约定的适配。首期范围外与平台诊断由契约统一定义，本管线不另设平台 JSON 字段或 CI 门禁。

### 1.8 Q9/A4：规范化与生成格式化分工

规范快照继续使用本节冻结的 canonical 规则；宿主格式器不参与 specSha256 计算。生成源码/模型、source/共用入口和 `src/api/nds-api.manifest.json` 则按[公共 API 契约 §7.3/§7.4](./request-api-ae-api-surface-contract.md)执行受控格式化与清单校验；其字段、文件头、profile、所有权与差异类别只在契约维护。禁止语义改写 Orval 输出，允许在预览阶段按正式路径的风格规则打印。

统一生成出口顺序：固定 baseline/candidate、生成配置、名字映射及实际格式环境 → Orval + AE 模板生成预览 → 按最终路径解析配置并格式化 → 生成物完整性/产物检查及单列宿主影响 → 计算最终文件字节 hash、生成并格式化 manifest → 再检查引用/清单完整性 → 展示生成摘要 → 同一事务提交。类型检查的阻断范围唯一见 §2.15。manifest 的格式 profile 不含其自身 hash，消除循环。格式失败、配置/输入在预览后变化、非法输出或未知文件冲突都在提交前停止；不在正式目录上格式化，也不自动运行整仓 fmt/语义修复脚本。

每次操作使用独立预览子目录，避免并发预演互相覆盖；临时目录名不进入生成源码、profile 或 manifest。锁内提交前复核固定输入及正式旧版本 hash，不能以另一个预演后来覆盖的文件作为本次已审阅结果。

### 1.9 多 servers 诊断与生成视图（U14-1 已定，待实现）

规则唯一来源是[公共 API §0.4.2](./request-api-ae-api-surface-contract.md)：复用校验/引用/Swagger 转换的来源映射，按既有 include 计算纳入集合而不删除原文 operation，再收集有效声明、比较事实和输出诊断。诊断不请求声明 server，不向它转发规范下载凭据，也不根据检测结果更改 source→origin、路径、运行期配置或认证。

来源映射须在缓存/转换前保留原文档标识、声明 Pointer 和可安全使用的原基址；Swagger 2 同时保留原 host/basePath/schemes 定位。禁止把 .nds-api 缓存路径当作 server 相对基址。复用既有资源快照/元数据承载来源信息，不新增运行时文件或独立采用状态机；基线来源缺失或不能无损安全保存时标 partial，不能用当前 URL 或脱敏后 URL 伪造旧来源。

canonical 规范继续保留 server 元数据与其顺序，完整 specSha256/事务 hash 的用途不变。API 兼容性比较视图排除的是识别到的规范声明位置，不是所有名为 servers 的字段；服务器事实/诊断可计算独立旁路摘要，合并接口身份和相同候选集合时不因数组重排产生新的路由结论。完整规范、资源来源、分析版本不同须能解释诊断差异，旁路摘要不替代输入/事务完整性依据。

纯 server 变化会改变保留该字段的规范完整性摘要；pull 应保留相应候选/报告供自主采用，不因 API diff 为空丢弃这类事实。check 若只取得远端版本信息，只提示版本变化并引导 pull；取得完整内容/可靠缓存后才细分 API/server 变化。仅原解析来源变化、canonical spec 相同的情况可以报告诊断变化，但本项不新增候选状态或重写 baseline；沿用既有 noop/采用规则，不声称已采用新来源。generate/preview 只从已采用基线及其来源作分析；缺来源保持 partial，不转而读取远端或候选。

Orval 的规范 base URL 提取由 AE 控制，并用真实产物验证 root/path/operation 元数据全部不能进入执行路由。若配置不能完全隔离，AE 可在独立生成消费视图中屏蔽识别到的规范 server 声明，必须保留完整 canonical/原文用于诊断；不得全树删同名 key、改 DTO 或文本修补 Orval 输出。生成模型/TBody/TData、stable path、factory/source 入口遵守原契约。纯元数据时须实际比较字节与 manifest，再按 Q9 分类；不允许用“servers 不路由”作为跳过生成检查或隐藏代码变化的理由。

新诊断记录复用现有 report.md/report.json；最小字段与等级见契约，完整 report JSON 的版本/外壳见本文 §2.9（U14-2/C30），公共导出类型已由契约 §15/A6 汇总。apply 的 metadata-only 更新仍走同一输出/manifest/baseline 事务；warning 不新增批准门禁，generate 不修改基线。C29/AC-45–AC-52/E16 仅为已定目标和待执行本地验收，不引入 CI。

### 1.10 自定义定义输入适配（U14-4/C32）

精确语法/映射/媒体/参数/诊断及来源字段唯一见[自定义契约](./request-api-ae-custom-definition-contract.md)，结构以其 schema 附件为准；此处只规定接入点。先依配置 §3.3 分离 file/url 与 format，再严格解析→结构检查→语义检查→转换 OAS3.1.0→标准规范校验；通过后沿八步、R1/R2/R9、Q9 格式/manifest 和 U14-2 报告主线，不直接另写生成器、不语义修补 Orval 输出。

自定义原文在候选 definition.raw.json；规范化仍 openapi.json。原生 openapi.raw.json 约定不变。自动生成 inputAdapter 的格式/定义版本/转换器/schema/原字节摘要与非敏感位置映射，纳入既有 adopted 输入快照和同一恢复事务；manifest/profile 关联既有输入摘要，不加入动态凭据或第二事实源。raw 不入 Git，adopted 的非敏感输入/位置资料按 U14-2 既定入库。缺失旧来源明确 partial，不临时读取远端/手写文件补造历史。

转换/校验失败不形成部分合法候选，不损坏旧候选、不触碰 baseline/names/meta/正式产物；可保留临时脱敏诊断，不擅自 discard 或覆盖未采用候选。check/pull/diff/apply/discard/generate 语义不变：本地定义编辑后也先 pull，apply 唯一推进，generate 不读当前定义/候选，不反写宿主配置。格式/转换器升级及输入格式切换沿既有分层报告和稳定名字规则，不重置 source 身份。跨 source 重叠只提示，不隐式 merge 或新增采用门禁。

自定义输入不产生 servers；U14-1 不因此添加真实服务器。无元数据自由 http、Q6 原始/解包类型与完整响应、Q7 显式实例及 Q13 宿主策略保持。C32/AC-71–AC-80/E19 登记待实现/本地验证，不计 schema 检查为生成器/templ 验收，不引入 CI。

## 2. 变化治理：状态 / 基线 / canonicalize / diff

### 2.1 状态模型：3 个实状态 + 1 个推导态

状态不另落盘，由 baseline/candidate 是否存在及规范＋命名声明的采用等同性推导（§2.13）；不再只看 specSha256，不建立第二事实源。

| 状态 | baseline | candidate | 相同 | 说明 |
| --- | --- | --- | --- | --- |
| `empty` | 无 | 无 | — | 只能 `pull` |
| `synced` | 有 | 无 | — | 可 `generate`（幂等）、可 `pull` |
| `reviewing` | 有，或首次尚无 | 有 | 否，或首次不可比 | 必须 diff/apply/discard 之一；生成/preview 均不读取候选 |
| `noop` | 有 | 有 | 是 | 规范与待采用命名声明均未变，清本次等价候选，等价 synced；只看规范未变不足以判断 |

```mermaid
stateDiagram-v2
  [*] --> empty
  empty --> reviewing: pull（首次，无基线可比，直接成为候选）
  synced --> reviewing: pull（规范或命名声明改变）
  synced --> noop: pull（规范和命名声明均相同）
  reviewing --> reviewing: pull（沿既定候选保护）/ diff（只读，可重复）
  reviewing --> synced: apply（校验→生成→事务提交→推进基线→清候选）
  reviewing --> synced: discard（删候选，基线不动）
  noop --> synced: 自动（候选即基线，清掉即可）
  synced --> synced: generate（按基线重生成，幂等）
```

三条硬规则：

1. **`generate` 只读 baseline，永不读 candidate。** 否则会出现"看着候选代码跑通测试，以为已采用"。
2. **`apply` 是唯一推进基线的命令。** `pull` 不推进，`diff` 不推进，`generate` 不推进。
3. **生成/格式化/生成物完整性检查失败时基线不推进，正式源码与 manifest 不替换；宿主调用影响按 §2.15 仅报告，不作为提交条件。** 正式提交阶段按 §2.2a 的事务日志执行；单次 rename 的原子性不等于生成目录与 baseline 的跨目录事务原子性。

### 2.2 命令与状态转移

| 命令 | 允许的状态 | 结果 | 是否写基线 |
| --- | --- | --- | --- |
| `pull` | empty / synced / noop / reviewing | 写 candidate + report | 否 |
| `diff` | reviewing | 只读，打印/落报告，可重复执行 | 否 |
| `apply` | reviewing（含纯命名配置候选） | 显式 alias/所选推导建议形成最终 G，生成/提交并锁定 N，清候选 | **是** |
| `discard` | reviewing | 仅删候选，不回滚配置或此前 generate 的代码 | 否 |
| `generate` | synced | 基线规范/N＋当前配置得到 G，提交代码/manifest；preview 仅预览，两个接受参数均拒绝 | 否 |
| `check` | 任意 | 仅选定 file/url 与基线同口径检查；未采用/变化/未变/失败分开，不发布候选或建议 | 否 |

> **Q1 已决策为 B（2026-10-24）**：默认路径 `pull → apply`，`diff` 保留为独立命令（不降级为 `apply --dry-run`），`generate` 保留为"按基线重生成"。上表即该决策的落地形态，已同步到契约 v1.4 §0.2 与提案 v2.2。

### 2.2a `apply` 的可恢复提交协议

生成目录和 baseline 位于不同路径，文件系统不能把两处更新合成一个原子操作。因此，`apply` 不承诺跨目录“原子提交”；它采用**持久化事务记录 + 前后版本备份 + 幂等恢复**，使中断可检测、可恢复，且恢复后生成代码与 baseline 一致。

单 source apply 事务记录位于 `.nds-api/transactions/<sourceId>.json`；多 source 使用 §2.14 的 batch 记录统一持有所有参与项及共享路径，不逐项独立提交。记录至少保存 operation=`apply`、transaction ID、candidate/spec hash、旧/新生成目录 hash、旧/新 baseline hash、备份与暂存路径、当前阶段。Q9 的 generate 输出事务另见 §2.2c，operation 必须明确，不能将 generate 误恢复成 baseline 提交。每次写入阶段标记都采用临时文件加原子 rename；旧生成目录和旧 baseline 在整个 apply 事务提交成功前保留。恢复和提交期间按下文顺序先取项目级写锁、再取 source 互斥锁；已有有效锁时命令不得修改该 source，锁状态无法确认时不得擅自删除锁。临时目录与目标目录必须位于可执行原子 rename 的同一文件系统；否则在修改宿主文件前失败。

**Q7 的共享输出约束**：`src/api/factory.ts`、总 `index.ts`、AE 托管的共用适配及已实现的 lazy 入口，和 source 目录一样属于受管生成产物，不由宿主手工维护。聚合文件从本次拟生成/采用状态与未选 source 的实际已生成入口组合，保留其已采用规范来源；按 §2.13/§2.14 核对实际 G，不能用未执行配置或基线 N 替代现有导出，也不能只凭本次 source 覆盖掉其他导出。

**Q9/A4 的清单约束**：`src/api/nds-api.manifest.json` 同属共享受管输出，其真实旧/新字节 hash、暂存与备份必须进入该事务；manifest 中 files 的 hash 不替代事务日志，manifest 自身不列入 files。删除仅限清单明确拥有、旧 hash 已核对且已列入计划的文件；未知文件/手改内容不能因 Orval clean 或目录替换而被清除。事务恢复使用实际字节，不使用 FORMAT_ONLY 的比较归一 hash。

因为多个 source 会修改同一组根文件，所有生成写操作/恢复统一先取得宿主项目级写锁，再取得 source 锁；不得仅靠各自 source 锁并发写共享根。写入前检查该项目下未完成事务，先恢复再继续；未知锁状态按既有规则保留现场。事务记录须纳入所有受影响共享路径的旧/新 hash、备份与安装进度，不能只记录一个 source 目录。

恢复时逐路径识别旧/新版本；已知旧新混合状态须按日志幂等完成或回滚为一致版本，任一路径出现未知 hash 则停止写入。source、factory/总入口和 baseline 全部一致后才标 COMMITTED；E6 须覆盖不同 source 并发和共享根写入边界中断。本规则仍是可恢复事务，不宣称跨路径原子性。

```text
apply:
  1. 先检查并恢复同项目未完成事务；单 source 按本节，多 source 由 §2.14 协调；无法判定时停止并保留现场
  2. 读选定 candidate + baseline；显式命令表达采用意图，形成整批计划并显示影响，不新增交互审批
  3. 按 §1.8 生成/格式化 preview，执行 §2.15 的生成物完整性检查、清单/产物检查并展示宿主影响；硬检查失败不触碰正式输出/manifest/baseline，宿主影响不阻断
  4. 写事务记录 PREPARED，并保存旧输出、旧 baseline 与新输出/baseline 的校验信息
  5. 持久化阶段 OUTPUT_COMMITTING；用备份和同文件系统 rename 安装新生成目录
  6. 持久化阶段 BASELINE_COMMITTING；以临时文件/目录 + rename 写入新 baseline
  7. 校验正式输出与 baseline hash 均匹配事务记录，写入 COMMITTED
  8. 删除 candidate、备份和事务记录；报告归档
```

在任何 nds-api 命令读取/修改 source 状态前，先检查同一项目未完成事务；下表的“输出”包括 source 与共享根产物，须按逐路径旧/新 hash 和安装清单恢复，已知旧新混合不能当作无事务的新状态：

| 磁盘状态 | 恢复动作 |
| --- | --- |
| 新输出尚未安装，旧 baseline 匹配，旧输出或其备份匹配记录 hash（rename 中断时正式目录可暂时缺失） | 恢复旧输出到正式目录，保留 candidate，清理事务记录后允许重试 `apply` |
| 新输出已安装，但 baseline 仍旧 | 从备份恢复旧输出，保留旧 baseline 和 candidate；报告本次采用已回滚 |
| 新输出与新 baseline 都匹配 | 视为已提交，完成清理，不回滚 |
| 新 baseline 已写入，输出仍匹配记录的旧 hash 或缺失，且新输出暂存 hash 正确 | 从事务暂存安装新输出并复核；成功后完成提交 |
| hash 与记录中的旧/新状态都不匹配 | 不自动覆盖任何文件；保留事务、候选和备份并阻断写操作，给出人工恢复所需路径与 hash |

每个 `nds-api` 命令在读取 source 状态前都先检测并尝试恢复未完成事务；恢复成功后才继续命令。若恢复条件不满足（包括输出 hash 不属于记录的新/旧版本），所有命令都停止并报告事务路径、观测到的 hash 和备份位置，不能将半提交状态呈现为稳定基线或继续写入。事务恢复不新增用户命令。**中断期间文件系统可能暂时处于待恢复状态；恢复成功后，生成输出和 baseline 必须成对对应。**

### 2.2b `apply` 的正常动作顺序

```text
apply:
  1. 自动恢复未完成事务
  2. 校验冻结的 candidate 输入与当前声明，按 §5 的 alias/接受参数形成最终计划；显式命令为采用意图，显示影响而不新增审批
  3. 按最终路径规则格式化生成预览，检查并显示源码/格式/元信息变化摘要
  4. 按 §2.2a 事务协议安装输出和 baseline
  5. 分别校验代码/manifest 与 baseline/names/meta 等计划路径的预期 hash，清理事务并归档；不要求不同文件 hash 数值相等
```

### 2.2c Q9：generate 的只读基线与输出事务

`generate` 和 `generate --preview` 只从恢复完成后的 adopted baseline 读取 spec/names/meta，使用当前已声明生成配置；允许状态仍为已有表中的 synced，不借新参数改变候选状态。绝不读取 candidate 来生成，绝不为升级工具而改写 baseline/meta 中采用时版本/时间。命令前置若恢复旧 apply，相关基线写入属于原事务，单独报告；本次生成开始后记录的基线字节必须始终不变。

G 的解析遵守公共契约 §5，基线命名是 N，不把显式 alias 生成过当作已经锁定。

`--preview` 在忽略的 preview 目录生成拟更新代码/manifest 和 L4 报告，不替换正式文件或归档为一次已采用操作；不新增第八个 CLI 命令。正式 `generate` 执行同样的固定输入、格式化、检查和计划，取得项目锁后再按 sourceId 固定顺序取得受影响 source 锁；输入变化则重新预览，不提交过期结果。

正式输出事务记录为 `.nds-api/transactions/generate-<transactionId>.json`，operation=`generate`，记录 sourceIds、全部受影响路径（含清单删除/共用文件/manifest）的旧新字节 hash、备份/暂存、基线只读摘要与阶段。仅输出安装阶段，不进入 BASELINE_COMMITTING，不生成新的 baseline 备份/内容；若实际基线不匹配记录则停止并保留现场，不能覆盖基线来“修复”生成。

恢复时所有计划路径均匹配新版本则视为输出已提交、完成清理；全部旧版本则回滚/清理输出事务；可识别旧新混合时从备份恢复整套旧输出，不能只回滚源码而留下新 manifest。任一路径 hash 未知或备份不足时停止，不覆盖未知文件。删除也可恢复，已知新旧判断包括预期的文件不存在状态；不承诺跨路径原子性。

全量生成也只使用各 source 的已采用版本，不能顺带采用任何 candidate；具体默认/显式集合及 synced 要求见公共契约 §15.9。部分生成保留其他 source 的实际来源记录及实际 G，共用入口按本批新结果与其他实际已生成入口构建；不重跑它们当前配置或把 N 冒充正式名字。无字节或来源变化时跳过安装与归档，只打印无变化摘要；源码不变但真实 profile 变化时允许只提交 manifest。E6 继续验证 apply 恢复，E14 增加 generate/manifest 的中断与只读基线验证，不进入 CI。

### 2.3 入库内容与忽略规则（含一处必须修正的冲突）

| 路径 | 内容 | 入库 |
| --- | --- | --- |
| `.nds-api/baseline/<sourceId>/openapi.json` | 规范化后的全量 spec | **是** |
| `.nds-api/baseline/<sourceId>/names.json` | 全量锁定名：`operation 指纹 → { group, name, method, path }` | **是** |
| `.nds-api/baseline/<sourceId>/meta.json` | `specSha256`、`toolVersion`、`orvalVersion`、`appliedAt`、`upstream`（脱敏 URL + 变量名）；U14-2 增加非敏感 `generationInputs`/其摘要及分析 profile，采用时与 spec/names 同事务保存，细则 §2.10 | **是** |
| `src/api/nds-api.manifest.json` | Q9/A4 当前受管文件与实际生成 profile；与 baseline/meta 的采用历史分工，字段唯一见契约 §7.4 | **是** |
| `.nds-api/candidates/<sourceId>/` | 候选 spec + 原始 spec + 报告 | 否 |
| `.nds-api/normalized/<sourceId>/` | 规范化中间产物 | 否 |
| `.nds-api/preview/` | 生成预演目录 | 否 |
| `.nds-api/suggested/<sourceId>/` | 可重建的别名/配置建议，Q11 既有约定，细则见契约 §9.3；不自动生效 | 否 |
| `.nds-api/transactions/` | apply 暂存、事务记录和恢复备份；成功提交后清理 | 否 |
| `.nds-api/reports/<sourceId>/<ISO8601>/` | `report.md` + `report.json` | 建议**是**（PR 可引用） |

所以 `.gitignore` 必须**精确到子目录**：

```gitignore
# AE 开发工具：仅忽略以下中间产物/建议，baseline 与 reports 保留
.nds-api/candidates/
.nds-api/normalized/
.nds-api/preview/
.nds-api/snapshots/
.nds-api/suggested/
.nds-api/transactions/
```

**冲突（已修）**：仓库 `.gitignore` 原先整目录忽略 `.nds-api/`，`host-usage-guide.md` 也照抄了这句。按上表这是错的——整目录忽略会让基线丢失，新克隆上 `diff` 直接失效。**已改为精确子目录**（忽略 `candidates/`、`normalized/`、`preview/`、`snapshots/`、`suggested/`、`transactions/`），`.gitignore` 与宿主指南同步；`baseline/` 与 `reports/` 继续纳入 Git。

2026-11-06 [Git文本实现与验证](../verification/rebuild-git-text-20261106.md)：格式准备检查最终代码路径；采用另外检查将写入的基线和内容地址报告，重生成检查现有基线路径。两类文件只共用LF/UTF8约束，不让宿主源码格式器重排baseline。项目属性原始字节/不存在位置随readOnly加入同一事务，预演/提交前核对实际工作树规则，未知输入停止而不覆盖。恢复仍使用原日志/备份字节，不重新运行Git或格式器；非代码命令不新增Git依赖。既有读取器对非普通文件补打开前检查和可用的NONBLOCK保护，防止FIFO先于类型校验阻塞。不改变七命令、候选采用或generate只读基线，完整E6/E14保持待验。

### 2.4 canonicalize 去噪规则（含一条对评审的修正）

**总原则：canonicalize 只允许"不改变语义"的变换。任何语义上有序的数组不得重排；顺序噪声由 diff 层用集合语义消除，而不是在规范化阶段抹掉。**

评审 §P0-2 的规则表里有一行需要修正：原文写"`required`、`enum`、`tags` 排序"。其中两项有问题：

| 原规则 | 问题 | 修正 |
| --- | --- | --- |
| `tags` 排序 | `operation.tags[0]` **决定分组**（契约 C7）。排序后分组变成"字典序第一个 tag"，等于静默改命名空间，且与后端意图相反 | 根 `tags[]` 可排序（纯展示）；**`operation.tags[]` 禁止排序** |
| `enum` 排序 | 枚举值顺序可能承载 UI 展示顺序（下拉框），排序会改变语义 | **不排序**；diff 层把 enum 当集合比较，报告"删值 X / 增值 Y"而不是"位置移动" |

修正后的规则表：

| 规则 | 目的 |
| --- | --- |
| 键按字典序、2 空格缩进、LF、末尾换行 | 消除"只改顺序/格式"的假差异 |
| required 数组、parameters 按 (in,name)、根 tags[] 可稳定排序 | 仅这些集合的原顺序不决定既定运行时选择 |
| **不重排数组**：operation.tags[]、enum、security OR 分支、oneOf/anyOf 等声明分支 | tags[0] 决定分组，security 顺序决定默认候选选择；其他声明顺序按既定边界保留 |
| 比较视图移除 example/examples/已确认无消费者的 x-* | 完整 canonical/模型生成视图保留；不能在源快照全树删除 |
| operation.description 不比较，summary 保留并按 INFO 报告；模型/字段说明保留 | 与 R9/U14-2 相同，不把接口 hover 的短说明当数据类型 |
| 规范 server 元数据移出 API 兼容性比较视图 | 保留 canonical/完整 hash 并独立诊断，见 §1.9；不能按名称删除模型字段 |
| `$ref` 保持引用，不内联 | 避免放大 |
| 仅统一 JSON/YAML 等价语法与对象键字典序（含 properties 键） | 遵守 R6，不强转字符串/数字/布尔/null；不承诺原文字段排列在生成文件保留 |

security 在兼容分析中可按 AND/OR 集合比较，但 canonical/生成/认证上下文仍保留原声明顺序，不能借去噪改变 U14-3 的默认分支选择。对象 properties 是键映射而非有序数组，沿统一稳定序列化；原文与位置映射继续保留，不以模型打印顺序作为服务端契约变化。

2026-11-06 [局部实现与验证](../verification/rebuild-source-stability-20261106.md)：R7按实际结构位置排序，同步冻结引用和已有原文位置键；外部文档/目标标识不再依赖发现顺序。原始字节摘要保留，不能因规范等价要求它相同。schema/字面量共用位置时保守跳过集合重排并记录原因。不代表R3补ID、完整比较/媒体或E14/E17/E26已验收。

### 2.5 分层 diff 输出（L1–L4）

**L1 摘要**（3 行内，回答"要不要紧张"）：

```text
ruoyi: 313 → 316 operations   BREAKING 2 · REVIEW 5 · INFO 41
结论：有 2 处破坏性变更（1 删除、1 类型收窄），建议先看 L2 的 BREAKING 行。
基线：2026-10-20T14:02Z（applied by @bob）  候选：2026-10-24T09:11Z
```

**L2 operation 变更表**（一行一 operation，回答"哪几个接口要动"）：

以下仅为输出布局示例；定级按本文 §2.7/§2.8。全新 operation 自带必填参数不破坏旧调用，已有 operation 新增必填参数才按请求收紧判断；不以单行文案替代上下文。

```text
SEV       KIND      OPERATION                        DETAIL
BREAKING  REMOVED   DELETE /system/user/{userIds}    sysUserRemove
BREAKING  NARROWED  GET /system/user/list            SysUserVo.deptId: number → string
REVIEW    RENAMED   add_7 → add_9                    POST /system/user（名不变，仅 operationId 变）
REVIEW    MOVED     system → user                    GET /system/user/profile
INFO      ADDED     POST /system/user/exportV2       （全新接口，自带必填 body.format）
INFO      DOCS      GET /system/role/list            summary 变化（--with-docs 展开）
```

**L3 行级 diff**（按 operation 分节，`git diff --no-index -U3` 的原始输出，未变部分折叠）。

**L4 生成物预演**（`--code`）：把候选生成到 `.nds-api/preview/`，与 `src/api/<sourceId>/` 做 diff。生成的函数/DTO/导出是宿主直接使用的内容；先强制校验生成物自身，再将宿主调用关联到预览产物诊断影响，两类结果按 §2.15 分开。宿主不兼容不使预演失败；通过生成物检查不证明全部业务行为兼容，不把仅编译生成目录说成已检查全部调用点。

Q9 增补：L4 使用与实际提交相同的最终路径配置、格式化及文件清单，包含 source、共用根文件和 manifest；按契约 §7.3.3 分类 CODE_REVIEW / FORMAT_ONLY / METADATA_ONLY，并列规范、生成配置及工具环境变化来源。只在可确认的纯打印结果相同时折叠格式，无法判定则保留待复核差异；toolVersion 变化本身不构成格式证明。正常 Git diff 与最终字节 hash 不作抹除，L1–L3 和既有严重度规则不变。无 candidate 的 baseline-only 预演使用 `generate --preview`，不能让 `diff` 偷换比较对象。

U14-2 已于 2026-11-02 按用户确认补齐目标，完整规则、边界样本和报告 v1 唯一见本文 §2.7–§2.11，登记 C30/AC-53–AC-60/E17；这不代表比较引擎/生成器已验收。不导入旧评审整套建议。已经明确的 `RENAMED`（operationId 变化但身份未变）仍归 `REVIEW`，且默认不触发代码变化（以 names.json 锁定），由 E1 验证；Q9 L4 分类与 R9 摘要规则保持。后续若拟改变已定规则须明确记录，不能在实现中静默调整。

**文档字段的不对称处置（R9）**：`summary` 变化归 `INFO DOCS`，并且**会改动 barrel 的 JSDoc 一行**（L4 可见）——这是有意的，注释应当跟着后端文档走，但它不阻塞 `apply`；`description` 完全不进 diff，所以后端改权限说明不会产生任何噪声。

### 2.6 报告归档

| 项 | 内容 |
| --- | --- |
| 路径 | `.nds-api/reports/<sourceId>/<YYYYMMDDTHHmmssSSSZ>/`（UTC、无冒号；同毫秒冲突加本地唯一后缀） |
| 文件 | `report.md`（人读，含 L1/L2/L3）、`report.json`（供开发者本地脚本或工具读取）、`summary.txt`（3 行，供本地 shell 查看或复制） |
| 时机 | `pull` 写候选报告；`apply` 写采用报告（含"相对哪个基线"）；generate 有实际生成变化时可归档生成报告，注明不推进基线；preview 报告留在忽略目录，无变化生成不自动新增时间戳归档 |
| 保留 | 不自动清理；按 source 分组，便于"上次生成后变了什么"回溯 |

### 2.7 U14-2：兼容性规则的依据与分析边界（C30）

#### 本机实现状态（2026-11-06）

当前规则标识为 `ae-compat/1.1.0+<源码摘要>`，reportVersion 仍为 1；新增可选 `engineEvidence` 和 finding 的 `evidence`，不改既有必填字段。真实 oasdiff 仍必须成功执行，其 check ID 仅为附加依据；AE 按有效请求/响应上下文给出自己的结论。未知扩展不再整树删除，只有已知例子/operation.description 等去噪和 servers/security 专门分工仍保留。

- 支持子集通过包含关系证明 INFO；BREAKING 的 schema 值域判断须找到并校验方向性反例，枚举/边界等约束不能互相抵消后仍判破坏。反例值只留内存，不写报告，也不把 default 注入请求。
- object/array、required、nullable、enum/const、类型及数值/长度/数量边界按方向检查；OAS3.0 的 required/readOnly/writeOnly 与 OAS3.1 注解分开。allOf 按合取校验反例，禁止合并覆盖约束；未证明的组合、递归、关键字或预算缺口为具体 REVIEW/partial。
- 同一物理变化按方向聚合 operationKeys；exact/range/default 状态覆盖和媒体协商分开处理，HEAD/204/205/304 不凭声明制造 body 破坏。2026-11-06的完整客户端比较当时为partial；2026-11-07已按§2.8.3.1补齐已知HTTP生成ABI范围。不用项目级宿主错误反推每个接口失败。
- 证明深度上限24；差异节点/事实预算4096、包含证明4096步；样本递归深度8/节点256、单节点候选最多2048，每轮样本构造的验证累计200000步，最终反例验证1000000步；单个证明消息按保守字节估算不超过64KiB/512节点，每轮样本保留的序列化字节不超过2MiB；原始覆盖遍历50000步。限额是开发期保守上限，不是已压测性能承诺；耗尽不能变成兼容。
- 报告校验结构之外的计数、去重、严重度/compatibility、总状态/结论、稳定排序/ID、profile 摘要、codePreview 和增删 hash；partial/failed 无发现也只能 review。已知集合重排被显式排除，未知位置有原文/逻辑字段依据。
- `evidence.changes` 是 canonical 字段坐标，不冒充上游原文坐标；`locations` 只返回已有来源映射（可能为最近对象），无法定位为 null 并说明。Swagger2 的 definitions/components 及已识别 body/response 迁移补已有来源映射，未知转换不伪造精确标量位置。

实际样本、前后生成类型、8次HTTP请求、命令只读和自主采用证据见[验证说明](../verification/rebuild-direction-report-20261106.md)。首个新候选、templ、Windows/离线分发及全部 E/AC 未完成，不进入 CI。


本节保存 **2026-11-02 用户确认的目标契约**。2026-11-06 已完成下述受控规则/报告的本机源码验证，完整 E17 仍未验收。比较方向固定为“已采用 baseline → 待采用 candidate”，服务对象是按旧契约编写的宿主。首批规则集标识为 `ae-compat/1.0.0`；严重度、报告结构、引擎版本分别管理，不把引擎默认等级直接当作 AE 决策。

#### 2.7.1 三个独立维度

| 维度 | 回答的问题 | 输出 |
| --- | --- | --- |
| API 契约 | 原有请求是否仍可接受，原有客户端是否可能收到未约定的输出 | scope=`api`，区分 request/response/security |
| 生成客户端 | 重新生成后的导出、参数、DTO、TBody/TData 或绑定是否影响宿主 | scope=`client`；未预演不得声称已验证无影响 |
| 文档/服务声明 | 文档提示和服务器声明发生了什么变化 | 文档 scope=`metadata`；servers 使用独立 serverDiagnostics，不映射成 API BREAKING |

请求值域的兼容条件是旧合法输入包含于新允许输入；响应值域的兼容条件是新允许输出包含于旧允许输出。这只适用于可比较的消息约束；状态码/媒体撤销、序列化和认证还须按专门规则判断，不用一个集合公式覆盖全部协议行为。报告说明的是规范风险，不证明服务端实际遵守规范或业务行为不变。

```mermaid
flowchart TD
  A[baseline 与 candidate 及来源映射] --> B[固定 dialect 名字映射 配置与分析 profile]
  B --> C[本地引擎与 AE 方向性规则]
  B --> D[可选生成预演与宿主类型影响]
  B --> E[U14-1 servers 旁路诊断]
  C --> F[report.json 统一事实]
  D --> F
  E --> F
  F --> G[L1 摘要 L2 影响 L3 原文 L4 生成差异]
  G --> H[使用者决定 apply 保留或 discard]
```

| 标签/状态 | 精确定义 |
| --- | --- |
| BREAKING | 有规则与上下文证据，存在符合旧契约的消费方式在新契约下失效；无须证明所有宿主都会失败 |
| REVIEW | 信息不足以确定兼容，或存在已约定需人工复核的命名、配置、认证范围等变化；必须说明原因，不能只写“需注意” |
| INFO | 在明确的分析范围内兼容，或属于已定的信息提示；不表示整个业务已通过验收 |
| complete | 当前规则范围内的分析已完成，不是完整 OpenAPI/JSON Schema 或真实服务兼容性证明 |
| partial | 某些变化/历史输入/语义不能判定；展示具体缺口，不用 0 BREAKING 宣告兼容 |
| failed | 请求执行的分析因技术错误未完成；保存诊断与可用候选，不伪造空的成功报告，不自动采用 |

首次没有 baseline 时 API 比较为 not-applicable，结论为 not-compared，显示“初始化，尚无比较基线”。真实不合法规范、失败的 Swagger 转换、无法解析的必要引用及生成器不支持的 schema，仍按原有校验/生成错误处理；“兼容性无法证明”不能用来绕过这些错误。partial 的 REVIEW 不增加采用门禁，BREAKING 本身也不改变现有命令退出或确认规则；技术失败仍须如实报告，不能用 severity 开关吞掉。

#### 2.7.2 引擎选择、覆盖与可追溯性

采用“成熟本地比较引擎 + AE 规则适配/生成影响/报告层”。优先验证 **oasdiff**，具体版本、二进制摘要和分发形式由 E17 实测后锁定；设计时尚未选版本；当前开发树已锁定 @oasdiff-js/oasdiff-js 1.0.0 / 实测 oasdiff 1.15.0，实际二进制摘要见本轮验证。macOS arm64/Node22 有证据，Windows/离线分发仍待验。与全部手写相比可复用规范分析能力；与直接透传第三方结果相比，AE 能维持命名锁定、投影和自主采用契约。[oasdiff 本地工具与输出](https://github.com/oasdiff/oasdiff)、[规则及方向原则](https://www.oasdiff.com/docs/breaking-changes)、[不确定性与等级](https://github.com/oasdiff/oasdiff/blob/main/docs/BREAKING-CHANGES.md)为调研依据（2026-11-02 文档归并，具体依赖仍待验证）。

- AE 管理开发工具的固定版本与本地分发，不让普通宿主维护另一套命令，不将引擎带入浏览器，不把 Go/Docker/云服务或全局安装作为普通接入前提。E17 须验证 Node 22、macOS/Windows、离线运行及校验失败诊断；不可交付时返回技术分析失败，不静默退回有限旧规则冒充完整能力。
- 引擎只接收既有受控解析管线产生的本地快照/引用资源；禁止自行扩大远端访问或文件边界，不请求 servers、不执行宿主认证/业务策略。Swagger 2 转换须保留原始位置，3.0/3.1 保留方言信息；不强行统一成会丢语义的 schema。
- 规则记录方向、必要前提、排除条件、影响/建议模板及对应样本。第三方 check ID 可作为附加证据，不能成为 AE 唯一公共编号。引擎/规则升级须重跑固定样本并说明分析环境变化，不能伪装成上游新变更。
- 沿引用关系找到每个有效请求/响应使用位置；同一 schema 双向使用分别判定，递归引用使用有界遍历与已访问记录，不无限展开。allOf/oneOf/anyOf、条件、readOnly/writeOnly 等按版本和使用位置分析，不能直接扁平合并或全局删除字段。[OpenAPI 3.0 Schema](https://spec.openapis.org/oas/v3.0.4.html#schema-object)、[OpenAPI 3.1 Schema](https://spec.openapis.org/oas/v3.1.1.html#schema-object)
- 每个有意义的变化须被规则处理、归入既定排除项，或生成 UNCLASSIFIED_CONTRACT_CHANGE/REVIEW 并标 partial。排除项只限既有比较去噪与 servers 旁路，不把“不认识”当作“无影响”。未使用组件不直接归为已有 operation 破坏，公开 DTO 的影响另看 client。
- 同一共享变化可按方向/事实聚合 operationKeys，JSON 不丢受影响接口；一个确定的 BREAKING 不被同位置的 INFO 或整体 partial 抹掉。L1 finding 数量与受影响 operation 数量分开，不能将重复引用计为多个接口删除。

### 2.8 规则目录、边界样本和动作模板（目标1.0.0；本机实现1.1.0+源码摘要）

下表为 AE 项目规则，不照搬第三方等级。除新增/删除外，须是同一稳定 METHOD/path 的有效契约；值域规则须能确认约束方向且无其他约束抵消。不能满足前提时用 REVIEW/unknown，不能仅凭字段 diff 判定。表中“兼容”指 compatibility=compatible；生成客户端影响仍独立分析。

#### 2.8.1 API 与文档规则

| ruleId | 必要条件/边界 | 级别与结论 |
| --- | --- | --- |
| OPERATION_REMOVED | 已有纳入接口从上游规范删除；path/method 改动按旧删除＋新增加 | BREAKING/breaking |
| OPERATION_ADDED | 相对 baseline 全新 operation，即使带必填参数 | INFO/compatible；命名冲突另走生成校验 |
| REQUEST_REQUIRED_ADDED | 已有接口参数/属性/body 从可缺省变必填，或新添必填；default 不消除必填约束 | BREAKING/breaking |
| REQUEST_REQUIRED_RELAXED | 原必填改可选，其他约束不变 | INFO/compatible |
| RESPONSE_REQUIRED_LOST | 原有必填响应属性改可选，或已确认不再保证返回 | BREAKING/breaking |
| RESPONSE_REQUIRED_STRENGTHENED | 原可选属性变必填、值域不变且仍符合旧对象约束 | INFO/compatible；DTO 赋值/mocks 另看 client |
| REQUEST_DOMAIN_NARROWED | 允许 null→禁止、enum 缩小、number→integer、有效上下界收紧等，有旧合法输入被排除 | BREAKING/breaking |
| REQUEST_DOMAIN_WIDENED | 上述变化反向，能确认旧输入仍被接受 | INFO/compatible |
| RESPONSE_DOMAIN_WIDENED | 禁止 null→允许、enum 增加、integer→number、有效约束放宽等，可能出现旧不允许输出 | BREAKING/breaking |
| RESPONSE_DOMAIN_NARROWED | 上述变化反向，能确认新输出仍符合旧 schema | INFO/compatible；不承诺业务行为一致 |
| TYPE_OR_SERIALIZATION_CHANGED | 类型替换或 name/in/style/explode/encoding 等变化，能确认旧消息不适用 | BREAKING/breaking；否则 REVIEW/unknown |
| PROPERTY_CONSTRAINT_CHANGED | 属性增删、additionalProperties/unevaluatedProperties 等改变 | 能证实收紧请求/放宽响应则 BREAKING；能证实兼容则 INFO；否则 REVIEW。删除可选属性不直接判 INFO |
| STATUS_MEDIA_WITHDRAWN | 撤销旧客户端可选择或可依赖的响应状态/媒体，含错误响应；先处理明确状态、范围、default 与协商覆盖 | 确认旧能力失效为 BREAKING；不能确认则 REVIEW |
| RESPONSE_VARIANT_CHANGED | 新增/修改状态、媒体、header 或空 body，可能增加旧范围外的输出 | 能证明超出旧契约为 BREAKING；有完整兼容覆盖为 INFO；其余 REVIEW，不以“新增状态”直接定级 |
| SCHEMA_SEMANTICS_REVIEW | pattern/format/default/discriminator、组合/条件、读写注解等语义变化无法可靠证明方向 | REVIEW/unknown；列缺少的信息，default 不等于 AE 自动补值 |
| UNUSED_COMPONENT_CHANGED | 无有效 operation 引用该组件 | INFO/not-applicable；公开 DTO 另行评估，不制造接口 BREAKING |
| OPERATION_ID_CHANGED | 身份不变而 operationId 变；names.json 继续锁定既有名 | REVIEW/not-applicable，默认无代码改名，复用既定 RENAMED |
| GROUP_CHANGED | tags/group 映射发生变化 | REVIEW/not-applicable；实际导出被删除时另报 client BREAKING |
| SUMMARY_CHANGED | operation.summary 变化 | INFO/not-applicable，R9 JSDoc 更新；operation.description 仍按既定排除规则 |
| MODEL_DOCUMENTATION_CHANGED | 生成需要的字段/模型说明变化，不改变结构 | INFO/not-applicable；仅注释变化不冒充 FORMAT_ONLY |
| DEPRECATION_CHANGED | deprecated 等使用提示变化 | INFO/not-applicable；不推导未约定的下线日期或后端行为 |
| UNCLASSIFIED_CONTRACT_CHANGE | 有效契约变化未被已知规则覆盖或无法完成语义分析 | REVIEW/unknown，analysis=partial，保留位置与原因 |

#### 2.8.2 认证规则

先取得有效 security：operation 覆盖根级；同一对象内 scheme 为 AND，列表项之间为 OR，security=[] 解除根级要求，空对象表示匿名候选。须比较**整个表达式**，不能因某分支加 scope 就忽略仍存在的等价可用分支。[OpenAPI Security Requirement](https://spec.openapis.org/oas/v3.1.1.html#security-requirement-object)

| ruleId | 条件 | 结论 |
| --- | --- | --- |
| SECURITY_TIGHTENED | 移除匿名、移除可用 OR 分支、增加 AND scheme/必要 scope，且存在旧凭据组合不再满足整体新表达式 | BREAKING/breaking |
| SECURITY_RELAXED | 新增 OR 分支、放宽 scope 或允许匿名，能确定旧组合仍可满足 | REVIEW/compatible，同时提示认证范围变化，不把放宽权限静默归成普通 INFO |
| SECURITY_SCHEME_CHANGED | header/query/cookie 位置、键名或协议变动能确认旧注入失效 | BREAKING/breaking；纯 scheme 重命名先比较协议，resolver 映射另看 client |
| SECURITY_METADATA_REVIEW | issuer/token URL/flows 等声明变化，或变动涉及的认证要求缺少必要声明，无法充分判断兼容性 | REVIEW/unknown，指出依据不足，不读取 token/刷新/探测服务 |

认证不足或不支持 scheme 的生成/运行处理仍按既定 fail closed 契约，不由此放宽。宿主 operationPolicy 影响生成的有效注入策略，但不能据此抹去后端原始 security 变化；原文和有效策略分别报告，不将宿主覆盖视为服务端接受旧认证的证明。

#### 2.8.3 生成客户端规则

| ruleId | 条件 | 结论 |
| --- | --- | --- |
| CLIENT_EXPORT_REMOVED | 已确认原公开函数/类型/分组入口被删除，包括主动 include/别名调整引起 | BREAKING/breaking；标来源为配置或生成，不谎报上游删除接口 |
| CLIENT_INPUT_REQUIRED | 已确认新签名要求旧调用没有的参数/属性 | BREAKING/breaking |
| CLIENT_SIGNATURE_CHANGED | 参数、重载、入口等发生变化但未证明旧用法失效 | REVIEW/unknown；有实际宿主类型失败证据时可判 BREAKING |
| CLIENT_OUTPUT_CHANGED | 公开 TBody/TData/status/error 模型变化，或 unwrap/responseType 投影变化 | 证明旧消费不再成立为 BREAKING；可证明兼容为 INFO；其余 REVIEW，保留原始模型影响 |
| CLIENT_BINDING_CHANGED | source→origin 等生成绑定调整 | REVIEW/unknown；不执行 runtime 或猜测部署地址/凭据 |
| GENERATION_ENVIRONMENT_CHANGED | 生成配置、格式/模板、Orval/引擎/规则版本变化 | REVIEW/not-applicable，说明原因；Q9 L4 分类独立，不据工具版本直接折叠代码 |

#### 2.8.3.1 已知 HTTP 生成 ABI 的完整客户端类型比较（2026-11-07）

按实际受管TS文件归属读取既有合法输出路径，不把source输出前缀硬编码为src/api；旧source独立入口路径撤回单列CLIENT_EXPORT_REMOVED。此检查不改变已冻结的目录约定或配置契约。

本节是C30/C36的当前实现细化，不增加宿主配置/命令。`complete`表示当前固定TypeScript6.0.3/strict编译选项、已知HTTP模板ABI及下述类型赋值/消费者检查已经完成；不等于任意TypeScript条件类型的等价性证明，更不代替真实后端或全部宿主调用。新包/平台与完整E17仍待验收。

**输入必须是真实G，而不是重生成旧规范。** 生成准备先通过原有manifest所有权/字节核对；以`previous.contents`中实际正式TS文件为before，以本批最终拟提交字节（含未选来源的保留文件）为after。两个虚拟目录在同一个编译程序中解析，共享当前SDK声明与标准库的冻结读取缓存；不读宿主tsconfig/插件/业务源码，不执行模块，不读规范或下载新来源，不写正式文件。依赖读取结束时核对实际文件/链接及字节，记录options/dependency/input摘要；路径比较用规范化键，展示保留真实文件大小写。

| 检查面 | 实际判断 | 分类依据 |
| --- | --- | --- |
| 入口/签名 | 校验静态总入口、source入口、source工厂、总工厂成员与实际操作类型一致；比较函数替换 | 原公开函数被撤销由G名字报告；实际替换被TS拒绝为CLIENT_SIGNATURE_CHANGED/BREAKING |
| 参数 | 从真实GeneratedOperation/GeneratedStreamOperation取参数元组，旧元组→新元组；额外验证旧调用和对象字面量 | 新必填参数/属性为CLIENT_INPUT_REQUIRED；其他不兼容签名和字面量为CLIENT_SIGNATURE_CHANGED |
| 默认数据/原体 | 分别比较新TData→旧TData、新TBody→旧TBody，运行字段读取/写入消费者 | CLIENT_OUTPUT_CHANGED；TData/TBody分别报告，不因当前默认相同而合并 |
| 完整响应 | 比较整个HttpResult联合，保留status与body/data的对应关系 | 状态集合和数据联合均相同、但各状态返回体互换，仍能识别BREAKING |
| 错误 | 比较错误状态映射和保留分支的模型消费；旧isError状态不得消失 | 错误体/可选字段读取失效或旧状态参数失效为CLIENT_OUTPUT_CHANGED/BREAKING |
| 公开类型 | 比较真实模块导出的类型名与双向赋值、字段读写和数值索引 | 包含未使用DTO、递归和readonly；DTO构造/mocks变化与API响应保证分开 |
| 公开常量值 | 独立取导出const/enum的值类型，按新值满足旧读取比较，配真实成员读取；不依赖宿主文件 | public-value：改名/删除/字面量变化可BREAKING，新增成员仅在此面INFO，等价重排无值事实；排除operation/builder，未知声明partial |

结构指纹追踪同名DTO内部变化，不按打印出的别名字符串判相等。递归使用回边和有界遍历；TS合成元组/Record属性即使没有物理declaration，也通过真实checker取得实例化类型。参数标量替换不能因原生类型的方法集合不同而误报为新增必填。

TS双向可赋值不能代替全部消费：删除可选字段、增加readonly等仍可能让旧读取、写入、对象字面量失败。工具生成只引用实际类型的私有before/after消费语句，仅把before无错误而after出现诊断的情况提升BREAKING；保留机器码及成员路径，不输出诊断原文、虚拟绝对路径或枚举样本。共享DTO依据真实类型引用归属到相关operations；未使用类型不伪造接口受影响。直接依赖SDK的类型在同一当前声明环境比较，不声称重放历史SDK。

SSE补充：从真实GeneratedStreamOperation取P/TEvent，以实际.stream方法签名及旧调用双重检查，不因方法赋值双变漏报。消息仅比较已声明TEvent；当前生成unknown时不从HTTP schema推断事件类型。stream-event分面输出“SSE消息数据”，其消费探针与默认HTTP数据/原体分开。HTTP↔SSE以signature/OPERATION_PROTOCOL_CHANGED报告已证明的入口失效；未识别结构仍partial。

**报告1兼容扩展。** `profile.clientTypes`记录比较组件版本、TS版本、选项和当前依赖摘要；`clientComparison`记录source状态、比较输入摘要和project准备数量。类型finding的`evidence`含facet、前后类型摘要/赋值方向、真实生成声明的file/line/column，以及附加consumer机器码/成员路径。原有`locations`仍专指上游规范，此处为null，不伪造Swagger位置。终端区分generated位置与原文位置，JSON保留完整分面事实。规则集为`ae-compat/1.4.0+源码摘要`，没有新增CLI严重度门禁。

类型比较的`complete`与`hostImpact`项目诊断独立。宿主检查不可用、历史采用输入缺失、未知旧模板/any/开放泛型或预算不足仍标partial；技术Worker超时/崩溃/异常结果标failed，不能当零问题兼容。生成物自身硬检查仍独立阻断，客户端兼容/宿主问题不改写业务代码，不自动采用，也不恢复旧SDK作回退。只改生成配置时继续在synced状态用`generate --preview`/`generate`，不要求pull制造候选，更不改基线。

保护预算为：双视图TS输入总16MiB/每视图最多10000文件；依赖总64MiB/单文件4MiB/最多10000读取；图60000节点、深度40、每类型2048属性；消费8192对、4MiB代码、深度16；新增必填路径仅展示前128条，不影响完整类型关系判断；Worker15秒/512MiB，返回前终止实际工作。它们是保护上限，不是大规范性能验收。超预算必须明确未证明，不能改用any或生成旧版本假装通过。

[本轮验证](../verification/rebuild-client-types-20261107.md)覆盖16个实际生成接口、多状态关联、真实CLI/宿主正反例及8次HTTP；合法TData投影/readonly负例为比较器私有注入测试，不表示unwrap生成/执行已完成。Windows/离线分发、新候选/templ及全部E/AC仍未完成，无CI/watch/自动采用。

#### 2.8.4 必须成对验证的边界样本

“只改所述项”是每个样本的前提；实现者须用最小规范及其反向样本验证，而不只断言第三方 check 名。下列为已冻结预期；E17 需落成 Swagger2/OAS3 固定输入并执行**新管线**，本轮文档检查不能标其通过。

| 样本 | before → after | 预期 |
| --- | --- | --- |
| F01/F02 | 已有 POST /orders 增必填 tenantId（即使带 default）／新添 POST /ordersV2 自带 tenantId | REQUEST_REQUIRED_ADDED BREAKING／OPERATION_ADDED INFO |
| F03/F04 | 请求 required→optional／反向 | INFO／BREAKING |
| F05/F06 | 响应 required→optional／反向，值域不变 | BREAKING／API INFO，生成赋值影响另判 |
| F07/F08 | 请求可 null→不可 null／反向 | BREAKING／INFO；3.0 nullable 和 3.1 null 联合分别造样本 |
| F09/F10 | 响应可 null→不可 null／反向 | INFO／BREAKING |
| F11/F12 | 请求 enum [A,B]→[A]／反向 | BREAKING／INFO |
| F13/F14 | 响应 enum [A,B]→[A]／反向 | INFO／BREAKING |
| F15/F16 | 请求 minimum 0→1／响应 minimum 0→1 | BREAKING／INFO；反向结论互换 |
| F17/F18 | 同一 ref 同时用于请求和响应；enum [A]→[A,B]／仅无引用组件变化 | request INFO＋response BREAKING／无 operation BREAKING，导出 DTO 另判 |
| F19/F20 | 响应对象可选 p:string、additionalProperties=true，删除 properties.p／请求 additionalProperties true→false | 前者新允许 p:number，为 BREAKING；后者确认排除旧额外字段时 BREAKING，反向 INFO；组合抵消无法判断则 REVIEW |
| F21/F22 | 复杂 oneOf/条件交互无法证明／循环 ref 或外部 ref | REVIEW＋partial／有界遍历与原文来源；必要引用解析失败仍是校验错误 |
| F23/F24 | bearer OR key→bearer AND key／反向 | BREAKING／REVIEW-compatible；需涵盖匿名 []/{}、等价/冗余分支和 scope |
| F25/F26 | API key header→query／只改 scheme 标识且线协议相同 | BREAKING／不制造协议 BREAKING，resolver 映射 client REVIEW |
| F27/F28 | 新响应状态被旧 default/范围完整覆盖／新输出确实超出旧约定 | 不机械判 BREAKING，检查生成联合／确认后 BREAKING；覆盖错误模型及媒体协商 |
| F29/F30 | operationId 改但锁定名不变／配置 include 排除已有导出 | REVIEW，默认无改名／client BREAKING，非上游删除 |
| F31/F32 | 仅 servers 变化／仅 summary 或 description 变化 | 独立 serverDiagnostics，无 API BREAKING／summary INFO，description 排除，R9 不变 |
| F33/F34 | baseline 缺失／历史生成输入缺失 | not-compared，不称兼容／API 可比较而 client partial，不伪造历史环境 |
| F35/F36 | 引擎失败／规范有无意义重排与已知去噪项 | failed＋真实技术诊断，不报零问题成功／无契约 finding，完整性 hash 用途不变 |
| F37/F38 | readOnly/writeOnly 在请求/响应和 3.0/3.1 切换／同规范换生成配置或工具 | 按实际方言与上下文，不能靠删字段假定兼容／单列生成原因，不谎报后端变更 |

L2 每条提示固定回答“哪个接口/生成符号、改了什么、何种前提下影响旧调用、建议下一步、原文位置”。message 可本地化，reasonCode/ruleId 稳定；actions 的 code 首批为 UPDATE_INPUT、HANDLE_RESPONSE、CHECK_CALL_SITES、CHECK_AUTH、REVIEW_GENERATED_API、REVIEW_CONFIG、REVIEW_SCHEMA、RETRY_ANALYSIS、READ_DOCUMENTATION。它们只提供建议，不自动改宿主业务代码、认证或配置。

```text
BREAKING REQUEST_REQUIRED_ADDED · POST /orders → api.orders.order.create
变化：已有接口新增必填 tenantId。
影响：旧调用不传 tenantId 时不满足新请求契约；default 不证明服务端会补齐。
建议：确认 tenantId 来源并检查调用点，再决定是否采用。
位置：root /paths/~1orders/post/requestBody/content/application~1json/schema/required
```

### 2.9 report.json v1：结构与语义

机器可校验的结构唯一来源为[报告 schema](./request-api-ae-change-report.schema.json)，合法/非法结构样本见[报告样本](./request-api-ae-change-report.examples.json)。两者是设计资料，不是已接入 CLI 的产品代码。schema 使用 JSON Schema draft-07，`reportVersion: 1`；初版规则为 ae-compat/1.0.0，工具版本写入 profile，不能混用为结构版本。以下解释字段用途，不维护第二份类型声明。

| 必需字段 | 语义 |
| --- | --- |
| reportVersion / kind / sourceId | 结构版本固定 1；kind=candidate-diff/adoption/baseline-generation，区分候选比较、采用报告和基线生成；sourceId 对应 source |
| inputs | baseline 为快照或 null，subject 为本次输入快照；包含 specSha256、namesSha256、generationInputsSha256，历史未知摘要用 null，不编造；baseline-generation 的两侧规范均为已采用基线，代码两侧则是正式产物/基线重生成预览 |
| profile | normalizerVersion、ruleSetVersion、engine（name/version/artifactSha256 或 null）、generator（orvalVersion/aeTemplateVersion 或 null）、analysisProfileSha256；引擎无可用版本时不能填虚构版本 |
| analysis | 总 status=complete/partial/failed；api=complete/partial/failed/not-applicable；client=complete/partial/failed/not-requested；servers=complete/partial/failed；issues 必须定位分析范围、机器码、级别及缺失原因 |
| summary | counts={BREAKING,REVIEW,INFO} 仅计 findings；affectedOperationCount 按 operationKeys 去重；highestSeverity 为最高标签或 null；conclusion=not-compared/breaking/review/no-breaking-detected，不能命名为“保证兼容” |
| findings | 每条包含 id/ruleId/severity/scope/direction/compatibility、operationKeys/generatedSymbols、before/after 原文 locations（可 null）、reasonCode/message/impact/actions；精确字段和枚举见 schema |
| serverDiagnostics | 完整复用公共契约 §0.4.2 的 ServerDiagnostic，独立级别，不计入 finding 严重度数量；schema 中仅作该结构的序列化约束，改动须同步核对 |
| codePreview | 未执行为 null；执行后含 classification（Q9 三类或无差异时 null）、前后 profile hash 和逐文件相对 path/kind/前后字节 hash；不保存机器绝对路径，不把类型差异当纯格式 |

**必须另行执行的语义校验**（JSON Schema 只能校验结构，不能代替以下跨字段/实际事实检查）：

1. summary 数量从 findings 重算；highestSeverity 按 BREAKING > REVIEW > INFO；operation 统计去重，不能把 server warning 加进 BREAKING。baseline=null 时 conclusion=not-compared，否则先看 BREAKING，再看 REVIEW/partial/failed，剩余才是 no-breaking-detected。server 级别仍独立显示。
2. 任一请求执行的分析 failed 则总 failed；否则任一 partial 则总 partial，其余 complete。not-requested/not-applicable 不等于执行通过；基线生成/初始化不得制造 API 兼容性比较，纯生成时 api=not-applicable。缺 baseline 的 api 也为 not-applicable。
3. 任一 finding 为 BREAKING 时 compatibility=breaking；unknown 必须 REVIEW，不能 INFO。已有 OPERATION_ID_CHANGED 保持 REVIEW/not-applicable。同一变化可在 api/client 各有 finding，汇总按 finding 数量解释，不称为不同接口。
4. id 是稳定输入/profile、ruleId、方向、逻辑位置和已排序 operationKeys 的 SHA-256；不含归档时间、展示文案、机器路径和序列化顺序。数组按稳定键输出，JSON 保留全量 finding；终端折叠显示 shown/total。
5. 每个 location 指向未脱敏的内部来源映射所对应的原始文档；公开 documentId 为安全稳定标识，pointer 使用 RFC 6901 字符串（根为空串，以 / 开始，不带 #）。Swagger 转换/引用解析不能只报临时展开文件位置。无法定位就用 null 并说明缺口，不伪造 Pointer。
6. codePreview 与 client 分析状态一致：未请求预演不得称实际类型/宿主调用已验证；生成/生成物完整性预演失败保留可用差异、报 failed，不伪装完成。宿主调用不兼容是影响证据，不是预演失败；宿主检查不可用/未完成按 §2.15 明确 partial。文件 kind 与前后 hash 的 null 对应增删；无文件变化时 classification=null。宿主调用检查须在隔离环境关联预览产物，不改正式源码来试编译。
7. URL、示例摘录、消息、异常、origin 上下文及动作文本必须脱敏，不输出 token、cookie、userinfo 或敏感 query；完整性 hash 基于真实规范/输入，不基于展示脱敏值。报告不承载 runtime 凭据或任意宿主函数。

版本演进约定：v1 已知字段和枚举意义固定；只新增不改变既有含义的可选字段可兼容演进（schema 允许额外键，读取器忽略并保留）；新增必填字段、改变字段类型/语义或已有闭合枚举须升级 reportVersion。ruleId/reasonCode/action code 为开放字符串，新编号不改旧编号语义；读取器遇未知编号按原文通用渲染，未知 reportVersion 显式提示不支持，不把它读成空报告。更新比较规则需升级 ruleSetVersion 并给样本，不能用规则升级改写旧报告。

### 2.10 输入复现、归档与命令分工

- 采用时在 baseline/meta 的 generationInputs 保存**已解析、非敏感、影响生成的输入快照**：sourceId/originTag、有效 include/grouping、已解析别名、unwrap、operationPolicy、输出与格式选择。与 spec/names 同事务采用；JSON 根配置仍由宿主维护，工具只读。来源下载凭据/当前 token/运行期策略函数/baseURL 不在快照内；来源仅保留安全标识/变量名，远端引用安全来源规则不变。
- meta 记录 generationInputsSha256 与实际分析 profile。规范化或 profile 的具体快照格式随实现固化，但缺失状态必须可表达；本条不新增第二份宿主配置，不要求宿主维护该文件。Q9 当前文件所有权/实际格式 profile 仍以 manifest 为准，不能用采用时历史信息覆盖后来的正式 generate 记录。
- 对历史输入不足，API 契约可比较部分继续报告，client 标 partial 并提示“历史生成输入不可复现”；不得用当前配置分别重生成新旧规范后宣称已重现旧客户端。不能访问旧来源时复用 U14-1 partial，不额外联网追溯。
- 规范、生成配置/投影、工具/规则环境三类原因分别标明；能复现时固定旧配置对比规范变化，并对照最终实际生成差异；不能隔离原因则保留混合原因 REVIEW，不把配置排除接口说成后端删除。
- pull 生成候选及报告，diff 展开 L1–L3，diff --code 加候选预演；apply 展示有效报告后由使用者决定采用，并复用已有生成/格式/生成物完整性/事务检查。BREAKING/REVIEW/partial 不新增确认步骤、强制修复或严重度门禁；必要分析技术失败不可静默视为通过，宿主影响检查仅按 §2.15 的非阻断规则报告，不能借此豁免生成物检查。
- generate/其 preview 只以恢复后的 baseline 和明确的生成配置为输入；不读 candidate、不推进 baseline。生成报告的 api=not-applicable，说明生成环境/产物影响；正式 generate 可更新代码/manifest，不能为补历史输入重写 baseline/meta。
- check 若只有 ETag/版本信息，只提示变化与 pull 入口，不能填造具体 findings。七命令、一次性检查、Git 管理位置及报告归档规则保持，不新增自动监控、CI、自动采用或 --fail-on 严重度开关。

U14-3/C31 的公共符号/认证矩阵/客户端 boot 已由[契约 §15](./request-api-ae-api-surface-contract.md)冻结为目标。生成 API 的 source 工厂、operation.isError、stream 及实例上下文按该 ABI 连接；原生 Orval 选项识别不足时用可验证的明确 wrapper，不用运行时 URL 匹配、全局切实例或强制类型断言冒充支持。生成命令不执行宿主运行期模块；实际 tarball/安装装配和认证联合 E18，本节既有 U14-2 报告/基线约束不变。

### 2.11 本地验收与完成边界

硬验收入口见[公共 API AC-53–AC-60](./request-api-ae-api-surface-contract.md)，执行任务见[台账 E17](./request-api-ae-open-decisions.md)。必须覆盖 §2.8 全部成对样本、报告结构及跨字段校验、真实新引擎/新生成链、历史输入缺失与失败诊断，以及 Node 22/macOS/Windows 的本地分发和离线边界。宿主实际类型正反例联合 E11/E14，server 隔离联合 E16。

2026-11-02 仅冻结规则、schema 和预期样本；2026-11-06 的局部实际算法/生成/类型/协议结果见[本轮证据](../verification/rebuild-direction-report-20261106.md)，不能将其扩大成全部 F01–F38、E17、跨平台或 templ 已验收。引擎版本和打包方案的验证结论写入 E17，再锁定依赖，不把尚未实测的候选写成可交付。U14-2 由“待明确方案”转为“目标已定、实现/验收待执行”。

#### 2.11.1 E17本地样例接续（2026-11-07）

[本地记录](../verification/rebuild-e17-local-20261107.md)将F01–F38映射到固定输入与真实工作流：118对规范、三方言生成/严格宿主/24次HTTP，配置工作流另5次；七种引擎故障和本机OS禁网验证保持文件/状态边界。它不是新包离线安装或Windows验收。

规则升至`ae-compat/1.3.0+源码摘要`。3.0↔3.1切换时，即使readOnly/writeOnly/nullable的schema字节相同，也记录使用位置和请求/响应方向；`schema-dialect`是比较上下文标记，不是上游新增字段。未知语义仍REVIEW/partial，不改变运行路由、认证或采用门禁。

历史读取仅对snapshotVersion=1、规范/名字/来源映射和摘要仍合法的**已采用baseline**允许generationInputs及generationInputsSha256同时缺失。返回null/unknown，不代入当前配置；候选缺输入、只缺一半、坏摘要或未知版本仍失败。check明确输出naming/config unknown；pull保留当前候选供审阅，不因无法证明等同就丢弃，也不声称已发生命名变化。未预演仍client=not-requested；预演真实G可complete，但整体client因历史缺失为partial。

generate/preview不补写历史；只有使用者明确apply当前候选，才记录本次已知输入。F38已验证实际格式工具和decoder策略切换，L4继续保守CODE_REVIEW，不把工具变化当纯格式或后端删除。真实Orval/引擎跨发行版本组合、新包离线安装、Windows与未实现高级投影继续分别列为未验证/待实现；E17不提前标全部验收。

认证metadata接续（2026-11-07）：生成器在Orval私有视图变换前，以冻结canonical和原始locations跟踪security scheme引用；scheme.key使用sourceId、真实documentId与声明名，外部scheme不再冒充根文档。必要来源映射缺失明确诊断，不读取凭据；模板摘要纳入generator-auth模块。见[真实两源验证](../verification/rebuild-auth-20261107.md)，普通宿主不新增配置。

### 2.12 已定目标与未执行实验的边界

原 A/U14 与 U15 三项均已确认目标；命名见 §2.13，可选投影见 §1.3.1/配置 §3.9，CLI 入口见公共契约 §15.9，批次执行/恢复见 §2.14。红队第一项已采纳为 C36/§2.15，R3-2 已采纳为 C37/C38，资源与收敛算法唯一见[资源契约](./request-api-ae-resource-limits-contract.md)；R3-3已固化为C39，见[提案 §14.4](./request-api-ae-target-architecture-proposal.md)与重定向契约。当前已登记待产品决策为0，不表示全部实现完成；E1–E26/AC-1–AC-154继续逐项等待新实现验收。

### 2.13 命名采用与只读生成的管线接入（U15-1/C33）

本节唯一维护命名相关的候选等同性、冻结输入、比较视角与提交接入。名字优先级、RENAME/MOVE、接受参数和 alias 删除规则唯一见[公共契约 §5](./request-api-ae-api-surface-contract.md)，不在此复制解析算法。固定[命名样本 NM01–NM24](./request-api-ae-naming.examples.json)为设计资料，E20 尚未执行。

#### 2.13.1 命名声明快照与 noop

命名声明投影从既有已解析 generationInputs 取 grouping.by（省略等于 tag）、grouping.aliases（省略等于空）、operationAliases（省略等于空）；保留匹配键与值的语义、使用确定性序列化，内部可计算摘要。当前源范围/输入仍沿已定配置，不新增宿主 naming 字段、选择参数、可变锁文件或 runtime 注册表。声明投影不包括纯格式、工具版本、runtime/baseURL/凭据。工具计算摘要不是新命名权威；baseline/names 才是 N。

| pull 比较 | 状态/报告 |
| --- | --- |
| 首次无 baseline | 按既有首次候选流程，不虚报兼容 |
| 规范相同且当前声明与已采用命名声明相同 | noop，不因当前 D 仍不同于 N 重复创建候选 |
| 规范相同但命名声明变化 | 保留当前规范＋当前声明的纯命名配置候选，reviewing；区分真实导出变化和配置记录变化 |
| 规范变化（含独立 server 元数据变化） | 保留普通候选，同时分析名字及声明，不重置 N |
| 历史命名输入不足，无法确认等同 | 明确 partial，保留可审阅候选及缺口，不用当前声明冒充历史，也不静默判 noop |

删除已采用 alias 后 G 可能不变，但声明快照变化仍可经无代码变化的候选由用户 apply；discard 不改声明，下次 pull 仍可能再次看到未采用的配置变化。用户已经采用上游规范并选择保留 N，后续规范/声明未变时不因 D≠N 重复劝改。仅工具/格式版本改变不因本条强制创建命名候选；按 Q9 generate/preview 处理。include/policy/unwrap 等非命名变化继续既有报告/生成契约，不由本条扩张成新的采用门禁。

pull 冻结的 candidate 包含规范/资源映射及已解析非敏感生成输入（其中含上述投影）；apply 不重拉来源或执行宿主 runtime。候选后当前声明与其生成输入不一致，明确提示重新建立候选，不把新配置悄悄混进旧计划。接受参数属于本次操作选择，单独进入计划/报告，不修改候选文件。diff --code 使用无接受参数的默认候选计划；apply 带参数须另生成并检查最终计划，不能把默认预演当作已验证带参数结果。

#### 2.13.2 报告的两个比较视角

| 视角 | 输入与准确结论 |
| --- | --- |
| 命名采用历史 | baseline/N → 本次拟采用 N；说明 alias 声明/已接受建议及未来锁定事实，不冒充当前文件正在改名 |
| 正式产物实际变化 | manifest 校验的当前文件/真实导出 → 本次拟提交 G；已生成新名再 apply 可无代码差异，不能重复虚报或重写 |

当前正式映射可从受管静态门面、已知模板版本与可用生成记录只读核对；代码 hash 须匹配 manifest。提取不得执行宿主模块，不用猜测/正则结果充当可靠完整映射；不支持的历史模板或输入不足则 client partial，并保留实际文件 diff/hash，不把 N 当作旧代码事实。未知文件 hash 仍按既有所有权规则停止覆盖，partial 不允许绕过技术安全检查。

沿用 reportVersion=1、candidate-diff/adoption/baseline-generation、现有 scope 和开放 reasonCode/ruleId/action。建议未执行为 REVIEW 提示；实际正式导出改变按 client 兼容规则报告（删除旧导出为 BREAKING），规范 method/path 未变不能报后端路由变化。只把已生成名字写入新锁但正式代码不变，是采用元信息事实，不重复算成一次实际 client 改名。报告必须给比较前提/实际或建议/原文位置，未知标 partial；代码名字变化不能归 FORMAT_ONLY。新旧 spec/实际映射/生成输入摘要分别使用真实值，不能为迎合“基线一致”把 manifest G 摘要替换成 N 摘要。

不新增 manifest v1 字段或浏览器导入：sources[id].namesVersion=1，namesSha256 为实际 G；config/profile 等仍记实际来源，baseline names/meta 保留采用历史。两者不要求相同，不触发“修复命名锁”。采用后的 generationInputs 同步记录被采用的声明，名字已通过 alias 锁定后删配置不回退。报告/manifest 不是下一次名字选择依据。

#### 2.13.3 计划、校验与提交

整张最终映射计算后再做同组/禁用标识/失配 alias 校验，交换名字按最终状态验证，不用中间顺序覆盖。既有稳定身份、每个正式 AE 路径唯一、默认/source/工厂/lazy、Q6 类型与实例规则均保留。部分生成只提交选定 source 及必要共享文件，其余 source 的真实名字/配置/profile/hash 维持原值，不把未运行的新声明标作已生成；具体 source 选择统一按公共契约 §15.9，不增设命名专用选择器。

preview/生成计划固定 baseline、配置、环境与实际输入摘要；提交前再次校验，发生变化则停止旧计划并重新预演。apply 候选输入过期需重新 pull（仍遵守既有候选保护）；generate 不通过重写基线来配平。生成物完整性强制校验，宿主调用检查使用暂存的拟提交生成文件按最终路径关联当前业务代码，不能在旧生成目录上检查一个永远不存在的新名；两者按 §2.15 分开。仅生成物完整性/格式/命名/所有权等硬失败停止替换并保留候选/可用预演；宿主调用不兼容只报告，是否先改调用点由宿主决定，AE 不自动修改。

generate 只进入输出事务，baseline/spec/names/meta 字节不变；apply 将规范、最终 G 作为新 N、声明快照和代码/manifest 纳入同一恢复计划。代码已相同时不无意义改写，采用的基线/元信息仍走完整恢复协议，不能先单独生效。记录实际带参数计划、所选 source 与前后 hash；中断/未知现场按 §2.2a–§2.2c，不声称跨路径原子性。只有 apply 是采用操作，不因严重度增加确认或 CI。

C33/AC-81–AC-90/E20 联合 E6/E11/E12/E14/E17–E19 待新 CLI/生成器/真实宿主验证，文档/样本检查不计运行验收。

### 2.14 CLI 批次计划、来源隔离与恢复（U15-3/C35）

本节是内部执行/提交的唯一语义来源；公共参数、默认范围、状态及 0/1/2 退出码唯一见[公共契约 §15.9](./request-api-ae-api-surface-contract.md)，建议内容/摘要有效性见[配置 §10](./request-api-ae-config-schema-v1.md)。[CL01–CL40](./request-api-ae-cli.examples.json)仅为设计资料，E22 待实现与本地验收；不增加 CLI 命令、CI、runtime 注册表或公开 report/manifest 结构版本。

#### 2.14.1 单一 planner 与读取能力

执行链为 argv 校验→根配置结构/选择校验→项目历史恢复→一致状态快照→动作集合→读取/分析/暂存→最终复核→发布或只读结果。非法参数/未知 ID 不读取凭据、不发网；有效 source 参数不跳过全局恢复。init 不读规范，恢复若需读日志/备份，须说明属于旧事务，不把它说成 init 主动分析接口。根配置缺失/损坏与源/状态/生成等执行失败使用退出 1；已知参数组合/选择错误用 2，不把两者混淆。

参数层只产生 command、explicitSelection、去重稳定排序的 requestedSourceIds 和合法 flags；planner 根据恢复后状态产生 actionableSourceIds/skipped 及只读的有效配置投影。默认 apply/diff/discard 只选择当前配置范围内的 reviewing；显式选择任一状态不符则整批失败，不自动缩小。默认 generate 覆盖全部已配置 source 并要求各自 synced；显式 A 不因 B 的普通 reviewing/empty 失败，但必须保证共享输入/历史事务安全。默认文本无候选是 noop；JSON 零/多动作数按公共契约明确拒绝。

规划后固定所有依赖的内容摘要：选中候选/基线/names/meta、source 当前有效生成配置、影响本批的项目级结构/格式输入，以及被引用的实际受管入口/manifest。未选 B 的局部 alias 变化不自动作为本批生成输入，更不能因此采用它；但 ID/output 等全局结构变化若影响共享计划必须重新核对。不能用整个根 JSON 的无关字节差异强迫采用 B，也不能忽略真正影响输出的格式/路径变化。

只有 check/pull 被授予读取选定当前 spec 文件/URL 及必要受限 ref 的能力，其他执行器只接收基线或冻结候选视图，不通过通用“缺文件就拉取”函数兜底。共用 source loader 复用 Swagger2/OAS3/自定义输入、引用安全、大小/时间/解析预算、来源定位和下载凭据隔离；check 计算相同规范口径的事实，不运行生成/完整兼容引擎。首次未采用、来源已变/未变、当前配置改变与真实读取失败分开；check 不发布规范缓存/候选/建议/代码，本次临时数据退出后可清理。

CLI 不读取未选 B 的规范或下载凭据；允许读取共享构建所需的既有受管文件/安全元数据，不运行宿主 runtime/provider/boot，不探测 servers 或真实业务 API。只能通过选定来源的授权规则解析必要引用；A 合法引用的资源按 A 的 ref 来源边界处理，不借用 B 的 headersEnv。下载/生成可锁外暂存，但输入和正式输出的一致读取不能越过正在提交的项目锁。

#### 2.14.2 全批准备与发布

```mermaid
flowchart TD
    A[严格参数和 source 选择] --> B[恢复项目历史事务]
    B --> C[冻结动作集合及所有依赖摘要]
    C --> D{命令类型}
    D -->|check / diff / preview| E[只读分析或隔离预演]
    D -->|pull / apply / discard / generate| F[准备全部选中项及必要共享路径]
    F --> G{全批校验通过}
    G -->|否| H[保留原状态；输出真实失败]
    G -->|是| I[项目锁后按 ID 顺序取得 source 锁]
    I --> J[重新核对状态、输入和目标 hash]
    J -->|已变或未知| H
    J -->|一致| K[持久化完整计划、暂存和备份]
    K --> L[执行可恢复安装并核对整批结果]
    L --> M[提交完成后清理、归档和摘要]
```

| 写操作 | 必须先准备的内容 | 允许发布/修改 |
| --- | --- | --- |
| pull | 所有选中来源均读取/校验/规范化，完成必要差异与建议分析，保留既有候选保护和规范＋命名声明 noop 判断 | 选定 source 的候选/报告/建议，不改 baseline 或正式 API |
| apply | 所有动作候选冻结且不过期，整批拟采用名字/规范/输入和 source＋共享预览通过格式/生成物完整性/所有权检查；宿主影响单列、不作提交条件 | 选中 source 基线/names/meta、对应生成物、共享文件/manifest及报告；完成后清候选 |
| discard | 所有显式目标均有候选，核对候选身份/内容，准备删除的可恢复材料 | 仅选定候选的删除，不回滚配置/生成物、不清 suggested、不改 baseline |
| generate | 所有选中 adopted 输入为 synced，当前配置及完整拟提交输出/共享文件通过检查 | 仅选定 source 输出及必要共享文件/manifest；基线任何字节不改 |

任一选定项硬准备失败，不发布本批任何新候选/建议，不替换正式代码/manifest 或推进基线；临时脱敏失败诊断可保留，但不能冒充已发布候选报告。check/diff 等只读分析可展示其余可用结果，任一请求的必要技术分析失败仍全命令退出 1；§2.15 的宿主影响诊断不属于硬准备失败。默认集合中明确“不适用”的项目不是失败，须在摘要列出；不把失败当成不适用悄悄跳过。

pull 没有规范/命名变化时可以重建对应分析输入的建议；不因此制造 candidate 或推进基线。存在旧候选时，新结果在完整验证/计划与备份完成前不得覆盖它，失败/中断不能损坏原候选。修改 source 配置使候选过期时仍按既定重新 pull 流程，不能把新配置混入旧 apply。正式发布前发现输入/状态/hash 改变即放弃旧计划并重新预演/报告，不在锁内重新联网悄悄更换用户看到的版本。

共享根、source 输出与 manifest 按同一未来目录视图统一检查；组合源间重命名/类型变化不能逐个拿旧目录测试。无变化文件不重写，报告可引用同一共享路径但整批按路径去重。显式 apply 表达采用意图，仅显示范围/影响，不新增交互审批或严重度门禁。

#### 2.14.3 日志和整批恢复

沿用先项目写锁、再按 sourceId 固定顺序取得 source 锁的规则；受影响共享根仅一个写入者。未知锁不擅自删除，同文件系统暂存/备份与逐路径旧新字节 hash 要求保持；命令不得在别人半提交期间读取 source 状态并报告为稳定事实。

| 记录位置 | 角色 |
| --- | --- |
| transactions/<sourceId>.json | 单 source apply 的既定日志，仍纳入所有受影响共享路径 |
| transactions/generate-<transactionId>.json | 既定 generate 项目输出日志，sourceIds 可为多个；复用下面批次材料，禁止进入基线提交 |
| transactions/batch-<transactionId>.json | 多 source apply 与 pull/discard 的协调记录；单 source pull/discard 也可使用这一格式，避免另造恢复协议 |

上述路径均位于 .nds-api/。多 source apply 只有一个协调提交权，不再并列启动可独立提交的 <sourceId>.json；source 参与材料嵌入计划。旧单 source/输出日志恢复规则保留，batch 使用其整批版本，不让两种恢复器各自安装同一个共享路径。

批次记录至少包含内部 batchVersion=1、operation（pull/apply/discard，generate 既定 operation 保持）、transactionId、稳定 sourceIds、阶段、每个参与 source 的输入/状态摘要、基线只读摘要或拟采用摘要、全部计划路径的旧/新 hash 与存在性、暂存/备份引用、安装进度、提交后清理项目。共享路径只登记一个 owner；未变化/未选路径不冒充本批写入。记录不含 token、runtime/baseURL 或任意函数，manifest/report 不承担事务日志职责；未知日志版本停止而不猜测。日志自身阶段更新用既有临时文件＋同文件系统 rename，不宣称跨路径原子性。

阶段按命令所需子集为 PREPARED→INSTALLING（apply 可细分输出/基线）→COMMITTED→CLEANUP；本批第一处正式变更前日志及旧新材料必须已持久化。安装范围包括明确计划的候选/建议状态发布、删除、生成物和选中基线，未计划文件不碰。apply 的候选删除/报告归档属于提交后可重试清理；记录须保留足够材料，直到清理可恢复完成，不提前删除恢复依据。

| 恢复观察 | 整批动作 |
| --- | --- |
| 所有计划正式路径仍旧、尚未提交 | 保持整旧、清理本批暂存/日志，保留旧候选/建议；原命令可重试 |
| 所有主要安装路径都匹配计划新值 | 视为整批已提交，复核基线/输出及各命令写入边界，再幂等完成候选清理/归档；不可仅一项新就清全批候选 |
| 尚未 COMMITTED、已知旧新混合，全部旧恢复材料齐全 | 按备份把所有本批路径恢复整旧；apply 保留各候选，generate 不触基线，pull/discard 恢复旧候选/建议 |
| 未知 hash、缺必要恢复材料、未知日志版本或 COMMITTED 与应有新状态矛盾 | 停止所有后续状态操作，保留现场并输出安全路径/hash；不独立认定某个参与 source 已成功或覆盖未知文件 |

读取状态前先扫描项目日志，以批次为单位恢复；同项目存在其他无法识别事务时，即使本次只选 A 也不能绕过。恢复是旧命令动作，单独报告，其完成后的状态才是 check/diff/generate“只读/不改基线”的参照。读取帮助或非法 argv 不进入 source 状态读取/事务安装。发生进程异常中断时不伪造已完成，下一条合法命令按本表恢复；这是一致性恢复目标，不是文件系统瞬时原子事务。

#### 2.14.4 未选 source 和实际来源

局部更新 A 只处理 A 及必要共享文件；B 的源码/模型/真实有效名字 G/config/profile/hash 按已安装状态保留，不能通过 B 当前配置、候选或基线 N 重跑出另一套 B。共享 factory/index/bind 及已交付 lazy 从 A 的新入口与其他实际已生成入口组合，实际规范来源仍须已采用；不额外导入新 source 或自动采用它。实际导出通过 §2.13 的已知模板/静态结构与 manifest 字节核对，不执行宿主模块，不用不可靠正则或 manifest 摘要充当命名兜底。

当前配置移除/重命名 ID 不授权删除其基线或生成物；若孤立受管记录使共享计划无法安全组合则停止并给定位，要求恢复一致声明。不新增 remove 命令、自动清理或跨 source 迁移。共享适配升级若与未选 B 的已生成入口不兼容，也须在组合类型/产物检查阶段停止，提示把必要 source 一并显式选择或使用兼容工具版本；不得暗中扩大选择并重生成 B。缺历史信息按既有 partial 报告，但不允许以 partial 绕过必要的所有权/类型/恢复校验。

#### 2.14.5 报告、实施和本地证据

source 报告继续 reportVersion=1；多 source 终端/text/markdown 仅汇总、按共享路径去重，不创建新的 sourceId=all 或批次 JSON 协议。diff JSON 有效动作数必须为一，正文纯报告，诊断 stderr。有效报告的 BREAKING/REVIEW/历史不确定 partial 不新增退出/采用门禁；请求的必要技术分析或生成物完整性失败用执行失败，不能用“无差异/无目标”掩盖；宿主影响按 §2.15 非阻断处理。

实施依赖为严格参数＋单 planner→按能力隔离 source loader/输入快照→全部准备及共享输出视图→日志/备份/恢复→真实 CLI/生成/宿主。CL01–CL40、AC-101–AC-112/E22 联合 E6/E14/E17–E21；须用 Node22/macOS/Windows、离线/含空格路径、真实新 tarball/templ、网络去向/文件 hash 和各边界中断留证。文档/JSON 一致性不计产品已通过，无 CI。

### 2.15 生成物完整性与宿主调用影响分离（C36）

2026-11-03 用户采纳红队第一项：**工具必须保证自己生成的代码合法；是否接受宿主调用不兼容，由使用者决定。** 本节唯一维护检查范围、归因和阻断算法；公共 CLI 的退出语义见契约 §15.9，宿主指南提供操作示例。本文其他“类型检查/类型失败”的提交条件均指下面的生成物完整性检查，不能再将整仓业务类型错误直接作为阻断条件。

2026-11-06实施进度：已在新链接入[TS/JS双视图检查与有界Worker](../verification/rebuild-host-impact-20261106.md)，只使用真实拟提交字节与相同宿主源码；未知归因/未解析模块/不可用不冒充兼容，宿主问题不加入事务门禁。Vue/插件/references与完整E23、新包/templ仍待验证；本文目标语义不因阶段实现范围改变。

#### 2.15.1 两类检查

| 检查 | 必须覆盖 | 结果与写入关系 |
| --- | --- | --- |
| 生成物完整性（强制） | 拟提交的 Orval 函数/DTO、AE 包装、source/factory/bind/总入口及已交付 lazy；本批共享计划与未选 source 的真实入口组合；实际安装 runtime 的类型依赖与模块解析 | 语法/导出/签名/模型关联错误、生成入口相互不兼容、runtime 类型或必要依赖不可解析，或该校验本身无法完成，均为硬失败：退出 1，保留候选/可用预演，不替换正式输出/manifest/baseline |
| 宿主调用影响（诊断） | 用拟提交文件按最终路径覆盖到只读检查视图，关联当前宿主调用；在工具和配置可用时尽力检查，不执行宿主模块或任意 package scripts | 删除接口、改名、新必填参数等引起的调用错误及宿主原有业务错误只报告；检查不可用/未完成明确标记，均不单独阻断采用或生成 |

生成物检查在隔离的受管依赖闭包中执行，不包含任意宿主业务入口；不能只编译选中 source 而漏掉共享入口及实际 runtime，也不能用手写桩、any、跳过声明校验来让错误产物过关。宿主业务代码可以暂时不通过类型检查；CLI 成功只表示本次生成/采用完成，不表示宿主可构建、可发布或服务端行为兼容。

两类检查须独立运行并记录，不能仅按 TypeScript 报错文件路径分类：宿主调用的诊断可能指向生成声明，缺失 runtime 导出的诊断也可能落在依赖文件。只有生成物自身检查已完成并通过，才能把第二类检查结果作为非阻断影响；第一类范围或结论无法确定仍硬失败。不得把第一类检查的工具缺失/崩溃伪装成“宿主检查不可用”。

#### 2.15.2 影响归因与提示

宿主检查使用本次真实参数对应的拟提交映射，包含 alias/RENAME/MOVE 以及 apply 的接受参数；不在旧生成目录上检查新名字，不改宿主调用点，不临时替换正式文件或偷偷保留旧 API。尽可能对同一份宿主源码分别关联当前 G 和拟提交 G；只把能关联到本次 API 变化的新增诊断作为调用不兼容证据。既有错误单列；无法比较或归因的错误标“未确定”，不能因整仓 tsc 失败就宣称全部来自接口变化。

使用 report v1 现有 findings/analysis.issues 和 CLI 诊断，不新增必填字段或枚举、不改变严重度含义。实际 API 影响沿用 CLIENT_EXPORT_REMOVED/CLIENT_SIGNATURE_CHANGED 等规则；宿主既有错误不伪造成 API BREAKING，未知不说兼容。开放诊断码 HOST_CALL_INCOMPATIBLE、HOST_TYPES_EXISTING、HOST_TYPES_UNATTRIBUTED、HOST_TYPECHECK_UNAVAILABLE 分别提示调用不兼容、既有错误、归因未知及检查不可用，均为 client scope 的 warning；路径仅用宿主相对路径，附可用的位置、TS 诊断号及修复建议，不归档秘密或完整源码。

检查完成并发现不兼容，是“分析完成、存在影响”，不是 analysis.failed；宿主检查缺工具/不支持配置/未完成时，涉及的 client 分析和总状态至少为 partial，并保留其他真实结果。没有请求代码预演仍按既有 not-requested，不声称已检查宿主。生成、必要比较分析及生成物完整性失败仍按既有 failed/退出 1 处理，不能用本节豁免。JSON 正文维持原报告，额外 CLI 诊断走 stderr。

#### 2.15.3 命令、批次与使用者决定

```mermaid
flowchart TD
    A[按实际命令冻结输入并生成预览] --> B{生成物完整性及其他硬检查通过?}
    B -->|否或无法完成| C[退出 1，保留候选和预演，正式文件不变]
    B -->|是| D[单列宿主调用影响及检查完成情况]
    D --> E{命令是否请求正式写入?}
    E -->|diff --code / generate --preview| F[只展示预演和影响，退出 0]
    E -->|apply / generate| G[按既有可恢复事务提交，退出 0]
    G --> H[宿主自行修复调用、类型检查、构建与联调]
```

图中假设后续输入复核、所有权和事务操作仍成功；其中任一失败仍退出 1。执行 apply 本身就是采用决定，不再增加“接受宿主错误”的确认、--force 或 --allow-type-errors；宿主可以先修复再 apply，也可以在工作分支先 apply 再修复，或继续保留/丢弃候选。generate 同样不被宿主调用错误阻断，但始终只读 baseline；预演始终不替换正式文件。

多 source 中任一生成物硬失败仍整批不提交；只有宿主影响时不得把该 source 剔除、拆成半批或阻止其余项。必要共享代码与未选 source 组合不兼容仍是生成物硬失败，不能降级为宿主调用问题。取消、输入过期、格式、命名冲突、所有权、锁及恢复等既有保护均保持。

#### 2.15.4 本地验收

[CLI 设计附件 TV01–TV10](./request-api-ae-cli.examples.json)固定这两类检查的输入与预期，配合 NM01–NM24、AC-113–AC-118/E23，联合 E6/E11/E14/E17/E20/E22 用实际新 CLI/Orval/TS 宿主和 templ 留证。需同时记录生成物检查、宿主诊断、退出码及输出/manifest/baseline/candidate 的前后 hash；设计样本检查或单独 tsc 探针不计真实命令已通过。无 CI，尚未实现或验收。

## 2.16 受控来源重定向和引用冻结（R3-3/C39）

配置入口为 spec.redirects（配置 §3.3.1）；逐跳读取、链首/凭据授权、最终引用基址和安全诊断的算法唯一见[重定向契约 §4](./request-api-ae-redirect-policy-contract.md)。仅 check/pull 的共用 source loader 读取当前规范及必要受限 ref；默认 deny，显式 same-origin 不扩大原引用权限，不转交 parser/转换器/Orval 任意联网。Swagger2、OAS3.0/3.1、自定义输入复用这条读取链。

成功后把引用资源冻结为非敏感稳定身份与本地内容，保留最终表示 URL 的正确解析基址及原文位置，不保存秘密 URL；不能安全冻结则失败。生成阶段仅消费冻结视图，不能临时访问最终 URL 或按 servers 取资源。redirects/凭据/原始 Location 不进入 generationInputs 或代码指纹，不将链地址变化独立报为 breaking change；实际规范内容/必要安全输入仍按原比较流程。

拒绝/超时/必要引用失败走原技术失败及退出 1，不生成半份候选、不覆盖旧候选/基线/正式输出，不新增采用门或 CI。诊断不冒充兼容性变化，批次仍先全准备后可恢复发布。RD11–RD25/AC-147–AC-153/E26 需新 CLI 实证；原始 Node 策略探针不计产品读取器、事务或 Orval 离线验收。
