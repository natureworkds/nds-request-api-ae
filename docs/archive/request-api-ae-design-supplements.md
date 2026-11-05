# request-api-ae 设计增补稿：决策无关的 6 项

> ⚠️ **已归档（2026-10-24）**：结论已回填到活跃文档，本文**不再维护**，仅供追溯。
> 返回[架构基线入口](../development/request-api-ae-target-architecture-proposal.md)；本目录说明见 [README](./README.md)。


> **所属体系**：入口是[目标架构方案](../development/request-api-ae-target-architecture-proposal.md)（架构基线 · 唯一入口）。本文是**待并入正文的草案**——六项内容最终要回填方案 §1 / §3.1 / §7 / §8 / §9，回填状态见方案 §0.3。
>
> **当前回填进度（2026-10-24）**：§3 A5、§4 A7、§5 A9、§6 A10 **已并入提案 §7 / §12.1 / §8 / §9+§11.1**。这四节从此只保留**论证、实测数据、逐路径备注**，结论以提案为准。§1 A2、§2 A3 仍待并入（B2 批次，等 Q3）。

- 状态：**草案（A5/A7/A9/A10 已回填提案 v2.3；A2/A3 待 B2）**
- 日期：2026-10-24
- 范围：只覆盖[待决策清单](../development/request-api-ae-open-decisions.md) §2 中**不依赖 Q1–Q12** 的 6 项——A2 / A3 / A5 / A7 / A9 / A10
- 不在本稿：A1（依赖 Q3/Q4）、A4（依赖 Q9）、A6（依赖 Q5/Q6/Q7）、A8（依赖 Q10）、A11（写回提案，待 Q 落定后一次改完）
- 关联：[公共 API 面契约](../development/request-api-ae-api-surface-contract.md)、[架构评审](./request-api-ae-target-architecture-review.md)、[`operationPolicy` 设计阐述](./request-api-ae-operation-policy.md)

## 0. 依赖关系：为什么这 6 项可以先定

```text
Q1(CLI apply) ──► A1(schema) ──► A4(产物/manifest)
Q2(policy)    ──┘                    ▲
Q9(格式化) ───────────────────────────┘
Q5/Q6/Q7 ──► A6(公共 API 面)
Q10 ──► A8(迁移映射)

A2 规范化 ─┐
A3 变化治理 ├─► 不依赖任何 Q，先定不返工
A5 错误树   │
A7 保留清单 ├─► 只依赖对现有仓库的盘点（已完成）
A9 SSE/WS   │
A10 批处理 ─┘
```

这 6 项的共同点：**它们描述的是"工具内部怎么工作"和"错误/流/并发怎么表达"，不是"宿主看到什么命令、什么字段"**。后者才是 Q 类要拍的板。所以先定这 6 项不会与 Q 的结论冲突，反而能把 A1/A4/A6 的草案写得更有依据。

## 1. A2 spec 规范化：白名单 / 黑名单 / 落盘

### 1.1 为什么必须规范化（两个硬依赖）

| 依赖 | 说明 |
| --- | --- |
| **类型与运行时同源** | 生成 API 返回业务数据，但 spec 描述的是 envelope。若不在生成前把 2xx schema 换成"内层数据"，Orval 生成的返回类型会是 `RPageResultSysUserVo` 而不是 `PageResultSysUserVo`——类型与运行时解包结果不一致，等于类型说谎 |
| **可 diff** | 若基线存原始 spec，每次后端只改 `description` 或 media type 顺序，diff 就爆；而真正影响代码的字段变化被淹没（评审 P0-2 缺陷二） |

### 1.2 管线固定顺序（8 步，不可换序）

