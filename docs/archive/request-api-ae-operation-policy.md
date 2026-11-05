# `operationPolicy` 设计阐述（Q2 决策 A 的展开）

> ⚠️ **已归档（2026-10-24）**：结论已回填到活跃文档，本文**不再维护**，仅供追溯。
> 返回[架构基线入口](../development/request-api-ae-target-architecture-proposal.md)；本目录说明见 [README](./README.md)。


> **所属体系**：入口是[目标架构方案](../development/request-api-ae-target-architecture-proposal.md)（架构基线 · 唯一入口）。本文是**单项决策的完整展开**——最终结论待并入方案 §3.1（配置段）与 §6.1（认证段），回填状态见方案 §0.3。

- 状态：**Q2 已决策为 A**（进 schema v1）；本文是该决策的完整设计与论证
- 日期：2026-10-24
- 关联：[待决策清单](../development/request-api-ae-open-decisions.md) Q2 / C15 / E4、[设计增补稿](./request-api-ae-design-supplements.md) §1（spec 规范化）、[公共 API 面契约](../development/request-api-ae-api-surface-contract.md) §0.4（认证）、[方案](../development/request-api-ae-target-architecture-proposal.md) §6.1
- 一句话：**`operationPolicy` 不是"逃生口"，它是"规范里没有的事实"的唯一合法存放处**——因为宿主既不能改后端，也不能改拉下来的 spec。

## 1. 先给结论

| 项 | 结论 |
| --- | --- |
| 进不进 schema v1 | **进**（Q2 决策 A） |
| 键 | **`"<METHOD> <path>"`**，与 `operationAliases` 复用同一个身份字符串 |
| v1 值白名单 | `auth`（必选能力）、`responseType`（必选能力）、`reason`（可选，进报告） |
| 覆盖谁 | 覆盖 OpenAPI 的 security 声明；**不覆盖**命名（那是 `operationAliases` 的事） |
| 与 spec 冲突 | **不是错误**（这是设计目的），但必须留痕：报告出 `POLICY-OVERRIDE` 行 |
| 键匹配不到 operation | **生成失败**（这是错误，不能静默失效） |
| 运行时开销 | **零**。`auth` 与 `responseType` 都在生成期固化，不做"按 url 反查" |

## 2. 为什么这不是边缘场景：三条实测证据

RuoYi-Vue-Plus 的真实规范（`/v3/api-docs`，313 operations / 271 schemas）给出三组数据，合起来说明一件事：**规范在这两件事上根本没提供事实，而这两件事又是必经之路。**

### 2.1 证据一：整份规范没有任何认证元数据

```text
root security          → null
components.securitySchemes → []        （空数组）
313 个 operation       → 全部没有 security 字段（不是 []，是压根没写）
313 个 operation       → 全部声明了 401 响应
```

这组数据是自相矛盾的：**每个接口都说"我可能会 401"，但一个都没说"需要什么认证"**。原因是 springdoc 只有在显式配置 `@SecurityRequirement` / `@Operation(security=…)` 时才会输出，而 RuoYi 的鉴权走 Sa-Token 拦截器，不体现在 OpenAPI 注解里。

推论很硬：**选项 B（"首期只靠 OpenAPI `security: []`"）在这份规范上完全不可用**——没有 `security` 可读，`security: []` 也无从写起。这不是"规范写得不好"的个案，而是**Java 后端用拦截器鉴权**的普遍形态（Sa-Token、Spring Security 过滤器、网关统一鉴权都这样）。

于是宿主的真实处境是：

| 想做的事 | 规范里有依据吗 | 没有依据怎么办 |
| --- | --- | --- |
| 登录接口不带 token | 没有（`POST /auth/login` 也是 `security: null`） | 只能靠 policy 声明 |
| 登录接口 401 不触发刷新 | 没有 | 只能靠 policy 声明（见 §6） |
| 图形验证码不带 token | 没有（`GET /auth/code`） | 只能靠 policy 声明 |
| 注册接口匿名 | 没有（`POST /auth/register`、`/snail-ai/user/register`） | 只能靠 policy 声明 |

