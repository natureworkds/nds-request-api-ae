# request-api-ae 目标架构方案评审意见

> ⚠️ **已归档（2026-10-24）**：结论已回填到活跃文档，本文**不再维护**，仅供追溯。
> 返回[架构基线入口](../development/request-api-ae-target-architecture-proposal.md)；本目录说明见 [README](./README.md)。


> **所属体系**：入口是[目标架构方案](../development/request-api-ae-target-architecture-proposal.md)（架构基线 · 唯一入口）。本文是**论证文档**——只回答"为什么这么改"，不复述结论；结论一律回填方案正文。

- 评审对象：[`request-api-ae-target-architecture-proposal.md`](../development/request-api-ae-target-architecture-proposal.md) v2.1（2026-10-23）
- 评审日期：2026-10-23（2026-10-24 修订）
- 评审人：架构评审（AI 辅助）
- 结论：**方向正确，可以进入阶段 A；但当前版本还不能作为"重新开发"的实施基线**，需先关闭 6 项 P0 问题，否则阶段 A 冻结出来的契约会在阶段 B/C 返工。
- 修订：2026-10-24 生成器选型已由用户决策为 **Orval**（新实现不复用、不参照现有自研 codegen）。P0-6 由"选型论证"改写为"落地契约冻结"，原"回退自研"建议撤回。
- 决策追踪：本文提出的待拍板项已汇总到[待决策清单与提案前期调整项](../development/request-api-ae-open-decisions.md)（Q1–Q12 / A1–A11 / E1–E3），本文只保留论证。
- 增补草案：A2/A3/A5/A7/A9/A10 六项已出可并入提案的草案，见[设计增补稿](./request-api-ae-design-supplements.md)。其中 **§P0-2 规则表有三处被修正**（`operation.tags[]` 不得排序、`enum` 不得排序、`x-*` 改白名单删除），原因见增补稿 §2.4。

## 0. 评审依据（证据边界）

本评审不只看文档，对照了仓库当前真实实现与已有验收记录：

| 对照对象 | 用途 |
| --- | --- |
| `ae/src/client/core/api.ts`、`config.ts`、`response.ts`、`transport.ts` | 判断"目标能力"与现有运行时能力的真实差距 |
| `ae/src/cli/openapi.js`、`codegen.js`、`openapi-model.js` | 判断 CLI 现状（命令集、配置 schema、diff 基线语义、生成产物形态） |
| `nds-api.config.json`、`nds-web-templ/src/boot/request-init.ts`、`nds-web-templ/nds-api.config.json` | 判断宿主真实接入成本（本提案要解决的"减负"是否对准了痛点） |
| `docs/development/zy-api-migration-architecture-review.md` §9/§10 | 判断生成器选型反转是否有新增证据 |
| `docs/development/v1-v2-scope-and-status.md`、`host-usage-guide.md` | 判断哪些"已完成"的表述与代码一致 |

阅读前提：本文把"文档描述"与"代码已实现"分开评价。提案 §12/§13 已声明"目标能力不等于已实现"，这一点是准确的；但正文部分表述仍会让读者误判（见 P2-3）。

**证据边界（重要，2026-10-24 用户明确）**：`request-api-ae` 的目标是**重新架构设计，不考虑现有实现**。因此本文引用现有代码**只作为"问题存在"的证据**，绝不作为新实现的设计约束。凡"现在代码里没有 X"的陈述，含义是"新设计不能假设 X 已经存在、必须一次性定清楚"，**不是**"在现有代码上补一个 X"。所有契约按"从零写"的标准给出——模块划分、函数名、文件结构都可以与现实现完全不同，凡是把现实现当既成事实的论证都应当被推翻重议。

## 1. 总体判断

**值得肯定的是**：这份方案把问题定义对了。

- 把产品价值收敛到"减少宿主接入业务接口的工作量"，而不是"再造一个 HTTP 库"，这与 `zy-api` 的失败模式（PontCore + 全局 `API` + 隐式依赖 auth/router）形成了清晰对照。
- "开发期生成 / 运行期调用"两阶段切分、"逻辑 origin 与运行时 baseURL 解耦"、"OpenAPI `servers` 不决定路由"、"认证分层（宿主给凭据、AE 按 scheme 注入）"这四条是全文最有价值的部分，属于真正想清楚了的设计，建议原样保留为不可动摇的基线。
- 对"无元数据不强制补定义"、"不宣称客户端并发具备事务性"、"幂等必须后端支持"这些边界的克制，避免了常见的过度承诺。

**主要问题是**：文档停在"决策集合"层面，还没到"可实施契约"层面。它回答了"要做什么、为什么"，但没有回答"叫什么名字、什么签名、什么状态、失败了怎么办"。而这些恰恰是"从头重做"最贵的部分——一旦阶段 A 冻结错，阶段 B/C 全部返工。

按严重度分布：

| 级别 | 数量 | 含义 |
| --- | --- | --- |
| P0 阻塞 | 6 | 不解决就不能冻结阶段 A，否则必然返工或产生线上错误行为 |
| P1 应补 | 9 | 不阻塞开工，但阶段 A 结束前必须有结论 |
| P2 文档/治理 | 5 | 影响可执行性与读者判断，不影响架构本身 |

## 2. P0：必须在阶段 A 前解决的问题

### P0-1 命名空间设计未冻结，`api.orders.getById` 语义歧义

全文核心示例是：

```ts
const order = await api.orders.getById({ id: '123' });
```

但 `orders` 在这里到底是什么？

- 如果是 `sourceId`，那么同一 source 下多个 tag 时如何分组？示例里 `tags: ["orders"]` 和 `sourceId: "orders"` 同名，掩盖了这个问题。
- 如果是 tag，那么两个 source 都有 `orders` tag 时是否冲突？提案 §3.1 明确说"避免多个 source 互相覆盖"，但只约束了目录，没有约束运行时命名空间。

这是宿主每天要写的代码，也是"更好用"最直接的体现，必须冻结。**已定稿为三层命名空间**，完整规则见 [`request-api-ae-api-surface-contract.md`](../development/request-api-ae-api-surface-contract.md)：

```ts
api.<source>.<group>.<operation>(...)
// api.ruoyi.system.sysUserAdd(...)
// api.ruoyi.monitor.onlineList(...)
```

三层的来源与稳定性：

| 层 | 来源 | 谁决定 | 稳定性 |
| --- | --- | --- | --- |
| `source` | `nds-api.config.json` 的 `sources[].id` | 宿主 | 最高 |
| `group` | OpenAPI `operation.tags[0]`，经别名表 / ASCII 化 / path 首段兜底 | 规范 + 别名 | 高（锁定） |
| `operation` | OpenAPI `operationId`，经别名 / 规范化 / 锁定 | 规范 + 别名 | 中（锁定 + RENAME 检测） |

必须三层的理由，正是本文最初的疑问：两层（`api.orders.getById`）无法表达"哪个分组"，而分组恰恰是宿主定位接口时最常用的线索（用户/角色/菜单都在"系统管理"下）。层级恒定，不因"只有一个分组"而省略——否则新增分组就是破坏性变更。

"Orval 导出是扁平的、加一层等于凭空多一层"这个顾虑有解：**分组由 `nds-api` 生成的 barrel 承担，barrel 只做键映射（`sysUserAdd: orval.add_7`），不改函数体、不改类型**，因此"三层命名"与"不改写 Orval 输出"可以同时成立。这也顺带解决了下面的 operationId 不稳定问题——Orval 侧用 `add_7`，宿主侧用 `sysUserAdd`。

**但 operationId 在 Java 后端并不天然可靠。** 统计仓库里那份真实的 RuoYi 规范快照（313 个 operation）：**137 个（44%）的 operationId 带 `_N` 后缀**，例如 `add_1`、`edit_1`、`add_2`、`edit_2`、`list_4`、`download_1`。原因是 RuoYi-Vue-Plus 的控制器**一条 OpenAPI 注解都没写**（全仓库 0 处 `@Operation` / `operationId`），springdoc 只能拿方法名当 operationId，重名时自动加序号。

后果有两层：

- 可读性：直接暴露 operationId 时，函数名变成 `api.ruoyiLocal.add_7(...)`，看不出业务含义。
- 稳定性：序号取决于去重顺序，**新增一个同名方法可能让既有编号整体平移**。表现是生成函数集体改名 → diff 里出现"删除 N 个 + 新增 N 个" → 宿主代码编译失败，而业务契约其实没变。

所以命名空间的真正稳定来源不是 operationId，而是 `method + path` 加名字锁定（见 P1-10 与契约 §5）。

### P0-2 变化治理缺少状态模型，且"差异"不可视

