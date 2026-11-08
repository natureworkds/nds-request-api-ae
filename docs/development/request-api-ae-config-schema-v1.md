# `nds-api.config.json` schema v1：逐字段说明与两个真实实例

- 文档版本：v0.29。
- 状态：**A1 目标配置契约**（字段已按确认决策维护；当前旧实现不代表已支持，精确实现/本地验收见台账）
- 日期：2026-11-08
- 所属体系：入口是[实施架构方案](./request-api-ae-target-architecture-proposal.md)（架构基线 · 唯一入口）；本文是它 §3.1 配置段的展开
- 关联：[归档的《`operationPolicy` 设计阐述》](../archive/request-api-ae-operation-policy.md)（`operationPolicy` 段的完整论证）、[契约 §9](./request-api-ae-api-surface-contract.md)（配置归属与最小配置）、[spec 管线 §1](./request-api-ae-spec-pipeline.md)（`response.unwrap` 的规范化位置）
- 两个实例的真实来源：**RuoYi-Vue-Plus**（`/v3/api-docs`，313 ops / 271 schemas，2026-10-24 实拉）与 **Swagger Petstore 3**（`https://petstore3.swagger.io/api/v3/openapi.json`，19 ops / 6 schemas，2026-10-24 实拉）

## 文档修订记录

| 版本 | 日期 | 修订内容 |
| --- | --- | --- |
| v0.29 | 2026-11-08 | 嵌套map与协议交叉源码补验；既有配置语法不变，类型相关性与候选128分支预算统一引用管线。 |
| v0.28 | 2026-11-08 | 可选unwrap语法/匹配/原名及规则位置进入实际编译验证；关联源码限制/候选预算，宿主无需重复DTO，完整E21未验收。 |
| v0.27 | 2026-11-06 | 关联方向性变化报告的本机实现；规则/报告不新增宿主配置，source与运行期地址仍独立，技术失败与自主采用边界保持。 |
| v0.26 | 2026-11-06 | 关联Git文本规则的本机实现与工具/最终路径失败边界；不新增根JSON字段，ae-default不绕过LF要求，既有采用/只读生成保持。 |
| v0.25 | 2026-11-05 | 用户采纳 R3-3/C39：浏览器统一阻断、Node 默认拒绝及显式同源逐跳读取；同步错误/宿主/服务端与 RD01–RD28、AC-143–AC-154/E26，持久化协议探针并区分待验收，不开始 SDK 实现或 CI。 |
| v0.24 | 2026-11-04 | 关联 C38 共享工作/认证记录资源归属及收敛算法，根 JSON/生成指纹不新增字段；参数待测，模型不替代实现验收，无 CI。 |
| v0.23 | 2026-11-04 | 同步 C37 运行期容量配置归属，引用独立资源契约；根 JSON schema/命名基线/生成指纹不变，P0 数值待测，无实现或 CI。 |
| v0.3 | 2026-10-25 | 将配置和 `nds-api` 命令的执行范围明确为开发者本地；移除开发机/CI并列表述，不设计 CI 自动检查或门禁。 |
| v0.4 | 2026-10-25 | 明确 `sources[].spec` 首期接受 Swagger 2.0、OpenAPI 3.0.x 和 3.1.x；Swagger 2.0 由 AE 先转换为 OpenAPI 3.0 规范形态。 |
| v0.5 | 2026-10-25 | 将认证刷新引用更新为已确认的 Q3/契约 §0.8；刷新和 operation 重放策略仍属于运行期，不扩展本配置白名单。 |
| v0.6 | 2026-10-25 | 同步 Q4 已决策：操作上下文/helper 或单请求 header 管理幂等键，后端能力映射在运行期；不把 key、生命周期及服务端保证写入构建期配置。 |
| v0.7 | 2026-10-25 | 同步 Q5：默认静态总入口/source 独立入口、显式 lazy 预留由生成产物和宿主 import 决定，不新增未经验证的 lazy 配置字段；首期 lazy 排期待 E10 生产构建比较。 |
| v0.8 | 2026-10-25 | 按 Q6 明确原始响应与解包结果均自动生成准确类型，unwrap 始终可选且不丢原始模型；纠正“配 unwrap 才有类型提示”和 RuoYi 必配说法，完整响应开关在调用处。 |
| v0.9 | 2026-10-25 | 同步 Q7：同一 source 规范/生成定义可由正式实例工厂绑定不同 runtime，地址/认证/资源归运行期，不新增构建期实例注册表或为每个实例复制 source。 |
| v0.10 | 2026-10-25 | 同步 Q8 平台边界：浏览器兼容目标、SSR 客户端 boot 与同页多应用所有权由契约/宿主运行期装配管理，不新增平台切换或微前端 JSON 字段；生成管线/Node CLI 可用不代表服务端 SSR 请求受支持。 |
| v0.11 | 2026-10-25 | Q9 新增根级可选 formatting.engine（auto/oxfmt/prettier/ae-default），补齐默认、工具识别/错误与 schema 片段及 V16/V17；格式规则复用宿主工具，固定 LF/受控语义边界引用契约，manifest 由 AE 自动生成、不作为宿主输入，不改运行时或 operationPolicy 白名单。 |
| v0.12 | 2026-10-25 | 清理 §10.3“与 Q11 同批定”的过期描述，明确建议已固定在 .nds-api/suggested/sourceId，不入 Git、不自动生效，别名文件保留既有名称；本轮不修改配置字段或候选内容格式。 |

## 0. 先看两个极端，再读字段

这份配置要同时服务两种完全相反的后端。先看清它们差在哪，字段设计才有依据。

|                      | **RuoYi**（企业内网 Java）                                    | **Petstore**（公开标准示例）                                                      |
| -------------------- | ------------------------------------------------------- | ------------------------------------------------------------------------- |
| `openapi`            | 3.1.0                                                   | 3.0.4                                                                     |
| operation 数          | 313                                                     | 19                                                                        |
| `securitySchemes`    | **空 `{}`**                                              | 2 个（oauth2 implicit + apiKey/header）                                      |
| root `security`      | `null`                                                  | `null`                                                                    |
| operation `security` | **313 个全部未声明**                                          | 有声明：`petstore_auth` × 7、`api_key` × 1、**OR 组合** × 1、未声明 × 10              |
| 2xx media type       | `*/*` × 289（92%）、无 content × 22、`text/event-stream` × 2 | `json+xml` × 11、仅 json × 3、无 content × 5                                  |
| envelope             | **106/271 是 `{code,msg,data}`**，每个 payload 一个 schema    | **没有 envelope**；`ApiResponse = {code,type,message}` 是真实 payload，**不能被解包** |
| `operationId`        | 137/313 带 `_N`（`add_7`）                                 | 全部干净（`updatePet`/`getPetById`）                                            |
| 根 `tags[]`           | 49 个中文 tag                                              | 3 个（`pet`/`store`/`user`）                                                 |
| `servers[].url`      | `http://127.0.0.1:8080`（只有 host）                        | `/api/v3`（**相对 URL + 挂载前缀**）                                              |

一句话：**RuoYi 是"规范几乎没信息"，Petstore 是"规范信息完整"。schema v1 必须让前者能配、让后者几乎不用配。**

## 1. 三个硬约束（决定了字段能放什么）

| 约束       | 含义                           | 后果                          |
| -------- | ---------------------------- | --------------------------- |
| **构建期**  | 由开发者在宿主工程本地执行                | 不含任何环境地址、token、超时、刷新策略      |
| **宿主手写** | 工具只读不改（`init` 只建模板，其他命令不得改写） | 形状一变就得人改 JSON，没法自动迁移 → 见 §8 |
| **声明式**  | 只描述"要什么"，不描述"怎么做"            | 不写命令、不写脚本、不写 hook           |

U14-2/C30 补充：AE 在 apply 采用时，将影响生成的有效配置及已解析别名等非敏感输入自动保存到 baseline/meta，并记录摘要，供解释后续变化；具体分工见[spec 管线 §2.10](./request-api-ae-spec-pipeline.md)。它是 AE 维护的采用历史，不是第二份宿主配置，不反写本 JSON；运行期 baseURL、凭据、业务策略函数不入快照。generate 不补写历史 meta，缺历史输入必须明确 partial；本条不扩展 schema v1 字段白名单。

所以这份文件里**不会出现** `baseURL`、`token`、`headers`（明文）、`retry`、`timeout`、`refresh`。它们全在运行期 `initNdsRequest` 里（§7 有边界表）。

U14-3/A6 已明确：普通宿主的运行期配置集中 src/nds-request.config.ts/js，由 AE 客户端 boot await 初始化；provider 为类型化对象，命名引用在运行期 auth.providers 解析，认证要求和材料选择分开。operationPolicy.auth=none 关闭 AE 注入/恢复，不是浏览器 Cookie 保证；本 JSON 白名单仍不新增 provider 函数、fallback、凭据、业务策略、mode 或 boot 字段。完整类型与装配唯一见[公共契约 §15](./request-api-ae-api-surface-contract.md)，U14-4 自定义输入已由[独立契约](./request-api-ae-custom-definition-contract.md)明确，C32/E19 待实现/本地验收。

## 2. 骨架与最小可用配置

`sources[].spec` 可指向 Swagger 2.0、OpenAPI 3.0.x 或 OpenAPI 3.1.x 的 JSON/YAML 文档。 U14-4 另接受 ndsApi:1 自定义 JSON，先按独立契约转换 OAS3.1；详见 §3.3。AE 在规范化前将 Swagger 2.0 转换为 OpenAPI 3.0 规范形态；转换无法安全完成时，命令需报出来源位置与原因并停止，不生成部分 API。