这 4–5 个接口是**每个宿主都必须处理**的，不是可选优化。选项 B 等于要求宿主"每个宿主自己写一遍 `auth: 'none'` 硬编码"——把同一件事散落到每个调用点，且无法被工具校验、无法进报告、无法在接口改名时被发现。

### 2.2 证据二：22 个导出接口的响应在规范里是空的

`2xx` 完全没有 `content` 的 operation 共 **22 个**，抽样全部是导出/下载：

```text
POST /system/user/export              POST /monitor/operlog/export
POST /system/role/export              POST /system/dict/data/export
POST /workflow/leave/export           GET  /tool/gen/download/{tableId}
POST /system/user/importTemplate      GET  /demo/excel/customExport
…（共 22 个，全部命中 export / importTemplate / download / batchGenCode）
```

规范里没有 `application/octet-stream`，任何"规范化规则"都推不出"这是二进制流"。工具能做的最多是**检测到"2xx 无 content"并提示**，然后由人用一句声明把它变成 `Blob`。

注意：这 22 个接口若按"无 content"处理，生成出来是 `Promise<void>`——**类型说谎**，宿主拿到 `undefined` 却在用 `.then(blob => ...)`。类型说谎比没类型更危险，因为它不会在编译期报错。

### 2.3 证据三：operationId 有 44% 带编号，不能当键

```text
137 / 313 的 operationId 形如 add_7 / list_4 / export_12
0 个重复 operationId
```

`_N` 是 springdoc 的去重后缀，由**方法名 + 出现顺序**决定。这意味着：

- 它不稳定（E1 正在实测"后端新增同名方法时编号是否平移"）；
- 它对人不友好（`add_7` 无法回答"这是哪个接口"）；
- 它不可预测（不能靠它写配置）。

所以 policy 的键**必须**是 `method + path`——这也是契约 C5 已定的"身份"。用 operationId 当键，等于把一个已知不稳定的东西钉进配置文件。

### 2.4 三组数据合起来的结论

| 事实 | 直接后果 |
| --- | --- |
| 规范零认证元数据 | 匿名接口只能靠 policy 声明 |
| 22 个接口响应为空 | blob 响应只能靠 policy 声明 |
| operationId 不稳定 | policy 键只能是 `method + path` |

**"前端改不动后端"不是边缘场景，它是这个工具存在的默认前提。** 如果规范永远完备，这个工具的价值就只剩"少写 method/path"；正因为规范常常不完备，才需要一层"人对规范的修正"，并且这层修正必须**可版本化、可校验、可进报告**——那就是 `operationPolicy`。

## 3. 为什么必须进 v1，而不是 v2 加字段

### 3.1 schema 冻结之后再加字段，代价是什么

这不是"多加一个字段"的事，是四个连锁反应：

| 代价 | 具体表现 |
| --- | --- |
| 宿主配置要改 | 已接入的宿主在 `nds-api.config.json` 里手写的那份 JSON 需要人工补字段；而配置文件是**宿主手写、工具不改写**的（契约 §9.1），意味着没有自动迁移的可能 |
| 双版本并存 | `version: 1` 与 `version: 2` 的解析器要同时存在，否则老宿主升级工具就崩；每多一个版本，测试矩阵乘一倍 |
| 文档分叉 | 契约、指南、`init` 模板、别名候选、报告格式全都要标"v1 这样写、v2 那样写" |
| 冻结承诺贬值 | "阶段 A 冻结"是本方案唯一的进度锚点。冻结后还要加字段，等于宣布这个锚点不可信，后面每项都想"反正以后能加" |

### 3.2 反过来算：现在写对的代价

| 现在做 | 代价 |
| --- | --- |
| 把 `operationPolicy` 写进 schema v1 | 多写约 40 行 schema 定义 + 一条校验规则；多一个 `policy.json` 产物 |
| 生成期多一遍改写 | 规范化管线从 8 步变 9 步（A2 §1.2 已预留位置） |
| 测试 | 8 条验收样例（§10） |