提案 §3.1 定义了 `check/pull → diff → accept/apply → generate` 的概念流程，但没有定义状态存放，也没有定义 `diff` 到底输出什么。对照现有实现，这里有两个真实缺陷。

**缺陷一：比较对象错了。**

```js
// ae/src/cli/openapi.js:152-156
await writeFile(path.join(dir, 'latest.json'),
  JSON.stringify({ sha256, snapshotId, previous: prior ?? null }));
```

`diff` 比较的是"最新快照 vs 上一次 pull"（`openapi.js:170-179`），**不是"候选 vs 已采用基线"**。后果：连拉两次，第一次的差异报告就永久丢失，你无法回答"相对我上次生成代码时，接口变了什么"。

**缺陷二：只有 operation 级摘要，没有可看的差异。** 现在 `reportDiff` 输出的是"新增/删除/修改 N 个 operation"这类文字，既不显示字段级变化，也无法回答"这次改动会不会让我现有代码编译不过"。这才是"人工看不现实"的真正原因——不是缺报告，是报告回答不了要决策的问题。

先修正状态模型，再解决"怎么看"。

#### 状态模型

```mermaid
stateDiagram-v2
  [*] --> NoBaseline
  NoBaseline --> Candidate: pull（无基线时首拉即候选）
  Candidate --> Candidate: pull（覆盖候选，不动基线）
  Candidate --> Accepted: apply（校验 → 生成 → 原子替换 → 推进基线）
  Accepted --> Candidate: pull（发现远端变化）
  Candidate --> Accepted: generate 失败则回滚，不推进基线
  Accepted --> Accepted: generate（无候选时按基线重生成）
```

| 状态 | 位置 | 入库 | 说明 |
| --- | --- | --- | --- |
| 已采用基线 | `.nds-api/baseline/<sourceId>/openapi.json` | **是** | 存**完整但已规范化**的 spec（见下文），否则事后无法做文本 diff |
| 基线元信息 | `.nds-api/baseline/<sourceId>/meta.json` | **是** | spec 哈希、采用时间、工具/Orval 版本、operation 指纹 |
| 候选版本 | `.nds-api/candidates/<sourceId>/` | 否 | 临时，可随时删除 |
| 生成清单 | `src/api/.nds-api-manifest.json` | **是** | 记录本工具生成过哪些文件，用于安全清理 |
| 差异报告 | `.nds-api/reports/<sourceId>/` | 建议入库 | 归档每次 apply 的 diff，PR 可直接引用 |

这里要**修正上一版评审的建议**：我原先写"基线只存摘要 + 指纹，不存完整 spec（避免膨胀）"。那条是错的——不存完整 spec 就永远做不出行级 diff，而"能看见差异"恰恰是这个能力的核心价值。代价可控：每个 source 只保留一份基线，不随 accept 次数增长；313 个 operation 规范化后约 1–2 MB，去噪后还会更小。

顺带修正一处现有文档冲突：`host-usage-guide.md:83` 要求把 `.nds-api/` **整体**加入 `.gitignore`。按上表，忽略规则必须精确到子目录——只忽略 `candidates/`、`snapshots/`、`preview/`，保留 `baseline/` 与 `reports/`。整目录忽略会让基线丢失，`diff` 在新克隆上直接失效。

#### 差异怎么看：分层视图 + 生成物预演

目标不是"让人读完 diff"，而是让人**在 10 秒内决定要不要接受**。所以分四层：前两层常驻、第三层按需展开、第四层由 `--code` 触发。

**L1 摘要（3 行内）**：风险计数 + 一句结论。回答"这次改动要不要紧张"。

**L2 operation 变更表**：每个 operation 一行，标注 `BREAKING / REVIEW / INFO` 与影响面。回答"哪几个接口要动"。

**L3 行级 diff**：按 operation 分节，默认折叠未变部分。回答"具体哪个字段变了"。

**L4（可选）生成物 diff**：把候选生成到临时目录，与 `src/api/<sourceId>/` 对比。回答"我的代码会变成什么样"。

第四层是这套设计的胜负手。因为**最终影响宿主的是生成代码，不是 spec**：类型变了、函数签名变了，`tsc` 会直接指出所有需要改的调用点。把"读 spec 猜影响"换成"看代码 + 编译器报错"，才真正解决"人工看不现实"。

#### 让 diff 变小：先规范化，再比较

行级 diff 不可读的根因是噪声，不是体量。以下规则必须写进契约（`canonicalize`）：

| 规则 | 目的 |
| --- | --- |
| 对象键按字典序排序；2 空格缩进；LF；末尾换行 | 消除"只改了顺序/格式"的假差异 |
| `required` 排序；`parameters` 按 `in + name` 排序；根 `tags[]` 排序 | 集合语义的字段不该有顺序差异 |
| 删除 `example`、`examples`；删除**确认无消费者**的 `x-*` 扩展 | 这些是文档噪声，且常被后端随手改动 |
| `description`/`summary` 保留，但归入 `INFO` 且默认折叠（`--with-docs` 展开） | 文案变化不该混进契约变化 |
| `servers` 从比较范围移除，仅作一行提示 | 它不参与路由（§4.2），变化无行动意义 |
| `$ref` 保持引用，不内联 | 内联会让单个 schema 改动放大成几十处 |
| 数值统一表示（`1.0` → `1`），布尔/空值统一 | 消除序列化差异 |

**两处修正（2026-10-24，见[设计增补稿 §2.4](./request-api-ae-design-supplements.md)）**：本表原写"`required`、`enum`、`tags` 排序"，其中两项是错的——① `operation.tags[0]` 决定分组（契约 C7），排序等于静默改命名空间，故 `operation.tags[]` **禁止排序**（根 `tags[]` 可排）；② `enum` 顺序可能承载 UI 展示顺序，排序改变语义，故 **`enum` 不排序**，改由 diff 层按集合比较（报"删值/增值"而非"位置移动"）。同理"删除 `x-*`"改为白名单删除，`x-enumNames`/`x-nullable` 等可能被 Orval 消费（待实测 E3）。

**总原则**：canonicalize 只允许**不改变语义**的变换；顺序噪声由 diff 层用集合语义消除，不在规范化阶段抹掉。

规范化结果必须落盘为独立文件（`.nds-api/candidates/<sourceId>/openapi.normalized.json`），它同时是喂给 Orval 的 `input.target`——**"比较的对象"和"生成的对象"是同一个文件**，不存在两套理解。

#### 实现：不要自己写 diff 渲染器

两个工程决定，能省掉大量重复劳动：

1. **按 operation 拆文件再 diff。** 把规范化 spec 拆成临时目录：`paths/<method>-<sanitized-path>.json`、`components/schemas/<name>.json`。然后对两个目录跑 `git diff --no-index`。
   - 文件级差异**天然等于** operation 级变更清单（`--stat` 就是 L2 表格）；
   - 行级 diff 天然按 operation 聚焦，不需要自己算分块；
   - `components` 的变化会单独成一个文件，配合反向索引可算出"这个 schema 改动影响哪 7 个 operation"（`--impact`）。
2. **用 `git diff --no-index --color-words` 渲染，不自己实现。** 颜色、上下文、`--stat`、分页器全部现成，Windows/macOS/Linux 行为一致（宿主本来就装了 git）。自己写渲染器只会得到"看起来像 diff 但不是 diff"的东西。

#### 输出长这样（原型实测）

下面是拿仓库现成的 `tests/fixtures/openapi-p0-base.yaml` → `openapi-p0-revision.yaml` 跑出来的真实输出，不是示意：

```text
$ nds-api diff

orders   基线 d524af4 → 候选 f37f3dc
         2 BREAKING   0 REVIEW   2 INFO

  BREAKING 修改  GET /orders/page               listOrdersPage
           size.maximum 200 → 100
  BREAKING 修改  schema Order
           required 新增 status；status 枚举新增 archived
  INFO     新增  GET /orders/{orderId}          getOrderById
           新 operation，不影响现有调用
  INFO     新增  schema OrderEnvelope
           新 schema

--- a/components/order.json
+++ b/components/order.json
@@ -9,4 +9,5 @@
     "status": {
       "enum": [
+        "archived",
         "closed",
         "open"
@@ -17,5 +18,6 @@
   "required": [
     "id",
-    "name"
+    "name",
+    "status"
   ],
   "type": "object"
```

注意 `enum` 只多了一行 `+ "archived"`，而不是整段重排——这是规范化时排序的直接收益。如果按原始 YAML 顺序比较，后端把枚举值挪个位置就会产生大段假差异。

这份原型（解析 → 规范化 → 按 operation 拆文件 → `git diff --no-index`）已经验证了链路可行，脚本是一次性验证、未入库。`--code` 那一层依赖 Orval 实跑，属阶段 B 落地项，下面只是形态示意：