```text
nds-api.config.json
├── version                       必填，当前只能是 1
├── formatting                    可选，全项目生成格式策略，默认 { engine: "auto" }
│   └── engine                    "auto" | "oxfmt" | "prettier" | "ae-default"
└── sources[]                     必填，至少一条
    ├── id                        必填，唯一，可安全作目录名
    ├── spec                      必填，规范从哪来
    │   ├── format                可选 "auto" | "openapi" | "nds-api"，默认 auto
    │   ├── type                  "url" | "file"
    │   ├── url / path            与 type 对应
    │   ├── redirects             可选 "deny" | "same-origin"，默认 deny
    │   └── headersEnv            可选，拉取时用的 header → 环境变量名
    ├── origin                    必填，逻辑标签（不是 URL）
    ├── output                    必填，生成到哪个目录
    ├── grouping                  可选，默认 { by: "tag" }
    │   ├── by                    "tag" | "path"
    │   └── aliases               tag/首段 → 分组名
    ├── operationAliases          可选，"METHOD /path" → 函数名
    ├── operationPolicy           可选，"METHOD /path" → { auth, responseType, reason }
    ├── response                  可选
    │   └── unwrap[]              按序匹配的解包规则
    └── include                   可选
        ├── tags                  [] 只纳入这些 tag
        └── operationIds          [] 只纳入这些 operationId
```

**最小可用配置**（Petstore 实测：一个字段都不用加覆盖）：

```json
{
  "version": 1,
  "sources": [
    {
      "id": "petstore",
      "spec": { "type": "url", "url": "https://petstore3.swagger.io/api/v3/openapi.json" },
      "origin": "petstore",
      "output": "src/api/petstore"
    }
  ]
}
```

这 9 行就能生成 `api.petstore.pet.getPetById(...)`。`grouping` 默认 `tag`、`operationPolicy` 默认空、`response.unwrap` 默认空、`include` 默认全要——**默认值必须让"规范写得好的后端"零配置可跑**。

## 3. 逐字段详解

每个字段按六项说明：**类型 / 必填 / 默认 / 作用 / 不配会怎样 / 两个实例怎么配**。

### 3.1 `version`

| 项      | 内容                                                  |
| ------ | --------------------------------------------------- |
| 类型     | `1`（数字字面量，不是字符串）                                    |
| 必填     | 是                                                   |
| 作用     | 选解析器版本。工具读到不认识的版本**必须报错退出**，不能"尽力解析"                |
| 不配会怎样  | 校验失败，提示"缺 `version`，当前只支持 1"                        |
| 为什么是数字 | 字符串容易出现 `"1.0"` / `"v1"` / `"1"` 三种写法，全都不等。数字只有 `1` |

**它是"冻结"这件事的载体**：`version: 1` 表示"这份文件符合 schema v1 的全部规则"。将来加必填字段或改默认语义 → `version: 2`，工具据版本选解析器，两版可并存一段时间。

### 3.2 `sources[].id`

| 项        | 内容                                                                                      |
| -------- | --------------------------------------------------------------------------------------- |
| 类型       | `string`                                                                                |
| 必填       | 是，且**全局唯一**                                                                             |
| 作用       | ① 命名空间第一层：`api.<id>.<group>.<op>`；② 目录名：`<output>` 与 `.nds-api/baseline/<id>/`；③ 报告里的标识 |
| 约束       | 必须能安全作目录名：`^[a-z][a-z0-9-]*$`，不得为 `.`/`..`，不得含 `/`、空格、Windows 保留名（`con`/`nul`/`aux`…）   |
| 不配会怎样    | 校验失败                                                                                    |
| RuoYi    | `"ruoyi"`                                                                               |
| Petstore | `"petstore"`                                                                            |

**为什么强制小写短横线**：它同时是 URL 路径片段、目录名、TS 对象键。允许大写会引出 `api.RuoYi` 与 `api.ruoyi` 两种写法；允许中文会引出跨平台文件名问题。

### 3.3 `sources[].spec`

| 项  | 内容        |
| -- | --------- |
| 类型 | 对象        |
| 必填 | 是         |
| 作用 | 告诉工具去哪拿规范 |

| 子字段          | 类型                      | 必填              | 说明                                    |
| ------------ | ----------------------- | --------------- | ------------------------------------- |
| `type`       | `"url"` \| `"file"`      | 是               | 二选一                                   |
| `url`        | `string`                | `type=url` 时必填  | 远端地址。允许 http/https                    |
| `path`       | `string`                | `type=file` 时必填 | 相对**宿主根目录**的路径                        |
| `headersEnv` | `Record<string,string>` | 否               | header 名 → **环境变量名**。拉取时读环境变量拼 header |
| `redirects` | `"deny"` \| `"same-origin"` | 否 | 默认 deny，仅文档及远端引用下载；完整语法见 §3.3.1 |
| `format` | `"auto"` \| `"openapi"` \| `"nds-api"` | 否 | 默认 auto；区分规范格式，不改变 file/url 的位置含义 |

**U14-4 格式入口（目标已定，当前旧 CLI 未实现）**：auto 按根级 swagger/openapi/ndsApi 三个保留标记识别，恰有一个才继续版本校验；未知、缺失或并存均给可定位错误，不能按扩展名/内容猜。openapi 接受既定 Swagger2/OAS3.0/3.1，nds-api 只接受 ndsApi:1 JSON；显式格式不匹配报 SOURCE_FORMAT_MISMATCH。字段省略与 auto 同义，新增可选字段不改变本尚未发行草案的 version=1；不能据此称旧工具已接受它。未识别格式先于具体版本失败。

```json
{
  "id": "orders",
  "origin": "backend",
  "output": "src/api/orders",
  "spec": {
    "type": "file",
    "path": "api-definitions/orders.nds-api.json",
    "format": "nds-api"
  }
}
```

以上是 sources 中的一项；远端换 type=url/url，headersEnv 仍只供下载文档。自定义定义可由宿主随 Git 维护，精确语法/版本/严格解析/schema/受限语义、OAS3.1 映射与失败样本唯一见[自定义契约](./request-api-ae-custom-definition-contract.md)。schema 的编辑器定位不授权 CLI 读取/执行宿主代码。origin/output/grouping/include/aliases/policy/unwrap 继续在本配置；自定义输入不重复提供这些字段。根配置与定义文件均由宿主管理，AE 不自动改写，generate 仅用已采用基线。

```jsonc
// RuoYi：本地起后端，无鉴权
"spec": { "type": "url", "url": "http://127.0.0.1:8080/v3/api-docs" }

// 若规范在网关后面需要 token
"spec": {
  "type": "url",
  "url": "https://gateway.example.com/v3/api-docs",
  "headersEnv": { "Authorization": "OPENAPI_TOKEN" }   // 读 $OPENAPI_TOKEN
}

// 规范文件已提交在仓库里
"spec": { "type": "file", "path": "openapi/ruoyi.yaml" }
```

**关键设计：`headersEnv` 存的是变量名，不是值。** 配置文件进 Git，token 不进 Git。缺变量时 `pull` 必须失败并点名变量名（不能静默发一个不带 token 的请求，那样只会拿到 401 让人误判）。

`spec` **不含** `baseURL`、不含 `servers` 覆盖——地址是运行期的事。

### 3.3.1 文档重定向字段（R3-3/C39，待实现）

sources[].spec.redirects 是可选字符串枚举 deny / same-origin，省略等于 deny。不接受布尔值、对象、follow、allowlist、null、maxHops 或运行期同名字段；新增可选字段仍沿用未发行的根配置 version=1，不表示旧候选已识别。file/url 来源都可声明，但只作用于本 source 已获授权的远端文档/必要 ref 读取，不改变本地文件权限；file 根不推导远端凭据授权。

```json
{
  "type": "url",
  "url": "https://docs.example.com/v3/api-docs",
  "headersEnv": { "Authorization": "OPENAPI_TOKEN" },
  "redirects": "same-origin"
}
```

same-origin 显式授权读取链在其已授权同源范围内最多跟随 3 跳；起始规范、下载凭据 origin、ref 授权三者不混同。优先配置最终 URL；跨源/HTTPS 升级同样应直接改 source URL 或用宿主代理。此字段不控制运行期请求，不写 generationInputs、基线或生成指纹，不自动更新 JSON。全部检查/凭据/引用/诊断算法唯一见[重定向契约 §4](./request-api-ae-redirect-policy-contract.md)。headersEnv 仅允许 url 来源；file 来源填写时明确配置失败，不推导 ref 的认证范围或静默忽略。连接/路由控制头限制亦按该契约发网前校验；env 缺失仍失败，不匿名降级。

### 3.4 `sources[].origin`

| 项        | 内容                                                                                                           |
| -------- | ------------------------------------------------------------------------------------------------------------ |
| 类型       | `string`                                                                                                     |
| 必填       | 是                                                                                                            |
| 作用       | **逻辑标签**，把 source 绑到一个"逻辑服务"。生成期写进 mutator 常量；运行期由 `initNdsRequest({ origins: [{ tag, baseURL }] })` 解析成真实地址 |
| 约束       | 非空合法标识符；**不是 URL**                                                                                           |
| 不配会怎样    | 校验失败                                                                                                         |
| RuoYi    | `"ruoyi"`                                                                                                    |
| Petstore | `"petstore"`                                                                                                 |

**两个 source 可以共用一个 origin**（同一后端的两份规范，比如主站 + 开放平台）；**一个 source 不能对应多个 origin**（要这样必须拆成两个 source）。

U14-1 已定：规范多个 servers 本身不要求拆 source；宿主网关能够按接口路径承接时仍可共用一个 origin。确需独立运行时路由才由宿主按现有 include 拆分并绑定；检测器只按[公共 API §0.4.2](./request-api-ae-api-surface-contract.md)给证据和建议，不自动选择 server/改配置，不新增 server 映射、诊断确认或代理猜测字段。