一边是"40 行定义 + 8 条测试"，一边是"配置迁移 + 双版本 + 文档分叉 + 冻结承诺贬值"。**这个比较不需要犹豫。**

### 3.3 判据：怎么区分"常态"和"边缘"

我给自己定一条可复用的判据，避免以后每项都用"万一以后要呢"来塞东西：

> **一个能力是"常态"还是"边缘"，看它在目标后端上命中多少个 operation，而不是看它听起来多高级。**

按这条判据：

| 能力 | 在 RuoYi 上的命中 | 判定 |
| --- | --- | --- |
| `auth: none` | 至少 4–5 个（登录/注册/验证码/社交回调） | **常态** → 进 v1 |
| `responseType: blob` | 22 个 | **常态** → 进 v1 |
| 按 operation 限并发 | 0 个 | 边缘 → 不进 |
| 按 operation 改超时 | 0 个 | 边缘 → 不进（用 `options` 透传） |
| 按 operation 提取权限码 | 313 个都有（但只存在于 description 散文里） | **数据存在，但性质不同** → 不进 policy，见 §5.4 |

## 4. 键怎么选

### 4.1 键 = `"<METHOD> <path>"`

```json
"operationPolicy": {
  "POST /auth/login":      { "auth": "none", "reason": "登录接口无凭据可用" },
  "GET  /auth/code":       { "auth": "none" },
  "POST /system/user/export": { "responseType": "blob" }
}
```

三条理由：

1. **与 `operationAliases` 复用同一个身份字符串**。契约 §9.2 的别名写法是 `"POST /system/user": "sysUserAdd"`，policy 用同一个键格式 → 宿主只需记一种写法，报告里也能用同一个键串起来（"这个接口被改过名，同时被设成匿名"）。
2. **它是稳定身份**（C5）。后端改 operationId、改 tag、改 description 都不影响它；只有真的改 path/method 才算 BREAKING，而那本来就该报 BREAKING。
3. **它可校验**。键必须能在候选 spec 里找到对应的 operation，找不到就是配置错误（§7）。

规范化细节（必须写死，否则会出"看起来一样但匹配不上"的坑）：

- method 大写；path 用规范里的**原始模板**（保留 `{id}` 花括号），不做参数替换；
- 方法与路径之间**恰好一个空格**；解析时先 trim、再把连续空白折叠成一个，避免手写多空格失败；
- path 必须以 `/` 开头；不带 query string、不带 host。

### 4.2 为什么不用 operationId 当键

| 理由 | 证据 |
| --- | --- |
| 不稳定 | 137/313 带 `_N` 后缀，编号由方法名 + 顺序决定（E1 实测中） |
| 不可读 | `add_7` 无法回答"这是哪个接口" |
| 会让配置随后端抖动 | 后端加一个同名方法 → 编号可能平移 → 宿主配置指向错接口，且**不会报错**（因为键还存在） |

最后一条最危险：用 operationId 当键时，"配置指错接口"是**静默**的；用 `method + path` 当键时，指错就是"匹配不到"，会报错。

### 4.3 为什么不用 glob / 正则

22 个导出接口看起来很适合 `"POST /**/export*"` 一条搞定。但：

| 问题 | 说明 |
| --- | --- |
| 匹配顺序不可预测 | 多条 glob 重叠时，谁赢取决于声明顺序，而 JSON 对象顺序在部分工具链里不保证 |
| 误伤难发现 | `/**/export*` 会命中未来的 `/system/exportLog/list`，而且不报错 |
| 报告无法归因 | 一条 glob 命中 22 个 operation，报告里说"policy 影响 22 个"，人无法逐条确认 |

替代方案更符合本方案既有设计（L2 可选覆盖 + `init` 出候选）：

```text
nds-api init / nds-api pull
  → 报告里单列一行：「22 个 operation 无响应声明，多为导出接口」
  → 写 .nds-api/suggested/operation-policy.suggested.json（候选，不入 Git）
  → 宿主抄需要的条目进 nds-api.config.json
```