```text
  --- a/src/api/orders/model/createOrderBody.ts
  +++ b/src/api/orders/model/createOrderBody.ts
  @@ -4,6 +4,7 @@
   export type CreateOrderBody = {
     customerId: string;
  +  channel: 'web' | 'app';
     remark?: string;
   };
```

看到这一行，结论立刻明确：**新增必填字段，所有构造 `CreateOrderBody` 的调用点都要改**。这比读十行 spec diff 有效得多。

#### 命令与落盘

```sh
nds-api diff                        # 基线 vs 当前候选（L1+L2+L3）
nds-api diff --code                 # 追加生成物预演（L4）
nds-api diff --full                 # 不折叠、不截断
nds-api diff --impact               # 附带"schema 改动影响哪些 operation"
nds-api diff --format md --out .nds-api/reports/orders/1a2b3c4..9f8e7d6.md
nds-api apply                       # 打印摘要 → 确认 → 生成 → 原子替换 → 推进基线
```

约定：

- `pull` 结束后直接打印 `L1 + L2`，并提示 `nds-api diff 查看细节`——不要让人先猜"该不该跑 diff"。
- 终端默认只展开 `BREAKING`/`REVIEW` 的 diff 块，`INFO` 折叠为一行计数；超过 `--max-lines`（默认 400）时提示 `--full`。
- `apply` 时把报告归档到 `.nds-api/reports/`，PR 描述可直接引用，评审记录不再依赖聊天记录。
- 生成物预演必须用与正式生成**相同的格式化器**处理两侧，否则会因为格式差异产生假 diff（见 P1-8）。

#### 仍需回答的三个问题

1. **`apply` 的原子性**：先生成到临时目录 → 类型检查 → 原子替换 → 再推进基线；任何一步失败都不改变基线与已生成文件。现在 `generate` 直接 `writeFile` 覆盖（`openapi.js:208`），中途失败会留下半套文件。
2. **删除语义**：tag 从配置移除、operation 被删除、source 被删掉时，谁删旧目录？答案必须是"只删 manifest 里登记过的文件"，不能 `rm -rf` 目录。
3. **`accept` 与 `generate` 是否合并**：建议默认 `nds-api apply` 一步完成，同时保留 `accept` / `generate` 分步命令给需要审阅的场景。五个命令（check/pull/diff/accept/generate）对新手是负担，而"更好用"是本方案的第一目标。

### P0-3 运行时注册清单必须是可执行 TS 模块，不能是 JSON

提案 §3.1 说"生成一份确定性、由 AE 管理的运行时注册清单（至少记录 `sourceId → originTag`）"，§4.1 说"Quasar AE 在宿主启动时读取配置、创建/复用一个实例、绑定生成 API"。

技术上这里有一个硬约束没被点明：**浏览器 boot 里没有 fs，读不了 JSON 文件；也没有动态 import 的静态可分析清单**。如果清单是 `registry.json`，boot 就必须写 `import(...)` 的动态路径，Vite 无法静态分析 → 生产构建要么失败要么把整个目录打进 bundle。

因此清单必须是**生成的 TypeScript 模块**，且承担"聚合导入"的职责：

```ts
// src/api/registry.ts —— AE 生成，纳入 Git，禁止手改
import { orders } from './orders';
import { reports } from './reports';

export const generatedSources = {
  orders: { origin: 'orders', api: orders },
  reports: { origin: 'reports', api: reports }
} as const;
```

```ts
// src/api/index.ts —— AE 生成
import { generatedSources } from './registry';

export const api = {
  orders: generatedSources.orders.api,
  reports: generatedSources.reports.api
} as const;
// 业务代码：import { api } from 'src/api'; await api.orders.system.getOrderById('123')
```

注意这里**没有 `bindGeneratedSources`**。因为生成函数走 per-source mutator，而 mutator 在**请求时**才向运行时解析 origin/baseURL（P0-6d），所以生成 API 天然不需要在构造期绑定实例。这比"boot 里创建实例 → 绑定每个 source 的 factory"少一层，也更符合"更简单"的目标。

**v1.3 再简化一层（2026-10-24）**：`registry.ts` 与 `index.ts` 合并成**一个** `src/api/index.ts`。理由是 `sourceId → origin` 已经由 per-source mutator 的两个常量持有（生成期就知道，不必运行时查表），聚合导入与 `api` 组装本来就是同一件事，拆两个文件只会多一份可能与 config 漂移的副本。上面的 `generatedSources` 中间层可以删掉：

```ts
// src/api/index.ts —— AE 生成，纳入 Git，禁止手改
import { ruoyi } from './ruoyi';
import { report } from './report';

export const api = { ruoyi, report } as const;
export const $sources = ['ruoyi', 'report'] as const;
```

P0-3 的技术结论不变：**清单必须是 TS 模块而不是 JSON**（浏览器 boot 没有 fs，动态 import 的路径 Vite 静态分析不了）。

于是 §4.1 的"普通宿主不应被迫手动调用 `createNdsAPI()`"可以做得更彻底：宿主只需要一次 `initNdsRequest({ origins, auth })`，其余全由生成物承担。当前宿主的 `request-init.ts` 是逐 source 手写 `app.provide(...)`，还有一个 DEV-only 的 `ruoyi-local` 硬编码块——这正是要消灭的样板代码。

需要同时冻结的边界：

- 全部静态导入 → 简单，但多 source 大 spec 时 bundle 变大。建议默认静态，提供 `lazy` 变体（每个 source 一个 `import()`，由宿主显式选择）。
- 生成 API 不持有实例，调用时若 boot 尚未完成初始化，必须抛可诊断的 `ApiConfigError`（说明"请确认 boot 中已 await initNdsRequest"），而不是让宿主自己保证调用顺序。

### P0-4 业务 envelope 用"猜测"解包，不能作为契约

这是我认为**最容易在上线后出事**的一条。现状是双重猜测：

```ts
// ae/src/client/core/response.ts
export function unwrapBusiness(payload, successCode = 200) {
  if (Object.hasOwn(value, 'code') && value.code !== successCode) throw new ApiBusinessError(...);
  if (Object.hasOwn(value, 'rows')) return payload;          // 有 rows 就保留整个对象
  return Object.hasOwn(value, 'data') ? value.data : payload; // 有 data 就取 data
}
```

生成期还有一次同样的猜测：

```js
// ae/src/cli/codegen.js:114-117
const isRowsEnvelope = Object.hasOwn(resolvedSchema.properties ?? {}, 'rows');
const isBusinessEnvelope = Object.hasOwn(..., 'code') && Object.hasOwn(..., 'data');
const schema = isBusinessEnvelope && !isRowsEnvelope ? resolvedSchema.properties.data : documentedSchema;
```

问题：任何业务对象只要恰好有 `code`/`data`/`rows` 字段，就会被误判。例如一个返回 `{ code: 'A001', data: {...} }` 的业务 DTO（`code` 是业务编码而非响应码），会被当成 envelope 抛出 `ApiBusinessError`；一个返回 `{ rows: [...] }` 的普通对象会被保留外层。这类 bug 表现为"某些接口莫名报业务错误"或"返回类型和声明不符"，极难定位。

提案 §7 只写了"默认返回业务数据"，没有说明如何判定业务数据。建议改为**显式声明 + 生成期固化**：

```json
{
  "id": "orders",
  "response": {
    "envelope": "business",          // "none" | "business"
    "successCode": 200,
    "dataPointer": "/data",
    "preserveOn": ["/rows"]          // 命中这些指针时保留整个 envelope
  }
}
```

- 声明为 `envelope: "none"` 时**完全不解包**，直接返回解析后的 body。
- 声明为 `business` 时按配置的指针取值，不再做字段存在性猜测。
- 生成代码的类型必须与运行时解包结果一致（当前生成期和运行期是两套独立逻辑，容易漂移——建议生成期把解包规则作为常量写进生成文件，运行时只执行，不再二次推断）。

RuoYi 系后端返回 `{ code, msg, data }` 与 `{ rows, total }` 两种形态，确实需要一个默认值，但默认值应该是"RuoYi profile"这种具名预设，而不是运行时嗅探。

**Orval 方案下这条还多一层后果**：Orval 从 spec 推导返回类型。若 spec 的 200 响应声明为 `{ code, msg, data }`，Orval 会生成 `Promise<{ code: number; msg: string; data: Order }>`；而 mutator 若在运行时解包成 `Order`，**类型与运行值就不一致**——`tsc` 不报错，业务代码按声明访问 `.code` 拿到 `undefined`。这是 Orval 方案里最容易埋的坑，也是"生成器能跑通"和"生成器可用"的分界线。