**这里最容易配错**：把 `origin` 写成 `http://127.0.0.1:8080`。那样构建产物里就带了环境地址，换环境必须重新生成——正好破坏"同一产物跨环境"这个核心目标。

### 3.5 `sources[].output`

| 项        | 内容                                          |
| -------- | ------------------------------------------- |
| 类型       | `string`                                    |
| 必填       | 是                                           |
| 作用       | 生成目录，相对宿主根目录                                |
| 约束       | 不得为仓库根、不得与其他 source 重复、不得在 `node_modules` 内 |
| 不配会怎样    | 校验失败                                        |
| RuoYi    | `"src/api/ruoyi"`                           |
| Petstore | `"src/api/petstore"`                        |

目录内容（全部工具生成，禁手改）：

```text
src/api/ruoyi/
├── ruoyi.ts        # Orval 生成，函数名 = operationId（扁平）
├── mutator.ts      # per-source mutator：常量 { sourceId, origin }
└── index.ts        # barrel：键映射 + bind 元数据 + $meta
```

`bind.ts`、`factory.ts`、总 `index.ts` 和 `src/api/nds-api.manifest.json` 是**全项目共用一份**，不按 source 重复生成。A4 的完整文件清单、来源字段与所有权唯一见契约 §7.4；manifest 纳入 Git，由 AE 管理，不是第二份宿主手写 source 注册表。

### 3.6 `sources[].grouping`

| 项  | 内容                    |
| -- | --------------------- |
| 类型 | 对象                    |
| 必填 | 否                     |
| 默认 | `{ "by": "tag" }`     |
| 作用 | 决定命名空间第二层 `group` 从哪来 |

| 子字段       | 类型                      | 默认      | 说明                                                                   |
| --------- | ----------------------- | ------- | -------------------------------------------------------------------- |
| `by`      | `"tag"` \| `"path"` \| `"single"` | `"tag"` | `tag` = 用 `operation.tags[0]`；`path` = 用可用 path 段；`single` = 全部放 default；固定跳过词见公共契约 §3.1 |
| `aliases` | `Record<string,string>` | `{}`    | 原始 tag/首段 → 最终分组名。只写"自动落地不好看"的那些                                     |

首次解析按 grouping.by 选择 tag/path/single，再应用既定 aliases/标识符与兜底规则；已有接口还受名字锁定约束。无可用 tag 时取 path 段，最终才 default；精确规则见公共契约 §3/§5，命名变更已按 U15-1/C33 明确，见公共契约 §5 与管线 §2.13，E20 待执行。

```jsonc
// RuoYi：中文 tag 可选配可读别名；未配时按既定规则退回 path，不要求宿主手填全量别名
"grouping": {
  "by": "tag",
  "aliases": {
    "用户信息": "system",
    "角色信息": "system",
    "任务管理 控制层": "job",
    "个人信息 业务处理": "profile",
    "SSE 控制器": "stream"
  }
}

// Petstore：什么都不用写
"grouping": { "by": "tag" }     // → api.petstore.pet.* / .store.* / .user.*
```

**RuoYi 实测的痛点**：49 个中文 tag、19 个含空格或标点、6 个超 20 字符。不配 `aliases` 也能跑（不可用 tag 按 path 兜底），但分组名会很难看——所以 `pull` 会生成一份候选别名供审阅，宿主抄需要的即可。

**不配会怎样**：不会报错，走兜底。但 `pull` 报告会提示"N 个分组名建议补别名"。

### 3.7 `sources[].operationAliases`

| 项  | 内容                                                                  |
| -- | ------------------------------------------------------------------- |
| 类型 | `Record<string,string>`                                             |
| 必填 | 否                                                                   |
| 默认 | `{}`                                                                |
| 键  | **`"<METHOD> <path>"`**（method 大写、与 path 之间一个空格、path 保留 `{id}` 花括号） |
| 值  | 函数名（命名空间第三层）                                                        |
| 作用 | 覆盖自动派生的 operation 名                                                 |

```jsonc
"operationAliases": {
  "POST /system/user": "sysUserAdd",
  "GET /system/user/list": "sysUserList",
  "DELETE /system/user/{userIds}": "sysUserRemove"
}
```

| 项   | RuoYi                         | Petstore                   |
| --- | ----------------------------- | -------------------------- |
| 需要吗 | 可选。派生名（`getByOrderId` 风格）通常够用 | **不需要**，`operationId` 已经干净 |

**不配会怎样**：不报错，用派生名（契约 §3.3：取分组内最长公共前缀，剩余段拼 `method + By + 参数名`）。RuoYi 的 `GET /orders/{orderId}` → `getByOrderId`。

**为什么键不用 operationId**：RuoYi 137/313 带 `_N` 编号且可能平移（E1），用它当键会**静默指错接口**；用 `method + path` 指错就是"匹配不到"，会报错。这与 `operationPolicy` 的键是同一个字符串，宿主只记一种写法。

**"配了就按配置、没配就走默认"——方向对，但中间还有一层。** 完整解析链是三段（契约 §3.3 R4 / §5）：

```text
operation = operationAliases['METHOD /path']   // 1. 宿主显式覆盖
         ?? 基线锁定名                          // 2. 上次 apply 定下来的事实
         ?? 派生名（operationId → path 派生）    // 3. 第一次见这个接口时的默认
```

三段的角色：**别名是"我要改"，锁定是"已经定下来的事实"，派生是"第一次见面时的默认"**。所以实际行为是：

| 场景                                 | 生效的是  | 结果                                                  |
| ---------------------------------- | ----- | --------------------------------------------------- |
| 新接口，没配别名 | 第 3 段 | 首次生成采用推导名；只有 apply 写入 names.json，首次不需要接受改名参数 |
| 已 apply 采用 alias 后删除配置 | 第 2 段 | 新锁定名仍在；如果只 generate 未 apply，则删除后回原锁定名 |
| 明确想改名 | 第 1 段 | 写 alias 后 preview/generate 生效；pull→apply 才锁定，无需重复 accept-renames；该参数只接受非 alias 的推导建议 |
| 后端把 operationId `add_7` 改成 `add_8` | 第 2 段 | 锁定名不变，宿主代码零改动                                       |
| 两个 operation 在最终同一 group 中同名 | — | 生成失败（V14）；先计算完整映射，交换名字合法时不能按中间顺序误判/覆盖 |

U15-1 的 alias 是持续声明，存在即优先，未匹配仍报错；manifest 或上次生成文件不提供额外锁。grouping.aliases 同样遵守采用前后删除边界，grouping.by 改变只影响推导建议，不全局解锁已有 group。规范未变时也可由 pull 保存纯命名配置候选；无代码变化不等于声明已采用。精确命名与参数语义唯一见[公共契约 §5](./request-api-ae-api-surface-contract.md)，命名声明投影与冻结规则见[管线 §2.13](./request-api-ae-spec-pipeline.md)，不新增根 JSON 字段。

**三条硬规则**（都指向同一件事：不许"配了但没生效"）：

1. **它是"覆盖命名"，不是"匹配规则"。** 接口身份恒为 `method + path`；别名只决定命名空间第三层叫什么，**不改变纳入范围**（那是 `include`）、**不改变分组**（那是 `grouping.aliases`）。写成 `"POST /system/user": "system.sysUserAdd"` 这种带点的值是错的——第三层只能是单个标识符。
2. **键匹配不到 operation → 生成失败**，不是忽略（§9 V9）。`DELETE /system/user/{userIds}` 里后端把参数名改成 `{ids}`，键就失效了——报错并列出最相近的 3 个 path，比静默退回派生名安全得多。
3. **值必须过标识符规范化 + 禁用键检查**（V15）。`"then"`、`"default"`、`"constructor"` 这类会破坏 barrel 的键直接报错，不自动加前缀（契约 §4）。

### 3.8 `sources[].operationPolicy`

| 项  | 内容                                                  |
| -- | --------------------------------------------------- |
| 类型 | `Record<string, { auth?, responseType?, reason? }>` |
| 必填 | 否                                                   |
| 默认 | `{}`（认证 inherit；未显式设置 responseType 时沿规范媒体）                        |
| 作用 | 存放**规范里没有、又必须有人拍板**的事实                              |

| 子字段            | 类型                                                | 默认          | 说明                                       |
| -------------- | ------------------------------------------------- | ----------- | ---------------------------------------- |
| `auth`         | `"inherit"` \| `"none"` \| `{ "provider": "name" }` | `"inherit"` | `none` 关闭 AE 凭据注入与恢复；浏览器 Cookie 仍由 credentials/浏览器规则决定             |
| `responseType` | `"json"` \| `"blob"` \| `"void"`                    | 未设置不覆盖 | 显式 json/blob/void 形成有效解析/类型适配视图；原声明保留，blob 按方言/媒体处理 |
| `reason`       | `string`（≤120 字符）                                 | —           | 进报告，半年后回答"为什么这么配"                        |

#### 为什么需要这个字段：两类"规范里没有、但必须有人拍板"的事实

这个字段不是"给配置加个逃生口"，它对应**两个具体的、在真实后端上必然出现**的信息缺口。

**缺口一：认证信息根本不在规范里，而前端改不动后端。**

RuoYi 实测：`root security = null`、`securitySchemes = {}`、**313 个 operation 没有一个声明 security**——但同时 313 个都声明了 401。原因是 Sa-Token 在拦截器里鉴权，而 OpenAPI 注解只描述入参出参，不描述鉴权。于是出现一个矛盾状态：**规范结构完整，认证信息为零。**