**用工具生成候选，比用 glob 猜意图更可靠**——因为候选是"逐个 operation 的明确条目"，人只需勾选，不需要推理 glob 会命中谁。

### 4.4 为什么 policy 不能写进 spec

一个自然的想法是：既然 policy 是对规范的修正，那就把修正后的 spec 存下来、直接喂给 Orval。

这正是 A2 已经在做的事（规范化后的 spec 是喂给 Orval 的输入），但**policy 必须与规范化 spec 分开存放**：

| 原因 | 说明 |
| --- | --- |
| spec 是后端的产物 | 下次 `pull` 会覆盖它。把 policy 写进 spec 等于维护一个 fork，每次拉取都要重放补丁 |
| diff 无法归因 | 混在一起时，"这个接口变了"分不清是**后端改了**还是**我们自己的覆盖改了**，而这两者的处置完全不同 |
| 校验会失效 | policy 键匹配不到 operation 必须报错；写进 spec 就没有"键"这个概念了，错配变成静默 |

所以落盘是**两份**：

```text
.nds-api/baseline/<sourceId>/openapi.json   # 后端事实（规范化后）
.nds-api/baseline/<sourceId>/policy.json    # 我们对事实的修正（从 config 派生）
.nds-api/baseline/<sourceId>/names.json     # 命名锁定
```

`diff` 时分别比较，报告里分两类行：`OPERATION …` 与 `POLICY …`。

## 5. 值允许什么（v1 白名单）

### 5.1 `auth`：三档，不允许自由文本

| 值 | 语义 | 典型用途 |
| --- | --- | --- |
| `"inherit"`（默认，可省略） | 走 OpenAPI 解析链（§6） | 绝大多数接口 |
| `"none"` | **明确不带凭据**，且**不触发 401 刷新** | 登录、注册、验证码、社交回调 |
| `{ "provider": "<name>" }` | 换用指定 provider 取凭据 | 多租户、双身份（管理端 + 客户端） |

`"none"` 的第二半句（不触发刷新）容易被忽略，但它是关键：登录接口返回 401 表示"用户名密码错"，不是"token 过期"。若它也走刷新流程，会出现**用过期 token 去刷新、刷新失败、全端登出**的连锁反应。所以 `auth: 'none'` 必须在认证层短路，不能只做到"不注入 header"。

为什么不允许自由文本（如 `"anonymous"` / `"public"` / `"optional"`）：schema 里一个拼写错误会变成"静默走 inherit"，症状是"配了但没生效"，排查成本极高。**枚举值让拼错变成校验失败。**

### 5.2 `responseType`：三档

| 值 | 生成期动作 | 生成类型 |
| --- | --- | --- |
| `"json"`（默认） | 不动 | 按 schema |
| `"blob"` | 把 2xx schema 改写为 `{ "type": "string", "format": "binary" }` | `Blob` |
| `"void"` | 删掉 2xx 的 content | `void` |

这三个值覆盖了 RuoYi 的全部情况：289 个 `*/*`（json）、22 个无 content（blob 或 void）、2 个 `text/event-stream`（走 §5.4 的 stream 通道，不在 `responseType` 里）。

### 5.3 `reason`：可选，但强烈建议写

```json
"POST /auth/login": { "auth": "none", "reason": "登录接口无凭据可用" }
```

一句人话，会被写进报告的 `POLICY-OVERRIDE` 行。它的价值在**半年后**：当有人问"为什么登录接口不带 token"时，答案在 Git 历史里，不在某个人脑子里。

不设 `reason` 不报错——但 `apply` 的 L1 摘要里会对"缺 reason 的 policy 条目"出一行提示。这是软约束，不阻塞。

### 5.4 明确不进 v1 的字段（以及为什么）

这一段比"进了什么"更重要——它防止 `operationPolicy` 变成垃圾桶。