解法：让 `response` 配置同时驱动**生成前的 spec 规范化**，使 Orval 看到的就是解包后的 schema。

```json
// 规范化前
"200": { "content": { "application/json": { "schema": {
  "type": "object",
  "properties": {
    "code": { "type": "integer" },
    "msg": { "type": "string" },
    "data": { "$ref": "#/components/schemas/Order" }
  }
}}}}

// 规范化后（response.dataPointer = "/data"）
"200": { "content": { "application/json": { "schema": { "$ref": "#/components/schemas/Order" } } } }
```

规范化规则：

- 只改 2xx 响应；4xx/5xx 保留原 schema（错误体仍需要 `code/msg`）。
- `204`、`HEAD`、二进制响应不动。
- 命中 `preserveOn`（如 `/rows`）的响应不重写，类型保持整包。
- 规范化结果写入候选目录（如 `.nds-api/candidates/<id>/openapi.normalized.json`），作为 Orval 的 `input.target`——这样"喂给生成器的到底是什么"是可审计的文件，不是内存里的隐式变换。

这样"类型从哪来"和"运行时取哪个字段"是同一份配置的两个投影，不会漂移。若不做这一步，就只能靠在 mutator 里解包 + 后处理改类型，那正是要避免的三层结构。

### P0-5 `nds-api.config.json` 里的 `auth` 与运行时 auth 冲突

§3.1 的配置示例里出现：

```json
"origins": [{ "tag": "orders", "auth": "inherit" }]
```

而 §4.2 的运行时配置又出现 `initNdsRequest({ origins: [...], auth: { provider } })`（原文为 `configureNdsRequest`，已统一命名）。

这就产生两个事实来源：开发期 JSON 里写 `auth: inherit` 到底影响什么？它没有 provider，无法决定任何事；如果它是给生成代码用的默认值，那它与运行时 `auth.origins[tag]` 的优先级关系是什么？

建议明确划界（二者只保留一个）：

- **`nds-api.config.json` 不承载认证策略**，只声明 `source → originTag` 绑定与生成过滤。理由是认证是运行时/部署属性（token 从哪来、是否匿名），写进被 Git 管理的开发配置只会诱导把策略硬编码。
- 唯一例外：`security: []` 的 operation 在生成时固化 `auth: 'none'`（§6.1 已确认，这是正确设计），这属于"从规范推导"，不是"宿主配置认证"。
- 若确实需要"某 operation 强制匿名"的覆盖，走 P1-2 的 `operationPolicy`，而不是 origin 级 `auth`。

**已解决（2026-10-24，契约 v1.3）**：构建期 `origins[]` **整体删除**，不只是删 `auth` 字段。理由：`sources[].origin` 已表达绑定，再列一遍 `[{ "tag": "orders" }]` 无独立信息；而且它与运行期 `origins[]`（`{ tag, baseURL, auth }`）同名不同义，正是本条冲突的根因。删除后：

| 配置 | 有没有 `origins` | 有没有 `auth` |
| --- | --- | --- |
| `nds-api.config.json`（构建期） | 无 | 无 |
| `initNdsRequest({...})`（运行期） | 有（`tag + baseURL`） | 有（`provider` + 按 origin 覆盖） |