```text
normalize(rawSpec, sourceConfig):
  1. 校验版本      OpenAPI 3.0.x / 3.1.x 接受；swagger 2.0 直接失败并提示（首期不转换）
  2. 补 operationId 仅缺失时，按契约 §3.3 derivedFromPath 写入；已存在则原样保留
  3. 媒体类型归一   response content 的 `*/*` → `application/json`（见 §1.3 R1，有实测支撑）
  4. 响应解包      按 response.unwrap 规则数组重写 2xx schema（见 §1.3 R2）
  5. 去噪          删 example/examples、删确认无消费者的 x-*、统一数值表示
  6. 排序          只排"无语义顺序"的集合（见 §2.4）
  7. 序列化        2 空格缩进、LF、末尾换行、UTF-8 无 BOM、键按字典序
  8. 摘要          sha256 → meta.json
```

第 3 步必须在第 4 步之前：解包规则要按 media type 找 schema，`*/*` 未归一时找不到。

### 1.3 白名单：允许的变换

| # | 规则 | 依据 | 备注 |
| --- | --- | --- | --- |
| R1 | `response.content` 的 `*/*` 归一为 `application/json`；多个 media type 并存时**取 `application/json`** | **RuoYi：313 个 operation 的 2xx 里 289 个只用 `*/*`**（92%），仅 2 个 `text/event-stream`、22 个无 content。**Petstore：11 个 2xx 同时给 `application/json` + `application/xml`**，3 个只给 json | 不归一，Orval 拿不到 JSON schema，返回类型退化为 `unknown`/`void`；不选 json，同一接口会生成两份类型 |
| R2 | 按 `response.unwrap` 规则把 2xx schema 替换为内层数据 schema | RuoYi 271 个 schema 里 **106 个是 `{code,msg,data}`** 形态，且**每个 payload 类型一个**（`RListSysUserVo` / `RPageResultSysUserVo` / `ApiResultString` …），不是共享泛型 | 规则用"结构匹配"而非"名字枚举"，见 §1.3.1 |
| R3 | 缺失 `operationId` 时按派生规则写入 | 派生名是 AE 自己的算法（契约 §3.3），写进 spec 后 Orval 生成的函数名可预测 | **只补不改**：已有 operationId 一律保留（它是后端事实，改名靠 barrel） |
| R4 | 删除 `example` / `examples` | 文档噪声，后端随手改 | 可选，`--keep-examples` 关闭 |
| R5 | 删除确认无消费者的 `x-*` 扩展 | 减少噪声 | **白名单删除**，不是"删所有 x-*"，见 §8 冲突三 |
| R6 | 数值/布尔/空值统一表示（`1.0`→`1`、`"true"`→`true`） | JSON 反序列化后天然统一，但仍需处理字符串化布尔 | — |
| R7 | 键按字典序、`required` 数组排序、`parameters` 按 `(in,name)` 排序 | 无语义顺序的集合 | 见 §2.4 的边界 |
| R8 | `servers` 移出比较范围（保留在文件里，diff 忽略） | `servers` 不参与路由（契约 §0.4.1） | 变化只出一行提示 |

#### 1.3.1 `response.unwrap` 的形状（关键设计）

不能只给一个 `dataPointer: '/data'`，原因有两个，都有实测支撑：

- envelope **不是共享泛型**：springdoc 给每个 payload 类型生成一个 envelope schema，`$ref` 名字有 `R*`(125)、`ApiResult*`(17)、`RPageResult*`(34)、`RList*`(23) 等多种前缀，**枚举名字不可行**；
- 存在**混形**：271 个里恰好有 1 个是 `{total, rows, code, msg}`（`FlowPageHandlerAuth`），只配 `/data` 会漏。

所以 `unwrap` 是**按序匹配的规则数组**：

```json
{
  "response": {
    "unwrap": [
      {
        "when": { "hasProperties": ["code", "msg", "data"] },
        "path": "/data"
      },
      {
        "when": { "hasProperties": ["code", "msg", "rows", "total"] },
        "map": { "rows": "/rows", "total": "/total" }
      }
    ]
  }
}
```

语义：

1. 按声明顺序取第一条匹配的规则；`when` 支持 `hasProperties`（全部存在）、`schemaNamePattern`（如 `"R*"`）、`always`。
2. `path` 表示"整个 2xx schema 换成该指针处的子 schema"；`map` 表示"换成由多个字段组成的新对象"。
3. **匹配不到任何规则时原样保留，不报错**，但在 `pull` 报告里输出一行 `unwrap: 312/313 命中，1 个未命中（GET /x/y）`——漏配必须可见，否则就是静默的类型错误。
4. `path` 指向不存在 → **报错并列出 operation**（这是配置写错，不是后端问题）。

**为什么必须"按结构匹配"而不是"按名字匹配"**——Petstore 给了一个反向验证：它的 `ApiResponse = { code, type, message }` 名字像 envelope、也有 `code`/`message`，但**没有 `data`**，且它是 `POST /pet/{petId}/uploadImage` 的**真实 payload**。按结构匹配（`hasProperties: [code, msg, data]`）正确地不命中；若按名字匹配（`R*`/`*Result`），就会把该接口的返回类型错误地变成 `void`。

#### 1.3.2 一个不能靠规范解决的缺口：二进制下载

RuoYi 有 **22 个 2xx 完全没有 `content`**，抽样全部是导出/模板下载（`POST /workflow/leave/export`、`POST /system/user/importTemplate`、`POST /workflow/category/export` …）。spec 里没有 `application/octet-stream`，任何规范化都推不出"这是 blob"。

处理方式（**Q2 已决策 A，`operationPolicy` 进 schema v1**，详见[《`operationPolicy` 设计阐述》](./request-api-ae-operation-policy.md)）：

- `operationPolicy` 提供 `responseType: 'json' | 'blob' | 'void'`，生成期据此把 2xx schema 改写为 `{ type: 'string', format: 'binary' }`（blob）或删掉 content（void）；
- 不配时默认 `json`，生成返回类型 `void`，并在报告里单列一行"22 个 operation 无响应声明，多为导出接口，如需 blob 请配 `operationPolicy.responseType`"；
- `init` / `pull` 会把这类接口写进 `.nds-api/suggested/operation-policy.suggested.json` 候选，人只需勾选。

这是"规范改不动后端"的又一例，也说明 Q2 的收益不止 auth。

### 1.4 黑名单：禁止的变换

| # | 禁止 | 为什么危险 |
| --- | --- | --- |
| B1 | 改 `path` 或 `method` | 破坏 operation 身份（契约 C5：身份 = method + path），等于所有历史基线失效 |
| B2 | 增删改 `parameters`（名称、位置、required、类型） | 生成签名直接变形；且会让"后端没变但前端类型变了"无法归因 |
| B3 | 改 `requestBody` | 同上 |
| B4 | 改 `operation.tags` 或 `tags[0]` 的顺序 | `tags[0]` 决定分组（契约 C7）。重排 = 静默改变命名空间，是 BREAKING 却不报 BREAKING |
| B5 | 改 `components.schemas` 的键名 | 会改掉 Orval 生成的类型名，宿主 `import type` 全断 |
| B6 | 改 `servers` | 运行期 `baseURL` 由宿主配置决定（契约 C12），改它没有作用却制造 diff |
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
| 解包、媒体类型归一、排序、去噪 | A2（本稿） | 纯机械，无判断 |
| 强制匿名、换 provider、blob/void 响应 | `operationPolicy`（**Q2 已决策 A**） | 需要人声明，因为规范里没有事实 |

A2 不读 `operationPolicy`；`operationPolicy` 作为**规范化之后**的第二遍改写，单独产出 `normalized/policy.json`，与 `openapi.json` 分离，便于 diff 时区分"后端变了"和"我们自己的覆盖变了"。完整设计见[《`operationPolicy` 设计阐述》](./request-api-ae-operation-policy.md)。

## 2. A3 变化治理：状态 / 基线 / canonicalize / diff

### 2.1 状态模型：3 个实状态 + 1 个推导态

状态不落盘，由"baseline 是否存在 / candidate 是否存在 / 两者是否相同"推导——避免出现"状态文件与实际文件不一致"的第二事实源。

| 状态 | baseline | candidate | 相同 | 说明 |
| --- | --- | --- | --- | --- |
| `empty` | 无 | 无 | — | 只能 `pull` |
| `synced` | 有 | 无 | — | 可 `generate`（幂等）、可 `pull` |
| `reviewing` | 有 | 有 | 否 | 必须 `diff` / `apply` / `discard` 之一 |
| `noop` | 有 | 有 | 是 | `pull` 发现远端未变，自动清候选，等价 `synced` |

```mermaid
stateDiagram-v2
  [*] --> empty
  empty --> reviewing: pull（首次，无基线可比，直接成为候选）
  synced --> reviewing: pull（远端已变）
  synced --> noop: pull（远端未变，specSha256 相同）
  reviewing --> reviewing: pull（覆盖候选）/ diff（只读，可重复）
  reviewing --> synced: apply（校验→生成→原子替换→推进基线→清候选）
  reviewing --> synced: discard（删候选，基线不动）
  noop --> synced: 自动（候选即基线，清掉即可）
  synced --> synced: generate（按基线重生成，幂等）