| 候选字段 | 为什么不进 v1 | 将来怎么加 |
| --- | --- | --- |
| `retry` / `timeout` | 属运行期策略，不是"规范事实的修正"。且 ky 已支持单请求覆盖，走 `options` 更直接 | 通过 `options` 透传，不需要配置 |
| `concurrency` | RuoYi 上命中 0 个；按 operation 限并发是罕见需求 | 真需要时再加，值域小、默认值明确，v2 成本低 |
| `deprecated` | spec 自带该字段，无需覆盖 | — |
| `name` / `group` | **已有机制**：`operationAliases` / `grouping.aliases`。两套机制改名会让人不知道该信哪个 | — |
| `permission` | 权限码在 RuoYi 里确实存在（313 个 operation 的 `description` 都有 `**权限校验：** system:user:list`），但它是**散文里的信息提取**，不是"人声明的事实修正"。放进 policy 会让"我声明了什么"和"我解析出了什么"混成一团 | 阶段 E 做独立的 `permissions.json` 生成物，与 policy 分开 |
| `include` / `exclude` | 筛选属 source 级（`include.tags` / `include.operationIds`），逐 operation 排除用 `operationIds` 已能表达 | — |

一句话判据：**policy 只放"规范里没有、又必须有人拍板"的东西。凡是"规范里有"或"另有机制"的，都不进来。**

## 6. 优先级链

从高到低，**越具体越优先**：

| # | 层 | 来源 | 说明 |
| --- | --- | --- | --- |
| 1 | 单请求 | 调用点 `options.auth` | 最高。用于临时调试、特殊场景 |
| 2 | **operationPolicy** | `nds-api.config.json` | 人写的逐 operation 修正 |
| 3 | operation.security | spec | 后端对单个接口的声明 |
| 4 | root security | spec | 后端对整份文档的声明 |
| 5 | origin 默认 | `initNdsRequest({ origins: [{ auth }] })` | 部署层面的默认值 |
| 6 | 未声明 | — | 把"未声明"上下文交给 provider；provider 无法判定 → **fail closed** |

两点必须写清楚：

1. **policy 在 spec 之上**。因为 policy 的存在理由就是"spec 写错了/没写"。若 policy 在 spec 之下，它就没有任何用武之地。
2. **origin 在 spec 之下**。origin 级是"默认值"，不是"覆盖"。若某个部署确实需要"整体匿名"（内网环境），那属于阶段 A 待定的 `origins[].auth.mode = 'override'`，本稿不冻结——但要在 `initNdsRequest` 时打印一次醒目警告，因为它会让后端声明的认证要求失效。

### 6.1 一个表面矛盾：`origins[].auth = 'none'` 为什么在 RuoYi 上等于"全部匿名"

契约 §0.4 的例子里有 `{ tag: 'public', baseURL: '…', auth: 'none' }`。按第 5 层"默认值"的定位，它似乎不该覆盖 spec。但在这类**零 security 声明**的规范上，它实际效果就是"全部匿名"——原因不是它覆盖了 spec，而是**所有 operation 都是"未声明"，链条直接落到第 5 层**：

```text
RuoYi: 313 个 operation 全部 security: null
  → 第 3 层（operation.security）无值
  → 第 4 层（root security）无值（root 也是 null）
  → 第 5 层（origin 默认）生效 → auth: 'none'
  → 结果：全部不带凭据
```

这个解释同时满足两件事：**不需要发明 `mode: 'override'` 这种字段**，且"越具体越优先"没有被破坏。反过来，若某个后端明确声明了 `security: [bearer]`，origin 的 `auth: 'none'` 就不生效——那时必须在 policy 里逐条设，或者等阶段 A 决定是否要 `mode: 'override'`。

一个完整的例子（RuoYi 登录）：

```text
POST /auth/login
  policy      → auth: 'none'          ← 第 2 层，赢
  spec        → security: null（未声明）
  origin      → auth: { inherit: true }
  → 结果：不带 Authorization；401 不触发刷新
```

## 7. 冲突与校验：什么报错，什么只是留痕