如果只能靠 spec 的 `security` 决定"要不要带 token"，这个后端上没有任何接口会带 token，全部 401。三条出路：

| 出路 | 为什么不行 |
| --- | --- |
| 让后端补注解 | 前端改不动后端——而这恰恰是要解决的常态，不是例外 |
| 运行时全局默认带 token | ① 登录/注册/验证码/社交回调这 4–5 个接口没有凭据可用；② **更糟的是登录失败返回 401，会触发刷新流程 → 刷新也失败 → 全端登出**。全局带 token 会制造一个死循环 |
| **在前端配置里逐 operation 声明** | ✅ 这就是 `operationPolicy` |

关键点：这条信息**不属于 spec**（后端不认为有）、**不属于运行期**（它不是地址也不是凭据），只能落在**构建期配置**。这是它必须进 `nds-api.config.json` 的唯一理由。

**缺口二：导出接口的响应在规范里是空的。**

RuoYi 有 **22 个 2xx 无 content**，全是 `/export`、`importTemplate`、`download/{tableId}` 这类直接往 `HttpServletResponse` 写流的方法——springdoc 推不出响应体，干脆不写。于是 Orval 生成的返回类型是 `void`，运行时拿到的却是二进制流，**类型在说谎**。"这是 blob"这个事实 spec 里根本没有，只能由人声明 `responseType: 'blob'`。

**为什么不做成别的形态**（四条被否掉的路）：

| 备选 | 否决理由 |
| --- | --- |
| 写进 spec 的 `x-*` 扩展 | 还是要后端改，等于把问题推回给改不动的那个环节 |
| glob / 正则匹配 path | `/system/user/*` 会同时命中 `/system/user/export` 和 `/system/user/{userId}`，**静默错**比报错难查得多 |
| 用 `operationId` 当键 | RuoYi 137/313（44%）带 `_N` 编号，后端加一个同名方法就可能平移 → 配置指错接口且不报错 |
| 放开任意字段（`retry`/`timeout`/`mock`…） | 会变成"第二套运行时配置"，与 `initNdsRequest` 打架；所以白名单只有三项 + `additionalProperties: false` |

**它也不是过度设计**：Petstore 19 个 operation 里 9 个声明了 security，10 个未声明的恰好都是公开接口；5 个 2xx 无 content 的（`DELETE /pet/{petId}`、`GET /user/logout`、`PUT /user/{username}` 等）本来就没有响应体，`void` 是对的，不需要 blob。所以**一行都不用配**。同一份 schema 在"规范完整"和"规范为零"两端都成立，才说明默认值选对了。

```jsonc
// RuoYi：必须配，因为规范里零认证元数据
"operationPolicy": {
  "POST /auth/login":           { "auth": "none", "reason": "登录接口无凭据可用" },
  "POST /auth/register":        { "auth": "none" },
  "GET /auth/code":             { "auth": "none", "reason": "图形验证码" },
  "POST /auth/social/callback": { "auth": "none" },

  "POST /system/user/export":          { "responseType": "blob" },
  "POST /system/user/importTemplate":  { "responseType": "blob" },
  "GET /tool/gen/download/{tableId}":  { "responseType": "blob" }
}

// Petstore：完全不需要
// 19 个 operation 里 9 个声明了 security，10 个未声明的恰好都是公开接口
// 走"未声明 → 交给 provider"，provider 对未声明就是不带 token，行为已经对
```

| 项   | RuoYi                              | Petstore                         |
| --- | ---------------------------------- | -------------------------------- |
| 需要吗 | **必须**（4–5 个匿名接口 + 22 个 blob 导出）   | **不需要**                          |
| 为什么 | `securitySchemes = {}`、313 op 全未声明 | `security` 声明完整，10 个未声明的恰好就是公开接口 |

#### 怎么让这个字段不用配（后端侧最佳实践）

`responseType` 存在是因为规范丢了信息。信息补回来，前端就能全自动——**这个字段应该退化成"规范与实际不符时的补丁"，而不是"下载接口的常规配置"**。

前端只需要从规范里读到三件事：

| 要知道的事 | OpenAPI 里对应 | 后端怎么写才不丢 |
| --- | --- | --- |
| 有没有响应体 | `responses.204` 存在，或 2xx 的 `content` 为空 | 真没有就 `ResponseEntity<Void>` + 204；有就一定要有 `content` |
| 是什么媒体类型 | `content` 的 key | **显式声明 `produces`**，别让它退化成 `*/*` |
| json 的业务数据在哪 | `content['application/json'].schema` 的结构 | 统一 `R<T>`，且 `data` 恒存在（空也给 `R<Void>`） |

四个场景的正确写法：

**① 真的没有响应体**（删除成功、纯命令型操作）

```java
@DeleteMapping("/{id}")
public ResponseEntity<Void> remove(@PathVariable Long id) {
    service.remove(id);
    return ResponseEntity.noContent().build();   // → 204 无 content，前端自动 void
}
```

**② 文件下载 / 二进制流**——不要 `void` + 手写 `HttpServletResponse`

```java
@GetMapping(value = "/export", produces = MediaType.APPLICATION_OCTET_STREAM_VALUE)
public ResponseEntity<Resource> export(SysUserBo bo) {
    byte[] data = excelService.export(bo);
    return ResponseEntity.ok()
        .contentType(MediaType.parseMediaType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"))
        .body(new ByteArrayResource(data));
}
```

要点：返回类型必须是**能被反射看到的东西**（`Resource` / `byte[]` / `StreamingResponseBody`），不是 `void`；`produces` 必须写。springdoc 据此生成 `content: { <mediaType>: { schema: { type: string, format: binary } } }`，Orval 直接产出 `Blob`，前端零配置。

**③ SSE**

```java
@GetMapping(value = "/resource/message", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
public SseEmitter messages() { ... }
```

`text/event-stream` 出现在 `content` 的 key 上，生成期就能识别成 `.stream()` 变体。

**④ 统一响应体**——`R<T>` 用泛型，且 `data` 恒存在

若后端选择统一 `R<T>`，应在规范中如实声明 data 的 required/optional、可否为 null 和实际类型。AE 默认完整返回，不要求后端为解包改变协议；宿主若主动选择 /data 投影，统一形状才可以共用一条规则，原有可选或 null 语义仍须保留。

**RuoYi 现状是反例**（`SysUserController:85`）：

```java
@PostMapping("/export")
public void export(SysUserBo user, HttpServletResponse response) {      // ① 返回 void
    ExcelBuilder.of(list, SysUserExportVo.class).toResponse(response);  // ② 没写 produces
}                                                                        // ③ 直接写流，schema 拿不到
```

三处信息全丢，改法就是上面 ②。

**那这个字段还要留吗？要，但角色变了：**

| 情形 | 需要配吗 |
| --- | --- |
| 规范声明了 `application/octet-stream` | 不用，自动 Blob |
| 规范声明了 `text/event-stream` | 不用，自动 `.stream()` |
| 规范声明 204 / 无 content，且确实没有响应体 | 不用，自动 `void` |
| 规范说 json，实际返回二进制（后端写错） | **要**，这是补丁 |
| 三方规范改不动，或规范版本落后于实际行为 | **要** |

判断标准一句话：**规范说对了就不配，说错了才配。** 所以 RuoYi 那 22 条不是"设计要求的常态"，而是"这个后端当前状态下的临时补丁"——它应该能随着后端补上 `produces` 逐条删掉，且删掉后行为不变（这正是 `apply` 的 diff 能验证的）。

给后端的检查清单（可直接转发）：

1. 每个 `@GetMapping/@PostMapping` 都写 `produces`（json 接口写 `APPLICATION_JSON_VALUE`）。
2. 下载接口返回 `ResponseEntity<Resource>` / `ResponseEntity<byte[]>`，不要 `void` + `HttpServletResponse`。
3. 无返回体的操作用 `ResponseEntity<Void>` + 204，不要返回 `null` 的 200。
4. 统一响应体用泛型 `R<T>`，`data` 字段恒存在。
5. SSE 用 `produces = TEXT_EVENT_STREAM_VALUE` + `SseEmitter` / `Flux`。


**`additionalProperties: false`**：写未定义字段（如 `retry`）直接校验失败。这是防止它变成垃圾桶的机械保证——将来想加字段时会被迫回到设计讨论。

完整论证见[归档的《`operationPolicy` 设计阐述》](../archive/request-api-ae-operation-policy.md) §5–§7；优先级链与生成期固化已并入[契约 §0.4](./request-api-ae-api-surface-contract.md)。

**Q6 对默认值的约束**：未填写 responseType，含只配置 auth 的 operationPolicy，都不强行按 JSON 覆盖已有 text/binary/empty 声明。显式覆盖进入有效媒体/解析视图并报告 POLICY-OVERRIDE，原始规范与原模型事实仍保留；OAS3.0 binary 与 OAS3.1 原始二进制表达分开，不能无条件向所有方言写 format:binary。运行时 body 是有效解码后、解包前的数据，类型须与实际一致。

### 3.9 `sources[].response`（可选高级功能；U15-2/C34）

**首次接入不需要这一段。** AE 根据接口规范直接生成完整响应体及准确字段提示；响应体中的 code/msg/data/rows/total 都是服务端业务字段，不与 HTTP status 混淆。无论返回对象、分页、数组还是标量，完整返回是默认路径；有定义但不能生成的类型须明确诊断，不能要求宿主重复描述 DTO。