```

三条硬规则：

1. **`generate` 只读 baseline，永不读 candidate。** 否则会出现"看着候选代码跑通测试，以为已采用"。
2. **`apply` 是唯一推进基线的命令。** `pull` 不推进，`diff` 不推进，`generate` 不推进。
3. **生成失败时基线不推进，`src/api/<sourceId>/` 不替换。** 先写临时目录，`tsc --noEmit` 过了再原子 rename（或整目录 swap）。

### 2.2 命令与状态转移

| 命令 | 允许的状态 | 结果 | 是否写基线 |
| --- | --- | --- | --- |
| `pull` | empty / synced / noop / reviewing | 写 candidate + report | 否 |
| `diff` | reviewing | 只读，打印/落报告，可重复执行 | 否 |
| `apply` | reviewing | 生成 + 原子替换 + 推进基线 + 清候选 | **是** |
| `discard` | reviewing | 删候选 | 否 |
| `generate` | synced | 从基线重生成（幂等） | 否 |
| `check` | 任意 | 只比对远端 hash 与基线，报告"远端已变/未变" | 否 |

> **Q1 已决策为 B（2026-10-24）**：默认路径 `pull → apply`，`diff` 保留为独立命令（不降级为 `apply --dry-run`），`generate` 保留为"按基线重生成"。上表即该决策的落地形态，已同步到契约 v1.4 §0.2 与提案 v2.2。

`apply` 的完整动作序列（即 Q1 决策 B 下 `apply` 的实现）：

```text
apply:
  1. 读 candidate + baseline
  2. 计算 diff，按严重度排序打印 L1/L2（BREAKING 时要求二次确认）
  3. 生成到 .nds-api/preview/<sourceId>/src/api/
  4. 跑 tsc --noEmit（只针对生成目录 + 一个类型探针文件）
  5. 通过 → 整目录 swap 到 src/api/<sourceId>/；失败 → 保留 preview 并报错，基线不动
  6. baseline ← candidate（atomic write）
  7. 删 candidate；报告归档到 .nds-api/reports/