| 情形 | 处理 | 理由 |
| --- | --- | --- |
| policy 键在候选 spec 里匹配不到任何 operation | **生成失败**，列出该键 + 最相近的 3 个 path | 静默失效是最坏的失败模式（配了没生效，还没人知道） |
| 键格式非法（缺 method、不以 `/` 开头、method 不在 get/post/put/delete/patch/head/options） | **schema 校验失败** | 语法错误应当立刻暴露 |
| 值非法（`auth: 'anonymous'`） | **schema 校验失败** | 见 §5.1 |
| JSON 里同一键出现两次 | **解析失败**（用严格解析器，不取后者） | 手写配置的常见事故 |
| spec 要求 bearer，policy 设 `none` | **不报错**，报告出 `POLICY-OVERRIDE` 行，该条在 `apply` 时归 `REVIEW` | 这是设计目的，不是错误；但必须留痕，因为它是"故意放宽" |
| spec 未声明，policy 设 `none` | 同上，但归 `INFO` | 规范本来就没信息 |
| 同一 operation 同时有 alias 和 policy | 正常，互不干扰 | 一个管名，一个管行为 |

`POLICY-OVERRIDE` 行的格式（固定，便于 grep 与 CI 断言）：

```text
POLICY-OVERRIDE  REVIEW  POST /auth/login          spec: 未声明 → policy: none  (登录接口无凭据可用)
POLICY-OVERRIDE  INFO    GET  /auth/code           spec: 未声明 → policy: none
POLICY-OVERRIDE  REVIEW  POST /system/user/export  spec: 2xx 无 content → policy: blob
```

## 8. 流转：构建期 → 生成期 → 运行期

### 8.1 一条硬原则：`auth` 必须在生成期固化

不能在运行时"按 url 反查 policy 表"，理由：

| 问题 | 说明 |
| --- | --- |
| url 含实际参数 | 运行时 url 是 `/system/user/123`，policy 键是 `/system/user/{userId}` → 需要模板匹配，容易写错 |
| 每请求都要匹配 | 即使 O(1) 也要走一次正则/树匹配，纯属浪费 |
| 匹配失败静默 | 匹配不上时退化成 inherit，症状是"登录接口偶尔带 token"，极难排查 |

正确做法：`method + path` 与 policy 决定在**生成期都已知**，直接固化成代码结构。

### 8.2 两条实现路径（需实测 E4）

| 路径 | 做法 | 评价 |
| --- | --- | --- |
| **A. Orval per-operation mutator** | `override.mutator` 传函数，按 operation 的 policy 返回 `mutator.ts` 或 `mutator.none.ts` | 首选。Orval 原生能力，运行时零查表，生成物一眼可读 |
| **B. 生成的常量表 + 模板匹配** | per-source mutator 内持一张由生成期写入的 `path 模板 → auth` 表 | 兜底。属于"运行时查表"，但表是生成常量、不会与 config 漂移 |

**明确排除的第三条路**：在 `bind` 里注入 `init.auth`。`bind` 包的是 Orval 生成的**业务函数**，它的实参是业务参数，拿不到 `init`；要让它拿到就得改 `bind` 签名或包装 mutator，会破坏"接受 Orval 原生位置参数"（C 决策）。

### 8.3 `responseType` 完全在生成期

无运行时开销，也不需要 E4：

```text
normalize → 应用 responseType 改写 2xx schema → Orval 生成 Blob/void → 运行时按 response 类型决定是否走 .json()
```

`blob` 时 transport 不做 JSON 解析，直接返回 `response.blob()`；这一点必须在生成期与运行时**同源**，否则又会出现"类型说 Blob、运行时给 JSON"。

### 8.4 三份文件分离的 diff 意义

```text
openapi.json  变 → 后端变了        → 报告 OPERATION 行
policy.json   变 → 我们的覆盖变了  → 报告 POLICY 行
names.json    变 → 命名锁变了      → 报告 NAME 行
```

这三类变化在 `apply` 时的处置完全不同：后端变了要评估影响；覆盖变了只需确认意图；命名锁变了要检查是否误锁。混在一起就分不清。