| 项 | 内容 |
| --- | --- |
| 类型 / 必填 | 对象 / 否；只允许 `unwrap` |
| 默认 | 省略 response、`{}` 或 `{ "unwrap": [] }` 等价：不解包，TData=TBody |
| 用途 | 仅当宿主主动希望把某个子值/组合字段作为默认返回值时，表达投影意图；不负责生成原始类型、HTTP 状态或业务成功判定 |
| 机器附件 | [response 子对象 schema v1.0](./request-api-ae-response.schema.json)、[固定正反/集成样本](./request-api-ae-response.examples.json)；均为设计资料，非已发布产品能力 |

接口规范声明 `{code:number,msg:string,data:User}` 时，不配本节即可自动得到 `body.code`、`body.msg`、`body.data.name` 提示。只有想改为 `user.name` 才选择下面的规则。HTTP 元信息由调用处 `withResponse:true` 提供，与是否解包无关；原始响应体始终保留，唯一公共语义见[契约 §0.10](./request-api-ae-api-surface-contract.md)。

#### 3.9.1 精确字段与顺序

```json
{
  "unwrap": [
    { "when": { "hasProperties": ["code", "msg", "data"] }, "path": "/data" },
    { "when": { "hasProperties": ["rows", "total"] }, "map": { "rows": "/rows", "total": "/total" } }
  ]
}
```

这是两种**可选投影**，不是 RuoYi 或分页响应接入的必填项；不选择时各字段原样返回。

| 字段 | 精确规则 |
| --- | --- |
| unwrap | 有序数组，允许空；先校验全部规则的语法，再对每个适用响应视图按顺序取第一条确定匹配的规则，不自动排序 |
| when | 必填非空对象；只允许 hasProperties/schemaNamePattern/always |
| hasProperties | 非空、无重复的字符串数组；成员是顶层属性的字面名称（允许 JSON 合法的空名称），不是路径；所有名称必须在有效响应 schema 中有明确声明，不要求均在 required 中 |
| schemaNamePattern | 非空、大小写敏感的有限 glob，匹配原始命名 schema 的完整名称；与 hasProperties 同时出现时是 AND |
| always | 只允许 true；不能和其他条件共存，且该规则必须是数组最后一项；`path:""` 可作显式原样兜底 |
| path / map | 必须且只能选择一个；path 为 JSON Pointer 字符串；map 为非空对象，每个键是输出属性的字面名称、值是 Pointer；不允许表达式/函数/脚本 |

response、rule、when 均拒绝未知字段；map 的输出名称是数据字段而非 API 标识符，不套命名别名的禁用字规则。严格 JSON 解析拒绝重复键；不先 JSON.parse 取后值。结构 schema 校验不能代替顺序、匹配、指针可达性和重复键等语义校验。

#### 3.9.2 有限 glob 与 schema 名字

- `*` 匹配零个或多个字符，`?` 匹配一个 Unicode 码点；匹配整个名称，不做子串匹配、不忽略大小写、不做 Unicode 归一化。
- 只支持 `\*`、`\?`、`\\` 三种转义；JSON 字符串中反斜杠须再转义。悬空反斜杠/其他转义报 UNWRAP_RULE_INVALID。其余字符按字面匹配，不解释正则、目录 glob、花括号或 extglob。
- `R*` 匹配 RUser/RPageResult，不匹配 ApiRUser；`^R.*$` 不具有正则含义。AE 使用受控匹配器，不继承第三方 glob 默认配置。
- 名称取该响应 schema **根节点直接 $ref 指向的明确命名项**：Swagger2 的 definitions、OAS3 的 components.schemas、自定义定义的 schemas；外部引用指向上述命名项同样保留来源。结构解引用可继续沿别名链，匹配名称仍取第一层直接命名项。
- inline schema、根组合下的子 $ref、仅指向外部文件根的 $ref 均不猜名字；不以 title/文件名/operationId、Orval 类型名或 AE alias 代替。此时名字条件为 false，可选择结构匹配；Swagger 转换/自定义输入适配必须保存原名来源。

#### 3.9.3 Pointer 语法与取值范围