```

### 2.3 入库内容与忽略规则（含一处必须修正的冲突）

| 路径 | 内容 | 入库 |
| --- | --- | --- |
| `.nds-api/baseline/<sourceId>/openapi.json` | 规范化后的全量 spec | **是** |
| `.nds-api/baseline/<sourceId>/names.json` | 全量锁定名：`operation 指纹 → { group, name, method, path }` | **是** |
| `.nds-api/baseline/<sourceId>/meta.json` | `specSha256`、`toolVersion`、`orvalVersion`、`appliedAt`、`upstream`（脱敏 URL + 变量名） | **是** |
| `.nds-api/candidates/<sourceId>/` | 候选 spec + 原始 spec + 报告 | 否 |
| `.nds-api/normalized/<sourceId>/` | 规范化中间产物 | 否 |
| `.nds-api/preview/` | 生成预演目录 | 否 |
| `.nds-api/reports/<sourceId>/<ISO8601>/` | `report.md` + `report.json` | 建议**是**（PR 可引用） |

所以 `.gitignore` 必须**精确到子目录**：

```gitignore
# AE 变化治理：基线入库，其余忽略
.nds-api/candidates/
.nds-api/normalized/
.nds-api/preview/
.nds-api/snapshots/
```

**冲突**：仓库当前 `.gitignore:6` 是整目录忽略 `.nds-api/`，`docs/development/host-usage-guide.md:83` 也写"把 `.nds-api/` 加入宿主 `.gitignore`"。按上表这是错的——整目录忽略会让基线丢失，新克隆上 `diff` 直接失效（评审 §P0-2 已指出）。这处修改留到提案 v2.2 统一改文档时一次做完，不在本稿里改旧文档。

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
| `required` 数组排序、`parameters` 按 `(in,name)` 排序、根 `tags[]` 排序、`security` 数组排序 | 集合语义，顺序无意义 |
| **不排序**：`operation.tags[]`、`enum`、`properties`、`oneOf/anyOf` 分支 | 有语义顺序，或排序会让生成产物与后端文档顺序不一致 |
| 删 `example` / `examples` / 无消费者 `x-*` | 文档噪声 |
| `description` / `summary` 保留，归入 `INFO` 且默认折叠 | 文案变化不混进契约变化 |
| `servers` 移出比较范围 | 不参与路由 |
| `$ref` 保持引用，不内联 | 避免放大 |
| 数值/布尔/空值统一 | 消除序列化差异 |

### 2.5 分层 diff 输出（L1–L4）

**L1 摘要**（3 行内，回答"要不要紧张"）：

```text
ruoyi: 313 → 316 operations   BREAKING 2 · REVIEW 5 · INFO 41
结论：有 2 处破坏性变更（1 删除、1 类型收窄），建议先看 L2 的 BREAKING 行。
基线：2026-10-20T14:02Z（applied by @bob）  候选：2026-10-24T09:11Z
```

**L2 operation 变更表**（一行一 operation，回答"哪几个接口要动"）：

```text
SEV       KIND      OPERATION                        DETAIL
BREAKING  REMOVED   DELETE /system/user/{userIds}    sysUserRemove
BREAKING  NARROWED  GET /system/user/list            SysUserVo.deptId: number → string
REVIEW    RENAMED   add_7 → add_9                    POST /system/user（名不变，仅 operationId 变）
REVIEW    MOVED     system → user                    GET /system/user/profile
REVIEW    ADDED     POST /system/user/exportV2       （新增必填参数：body.format）
INFO      DOCS      GET /system/role/list            summary 变化（--with-docs 展开）
```

**L3 行级 diff**（按 operation 分节，`git diff --no-index -U3` 的原始输出，未变部分折叠）。

**L4 生成物预演**（`--code`）：把候选生成到 `.nds-api/preview/`，与 `src/api/<sourceId>/` 做 diff。这一层是胜负手——**宿主受影响的是生成代码，不是 spec**，`tsc` 会直接指出所有需要改的调用点。

严重度 12 条规则沿用评审 §P1 的分类，只做一处补充：`RENAMED`（operationId 变化但身份未变）固定归 `REVIEW` 且**默认不触发任何代码变化**（名字靠 `names.json` 锁定，不靠 operationId），这正是 E1 实测要验证的前提。

### 2.6 报告归档

| 项 | 内容 |
| --- | --- |
| 路径 | `.nds-api/reports/<sourceId>/<ISO8601>Z/` |
| 文件 | `report.md`（人读，含 L1/L2/L3）、`report.json`（机器读，CI 用）、`summary.txt`（3 行，供 shell/PR 引用） |
| 时机 | `pull` 写候选报告；`apply` 写采用报告（含"相对哪个基线"） |
| 保留 | 不自动清理；按 source 分组，便于"上次生成后变了什么"回溯 |

## 3. A5 错误继承树

> ✅ **已并入提案 §7（v2.3）**。本节保留论证与子类字段明细，结论以提案 §7.1–7.6 为准。

### 3.1 树

```ts
ApiError                       // 抽象基类，带 kind 与 context
├─ kind: 'config'    ApiConfigError     缺 sourceId/origin、baseURL 非法、配置校验失败
├─ kind: 'auth'      ApiAuthError       401/403、缺凭据、不支持的 security scheme
├─ kind: 'http'      ApiHttpError       非 2xx 且响应体不是已知 envelope
├─ kind: 'business'  ApiBusinessError   2xx 但 envelope 业务码 ≠ 成功码
├─ kind: 'network'   ApiNetworkError    fetch 失败、CORS、offline、连接重置
├─ kind: 'timeout'   ApiTimeoutError    ky TimeoutError
├─ kind: 'abort'     ApiAbortError      AbortSignal（含队列中未发出的）
└─ kind: 'parse'     ApiParseError      JSON 解析失败、envelope 结构与配置不符
```

为什么是 `kind` 而不是纯 `instanceof`：**跨 realm（iframe / 微前端 / SSR bundle 双载）时 `instanceof` 会失效**。所以：

```ts
class ApiError extends Error {
  readonly kind: ApiErrorKind;
  readonly context: ApiErrorContext;
  readonly cause?: unknown;