## 9. schema v1 里的完整片段

```jsonc
{
  "version": 1,
  "sources": [
    {
      "id": "ruoyi",
      "spec": { "type": "url", "url": "http://127.0.0.1:8080/v3/api-docs" },
      "origin": "ruoyi",
      "grouping": { "by": "tag" },
      "output": "src/api/ruoyi",

      // 可选。键 = "<METHOD> <path>"；省略时全部走 inherit
      "operationPolicy": {
        "POST /auth/login":         { "auth": "none", "reason": "登录接口无凭据可用" },
        "POST /auth/register":      { "auth": "none" },
        "GET  /auth/code":          { "auth": "none", "reason": "图形验证码" },
        "POST /auth/social/callback": { "auth": "none" },

        "POST /system/user/export":        { "responseType": "blob" },
        "POST /system/user/importTemplate": { "responseType": "blob" },
        "GET  /tool/gen/download/{tableId}": { "responseType": "blob" }
      }
    }
  ]
}
```

字段约束（写进 schema v1 的 `$defs`）：

| 字段 | 类型 | 必填 | 默认 | 约束 |
| --- | --- | --- | --- | --- |
| `auth` | `"inherit" \| "none" \| { provider: string }` | 否 | `"inherit"` | 枚举/对象二选一；`provider` 非空 |
| `responseType` | `"json" \| "blob" \| "void"` | 否 | `"json"` | 枚举 |
| `reason` | `string` | 否 | — | ≤ 120 字符，进报告 |

`additionalProperties: false`——**不允许写未定义字段**。这一条是"防止垃圾桶"的机械保证：将来想加 `retry` 时会立刻失败，逼人回到设计讨论，而不是悄悄生效。

## 10. 验收样例

| ID | 场景 | 期望 |
| --- | --- | --- |
| AC-P01 | `/auth/login` 配 `auth: none` | 生成的请求不带 `Authorization`；该接口 401 **不触发**刷新流程 |
| AC-P02 | policy 键拼错（`POST /auth/logni`） | 生成失败，报错含该键 + 最相近 3 个 path 建议 |
| AC-P03 | 22 个导出接口配 `responseType: blob` | 生成返回类型为 `Blob`；运行时不做 JSON 解析 |
| AC-P04 | spec 声明 bearer，policy 设 `none` | 不报错；报告出 `POLICY-OVERRIDE REVIEW` 行；`apply` 需确认 |
| AC-P05 | 后端删掉 policy 指向的接口 | 生成失败（不是静默忽略），并提示"该 policy 条目已失效，请删除或改为其他 path" |
| AC-P06 | policy 改了但 spec 没变 | `diff` 只出 `POLICY` 行，不出 `OPERATION` 行 |
| AC-P07 | 调用点传 `options.auth` | 覆盖 policy（第 1 层优先） |
| AC-P08 | 同一 operation 既有 alias 又有 policy | 两者独立生效：名字来自 alias，行为来自 policy |
| AC-P09 | policy 写 `{ "retry": 3 }` | schema 校验失败（`additionalProperties: false`），提示"未定义字段" |

## 11. 未定项

| # | 项 | 何时定 |
| --- | --- | --- |
| E4 | Orval `override.mutator` 是否支持"按 operation 返回不同 mutator" | 阶段 B 前实测；决定 §8.2 走 A 还是 B |
| Q-新 | `origins[].auth.mode = 'override'`（部署级强制匿名）是否要 | 阶段 A 冻结运行期契约时 |
| — | `permissions.json`（从 description 提取权限码） | 阶段 E，独立生成物，不进 policy |

## 12. 变更记录

| 版本 | 日期 | 变更 |
| --- | --- | --- |
| v0.1 | 2026-10-24 | 首版。Q2 决策 A 的展开：三条实测证据（313 op 零 security / 22 op 无 content / 137 op 带编号）、schema 冻结成本对比、键与值的设计、七层优先级链、冲突分类、生成期固化原则、9 条验收样例、E4 实测项 |