所以 `{ origins, auth }` 只出现在运行期，语义唯一：`origins` 把逻辑 tag 映射到当前环境真实地址，`auth` 声明凭据从哪来（provider 回调，不是 token 本身）。详见[契约 §0.4](../development/request-api-ae-api-surface-contract.md#04-origins-auth-里的-auth-是什么)。

### P0-6（已决策）生成器定为 Orval：落地契约仍需冻结

**决策（2026-10-24）**：新实现直接采用 Orval 作为唯一生成内核，不复用、不参照现有自研 codegen。上一版"补 ADR 论证或回退自研"的建议撤回。

撤回的依据：我原先的反对可以拆成三点——其中两点在 Orval 侧有现成解法，第三点需要显式决策而不是靠"适配层"糊过去——

| 原反对点 | 在 Orval 方案下的解法 |
| --- | --- |
| 生成物无法绑定到 AE Runtime | per-source mutator 文件（每 source 一个两行文件），Orval 通过 `override.mutator` 指向它；运行时靠 `sourceId` 常量识别服务 |
| envelope 解包后类型与运行值不一致 | 生成前按 `dataPointer` 规范化 spec，让 Orval 推导的类型就是解包后的类型（见 P0-4） |
| 需要 operationId 才能工作 | 见下方 (a)，这是唯一真正需要显式决策的点 |

**但"直接使用 Orval"不等于"不做设计"。** (a)~(d) 四项不冻结，阶段 B 一定会退化成"Orval + 后处理器 + mutator"三层——问题不在 Orval，在契约留白。

#### (a) operationId 是否进入运行时上下文 —— 建议：不进入

技术事实：`client: 'fetch'` 下 Orval 生成的是 `customFetch<T>(url, init)`，`SecondParameter` 就是 `init`；operationId 不出现在任何参数里。所以运行时能确定的只有三项：

- `sourceId`：per-source mutator 文件里的常量，静态可知
- `method`：`init.method`
- 最终 URL：已插值，如 `/orders/123`

建议把"operation identity"从 `operationId` 改为 `sourceId + method + url`：

- 认证 resolver 真正需要的是"这次请求属于哪个服务、用哪套凭据"，`originTag + sourceId` 已足够。
- 日志与去重键用 `method + 实际 URL` 比 `operationId` 更准，它反映真实调用而非规范里的名字。
- 代价：提案 §6.1 的 resolver 上下文需把 `operationId` 降级为可选；§7 错误对象里的 `operationId` 字段改为 `sourceId + method + url`。这处要同步改，否则文档自相矛盾。

若产品上坚持要 operationId（例如按 operation 做埋点），有两种做法：

1. **注入 `init`**：`nds-api` 再生成一层 binding，把 `{ nds: { operationId } }` 塞进 `init`，mutator 取用后剥离再发请求。**不做**——它把内部标识泄漏到网络层，且"剥离"这一步一旦漏写就会污染请求。
2. **只在调用点包一层**（2026-10-24 补充，已定稿）：barrel 里用 `bind(orval.add_7, meta)` 包装，只做两件事——挂 `$meta`、catch 后补全 `ApiError.operation`，**完全不碰 `init`**。这不泄漏到网络层，也不需要额外一层生成（barrel 本来就要生成）。详见契约 §7.0。

结论：运行时**路由与认证**仍只用 `sourceId + method + url`（mutator 能看到的全部）；`operation` 这个人类可读的名字由 barrel 的 `bind` 在调用点补上，用于日志、断点和错误对象。两者不冲突，因为一个在网络层、一个在调用层。

#### (b) 调用形态：接受 Orval 原生位置参数 —— 建议：接受

Orval 生成的是位置参数 `getOrderById(orderId, params?, options?)`，而提案 §1 的目标示例是对象参数 `api.orders.getById({ id: '123' })`。这两者不能同时成立。

建议**接受位置参数并同步修改 §1 示例**：

```ts
const order = await api.trade.orders.getOrderById('123');
const page = await api.trade.orders.listOrders({ pageNum: 1, pageSize: 20 });
```

理由：位置参数同样实现了"不写 URL、method、参数搬运"这个核心目标；而对象参数要求生成期知道每个 operation 的参数顺序（path → query → body），这恰好是自研生成器要做的事。选了 Orval 就接受它的签名，否则等于把自研那层换个名字再写一遍。

#### (c) 命名空间：三层 `api.<source>.<group>.<operation>`

见 P0-1 与[公共 API 面契约](../development/request-api-ae-api-surface-contract.md)。分组由 `nds-api` 生成的 barrel 承担（`sysUserAdd: bind(orval.add_7, meta)`），Orval 侧保持扁平导出，不写后处理器。

**为什么是 `bind` 而不是纯 re-export**：Orval 生成的函数上没有地方挂 `$meta`，mutator 也拿不到 operation 名，所以"运行时能查到这是哪个接口"只能在 barrel 里补一层包装（不碰 `init`、不改 Orval 输出）。Pont 能做同样的事是因为它自己控制叶子模板（生成的函数里硬写 `dataSourceName` 和接口名），我们没有模板控制权。详见契约 §7.0。

**但 tag 也不能直接当文件名。** 真实 RuoYi 规范里的 tag 是中文且带空格标点：`任务管理 控制层`、`用户信息`、`个人信息 业务处理`。`mode: 'tags-split'` 会据此生成中文文件名，跨平台（尤其 Windows/CI）、import 路径、`git` 对非 ASCII 路径的处理都会出问题。

建议：

- 默认 `mode: 'single'`——一个 source 一个文件（`src/api/<sourceId>/<sourceId>.ts`），分组靠命名空间而不是文件。313 个 operation 约 100 KB，TS 处理没问题。
- 确需按 tag 分文件时，**先在规范化阶段把 tag 映射成 ASCII slug**（配置别名表，未配置则用稳定序号 `tag-01`），再交给 Orval。不要让中文直接落到磁盘。

#### (d) 落地结构：`nds-api` 只做薄胶水，不对 Orval 输出做文本后处理

```text
src/api/
├── orders/                     # sourceId
│   ├── orders.ts               # Orval 生成（mode: 'single'）
│   ├── model/                  # Orval 生成的 schema 类型
│   ├── index.ts                # nds-api 生成：barrel，分组键映射 + bind + $meta
│   └── mutator.ts              # nds-api 生成，2 行，禁止手改
├── reports/
│   └── ...
├── bind.ts                     # 手写一次，所有 source 共用（P1-4 / 契约 §7.0）
└── index.ts                    # nds-api 生成：export const api = { ...各 source } + $sources
```

（v1.3 起 `registry.ts` 并入 `src/api/index.ts`：`sourceId → origin` 由 mutator 的两个常量持有，不需要运行时查表。若改用 `tags-split`，需先做 tag → ASCII slug 映射，见 (c)。）

```ts
// src/api/orders/mutator.ts —— nds-api 生成，禁止手改
import { createNdsMutator } from 'quasar-app-extension-nds-request-api/orval';
export const customFetch = createNdsMutator({ sourceId: 'orders', origin: 'orders' });
```

```ts
// ae 包内，手写一次；init 里的 nds 字段仅为将来注入 operationId 预留
export function createNdsMutator(identity: { sourceId: string; origin: string }) {
  const { sourceId, origin } = identity;
  return async <T>(url: string, init: RequestInit = {}): Promise<T> => {
    const { nds, ...requestInit } = init as RequestInit & { nds?: unknown };
    return getNdsRuntime().request<T>({ sourceId, origin, path: url, init: requestInit });
  };
}
```

`origin` 在这里传而不是运行时查表，是因为它在**生成期**就已知（`sources[].origin`）。这是构建期配置与运行期 `origins[].tag` 之间唯一的连接点，也是 `registry.ts` 可以不存在的原因。

注：官方 Fetch 指南里生成的调用形态是 `customFetch<Promise<X>>(url, init)`——泛型传的是"返回类型"而不是"载荷类型"。落地时按实测调整 mutator 的泛型签名，**不要为此改生成文件**，否则又滑回后处理。

```ts
// nds-api.orval.config.ts —— nds-api 生成，宿主不手写
export default {
  orders: {
    input: { target: '.nds-api/candidates/orders/openapi.normalized.json' },
    output: {
      target: 'src/api/orders',
      schemas: 'src/api/orders/model',
      mode: 'single',
      client: 'fetch',
      // baseUrl 留空：生成相对路径，由 mutator 交给 runtime 解析 origin
      override: {
        mutator: { path: './src/api/orders/mutator.ts', name: 'customFetch' },
        fetch: { includeHttpResponseReturnType: false }   // 只要业务数据，不要 { data, status } 包装
      }
    }
  }
};
```

**两个容易踩的 Orval 默认值**（以下以锁定版本的实测为准，写进阶段 A 的配置基线）：

- **`client: 'fetch'` 默认会把返回值包成 `{ data, status }`**。官方 Fetch 指南的 Generated Output 就是这个形态。若不移除，`api.orders.getOrderById(...)` 返回包装对象，与提案 §7"默认返回业务数据"直接冲突，也和 mutator 的返回值对不上。用 `override.fetch.includeHttpResponseReturnType: false` 关掉；关掉后就没有 status/headers——这正是 P1-4 把完整响应挪到 `http` 门面的原因。
- **`baseUrl` 默认是空字符串**，生成的是不带主机名的相对路径（`/pets/1`）。这正是我们要的：**不要设 `baseUrl`，更不要用 `baseUrl.runtime`**。后者会把"运行时地址"以构建期表达式的形式写进生成文件，违反 §4.2 的 `sourceId → originTag → baseURL` 契约，等于把环境地址重新耦合回生成产物。

**这条边界必须写进阶段 A 的契约：`nds-api` 生成的是 orval 配置、mutator、barrel、`index.ts`，绝不解析或改写 Orval 的输出文件。** 一旦开始改写输出（补 operationId、改返回类型、拆文件），"直接用 Orval"就名存实亡。

#### (e) 阶段 B 的硬门禁

不满足就不要往下加适配层，停下来重估：

1. 一个 source 端到端跑通：config → 规范化 spec → Orval → mutator → runtime → 宿主页面拿到数据。
2. 生成物含 method/path/参数位置/类型/二进制响应，宿主 `tsc` 通过。
3. envelope 解包后类型与运行值一致：抽查普通对象、`{rows,total}` 分页、`Blob` 下载三种。
4. 同一 spec 在 Windows/Linux 生成字节一致（LF、路径分隔符）。
5. 升级 Orval 大版本时，变化报告能把"生成器升级噪声"与"真实接口变化"分开。

#### (f) 仍需在阶段 A 记录的两个已知风险

- **Orval 版本漂移**：Orval 迭代较快，大版本会改输出形态。必须锁定精确版本、记录在生成文件头，并保留"仅版本变化"时的 diff 折叠规则，否则每次升级都会产生全仓库 diff。
- **规范化与 Orval 的边界**：spec 规范化越权（例如改写 operation、合并 path）会破坏"spec 就是契约"的可信度。规范化只允许做"响应 schema 解包"这一类可逆、可解释的变换，且必须落盘为独立文件供审计。

## 3. P1：阶段 A 结束前应有结论

### P1-1 401 刷新与重试协作完全交给宿主，是"更好用"的缺口

§6.1 写"登录、token 存储、刷新、SSO、401 后跳转仍归宿主/auth 模块"。边界本身合理，但忽略了最常见的工程现实：**并发请求同时 401 → 需要 single-flight 刷新 → 重放一次**。每个宿主都会重写这段逻辑，且极容易写错（N 个请求触发 N 次刷新，刷新把 refresh token 轮换掉，全端登出）。

建议提供一个**可选、显式开启**的能力（不破坏分层）：

```ts
auth: {
  provider,
  refresh: {
    onUnauthorized: async (ctx) => { /* 宿主实现刷新，返回是否成功 */ },
    singleFlight: true,     // AE 保证同一实例内只跑一次
    replayOnce: true        // 成功后重放原请求一次，失败不再重放
  }
}
```

宿主任然掌握"怎么刷新"，AE 只负责"并发收敛 + 只重放一次 + 不重放非幂等写请求"。这条如果不做，建议至少在文档里给出标准实现范式，否则"更好用"会在这里打折。

### P1-2 `operationPolicy` 应进入阶段 A，而不是标为"待设计"

§6.1 提到"目标架构可增加可选的 operation policy map……属于待设计能力"。但这个能力解决的是**规范不可修改**的场景——而规范往往由后端团队掌握，前端改不动是常态，不是边缘情况。放在"待设计"意味着阶段 A 冻结的配置 schema 里没有它的位置，后续加字段又要改 schema 版本。

建议现在就纳入 `nds-api.config.json`：

```json
"operationPolicy": {
  "login": { "auth": "none" },
  "uploadFile": { "auth": "billing" }
}
```

键为 `operationId`（source 内唯一），值只允许 `auth` 一项。同时明确：规范里已有 `security: []` 时以规范为准，`operationPolicy` 只做补充覆盖，冲突时**生成期报错**而不是静默取其一。

### P1-3 错误分类未冻结，网络/超时错误目前是"裸 ky 错误"

§7 只冻结了 `ApiBusinessError` / `ApiHttpError`。但 `transport.ts` 在非 HTTP 错误时直接抛 ky 的 `NetworkError` / `TimeoutError` / `TypeError`：

```ts
// ae/src/client/core/transport.ts
const transient = error instanceof ApiHttpError ? retryStatus.has(error.status)
  : error instanceof NetworkError || error instanceof TimeoutError || error instanceof TypeError;
...
if (!allowed || !transient || attempt >= retry.limit) throw error;   // ← 原样抛给宿主
```

后果：宿主想区分"网络断开 / 超时 / 被取消 / 配置错误"，必须 `instanceof` 检查 ky 的导出类——而 §5.3 又明确"不把 Ky 类型泄漏到宿主 API"。这是自相矛盾的，且与 §7 的 `isAbortError` 风格不一致。

建议冻结统一基类：

```ts
class ApiError extends Error {
  kind: 'config' | 'auth' | 'http' | 'business' | 'network' | 'timeout' | 'abort' | 'parse';
  origin: string;
  sourceId: string;
  method: string;
  url: string;               // 已插值的实际请求地址
  operationId?: string;      // 仅在生成 binding 时可得，默认 undefined（见 P0-6a）
  requestId: string;         // 与事件/日志关联
  cause?: unknown;
}
```

`ApiBusinessError` / `ApiHttpError` / `ApiAuthError` / `ApiNetworkError` / `ApiTimeoutError` 均继承它。ky 错误在 transport 层**转换后**再抛出，宿主永远看不到 ky 类型。这同时满足"结构化错误"和"传输库解耦"两个目标。

### P1-4 完整响应模式：生成 API 与 `http` 门面分工

#### 先消歧：`http` 是什么，和 Ky 是什么关系

`http` **不是传输库，也不是 Ky 的别名**。它是 AE 在 `NdsAPI` 之上导出的**便捷门面**，专门用于"path 和 method 由调用处手写"的场景。四层关系：

```text
宿主调用
  ├─ api.<source>.<group>.<op>()    ← Orval 生成 + barrel 包装；path/method 来自规范
  └─ http.get('/x', {...})          ← 门面；path/method 由调用处写
        └────────────┬─────────────┘
                 NdsAPI              ← origin 选择、认证注入、并发队列、重试判定、
                    │                  错误转换、取消、销毁
                 transport.ts  ──动态 import──>  ky   ← 唯一底层传输库，不暴露给宿主
```

证据：

| 事实 | 位置 |
| --- | --- |
| `createHttp(api)` 只做四件事：query 序列化、`data`/`rawBody` 互斥检查、FormData/URLSearchParams 判定、转发给 `api.request(url, init, origin, inter)`。**它不碰 fetch，也不碰 ky** | `ae/src/client/http.ts` |
| 全局 `http` 只是"取单例 + 调 `createHttp`"的薄壳 | `ae/src/client/runtime.ts:54` |
| ky 只出现在传输层的动态 import 里，宿主永远拿不到 ky 类型 | `ae/src/client/core/transport.ts`；提案 §5.3 |

所以"`http` 门面"里的 http 指**协议动作**（直接发一个 HTTP 请求），不是库名。它与"ky 作为底层传输库"没有任何冲突——**ky 仍然是唯一底层**，`http` 只是它的一个上游入口。

术语纪律（文档里必须统一，否则"HTTP 传输层：保留 Ky"和"`http` 门面"挨着出现时必然被读串）：

| 概念 | 固定说法 | 不要写成 |
| --- | --- | --- |
| ky 那一层 | **传输层（transport）** | "http 层"、"HTTP 实现" |
| 手写入口 | **`http` 门面**（带反引号，指那个导出对象） | "http 传输"、"http 客户端" |
| 生成入口 | **生成 API** / `api.<source>.<group>.<op>` | "api 门面"（与 barrel 混淆） |

关于命名（按"从零设计"重新判一次，不引用现实现）：保留 `http` 的理由只有一条，但够用——中文 Vue 生态里 `@/utils/http` 长期就是"手写请求入口"的惯例，`http.get('/x')` 对目标读者零解释成本。`client` 会与"生成的 API client"撞，`raw` 会与"原始响应"撞，`request` 会与 mutator 的 `request` 撞。所以歧义不在名字本身，而在把"传输层"也叫 http——那条用术语纪律解决。

门面的**权威来源**要在阶段 A 定死：`http` 应由实例产生（`createHttp(api)` 的形态），全局 `http` 只是"boot 单例"场景的语法糖，且**必须是同一个实现、同一套语义**。不允许出现"实例上有 `request`、全局只有 `get/post`"这种两套门面——这是新设计里最容易顺手做歪的地方。


#### 完整响应为什么只能落在 `http` 上

§7 说"需要状态码/headers/响应元信息时提供可选完整响应模式"。上一版建议用 `withResponse` 改变返回类型，**在 Orval 方案下这条路不通**：

- Orval 的返回类型来自 spec，是固定的；`withResponse` 要么改类型（需要改 Orval 输出 → 违反 P0-6d 的边界），要么让类型撒谎。
- Orval 确实有 `includeHttpResponseReturnType` 能生成 `{ data, status }`，但它是**按 source（per-output）的全局开关**，不能按调用切换；而且默认形态里**不含 headers**，下载文件名之类的场景照样覆盖不到。
- Orval 生成的最后一个参数 `options` 是 `RequestInit` 形状，塞自定义字段属于类型 hack。

建议改成职责分离：

| 需求 | 入口 | 返回 |
| --- | --- | --- |
| 业务数据（95% 场景） | 生成 API `api.<sourceId>.<op>(...)` | `Promise<T>`，T 来自规范化后的 spec |
| 需要 status / headers | `http.request({...})` 手写调用 | `{ data, status, headers }` |

也就是说：**完整响应能力保留在 `http` 门面，不进入生成代码**。代价是需要 status 的地方要手写路径——但这类场景本来就少，且往往伴随特殊处理（下载文件名、分页游标），手写反而更清楚。§7 提到的 `toResult` 同样降为 `http` 上的纯函数包装，不进生成器。

**注意：这不只是"把能力搬个位置"。** 现有实现里整条链路根本没有 status/headers（`transport()` 只返回 body，`RequestOptions` 没有 `withResponse`，`http` 连 `request` 方法都没有）——这个事实**只用来证明"很容易漏"**，不是设计约束。新实现要一次把下面四层的契约定清楚，否则 `http` 门面会变成"名字上承诺完整响应、实际拿不到"的空壳：

| 层 | 新设计必须定下的契约 | 漏了会怎样 |
| --- | --- | --- |
| 传输层（ky 之上） | 返回 `{ body, status, headers, url }`，而不是只回 body | 上层无论怎么设计都拿不到 status，只能事后补救 |
| `NdsAPI` 请求方法 | 有 `withResponse` 开关 + 类型重载：`Promise<T>` / `Promise<HttpResult<T>>` | 两种返回形态只能靠 `as` 强转 |
| `http` 门面 | 提供 `request(url, options)`，它是唯一能带 `withResponse` 的手写入口 | 只能靠 `get/post/...` 猜，完整响应无入口 |
| `RequestOptions` | 有 `withResponse` 字段，且**不参与**向 ky 透传（属 AE 自有选项） | 会被当成 `RequestInit` 字段塞给 ky |

三条硬要求（阶段 A 冻结项）：

1. 传输层必须把 `status` / `headers` 往上传，否则上层无解；
2. `withResponse` 只存在于 `http` 门面与 `NdsAPI` 的请求方法，**生成 API 的签名不带它**（Orval 类型固定，见上）；
3. `http.request()` 要在公共 API 面清单里显式登记为 FROZEN 符号——P2-2 的表里 `http` 一行必须写明它包含哪些方法，不能只写"完整响应"。

### P1-5 SSE / WS 契约仍是"建议"，不是契约

§8 表格里 WS 的"消息契约"写的是"**建议**可选版本化 envelope"。阶段 D 才设计，但 §12 验收表却把"SSE/WS 有独立且明确的认证契约"列为必须满足项。二者不一致。

另外两个技术点需要明确写进文档：

- **WS 无法设置 `Authorization` 头**（§8 已正确指出），可选方案是 cookie 或"短期 ticket"。但 ticket 的换取接口本身就是一个需要认证的 HTTP 请求——它的 `operationId`、失败重试、ticket 过期后的重连策略都必须有约定，否则每个宿主自己发明。
- **`Last-Event-ID` 的生成责任**：AE 记录最后事件 id 并在重连时回传（当前 `sse.ts` 已有基础），但"服务端是否支持 resume"是后端能力。建议 AE 只提供机制，文档明确"不保证不丢事件"。

### P1-6 幂等键的生成与重试复用规则未定

§11 说"同一次逻辑操作的重试沿用同一 key，新操作使用新 key"，方向对，但没定义"什么是一次逻辑操作"。生成代码是否自动加 `Idempotency-Key`？如果是，key 存在哪（调用栈内闭包？请求上下文？）？

建议：默认**不自动注入**，由调用处通过请求头显式传递（这与 Orval 的 `options: RequestInit` 天然兼容，不需要类型 hack）：

```ts
await api.orders.createOrder(body, { headers: { 'Idempotency-Key': key } });
```

重试时 AE 复用同一份请求 init，key 自然不变；宿主"再次点击提交"是新调用、新 key。这条比"AE 帮你生成 key"更安全，因为 key 的生命周期语义必须由业务决定。

配套要写清的一句话：**AE 只保证"同一次调用内的自动重试复用同一 key"，不保证跨调用去重**——跨调用去重必须由后端按 key 存储结果。

### P1-7 批处理 helper 与 origin 队列的叠加关系未说明

§9 的 bounded concurrency helper 与 runtime 的 per-origin `RequestQueue`（`api.ts:41` 每个 origin 一个队列）会叠加。如果 helper 并发 10、origin 并发 4，实际是 4 并发 + 6 个在队列里等待，行为正确但宿主会困惑"为什么设了 10 还是 4"。

建议文档明确：helper 并发上限是"应用层节流"，origin `concurrency` 是"传输层闸门"，两者取小；helper 默认值建议 `min(8, origin.concurrency)`，并在文档给出一句话解释。

### P1-8 生成产物的清理、格式化与 diff 噪声

三个具体问题：

1. **格式化**：仓库有 `oxfmt` 与 `fmt:check`。生成文件若不按仓库风格输出，`pnpm fmt` 会改动生成文件，`fmt:check` 在 CI 会红。必须在生成后自动格式化，或在 `.oxfmtrc` 里排除生成目录（后者会让 diff 更难读，建议前者）。
2. **跨平台**：仓库有 Windows/Linux 验收承诺。生成文件必须固定 LF，路径分隔符统一 `/`，否则 Windows 上每次生成都产生全文件 diff。
3. **工具升级噪声**：生成器版本升级会导致所有文件变化，`diff` 报告里混入大量无关变更。建议生成文件头写入 `toolVersion` + `specSha256`，`diff` 时若仅 `toolVersion` 变化，报告折叠为一行"生成器升级，N 个文件重排"。

### P1-9 缺少"替换 zy-api"的迁移映射

本文档的立项动机是"替代 zy-api 的功能，但要更好用"，但全文没有一节讲**从 `API.temple.xxx(...)` 到新形态怎么迁**。

至少应包含：

| 旧形态（zy-api/Pont） | 新形态 | 迁移动作 |
| --- | --- | --- |
| `window.API.temple.mod.method(params)` | `api.<source>.<group>.<operation>(...)` | 机械替换 + 类型检查定位 |
| `pont-config.json` 多 datasource | `nds-api.config.json` 多 source | 逐 datasource 登记 |
| PontCore 全局 fetch | AE Runtime | 删除，不再需要 |
| `finalCatchApi` 全局错误回调 | `onError` / 事件 | 改为订阅 |

没有这张表，"替代"就只能靠人肉逐个模块改，而这恰恰是最费时的部分。建议阶段 A 补一节，并明确是否提供 codemod（哪怕只是正则替换脚本）。

### P1-10 operationId 不稳定，会直接改坏宿主代码

承接 P0-1 的统计：真实 RuoYi 规范里 44% 的 operationId 是 `方法名_N`。这不是 RuoYi 的特例，而是 Java 后端的默认行为——springdoc 用方法名当 operationId，重名时按扫描顺序加序号；Python 的 FastAPI 默认用 `函数名_路径_方法` 拼，同样会随重构漂移。

只要 operationId 参与"函数名"，它就成了公共 API 契约的一部分。**契约不能建立在后端的默认命名上。**

建议三层处理，从默认到治本：

1. **身份用 `method + path`，不用 operationId。** `method + path` 是规范里唯一稳定且语义明确的部分；operationId 降级为展示名。这条也顺带对齐 P0-6(a)——运行时本来拿不到 operationId。
2. **diff 里识别 RENAME，而不是删除 + 新增。** 同一 `method + path` 下 operationId 变化 → 标 `RENAME`，报告里给"旧名 → 新名"。否则一次后端重构会伪装成"删了 12 个接口、加了 12 个接口"，把真正的 breaking 变化淹没掉。
3. **生成时名字锁定。** 若基线里该 `method + path` 已有被采用的函数名，继续沿用；新名只写进报告，由人决定何时迁移（`--accept-renames` 才真正改名）。这样后端编号平移不会影响宿主代码。
4. **逃生口：`operationIdAliases`。** 允许 `method + path → 期望函数名` 的显式映射，一次性把 `add_7` 改成 `createUser`，改完写回基线。比逼后端改 313 个注解现实。
5. **治本（可选，不作前置）：** 后端补 `@Operation(operationId = "sysUserAdd")`。收益是规范本身可读，但成本高，不该成为前端接入的阻塞条件。

需要一次实测确认风险量级：在 RuoYi 里新增一个同名方法（如另一个 `add`），重新 pull，看既有 `add_*` 编号是否平移。如果平移，第 3 条就是必做项而不是优化项。

## 4. P2：文档结构与可执行性

### P2-1 缺"需求 → 阶段 → 验收"追溯

§2 有 9 条用户诉求，§12 有 7 个领域，§13 有 5 个阶段。三张表之间没有编号关联，读者无法回答"这条诉求由哪个阶段的哪个验收项覆盖"。建议给每条诉求编号（R1…R9），在 §13 每阶段标注覆盖哪些 R，§12 每条标注验收 ID（AC-01…）。

这是"从头重做"最需要的纪律——没有追溯表，阶段结束时无法判断"做完了没有"，只能靠感觉。

### P2-2 公共 API 面没有符号级清单

文档里出现的初始化入口有三个：`createNdsAPI()`（保留高级）、`initNdsRequest()`（现网在用）、`configureNdsRequest()`（§4.2 新出现）。三者关系、推荐顺序、是否并存、是否废弃，全文没有交代。§4.2 自己标注"不代表目前已导出的精确 API"，读者更无从判断。

建议加一节"公共 API 面（阶段 A 冻结）"，逐符号列出：

| 符号 | 形态 | 状态 |
| --- | --- | --- |
| `initNdsRequest(config)` | boot 用，创建/复用单例；返回 `NdsAPI` 实例，普通宿主无需接住 | FROZEN |
| ~~`configureNdsRequest(config)`~~ | **已删除**（2026-10-24）：与 `initNdsRequest` 语义重叠；提案 §4.2 已同步改为 `initNdsRequest` | OUT |
| `createNdsAPI(config)` | 高级多实例 | FROZEN |
| `createNdsMutator({ sourceId, origin })` | 仅供 Orval 生成的 mutator 文件使用 | FROZEN |
| `api` | 三层命名空间门面：`api.<source>.<group>.<op>` | FROZEN |
| `http` | ky 之上的手写入口门面（`request/get/post/…/upload`），**不是传输库**；承载无元数据自由调用与完整响应 | FROZEN（方法清单见 P1-4） |

三个初始化入口是纯负担，只留两个：`initNdsRequest`（普通宿主）与 `createNdsAPI`（高级）。`configureNdsRequest` 已删除。

**补充（2026-10-24）**：初始化入口与调用点的关系，以及构建期/运行期两份配置的分工，已定稿在[契约 §0 端到端流程](../development/request-api-ae-api-surface-contract.md#0-端到端流程先读这一节)。一句话：`initNdsRequest` 是**应用启动的第一步**，不是"调用 API 的第一步"；生成 API 是静态 import，调用时只读单例。

### P2-3 决策状态没有标记，读者无法判断哪些能依赖

文档标题是"确认稿"，但正文里"待设计""阶段 A 冻结""概念示意"散落各处。建议给每个决策加显式标签：

- `[FROZEN]` 已确认，实现不得偏离
- `[TBD-A]` 阶段 A 冻结，当前不可依赖
- `[OUT]` 明确不做

这样阶段 B 的开发者打开文档就能知道哪些是红线。现在只能靠通读全文 + 推断。

### P2-4 "旧代码可完全忽略"的表述过宽，需要收窄并附保留清单

v1.7 写"旧代码可完全忽略，不作为需求来源、迁移/兼容目标或失败回退"，§13 结尾又提醒"避免误把仓库基础设施一并丢弃"。这两句在实践上会打架。

建议改为：**忽略旧代码的运行时实现，保留其已验证的结论与仓库工程设施**，并列出保留清单：

- 保留：`scripts/`（分发、治理、提交校验）、`.github/`、`patches/`、`tests/fixtures/`（脱敏 OpenAPI 样本，含 54 ops 真实结构样本）、ADR、验收记录格式、`oxfmt`/`tsc`/`vue-tsc` 配置、`simple-git-hooks`。
- 保留经验（不保留代码）：`transport.ts` 的 ky 用法、`response.ts` 的错误语义、`config.ts` 的校验规则，以及 OpenAPI 兼容踩坑结论（Swagger 2.0 转换、外部 `$ref` 限制、媒体类型处理）——这些应转成"spec 规范化阶段"的需求条目，而不是代码参考。
- 忽略：`codegen.js`（Orval 取代）、`generated.ts`（`group().define()` 形态）、`NdsAPI.request()` 的四参数位置签名、`inter` 概念。

顺带一提：`request(url, options, originName, inter)` 这个签名里 `inter` 是历史遗留概念（"接口"缩写），目标架构里没有它的位置，重写时应当消失。

### P2-5 未声明范围外事项

以下四项在"从头重做"里必须显式声明 in/out，否则阶段 D 会被拉进来：

- **SSR**：Quasar SSR 下 boot 在服务端运行，`baseURL` 可能指向内网、token 来自 cookie。本方案假设浏览器环境，需明确"SSR 暂不支持"或给出方案。
- **多实例隔离**：§4.1 说保留高级入口，但生成门面 `api` 默认绑单例。多实例时生成 API 怎么复用？需说明"门面只绑默认实例，多实例用 factory 手动绑定"。
- **IE/旧浏览器**：`AbortSignal.any`、`Promise.withResolvers` 等新 API 的基线。当前代码已用 `AbortSignal.any`（`api.ts:149`），需明确最低浏览器版本。
- **微前端/多宿主共存**：两个 AE 实例同时存在时的单例冲突。

## 5. 对 §14 四个待确认项的答复

| # | 待确认项 | 建议 |
| --- | --- | --- |
| 1 | 同一 OpenAPI 描述多个服务时是否按服务拆 source | **是，必须拆。** 一个 source 一个 origin 是这套设计的地基；允许单 source 内 operation 级路由会立刻破坏"origin 是认证策略边界"的模型。文档应把这条从"待确认"改为"约束"，并说明检测方法（`servers` 多于一个 + path 前缀不同 → 检查报告提示拆分）。 |
| 2 | 变化报告的兼容性分类维度与提示文案 | 建议三级：`BREAKING`（删除 operation、删除必填参数、类型收窄、枚举删值、security 收紧）、`REVIEW`（新增必填参数、类型放宽、枚举增值、security 变化）、`INFO`（描述/示例/排序）。**但分类只是 L1/L2 摘要，必须配 L3 行级 diff 和 `--code` 生成物预演**，否则仍然要人去读 spec（见 P0-2）。文案用"影响面 + 建议动作"，不要只列 diff。**不要自研 oasdiff 全量规则**，先做上述 12 条规则，够用且可解释。周期检查默认关闭，`nds-api check --watch` 显式开启。 |
| 3 | SSE/WS、batch/dedupe/idempotency 按本文分层 | **同意分层**，但补两条：401 刷新协作（P1-1）应由 AE 提供可选能力；WS ticket 换取流程需给出参考实现，否则后端各写一套。 |
| 4 | 无元数据时保留三条路径 | **同意保留**，但收敛表述：默认推荐"AE `http` 门面"（因为它共享认证/队列/错误），`fetch/axios` 作为明确"放弃 AE 治理"的选择，自定义定义作为"以后想升级到生成路径"的过渡。三条路径并列会让人以为它们等价，实际治理能力差别很大。 |

## 6. 如果只改五件事

按投入产出排序，建议优先处理：

1. **冻结命名空间 + operationId 稳定性**（P0-1、P1-10）——宿主每天要写，改起来最贵；后端默认命名靠不住。
2. **状态模型 + 可看的 diff**（P0-2）——基线入库、规范化规则、分层视图、`git diff --no-index` 实现，缺一个变化治理就是形式主义。
3. **注册清单定为 TS 模块 + 生成门面**（P0-3）——这是"宿主不手动创建 runtime"能否成立的唯一实现路径。
4. **envelope 从嗅探改为声明，并驱动 spec 规范化**（P0-4）——同时解决"最难排查的 bug"和"Orval 类型与运行值不一致"。
5. **冻结 Orval 落地契约**（P0-6 的 a~f）——决定阶段 B 是"薄胶水"还是"三层适配"。

## 7. 放行条件

建议把"方案确认"改为有条件放行。满足以下条件后即可开新分支进入阶段 A：

- [ ] P0-1 ~ P0-6 在文档中有明确结论（不要求代码）
- [ ] 新增"公共 API 面"一节，逐符号标注 FROZEN / TBD-A
- [ ] `nds-api.config.json` schema v1 完整草案（含 `response`、`operationPolicy`、`include`，移除 `auth`）
- [ ] Orval 落地契约：`client: 'fetch'` + `mode: 'single'`（tag 分文件需先做 ASCII slug）+ per-source mutator、Orval 精确版本锁定、参数形态（位置参数）、命名空间（三层，见 API 面契约）
- [ ] operationId 稳定性方案：`method + path` 作身份、RENAME 识别、名字锁定、`operationIdAliases`（P1-10）
- [ ] spec 规范化规则：允许哪些变换（响应 schema 解包）、禁止哪些（改写 operation/path）、落盘位置
- [ ] 变化治理：基线入库内容、`canonicalize` 去噪规则、`diff` 分层输出格式、`--code` 预演、报告归档路径
- [ ] 生成产物清单：`src/api/<sourceId>/<sourceId>.ts`、`src/api/<sourceId>/model/`、`src/api/<sourceId>/mutator.ts`、`src/api/<sourceId>/index.ts`、`src/api/bind.ts`、`src/api/index.ts`、`src/api/.nds-api-manifest.json`，各自的生成者/可否手改/是否入库
- [ ] 错误类型继承树草案
- [ ] 一份"新手 5 步"验收脚本（install → config → generate → boot → call），阶段 C 直接跑它
- [ ] 明确保留清单（P2-4），避免开新分支时误删工程设施

## 8. 需要同步修改提案的条目

生成器定为 Orval 后，提案里有几处会与决策冲突，建议在下一版一并改掉（按文档位置排列）：

| 提案位置 | 现状 | 建议改为 |
| --- | --- | --- |
| §1 示例 | `api.orders.getById({ id: '123' })` | `api.ruoyi.system.sysUserAdd(...)`：三层命名 + Orval 原生位置参数 |
| §2 表格 | "Orval 是 AE 内部的 OpenAPI API 生成支撑工具" | 补一句"唯一生成内核，版本锁定；AE 只生成 mutator/orval 配置/barrel/index，不改写 Orval 输出" |
| §3.1 配置示例 | `origins: [{ tag, auth: 'inherit' }]` | **删除整个 `origins[]`**（v1.3）；`source` 增加 `response`、`operationPolicy`、`include` |
| §3.1 输出路径 | `src/api/<sourceId>/` | 补全 `model/`、`mutator.ts`、`index.ts`（barrel）、`bind.ts` 与 manifest；`registry.ts` 并入 `src/api/index.ts` |
| §3.1 tags 筛选 | tag 用于筛选，未说明命名与文件用途 | 明确 tag 不参与运行时命名，也不直接当文件名（中文 tag 需 ASCII slug） |
| §6.1 / §12 | 以 `operationId` 作为 operation 身份 | 身份改为 `method + path`；`operationId` 仅作展示，补 RENAME 识别与名字锁定（P1-10） |
| §3.1 变化流程 | 概念流程，无状态定义，`diff` 输出未定义 | 补三态状态模型 + 基线入库 + `canonicalize` 去噪规则 + 分层 diff 输出（P0-2） |
| §4.2 | 出现 `configureNdsRequest` | 与 `initNdsRequest` 统一，只保留后者 |
| §5.2 全节 | "适配层应生成工厂或绑定入口" | 改写为 P0-6 的 (a)~(f)：mutator 契约、参数形态、命名空间、薄胶水边界、门禁、风险 |
| §6.1 resolver 上下文 | 必含 `operationId` | 改为 `sourceId + method + url`，`operationId` 标注可选 |
| §7 完整响应模式 | 生成 API 支持完整响应 | 移到 `http` 门面，生成 API 只返回业务数据 |
| §12 验收表 | "生成 API 支持数据/完整响应/结构化错误" | 拆开：生成 API 只承诺数据与错误；完整响应归 `http` |
| §13 阶段 B | "验证 Orval 输出形状…" | 换成 P0-6(e) 的五条硬门禁 |
| 修订记录 | 到 v2.1 | 追加 v2.2：生成器定为 Orval，落地契约冻结 |

## 9. 一句话总结

这份方案把"要做什么"想清楚了，但把"叫什么、怎么存、失败怎么办"留给了未来——而"从头重做"的成本几乎全部集中在后者。生成器既已定为 Orval，**阶段 A 的重点就从"选型论证"变成"把 Orval 的落地契约写死"**：mutator 契约、参数形态、命名空间、spec 规范化、版本锁定，这五项必须在写第一行业务代码前有结论，否则"直接用 Orval"会在阶段 B 悄悄长成三层适配。