  static is(e: unknown, kind: ApiErrorKind): boolean;      // 读 kind，跨 realm 安全
  static from(e: unknown, ctx: ApiErrorContext): ApiError; // 幂等：已是 ApiError 则补 ctx 返回自身
  toJSON(): Record<string, unknown>;                       // 白名单序列化，见 §3.4
}
```

`ApiError.from` 是 transport 层的唯一出口：**ky 的 `HTTPError` / `TimeoutError` 不得外泄**，必须在 transport 内转换。

### 3.2 context 字段

| 字段 | 来源 | 说明 |
| --- | --- | --- |
| `sourceId` / `origin` | mutator 常量 | 构建期固定 |
| `operation` | `bind` 的 `$meta.operation` | 如 `sysUserAdd`，人读 |
| `operationId` | `$meta.operationId` | 如 `add_7`，**仅展示，不参与判定** |
| `method` / `path` | `$meta` | `POST` / `/system/user` |
| `url` | 实际请求 URL | **query 里 token 类参数替换为 `***`** |
| `status` | 响应 | 无响应时 undefined |
| `requestId` | 响应头 `x-request-id` / `traceparent` 等，可配 | 便于和后端对日志 |

### 3.3 各子类的额外字段

| 子类 | 额外字段 |
| --- | --- |
| `ApiAuthError` | `reason: 'missing-credential' \| 'rejected' \| 'refresh-failed' \| 'unsupported-scheme'` |
| `ApiHttpError` | `status`、`statusText`、`body?: unknown`（**截断到 2 KB 且脱敏**） |
| `ApiBusinessError` | `code`（业务码）、`message`（后端 msg）、`payload?`（envelope 原文，可选） |
| `ApiParseError` | `expected`（配置声明的 envelope 形状）、`actual`（实际类型描述） |
| `ApiAbortError` | `stage: 'queued' \| 'inflight'`（区分"没发出"和"发出后取消"） |

### 3.4 序列化与脱敏（硬规则）

1. `toJSON()` 只输出白名单字段：`name`、`kind`、`message`、`status`、`requestId`、`operation`、`method`、`path`（不含 `url` 的 query）、`code`。
2. **绝不包含**：任何请求/响应 header、请求体、响应体原文（`body` 只在 `ApiHttpError` 上以截断+脱敏形式存在，且 `toJSON` 默认不输出）。
3. `url` 的 query 中命中 `/token|key|secret|password|sign|ticket/i` 的键，值替换为 `***`。
4. 错误 `message` 拼接格式固定，便于日志检索：

```text
[ruoyi] sysUserAdd POST /system/user → 500 (requestId=abc123)
```

### 3.5 与重试 / 刷新 / 取消的关系

| 触发 | 是否重试 | 归属 |
| --- | --- | --- |
| `ApiNetworkError` | 是（指数退避 + jitter，上限可配） | transport |
| `ApiTimeoutError` | 是（**仅幂等方法**） | transport |
| `ApiHttpError` 5xx | 是（**仅幂等方法**，且 `retry` 未禁用） | transport |
| `ApiHttpError` 4xx | 否 | 直接抛 |
| `ApiAuthError`（401） | 交给刷新流程（Q3）；刷新后**只重放一次** | auth |
| `ApiBusinessError` | 否 | 直接抛 |
| `ApiAbortError` | 否 | 直接抛 |
| `ApiParseError` | 否 | 直接抛 |

`retry` 与队列的交互见 §6.4。

## 4. A7 保留清单

> ✅ **已并入提案 §1（边界说明）+ §12.1（三档表 + 三处必须增补）（v2.3）**。本节保留**逐路径备注**（每个文件为什么这么判），结论以提案 §12.1 为准。

### 4.1 三档定义

| 档 | 含义 |
| --- | --- |
| **保留** | 与 API 生成/运行时契约无关的基础设施，直接沿用，不改 |
| **重写** | 保留"意图/行为清单"，实现按新契约重做 |
| **忽略** | 明确不作为设计输入，也不迁移 |

### 4.2 保留（直接沿用）

| 路径 | 用途 | 备注 |
| --- | --- | --- |
| `scripts/governance/`、`check-governance.mjs`、`verify-ci-commits.mjs`、`verify-commit-msg.mjs`、`setup-hooks.mjs` | 提交/发布治理 | 与 API 无关 |
| `scripts/pack-candidate.mjs`、`run-distribution-ci.mjs`、`verify-distribution.mjs`、`verify-candidate-hash.mjs`、`verify-release.mjs`、`scripts/distribution/` | 发布流水线 | 与 API 无关 |
| `config/commit-policy.json`、`governance-exceptions.json`、`directory-policy.json` | 治理配置 | **`directory-policy.json` 需新增一条**：登记 `src/api/<sourceId>/` 为"生成目录，禁手改"（提案阶段 A 明确要求） |
| `.github/workflows/quality.yml` | CI 骨架 | 需新增门禁：`nds-api check` + 生成物 `tsc --noEmit` + 生成物与基线一致性 |
| `patches/@quasar__app-vite@3.10.2.patch`、`patches/README.md` | 宿主集成必需 | 升级 Quasar 时要复核 |
| `.oxfmtrc.json`、`.editorconfig`、`.gitattributes` | 格式基线 | `.gitattributes` 的 LF 强制是 Q9 的前提 |
| `ae/tsconfig.json`、`ae/tsconfig.build.json`、`tests/tsconfig.json` | TS 配置 | 新增生成目录时确认 `include`/`exclude` |
| `tests/fixtures/openapi-p0-base.yaml`、`openapi-p0-revision.yaml` | **diff 夹具** | 正好服务于 A3：这是"基线→候选"的最小可回归样例 |
| `tests/fixtures/openapi-auth-derived-sanitized.json`、`openapi-auth-multioperation-sanitized.json` | 认证解析夹具 | 服务于 security requirement 解析 |
| `playground/` | Quasar 验收宿主 | 忽略 `node_modules/`、`dist/`、`.quasar/` |
| `LICENSE`、`NOTICE`、`.npmrc`、`pnpm-workspace.yaml`、`pnpm-lock.yaml` | 仓库基础 | — |

### 4.3 重写（保留意图，不保留实现）

| 路径 | 保留什么 | 不保留什么 |
| --- | --- | --- |
| `ae/src/cli/*` | "宿主根目录找单一配置文件"这个入口约定 | 命令集（按 Q1 重做）、`codegen.js`、`openapi-model.js` 的自研模型 |
| `ae/src/client/http.ts`、`core.ts` | ky 用法经验、错误语义结论 | `request(url, options, origin, inter)` 四参数签名、`inter` 概念 |
| `ae/src/client/sse.ts`、`ws.ts` | SSE 解析/重连、WS 心跳的踩坑结论 | 认证集成方式（按 §5 重做） |
| `ae/src/client/runtime-config.ts`、`runtime.ts` | "运行期才拿到地址与凭据"这个分层 | `configureNdsRequest` 命名（统一为 `initNdsRequest`） |
| `ae/src/runtime/boot.register.ts`、`index.js`、`install.js`、`uninstall.js`、`prompts.js` | Quasar AE 集成点 | 注入机制细节（按提案 §4 重做） |
| `tests/http.test.ts`、`lifecycle.test.ts`、`streams.test.ts`、`config.test.ts`、`public-types.ts` | **当作行为清单逐条重写**：每个 case 转成 AC-xx | 断言细节（错误字段会变） |
| `docs/development/host-usage-guide.md`、`ae/README.md` | 章节骨架 | 全部命令块与配置示例（旧 schema） |

### 4.4 忽略（不迁移、不作设计输入）

| 对象 | 理由 |
| --- | --- |
| `ae/src/cli/codegen.js` | 自研 codegen，已由 Orval 取代（C2） |
| `ae/src/client/generated.ts`（单文件产物） | 新形态是 `src/api/<sourceId>/` 目录 + barrel（契约 §7） |
| `request(url, options, origin, inter)` 四参数签名与 `inter` 概念 | 新契约是 mutator `(url, init)` + `bind` 元数据（C4） |
| 旧 `nds-api.config.json`（单数 `source` + `kind`/`location` + `includeTags` + 无 `version`） | 旧 schema，新 CLI 直接落地 `sources[]`（契约 §9.2 已声明不留兼容） |
| `.nds-api/snapshots/ruoyi_local/*` | 旧快照格式（`latest.json` 的 `previous` 链），新模型是 baseline/candidate 双份 |
| `playground/node_modules/`、`playground/dist/`、`playground/.quasar/` | 构建产物 |

### 4.5 一句话判据

> 判"保留"还是"重写"，只看一句：**这段代码的知识是否来自"我们的架构选择"？** 来自架构选择的（四参数签名、`inter`、单文件生成物、旧配置 schema）一律重写或忽略；来自外部世界的（ky 的坑、SSE 解析细节、Quasar patch、发布流水线）一律保留。

## 5. A9 SSE / WebSocket 契约

> ✅ **已并入提案 §8（v2.3）**。本节保留实测证据（RuoYi 2 个 SSE operation）与 ticket 流程的完整推演，结论以提案 §8.1–8.5 为准。

### 5.1 共同点与分工

| 维度 | 共用 | 各自 |
| --- | --- | --- |
| origin / baseURL | 共用（同一个 `NdsAPI` 实例解析） | — |
| 认证 provider | 共用同一个 provider 注册表 | 取用方式不同（§5.3） |
| 错误类型 | 共用 `ApiError` 树 | 各加一个 `stage` 语义（`connect` / `stream` / `handshake`） |
| 生命周期 | 共用 `destroy()` | 重连/心跳策略不同 |

### 5.2 SSE

| 项 | 契约 |
| --- | --- |
| 实现方式 | `fetch` + `ReadableStream` 手工解析，**不用 `EventSource`**（`EventSource` 不能设 `Authorization`） |
| 认证 | 与普通请求同一套 provider/header 注入；因此 spec 里的 `text/event-stream` operation 走同一条链路 |
| 解析 | 按 SSE 规范切 `id` / `event` / `data` / `retry`；多行 `data` 以 `\n` 拼接；`data:` 空行触发 dispatch |
| `Last-Event-ID` | 由 AE 维护：记录最后一次收到的非空 `id`，重连时作为请求头带上。宿主可用 `resumeFrom` 显式覆盖（首次连接用） |
| 重连 | 指数退避 + jitter：`1s, 2s, 4s, 8s, 16s, 30s`（封顶）；服务端 `retry:` 字段优先；收到任意事件后重置退避 |
| 不重连 | `AbortSignal` 取消；首次连接返回 4xx（除 401）→ `ApiHttpError`，不重连 |
| 401 | 走刷新流程（Q3）；刷新失败 → `ApiAuthError`，停止重连 |
| 事件类型 | 生成的 operation 带 `Accept: text/event-stream`；宿主用 `onEvent` 拿 `{ event, data, id }`，`data` 按 JSON 解析失败时原样给 `string` 并标 `parseError` |
| 恢复语义 | **不保证不丢事件**。断线期间服务端事件不会补发，除非服务端支持 `Last-Event-ID` replay。文档必须写这句 |

RuoYi 实测有 2 个 SSE operation（`POST /api/snail/chat/completions`、`GET /resource/message`），所以这条不是纸面能力。

### 5.3 WebSocket：ticket 换取流程

浏览器 `WebSocket` 构造器**不能设任意 header**，所以 `Authorization` 无法直接带上。三条路径，按推荐度排序：

| 路径 | 做法 | 评价 |
| --- | --- | --- |
| **A. 短期 ticket（推荐）** | 先用普通 fetch（带认证）换一次性 ticket，再 `wss://host/ws?ticket=xxx` | 与现有认证体系一致；ticket 一次性 + TTL ≤ 60s，泄漏窗口小 |
| B. Cookie | 同源或跨域带 credentials | 依赖后端 cookie 会话；与 Bearer 体系并存时容易两套状态 |
| C. query 带 access token | `wss://host/ws?token=xxx` | **不推荐**：token 进日志/代理记录/浏览器历史 |

ticket 流程（路径 A）的完整契约：

```text
1. 宿主配置：origin.auth.wsTicket = { url: '/auth/ws-ticket', method: 'POST', ttlHeader?: 'x-ticket-ttl' }
2. 连接前：走普通请求链路取 ticket（因此自动继承认证、错误、队列、重试）
3. 握手：wss://host/ws?ticket=<ticket>
4. 失败处理：
   - ticket 请求本身失败 → 按普通请求错误抛（ApiAuthError / ApiNetworkError …），不建连
   - 握手 401/403 或 close code 4401/4403 → 重新取 ticket，**只重试一次**
   - 二次失败 → ApiAuthError(reason='rejected')，不再自动重连（避免疯狂换票）
5. ticket 过期：重连时一律重新取票，不复用旧票
```

| 其他项 | 契约 |
| --- | --- |
| 心跳 | 客户端每 30s 发 `ping`（文本帧或 `{type:'ping'}`，可配）；连续 2 个周期未收到任何帧 → 判定断线并重连 |
| 重连 | 与 SSE 相同的退避曲线；`destroy()` 后不重连 |
| 消息 envelope | `{ version: 1, type: string, id?: string, data?: unknown, error?: { code, message }, ts?: number }`；`version` 不匹配 → 丢弃并 `console.warn`（不抛，避免一条坏消息打断连接） |
| 发送 | `send(type, data)` 自动补 `version` / `ts` / 自增 `id`；宿主可 `sendRaw` |
| 恢复语义 | 不保证 exactly-once。需要恢复时服务端提供 `offset`/`ack`，AE 只负责透传 `resumeFrom` 并在重连后重放**未 ack 的发送队列**（可选，默认关闭） |

### 5.4 与生成 API 的关系

SSE operation 出现在 OpenAPI 里（`text/event-stream`），但**不能生成成普通函数**——返回类型不是 `Promise<T>`。契约：

- 生成期识别 2xx 的 `text/event-stream` → 该 operation **不进 barrel 的普通函数位**，而是进 `api.<source>.<group>.<op>.stream(...)`（返回 `AsyncIterable<Event>` 或 `{ close() }`）；
- 若 Q5 决定首期不做 stream 变体，则该 operation 从生成中排除，并在报告里列出"3 个 SSE operation 未生成，需手工用 `http.stream()`"，**不静默跳过**。

### 5.5 生命周期与 SSR

| 项 | 契约 |
| --- | --- |
| `destroy()` | 关闭所有 SSE/WS 连接、清定时器、abort 在途请求；之后该实例不可复用 |
| 重建 | `destroy()` 后可再 `initNdsRequest()`（Q8 的硬要求） |
| SSR | 首期不支持（Q8）。SSE/WS 在服务端不执行，`initNdsRequest` 检测到无 `window` 时只初始化配置不建连 |

## 6. A10 批处理与队列

> ✅ **已并入提案 §9（9.1–9.4）+ §11.1（幂等键归属）（v2.3）**。本节保留"为什么默认 8"的推导，结论以提案为准。

### 6.1 两个并发是两回事

| 层 | 管什么 | 默认值 | 归属 |
| --- | --- | --- | --- |
| **origin 队列** | 同一 origin 上"同时在途的请求数" | `8` | `NdsAPI`（全局，所有调用共享） |
| **batch helper** | 一次批量编排里"同时在途的任务数" | 跟随 origin（不额外限制） | 调用处（`allSettledLimited`） |

### 6.2 取小规则

```text
effectiveConcurrency = min(helper.concurrency ?? origin.concurrency, origin.concurrency)
```

即：**helper 只能收紧，不能放宽**。

### 6.3 为什么"设了 10 还是 4"

因为 10 是 helper 的意图，4 是 origin 队列的事实。文档必须写清这句，否则这是最典型的"配置看起来没生效"投诉：

> `allSettledLimited(tasks, { concurrency: 10 })` 表示"我最多同时推 10 个任务"，但它们进 origin 队列后仍受 `origin.concurrency` 限制；实际在途数是二者取小。默认 `origin.concurrency = 8`，所以不配 origin 时设 10 也不会超过 8。

`origin.concurrency` 默认取 8 的理由：浏览器同域 HTTP/1.1 上限是 6，HTTP/2 多路复用下可更高；8 是"HTTP/1.1 不排队、HTTP/2 不浪费"的折中。若后端明确支持 HTTP/2 且无速率限制，可调高；若后端有限流，调低到 4 或 2。

### 6.4 重试与队列槽位

**重试请求重新排队，不占原槽位。** 否则一个 30s 退避的重试会白占一个并发位，把整个队列拖慢。

```text
请求完成（含失败）→ 释放槽位 → 若判定需重试，把任务重新 push 到队尾（带 attempt+1）
```

副作用：重试不保证"公平"（可能被新请求插队），但这是有意的——**不让失败请求阻塞健康请求**。

### 6.5 取消与结果形态

| 项 | 契约 |
| --- | --- |
| 总 signal 取消 | 未开始的任务直接 reject `ApiAbortError(stage='queued')`；在途的 abort → `stage='inflight'` |
| 结果形态 | 默认 `Promise.allSettled` 语义，**保序**：`{ status: 'fulfilled', value } \| { status: 'rejected', reason }[]`，下标与输入一致 |
| `failFast: true` | 切换为 `Promise.all` 语义：首个失败立即 reject，其余在途请求 abort |
| 不减少往返 | 客户端并发不减少请求数，也不提供跨接口事务（提案 §9 已定） |
| 单项重试 | helper 不重试；重试由 transport 按 §3.5 的规则决定 |

## 7. 回填计划：这 6 项进提案哪一节

| 本稿 | 提案位置 | 动作 |
| --- | --- | --- |
| §1 A2 | §3.1（构建期）+ §7（响应处理） | ⏳ 待 B2：新增"spec 规范化"小节，替换 §7 里"业务 envelope"的概念描述 |
| §2 A3 | §3.1（变化流程） | ⏳ 待 B2：用状态表 + diff 分层替换现有概念流程；补 `.gitignore` 精确规则 |
| §3 A5 | §7（异常） | ✅ 已并入（提案 §7.1–7.6） |
| §4 A7 | §1（结论）+ §12（验收边界） | ✅ 已并入（提案 §1 + §12.1） |
| §5 A9 | §8（SSE/WS） | ✅ 已并入（提案 §8.1–8.5） |
| §6 A10 | §9（批量）+ §11（幂等） | ✅ 已并入（提案 §9.1–9.4 + §11.1） |

## 8. 本次核对发现的三处冲突 + 一处基线口径问题

| # | 冲突 | 证据 | 修法 |
| --- | --- | --- | --- |
| 1 | `.nds-api/` 整目录忽略 vs 基线必须入库 | 仓库 `.gitignore:6`；`host-usage-guide.md:83` | 改为精确子目录忽略（§2.3） |
| 2 | 评审"`tags` 排序" vs 契约 C7"`tags[0]` 决定分组" | 评审 §P0-2 规则表第 2 行 | 根 `tags[]` 可排序，`operation.tags[]` 禁止排序（§2.4） |
| 3 | 评审"删除 `x-*` 扩展"过宽 | 评审 §P0-2 规则表第 3 行 | 改"白名单删除"：只删确认无消费者的。已知可能被消费的：`x-enumNames`、`x-enum-varnames`、`x-nullable`——Orval 是否消费需实测（建议并入 E 类） |
| 4 | Q8 的浏览器基线 `Chrome/Edge 116+` 与 `Promise.withResolvers` 不一致 | `AbortSignal.any` 门槛是 Chrome 116 / Safari 17.4；`Promise.withResolvers` 是 Chrome 119 / Safari 17.4 | 二选一：基线写 **Chrome/Edge 119+**，或不用 `Promise.withResolvers`（手写 8 行 `withResolvers`，推荐后者——少一个门槛）。版本号建议阶段 A 用 caniuse 复核一次 |

## 9. 变更记录

| 版本 | 日期 | 变更 |
| --- | --- | --- |
| v0.1 | 2026-10-24 | 首版：A2/A3/A5/A7/A9/A10 六项草案；从 RuoYi 真实 spec 取到 6 组数据支撑（`*/*` 289/313、`{code,msg,data}` 106/271、`{code,msg,rows,total}` 1 例、无 content 22 例、SSE 2 例、envelope 前缀 5 类）；修正评审两处规则；发现 4 处文档冲突 |
| v0.2 | 2026-10-24 | Q1 决策 B 落定：§2.2 命令表加决策标注，`apply` 动作序列从"若采纳"改为"即实现"；同步契约 v1.4、提案 v2.2（部分）、`host-usage-guide`、`ae/README` |
| v0.3 | 2026-10-24 | **B1 回填完成**：§3 A5 → 提案 §7、§4 A7 → 提案 §1+§12.1、§5 A9 → 提案 §8、§6 A10 → 提案 §9+§11.1 全部并入（提案升 v2.3）。这四节改为"论证与明细存档"，结论以提案为准；§7 回填计划表标注 ✅。剩余 §1 A2 / §2 A3 等 B2（Q3） |