使用 [RFC 6901 字符串形式](https://www.rfc-editor.org/rfc/rfc6901.html#section-3)：空串 `""` 表示整个 body，其他值以 `/` 开头，token 中只将 `~1` 解为 `/`、`~0` 解为 `~`（按此前后顺序，一次解码）。`/a~1b` 指属性 a/b，`/m~0n` 指 m~n，`/` 指空属性名；不进行 URI 百分号解码。

不接受 URI fragment `#/data`、JSONPath、点路径简写或非法 `~` 转义。`/data.name` 合法但表示字面属性 data.name，不表示嵌套；嵌套写 `/data/name`。

当前源码的嵌套map/协议范围见[补验记录](../verification/rebuild-nested-projection-20261108.md)；没有新增宿主配置或逐接口类型定义。首期仅支持逐层访问**对象属性**及直接返回整个数组；`/data` 得到 User[] 可以，穿过数组取 `/data/0` 报 UNWRAP_UNSUPPORTED，数字对象键仍按对象属性处理。选中路径的静态可达性、optional/nullable/map/组合类型及运行时失败规则唯一见[管线 §1.3.1](./request-api-ae-spec-pipeline.md)，不扩大为全部 RFC 求值功能或完整 schema 校验器。

#### 3.9.4 默认、诊断和配置归属

没有规则/规则未命中均保留完整类型和完整响应体；未命中不是类型错误，也不要求宿主为了提示字段补规则。只有已配置规则的匹配覆盖、遮蔽或无使用处作为可选优化信息报告；AE 不根据 data/code 等字段自动解包，不把建议自动写入根配置。

规则数组、有限 glob、Pointer 的通用语法必须全量校验；仅对**实际选中**的规则检查各响应视图上的路径和投影类型。不因未使用规则中的合法路径暂不适用而失败。错误定位 source、规则索引、配置 Pointer；适用时再附 METHOD/path、响应状态/media 和原规范 Pointer。编译错误及运行时投影错误详见管线，不将技术错误降级为可忽略 REVIEW。

宿主修改本段属于生成配置变化，按 Q9 的预演/显式生成及现有候选状态处理；generate/preview 只读 adopted，不写基线，也不把 unwrap 纳入 C33 的纯命名候选等同性。`responsePolicies` 仍属于宿主运行期，AE 默认不猜业务成功码；开启/关闭该策略不改变原始模型或投影类型，不向本 JSON 增加 business/provider 函数或运行时代码字段。

精确语法在本文维护，编译/类型/运行时执行规则在管线维护，宿主操作见[指南](./host-usage-guide.md)。C34/AC-91–AC-100/E21已有[源码/真实生成与协议局部验证](../verification/rebuild-projection-20261108.md)，仍在开发中；附件结构检查不替代真实新包/templ/平台验收。

### 3.10 `sources[].include`

| 项  | 内容                     |
| -- | ---------------------- |
| 类型 | 对象                     |
| 必填 | 否                      |
| 默认 | 全要                     |
| 作用 | 只纳入部分 operation（缩小生成面） |

| 子字段            | 类型         | 说明                                         |
| -------------- | ---------- | ------------------------------------------ |
| `tags`         | `string[]` | 只纳入这些 tag 下的 operation（用**原始 tag 名**，不是别名） |
| `operationIds` | `string[]` | 只纳入这些 operationId                          |

```jsonc
// RuoYi：只要系统管理 + 认证，不要 demo/工作流/监控
"include": { "tags": ["用户信息", "角色信息", "认证控制器，提供登录、注册、社交绑定和退出能力。"] }
```

| 项   | RuoYi                    | Petstore     |
| --- | ------------------------ | ------------ |
| 需要吗 | 建议配（313 个里有大量 demo/测试接口） | 不需要（19 个都想要） |

**两个都配时是"与"还是"或"？** 定 **交集（AND）**：先按 tag 过滤，再按 operationId 过滤。理由是"缩小范围"的直觉应该是叠加，而不是扩大。

**过滤发生在哪一步**：用 Orval 的 `filters`，**不删 spec 里的 operation**（删了会让"这个接口不存在"和"这个接口被过滤"无法区分，也会破坏 path 身份）。

### 3.11 根级 `formatting`（Q9 已定，待实现）

| 项 | 定义 |
| --- | --- |
| 类型/必填 | 根对象上的可选 object；只允许 engine，additionalProperties: false；不放在 sources 或 operationPolicy 内 |
| engine | 可选 string，枚举 auto / oxfmt / prettier / ae-default；省略 formatting 或 engine 均等于 auto |
| 作用 | 同一宿主共享的生成格式工具选择；实际风格复用所选工具的项目配置，不在本 JSON 再复制引号/缩进/行宽等规则 |
| 默认 auto | 识别唯一宿主声明的 Oxfmt/Prettier 并使用本地安装版本；完全无宿主格式体系才使用 AE 固定 Oxfmt；多体系或无法识别时要求明确选择 |
| 显式 oxfmt / prettier | 指定宿主本地对应工具；声明工具未安装/配置无效/插件未支持时失败，不自动换兜底；明确选择后项目中其他格式器不参与此次生成 |
| ae-default | 明确选择 AE 固定 profile；不宣称匹配宿主自定义风格，有冲突时诊断而不修改宿主规则 |
| 失败范围 | 生成、apply 和代码预演阶段失败不提交；不因格式环境不可用阻断纯规范 check/pull/diff |

识别依据限定宿主项目直接声明的工具依赖、标准格式配置及可识别的显式工具声明；不把传递依赖、用户全局安装或个人目录配置当作宿主选择，不执行 fmt 脚本来猜行为。多包/monorepo 在选定宿主根下解析；同时存在多套候选或只有不受支持工具声明时，auto 要求一次明确选择，不能当作“无规范”兜底。

最小配置仍可不写本字段。若宿主同时安装两种格式器，用根级选择消歧：

```json
{ "formatting": { "engine": "prettier" } }
```

上面仅是合并到已有 nds-api.config.json 的字段片段，不替代必填的 version/sources。根 properties 的对应 JSON Schema 片段为：

```json
{
  "formatting": {
    "type": "object",
    "additionalProperties": false,
    "properties": {
      "engine": {
        "type": "string",
        "enum": ["auto", "oxfmt", "prettier", "ae-default"],
        "default": "auto"
      }
    }
  }
}
```

Git文本属性由宿主.gitattributes配置，不增加nds-api.config.json字段。代码预演/apply/generate需要可运行Git及相应受管路径的可持久化LF规则；ae-default也要满足。只读查询还核对当前工作树的有效规则，冲突给相对路径建议，不替宿主修改属性、索引或全局Git；完整算法和边界见[公共§7.3.2](./request-api-ae-api-surface-contract.md)，[本机验证](../verification/rebuild-git-text-20261106.md)不计新包/平台已验收。

默认值由 AE 配置解析器落实，不假定 JSON Schema 校验器会替调用方写入默认值。首期固定兜底版本/profile、按最终路径解析的规则、LF/稳定文件头及插件语义边界统一见[公共 API 契约 §7.3](./request-api-ae-api-surface-contract.md)。宿主要求 CRLF 或副作用 import 排序等冲突时，应给路径级调整建议，不静默改根格式配置/EditorConfig/.gitattributes，也不执行任意业务 hook。

本轮补齐的是尚未发行的新架构 schema v1 草案的可选生成策略，不改已有 sources/operationPolicy/运行期字段语义；不能据此宣称旧候选已经接受 formatting。未来新增必填项或改变 engine 默认选择语义仍按 §8 升版；单纯工具发布版本变化按 profile 报告并显式重新生成，不能隐式换工具。目标实现与本地 E14 尚待执行。

## 4. 完整实例：RuoYi（覆盖项最多）

```jsonc
{
  "version": 1,
  "sources": [
    {
      "id": "ruoyi",
      "spec": { "type": "url", "url": "http://127.0.0.1:8080/v3/api-docs" },
      "origin": "ruoyi",
      "output": "src/api/ruoyi",

      "grouping": {
        "by": "tag",
        "aliases": {
          "用户信息": "system",
          "角色信息": "system",
          "菜单信息": "system",
          "部门信息": "system",
          "岗位信息": "system",
          "字典类型": "system",
          "字典数据": "system",
          "参数配置": "system",
          "通知公告": "system",
          "认证控制器，提供登录、注册、社交绑定和退出能力。": "auth",
          "SSE 控制器": "stream"
        }
      },

      "operationAliases": {
        "POST /system/user": "sysUserAdd",
        "GET /system/user/list": "sysUserList",
        "DELETE /system/user/{userIds}": "sysUserRemove"
      },

      "operationPolicy": {
        "POST /auth/login":           { "auth": "none", "reason": "登录接口无凭据可用" },
        "POST /auth/register":        { "auth": "none" },
        "GET /auth/code":             { "auth": "none", "reason": "图形验证码" },
        "POST /auth/social/callback": { "auth": "none" },

        "POST /system/user/export":         { "responseType": "blob" },
        "POST /system/user/importTemplate": { "responseType": "blob" },
        "POST /system/role/export":         { "responseType": "blob" },
        "GET /tool/gen/download/{tableId}": { "responseType": "blob" }
      }
    }
  ]
}
```

本例不配置 response/unwrap，生成调用直接返回规范声明的完整响应体；准确类型不依赖投影：

```ts
import { api } from 'src/api';

await api.ruoyi.system.sysUserList({ pageNum: 1, pageSize: 20 }); // → 规范声明的完整分页响应
await api.ruoyi.system.sysUserAdd({ userName: 'demo' });           // → 规范声明的完整响应体
await api.ruoyi.auth.login({ username, password });                // 不带 token
await api.ruoyi.system.sysUserExport({});                          // → Blob
```

## 5. 完整实例：Petstore（几乎零覆盖）

```jsonc
{
  "version": 1,
  "sources": [
    {
      "id": "petstore",
      "spec": { "type": "url", "url": "https://petstore3.swagger.io/api/v3/openapi.json" },
      "origin": "petstore",
      "output": "src/api/petstore"
    }
  ]
}
```

生成的调用：

```ts
await api.petstore.pet.getPetById(1);                 // → Pet
await api.petstore.store.getInventory();              // → Record<string, number>
await api.petstore.user.loginUser({ username, password }); // → string
await api.petstore.pet.deletePet(1);                  // → void（2xx 无 content）
```

## 6. 同一字段在两个后端上的差异（这张表是重点）

| 字段                             | RuoYi             | Petstore | 差异根因                   |
| ------------------------------ | ----------------- | -------- | ---------------------- |
| `grouping.aliases`             | **需要**（中文 tag）    | 不需要      | 后端语言                   |
| `operationAliases`             | 可选                | 不需要      | operationId 质量         |
| `operationPolicy.auth`         | **必须**（4–5 条）     | 不需要      | `securitySchemes` 是否为空 |
| `operationPolicy.responseType` | **必须**（22 条 blob） | 不需要      | 2xx 是否声明 content       |
| `response.unwrap`              | 默认不配 | 默认不配 | 只有主动改变默认返回形状才选择 §3.9 的高级投影；完整字段提示自动生成 |
| `include`                      | 建议（313 → 子集）      | 不需要      | 接口数量                   |
| `spec.headersEnv`              | 内网可能需要            | 不需要      | 规范是否公开                 |

结论：**schema v1 的设计目标不是"配得少"，而是"该配的能配、不该配的一行都不用写"。** Petstore 那 9 行证明了默认值选对了；RuoYi 那一大坨证明了覆盖项不可省。

## 7. 构建期 vs 运行期：这张表防止你把配置写错地方

| 你想配的东西              | 写在哪                                                          | 为什么             |
| ------------------- | ------------------------------------------------------------ | --------------- |
| 规范地址、拉取 header      | **`spec`**（构建期）                                              | 只在开发者本地命令中使用       |
| 分组规则、别名             | **`grouping`**（构建期）                                          | 影响生成的代码结构       |
| 某个接口匿名 / 换 provider | **`operationPolicy.auth`**（构建期）                              | 生成期固化，运行时零查表    |
| 某个接口返回 blob         | **`operationPolicy.responseType`**（构建期）                      | 决定生成的类型         |
| 生成到哪个目录             | **`output`**（构建期）                                            | —               |
| **业务响应判定** | ❌ 不进构建期配置 → 运行期 responsePolicies / 单次 responsePolicy（Q13，契约 §0.13） | 默认关闭；分类不改类型，unwrap 独立且可选 |
| **真实服务地址**          | ❌ 构建期不许写 → `initNdsRequest({ origins: [{ tag, baseURL }] })` | 部署属性，随环境变       |
| **token 从哪来**       | ❌ 构建期不许写 → `initNdsRequest({ auth: { provider } })`          | 凭据不进配置文件、不进 Git |
| **认证失败怎么刷新/重放** | ❌ 构建期不许写 → 运行期可选受控恢复（Q3 已定，契约 §0.8；精确类型见契约 §15/auth 声明） | 会话与调用策略 |
| **超时 / 重试次数**       | ❌ 构建期不许写 → 运行期实例配置或单请求 `options`                             | 运行策略            |
| **幂等键与操作上下文** | ❌ 不进构建期配置 → 运行期可选 helper 或单请求 `options.headers`（Q4 已定，契约 §0.9）；默认不注入 | key 生命周期由业务决定，服务端支持须验证 |
| **静态 / source / lazy 加载入口** | 生成入口 + 宿主 import 选择（Q5 已定，契约 §7.2）；本版不增加 `lazy`/`Proxy` 配置项，lazy 首期排期待 E10 | 不改变 source 的规范与生成基线，不在线生成 API |
| **独立实例与生成门面绑定** | 运行期 createGeneratedApi(instance)（Q7 已定，契约 §0.11）；同一份 source→origin 定义由各实例解析自己的 baseURL/认证 | 不因实例增加而复制规范/DTO，也不把 token/实例对象写入本 JSON |
| **浏览器、SSR 客户端与同页多应用** | 按 Q8/契约 §0.12 的固定平台目标验收；客户端 boot、借用/专属实例与卸载在宿主装配处配置 | 不新增 ssr/platform/microFrontend 等字段；本 JSON 的 source URL 不决定运行环境，CLI 在 Node 执行不代表支持服务端 SSR 请求 |
| **生成格式器选择** | 本 JSON 根级可选 formatting.engine（Q9），由对应项目格式器解析风格 | 不进入运行时，格式内容不复制进 AE JSON；产物/manifest 字段由工具管理 |

**规范挂载路径不等于宿主必须填写的前缀。** 生成来源、server 声明及运行时地址独立；以下只是直连与代理承接同一规范路径的两个示例：

| 接入方式 | 宿主 baseURL | 原始 operation.path | 浏览器请求 / 上游映射 |
| --- | --- | --- | --- |
| 直连规范目标 | https://api.example.test/api/v3 | /orders | https://api.example.test/api/v3/orders |
| 宿主代理 | /orders-api | /orders | /orders-api/orders；由代理映射到上述上游路径 |

第二行需要宿主部署配置真实实现，AE 不自动建立代理。报告应提示“规范声明 /api/v3；直连请检查 baseURL，走代理请核对转发映射”，不能说 baseURL 必须包含它。重复段只展示字面结果待核实，不按字段名/关键词删除前缀。[公共 API §0.4.1/§0.4.2](./request-api-ae-api-surface-contract.md)是唯一规则来源；本 JSON 不增加服务器到环境地址的映射或运行时配置。

C37/C38 的 resources（含 sharedWork/auth）、origin.queue/origin.streams 和流句柄 limits 全部属于运行期；不增加根 JSON 字段、不写入规范/命名基线或生成指纹。单一算法及字段位置见[资源限制契约 §2](./request-api-ae-resource-limits-contract.md)，精确类型见 core/streams/errors 声明；起始数值未压测，E24 待验。

## 7.1 已确认 CLI 边界（U15-3/C35）

原 A/U14/U15 的已列细节均已形成目标。init 只建缺失模板，pull 读取规范并出真实建议；六命令统一 --source、默认集合/状态/退出码/单 source JSON 唯一见[公共契约 §15.9](./request-api-ae-api-surface-contract.md)，批次准备/共享输出及恢复唯一见[管线 §2.14](./request-api-ae-spec-pipeline.md)。它们不是本 JSON 的新字段，不新增 source 默认选择、runtime 函数或基线写入开关。C35/AC-101–AC-112/E22 待新 CLI/templ 本地验收，设计成文不代表已可用。

## 8. 版本演进规则

| 变更                                 | 是否升版本                   | 判据               |
| ---------------------------------- | ----------------------- | ---------------- |
| 新增**可选**字段，默认值 = 不改变现有行为           | **不升**（仍是 `version: 1`） | 老配置在新工具上跑，行为完全不变 |
| 新增**必填**字段                         | **升 v2**                | 老配置跑不了           |
| 改已有字段的**默认语义**                     | **升 v2**                | 老配置行为变了          |
| 删字段                                | **升 v2**                | 老配置报错            |
| 改键格式（如 `METHOD path` 的写法）          | **升 v2**                | 所有键失效            |
| 只加枚举值（如 `responseType` 加 `"text"`） | **不升**，但工具要对未知值报错       | 老配置不受影响          |

一句话：**"老配置在新工具上跑，行为是否完全不变"**——不变不升，变则升。

这也是 Q2 的教训：`operationPolicy` 现在写进去只花 40 行定义 + 8 条测试；冻结后再加，代价是配置迁移 + 双版本 + 文档分叉。

## 9. 校验清单：工具必须拒绝什么

| #   | 必须拒绝                                                                                | 报错要点                                                                      |
| --- | ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| V1  | 缺 `version` 或版本不认识                                                                  | "当前只支持 1"                                                                 |
| V2  | `sources` 为空                                                                        | —                                                                         |
| V3  | `id` 重复 / 不合 `^[a-z][a-z0-9-]*$` / 是 Windows 保留名                                    | 指出哪个 id                                                                   |
| V4  | `origin` 为空或看起来像 URL（含 `://`）                                                       | "origin 是逻辑标签，不是地址；地址请在运行期 baseURL 配"                                     |
| V5  | `output` 重复、为仓库根、在 `node_modules` 内                                                 | 指出冲突的两个 source                                                            |
| V6  | `spec.type=url` 但缺 `url`；`type=file` 但缺 `path`                                      | —                                                                         |
| V7  | `headersEnv` 的值不像环境变量名（含小写/空格/`=`）                                                  | "这里要填环境变量名，不是 token 值"                                                    |
| V8  | `operationAliases` / `operationPolicy` 的键格式非法                                       | "键必须是 `<METHOD> <path>`，如 `POST /system/user`"                            |
| V9  | **键在候选 spec 里匹配不到 operation**                                                       | 列出该键 + 最相近 3 个 path                                                       |
| V10 | `operationPolicy` 出现未定义字段                                                           | "未定义字段 `retry`；v1 允许：auth / responseType / reason"                        |
| V11 | `grouping.aliases` 两个不同 tag 映射到同一 group                                             | 列出这两个 tag（这会让两个 tag 的接口混进一个分组，通常是笔误）                                      |
| V12 | `include.tags` 里有 spec 中不存在的 tag                                                    | 提示"该 tag 不存在，可能已被后端改名"                                                    |
| V13 | JSON 里同一键重复出现                                                                       | 严格解析器报错，不取后者                                                              |
| V14 | `operationAliases` 两个不同键在最终同组映射到**同一个函数名**                                               | 指出两个键 + 冲突名；否则 barrel 后者覆盖前者，**静默丢一个接口**（V11 只管 `grouping.aliases`，管不到这里） |
| V15 | `operationAliases` 的**值**命中禁用键（`then`/`default`/`constructor`/`__proto__` 等）或不合法标识符 | 报错并提示换名，不自动加前缀（契约 §4）                                                     |
| V16 | formatting 不是 object、含未知字段，或 engine 类型/枚举非法 | 定位根级字段；只允许 auto/oxfmt/prettier/ae-default，不接受 script/hook 或重复定义风格选项 |
| V17 | auto 无法唯一识别、指定宿主工具缺失、配置/插件不支持，或最终路径规则与 LF/受控语义边界冲突 | 生成预览前后给出选择依据、目标路径及原因；不换引擎掩盖错误，不提交部分输出；纯规范命令仍可运行 |
| V18 | spec.format 非 auto/openapi/nds-api 或显式格式与保留版本标记不符/标记并存 | 定位来源字段或原文；SOURCE_FORMAT_MISMATCH，不尝试其他来源或静默转换 |
| V19 | 自定义定义结构/语义不符合 v1 或转换失败 | 精确 schema/原文诊断见自定义契约；保留已有候选/基线和正式代码，不部分生成 |
| V20 | response/unwrap 结构、glob/Pointer 语法或 always 顺序非法 | 精确子 schema 与语义见 §3.9；UNWRAP_RULE_INVALID，不部分写入 |
| V21 | 选中规则路径未声明、匹配不确定或投影无法安全表达 | 按管线 §1.3.1 定位 operation/status/media/规则及原文，不输出假类型或退回任意解包 |

| V22 | spec.redirects 非 deny/same-origin，或增加未登记的 redirect/fetch/Ky 绕过项 | 按 §3.3.1 定位配置，发网前失败，不静默退回 follow；RD23 |
| V23 | file 来源填写 headersEnv，或 headersEnv 含重定向契约列出的连接/路由控制头（不分大小写） | 指明 header 名与位置，不输出值，不发网络请求；RD23 |

**V9 是最重要的一条**：配置静默失效（配了但没生效）比配置报错危害大得多。V14 是它的同族——**配置生效了但被另一条静默吃掉**，同样难查。

## 10. 首次接入：怎么知道该配什么

313 个接口不可能逐个读。所以"该配什么"必须由工具扫描后给出，而不是让人自己发现。

**只有 pull 读取选定规范并生产真实体检/建议；init 不扫描，check 不发布建议。** 建议按关注级别排序，但不新增采用门禁。认证缺声明/路径命名只是人工核对线索，不能证明接口匿名；Q3 默认关闭、未知 401 不自动刷新，不再把“未配一定导致登录死循环”写成事实。原始响应准确类型默认生成，unwrap 始终可选。

### 10.1 扫描规则：什么信号触发什么建议

| 级别 | 触发信号 | 建议 | 不配的后果 |
| --- | --- | --- | --- |
| **BLOCKER** | 全库 `security` 声明率为 0，且存在声明 401 的 operation | 核对真实认证要求，必要时按稳定 operation 配置覆盖 | 缺认证语义，不能据声明缺失推断匿名/刷新或必然失败 |
| **BLOCKER** | 路径匹配 `/(login\|signin\|register\|captcha\|code\|callback\|oauth)/i` 且未声明 `security` | 人工确认匿名后才选择 `auth: 'none'` | 路径仅为线索，不自动改认证 |
| **REQUIRED** | 2xx 无 `content`，且路径匹配 `/(export\|download\|template\|excel\|file\|zip)/i` | `responseType: 'blob'` | 生成 `void`，导出功能拿不到数据 |
| **INFO** | ≥50% 的 2xx schema 形如 `{code, msg, data}` | 可选 `response.unwrap` 规则（见 §3.9） | 不配仍有准确 envelope 类型；提示宿主是否选择默认 data 投影，不强制采用 |
| **INFO** | 2xx 无 `content` 且 method 是 `DELETE` 或无上述路径特征 | 保持默认 `void`，**不用配** | — |
| **INFO** | 2xx 媒体类型是 `*/*` | 已按 `application/json` 归一 | — |
| **INFO** | 存在 `text/event-stream` | 会生成 `.stream()` 变体 | — |
| **INFO** | tag 非 ASCII 且无别名 | 分组退化为 path 首段（见 §3.6） | 分组名不理想，但可用 |

### 10.2 报告长什么样（仅 pull 真实分析后输出）

```text
配置体检（ruoyi · 313 operations）

[BLOCKER 提醒] 4 个疑似匿名接口缺少声明 —— 请按真实服务契约确认，非采用门禁
  POST /auth/login            auth: none
  POST /auth/register         auth: none
  GET  /auth/code             auth: none
  POST /auth/social/callback  auth: none

[REQUIRED] 22 个接口无响应声明 —— 默认生成 void，导出不可用
  POST /system/user/export              responseType: blob
  POST /system/user/importTemplate      responseType: blob
  ...（完整 22 条见 suggested 文件）

[INFO] 可选响应投影 —— 当前保留完整 envelope 及字段提示
  106/271 个 2xx schema 形如 {code,msg,data}；1 个混形 {total,rows,code,msg}
  → 如希望默认拿 data/分页数据，可选两条 unwrap 规则（片段见下）；原始 body 类型仍保留

[INFO] 289/313 个 2xx 媒体类型为 */*，已按 application/json 处理
[INFO] 2 个 SSE operation，将生成 .stream() 变体
[INFO] 49 个中文 tag 无别名，分组已退化为 path 首段

可直接粘贴的片段已写入：.nds-api/suggested/ruoyi/operation-policy.suggested.json
```

### 10.3 suggested 文件：只采纳所需配置片段

```jsonc
// .nds-api/suggested/ruoyi/operation-policy.suggested.json
{
  "specSha256": "…",              // 本次实际分析规范；首次也可对应 candidate，不要求已有基线
  "blockers": ["POST /auth/login", "POST /auth/register", "GET /auth/code", "POST /auth/social/callback"],
  "operationPolicy": {            // ← 直接复制进 sources[].operationPolicy
    "POST /auth/login":           { "auth": "none", "reason": "路径匹配 /auth/login" },
    "POST /auth/register":        { "auth": "none" },
    "GET  /auth/code":            { "auth": "none" },
    "POST /auth/social/callback": { "auth": "none" },
    "POST /system/user/export":   { "responseType": "blob" }
  },
  "response": {                   // ← 直接复制进 sources[].response
    "unwrap": [
      { "when": { "hasProperties": ["code", "msg", "data"] }, "path": "/data" },
      { "when": { "hasProperties": ["code", "msg", "rows", "total"] },
        "map": { "rows": "/rows", "total": "/total" } }
    ]
  }
}
```

**三条规则**：

1. **需要的字段片段与配置一致**，例如 operationPolicy/response，可按需复制进对应 source；整个建议文件含摘要和说明，不直接当根配置。别名文件仍为 nds-api.aliases.suggested.json；工具不把建议自动勾选为生效配置。
2. **specSha256 标识本次实际分析的完整规范**，不能写脱敏展示 hash。首次 pull 对应候选，采用后可与对应基线核对；将建议用于哪个候选/已采用版本，就与该版本核对，而不是一律要求等于旧 baseline。目标规范不同即提示过期、重新 pull，不把首次无基线判成建议不可用。当前配置/工具分析上下文影响建议时也须据既有输入摘要核对，不仅凭 spec 相同就声称完全适用。
3. **不自动合并**。只有 pull 成功暂存/发布本批建议；选中任一来源/分析失败不替换旧建议/候选，整批保护见管线 §2.14。noop 可以按相同规范重建建议而不制造候选；discard 不清建议，但它不因此自动生效。生效配置只由宿主维护，采纳后仍遵守候选输入过期/重新 pull、或 synced 下预演生成的既有边界。

**落盘位置已定**：所有上述建议在宿主根目录 `.nds-api/suggested/<sourceId>/`，别名文件为 `nds-api.aliases.suggested.json`，不是根目录里的生效配置。suggested/ 不入 Git、可重建、不自动生效，宿主只采纳需要的字段；Q11 是既有约定的台账收敛，不再待确认。唯一细则见[公共 API 契约 §9.3](./request-api-ae-api-surface-contract.md)。

### 10.4 一处必须承认的边界：`auth` 无法从规范推导

规范可以帮助发现响应解析缺口或形成可选投影建议，但不能代替宿主决定是否解包；默认完整类型不需要建议。**"哪个接口该匿名"也不能从缺失的声明推出来**——此处 RuoYi 历史快照没有 security 声明，工具只能提示补充认证意图，不能按响应结构猜认证或擅自采用建议。

所以 `auth` 的建议只能靠**路径/operationId 的命名启发式** + 人工确认，这是不可消除的。这也解释了为什么 `operationPolicy.auth` 必须留在配置里，而不是"工具自动推断"：**推断错了是安全问题，不是体验问题**。

## 11. 变更记录

| 版本   | 日期         | 变更                                                                                                                                                                                                                                                                                           |
| ---- | ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| v0.1 | 2026-10-24 | 首版。A1 草案：骨架 + 10 个字段逐项详解（类型/必填/默认/作用/不配会怎样/两实例配法）、RuoYi 与 Petstore 两个完整实例、7 行差异对照表、构建期/运行期边界表（含 `servers` 挂载前缀对 `baseURL` 的影响）、版本演进规则、13 条校验清单                                                                                                                                               |
| v0.2 | 2026-10-24 | 补 §3.7 `operationAliases` 的**语义缺口**：原表只说"覆盖自动派生的 operation 名"，没说清"没配时到底走什么"。新增三段解析链（别名 ?? 基线锁定名 ?? 派生名）+ 5 行场景表 + 三条硬规则（是覆盖命名不是匹配规则 / 键匹配不到生成失败 / 值要过禁用键）。校验清单加 **V14**（两个 operation 配成同一函数名 → barrel 静默丢接口，V11 管不到）与 **V15**（别名值命中禁用键）。同步修正契约 §3.3 R4 漏掉的"基线锁定名"层（与 §5 对齐，原 R4 只有三段、§5 有四段） |
| v0.3 | 2026-10-25 | ① §3.8 补**"为什么需要 operationPolicy"**（两类信息缺口：认证元数据为零 / 导出响应为空；四条被否形态；Petstore 反例）与**"怎么让它不用配"**（后端四个场景的正确写法 + RuoYi 反例 + "规范说对就不配"判据 + 5 条后端检查清单）；② 新增 **§10「首次接入：怎么知道该配什么」**——分级扫描规则（BLOCKER/REQUIRED/INFO）、`pull` 报告样例、`operationPolicy.suggested.json` 结构与三条规则、以及"`auth` 无法从规范推导"的边界；③ 修正 Petstore 实测数字（security 声明 9 / 未声明 10，原文误写 17/2）与 4 处表格内未转义的 `\|` |
| v0.4 | 2026-10-25 | §3.9 补**"为什么不能自动从元数据解析"**（新增 3.9.1–3.9.5）：职责切分（字段/类型全自动，`response` 只管"业务数据在第几层"）、为什么这条信息在生成 spec 时就丢了且同形不可分辨、默认 `[]` 为什么是安全侧、不做隐式自动推断的三条理由（失败方向不对称 / 异质 spec 上全局默认必错 / 隐式默认不可审计 + `map` 原理上不可推断）、被否的第四种形态（规范侧 `x-nds-unwrap`）、以及"不用手写"的落点是 §10.3 体检建议 |
| v0.5 | 2026-10-25 | §3.9 开头补**"便捷提示不由这个字段提供"**的三载体表：生成类型（`unwrap` 只影响这一项，少一层壳）/ barrel 的 JSDoc（零配置，来自 `operation.summary`）/ `$meta`（零配置）。结论：只写 `res.data` 是完全可行的一等用法。配套改动见契约 §8（v1.8）与 spec 管线 R9 |
| v0.13 | 2026-10-26 | Q13 明确 response 仅为生成期可选 unwrap，业务策略在运行期统一注入及局部覆盖，不新增 business/responseDefaults/函数加载字段，不改 operationPolicy 白名单；策略不改类型/生成指纹，纠正 code/msg 为传输层的表述。 |
| v0.14 | 2026-11-01 | 按 U14-1 纠正 servers 挂载前缀必进 baseURL 的绝对结论，补直连/代理条件示例；多 server 不自动拆 source 或生成新字段/映射，source→origin 和 schema v1 白名单保持，诊断契约集中公共 API §0.4.2。 |
| v0.15 | 2026-11-02 | 同步 U14-2/C30：已解析非敏感生成输入由 AE 在采用时保存到 baseline/meta 供复现，根配置只读、运行期凭据/函数不入快照；报告规则/版本在 spec 管线，不新增宿主字段或严重度门禁，无 CI，E17 待实测。 |
| v0.16 | 2026-11-02 | U14-3/A6 已定：运行期 src/nds-request.config.ts/js、provider/fallback/恢复和 boot 在契约 §15；生成期 policy/provider 名称只作引用，模板/类型不进源 JSON，不新增字段或运行时注册表，无 CI。 |
| v0.17 | 2026-11-02 | U14-4/C32 新增 spec.format=auto/openapi/nds-api（可选，默认 auto），位置 file/url 与格式独立；精确 JSON v1/schema/转换由自定义契约唯一维护，新增 V18/V19；保持配置 version=1、运行期与采用边界，E19 待实现/本地验收，无 CI。 |
| v0.18 | 2026-11-02 | 全量梳理：补齐既定 grouping.by=single、分组兜底/非 ASCII 提示；按 Q6 明确 responseType 仅显式覆盖、原模型保留，none 不承诺清除浏览器 Cookie；命名/unwrap/CLI 未闭合部分链接 U15，不用整理动作增设新配置或默认行为。 |
| v0.19 | 2026-11-02 | U15-1/C33 确认：显式 alias 持续优先、generate 不锁定、采用前后删除分开，写 alias 的 apply 不再重复接受；上游建议接受参数由公共契约 §5 维护，纯命名候选见管线 §2.13；原字段与 version=1 不变，U 仅余两项，E20 待执行，无 CI。 |
| v0.20 | 2026-11-03 | 用户确认 U15-2/C34：主路径不配 unwrap、完整响应体与准确提示自动生成；§3.9 冻结可选高级语法、glob/命名来源/Pointer，附 response 子 schema/样本及 V20/V21；编译执行集中管线，E21 待验，仅 U15-3 未明确，无 CI。 |
| v0.21 | 2026-11-03 | 用户确认 U15-3/C35：init 仅模板、pull 统一体检/别名与建议；§10 修正首次候选摘要/过期校验和认证启发式不作事实或门禁，§7.1 链接选择/批次唯一契约；JSON version=1 不新增字段，E22 待执行，无 CI。 |
| v0.22 | 2026-11-03 | 再次核对后关联全新实施架构 v3.0/领域地图，按 §3.5 补来源示例必填 output，根配置与 version=1 不变；精确输入/投影/建议语义仍由本文维护，无新增产品决策/字段、C/E/AC 或实现验收，无 CI。 |
