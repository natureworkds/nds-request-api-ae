# AE 自定义接口定义 v1（U14-4/C32）

- 版本：v1.0；日期：2026-11-02。
- 状态：用户已确认的目标契约；仅文档与机器可读设计附件，尚未实现/发布，E19 未执行。
- 入口：[目标方案](./request-api-ae-target-architecture-proposal.md)；来源位置字段由[配置 §3.3](./request-api-ae-config-schema-v1.md)维护，状态/事务由[spec 管线](./request-api-ae-spec-pipeline.md)维护，生成调用/认证/类型由[公共契约](./request-api-ae-api-surface-contract.md)维护。
- 本文唯一维护自定义语法、转换映射、能力子集和输入诊断；[结构 schema](./request-api-ae-custom-definition.schema.json)、[完整订单文件](./request-api-ae-custom-definition.example.json)、[等价原生规范预期样本](./request-api-ae-custom-definition.openapi.example.json)、[正反例与集成样本](./request-api-ae-custom-definition.examples.json)是附件，不是另一个产品入口。

## 修订记录

| 版本 | 日期 | 内容 |
| --- | --- | --- |
| v1.0 | 2026-11-02 | 按用户确认补齐 U14-4：版本化 JSON、精确结构/语义校验、OAS3.1 转换、首期范围/诊断/来源与采用边界，登记 C32/AC-71–AC-80/E19；不开始实现，不进入 CI。 |

## 1. 用途、选择与职责

没有接口文档，但愿意维护一次接口清单时，宿主可以写这份简洁 JSON，AE 自动处理转换、模型、接口函数、候选和报告。已有 OpenAPI/Swagger 直接登记 source；完全没有定义时仍可自由使用 http/fetch，不强制先补文档。三种来源的调用和认证不另起体系。

取舍：原生 OpenAPI 适合复杂/跨工具共享；本格式减少常见 HTTP 接口的外层样板，数据结构仍用标准 schema。首期不执行 TS/JS 定义，不从示例推断 required/nullable，不隐式合并远端规范。否则会形成第二种类型语言、错误提示或覆盖冲突。AR-03 职责评估：配置、公共 API、管线三处均涉及输入，故精确语义提取到本文；各处只保留字段归属、边界和链接，不能复制维护另一套 schema。

```mermaid
flowchart TD
    A[根配置 source：位置与格式] --> B{输入}
    B --> C[OpenAPI / Swagger]
    B --> D[ndsApi v1 JSON]
    D --> E[严格解析、结构与语义校验]
    E --> F[转换 OAS3.1 + 原文位置映射]
    C --> G[统一规范化与候选报告]
    F --> G
    G --> H[用户决定 apply]
    H --> I[Orval + AE 门面、模型与适配]
    I --> J[src/api/sourceId/，入 Git]
    J --> K[既有 runtime、origin、认证、Ky]
```

## 2. 文件、版本与字段白名单

推荐宿主手写文件为 api-definitions/orders.nds-api.json，随 Git 管理；可放其他受允许路径，不写入生成目录、缓存目录或 node_modules。远端同格式 JSON 可通过 spec.type=url 读取。每个 source 恰有一个输入，不接受隐式 overlay 或多文件入口。spec.format=auto/openapi/nds-api 的识别规则唯一见配置 §3.3。

首期仅自定义 JSON，UTF-8（允许读取并去掉一个起始 BOM，输出固定无 BOM/LF）；拒绝重复 JSON 键、注释、尾逗号、非有限数字、YAML、可执行标签及 JS/TS 模块。沿用来源访问许可、下载大小/超时预算；新增语法不授权额外读文件、发请求或执行宿主模块。深度/节点/引用遍历预算必须有界，超限明确失败，不静默截断；具体默认数值在 E19 的实际资源探针中记录，不能以超限推导兼容。

根对象只允许以下字段；其他对象同样按 schema 闭合，DTO 的 properties 字段名及 additionalProperties 数据语义不受这种配置白名单限制。

| 字段 | 必填/默认 | 精确定义 |
| --- | --- | --- |
| ndsApi | 必填，整数常量 1 | 自定义定义版本；不同于根配置 version=1、报告 reportVersion=1、OAS 版本和工具版本 |
| $schema | 可选非空字符串 | 仅编辑器提示定位；CLI 始终用随包固定的 schema，不访问此 URL/文件，不参与接口语义或 canonical spec |
| schemas | 可选，默认空对象 | 名称匹配 ^[A-Za-z_][A-Za-z0-9_.-]*$；值为 §3 schema |
| securitySchemes | 可选，默认空对象 | 同样的名称限制；标准 http/apiKey/oauth2/openIdConnect/mutualTLS 声明，字段见附件 |
| security | 可选；不补默认值 | 标准 OR 数组/AND 对象，[]、{} 和缺省严格区分，见 §4 |
| operations | 必填非空对象 | 键严格为大写 METHOD、一个空格、以 / 开头的 path；方法 GET/HEAD/POST/PUT/PATCH/DELETE/OPTIONS |

operation 只允许：operationId、tags、summary、description、deprecated、pathParams、query、headers、body、responses、security。operationId 可选非空，缺失继续既有派生命名/名字锁；tags 为无重复非空字符串数组，缺省继续既有 grouping 规则；summary/description 为字符串；deprecated 为 boolean。不得再添加 alias/name/origin/baseURL/output/provider/business/unwrap 等第二配置入口。

| operation 字段 | 结构/默认 |
| --- | --- |
| pathParams | 名称→直接 scalar schema；仅 string/number/integer/boolean，可空联合与 ref 均不支持；必需性由路径固定 |
| query | 名称→{schema, required?, description?}；required 默认 false；schema 是 scalar 或 items 为 scalar 的一维 array |
| headers | 同 query 描述对象，但 schema 仅 scalar；required 默认 false |
| body | kind=json/text/binary；可选 required，默认 false；json 必须 schema，其余不允许 schema；mediaType 规则见 §5 |
| responses | 必填非空；键为精确 200–599 状态码字符串；至少一个 2xx；值见下表，不接受 default/2XX |

响应只允许 kind、description、headers、schema、mediaType 中与变体适用的字段；description 可选非空，缺省由转换器补固定“HTTP <status>”。headers 为响应头名称→{schema:scalar, description?}。每个状态仅一种媒体类型。

| kind | schema | mediaType 默认/允许 | 目标模型 |
| --- | --- | --- | --- |
| json | 必填 | application/json；或 application/*+json 的具体小写媒体名称 | 声明模型；{} 为 unknown |
| text | 禁止 | text/plain | string |
| binary | 禁止 | application/octet-stream；允许明确的非 JSON/非 text/非 multipart/非 event-stream 二进制媒体 | Blob 响应与 Blob 请求输入（File 亦可）；不默认为任意 BodyInit |
| empty | 禁止 | 禁止 | void/undefined；仅响应 |

这份 schema 只描述结构。schema 通过后还必须执行 §4 的跨字段语义校验；不能将“结构合法”标记为可生成。

## 3. 模型 schema 子集（不是另一种类型语言）

附件校验器使用 draft-07 描述输入文件结构；宿主 schemas 内的关键词含义采用限定的 OAS3.1 Schema 语义，转换目标固定 openapi:3.1.0。二者方言不能混淆。升级目标规范/子集默认值必须明确修订并重新验证，不能跟随 Orval 的内部升级静默变化。

模型恰有三种结构：① {}，显式 unknown 并给提示；② {$ref:"#/schemas/Name"}，仅允许另带 title/description/deprecated；③ 必含 type 的类型 schema。非引用 schema 不允许仅 annotations 而缺 type。type 为 string/number/integer/boolean/object/array/null；可空联合只接受 [非 null 类型,"null"]，不接受其他类型联合、nullable 或 $schema 方言覆盖。

支持关键词严格为：

- 通用：title、description、default、examples、deprecated、readOnly、writeOnly、enum。
- object：properties、required、additionalProperties、minProperties、maxProperties；additionalProperties 可为 boolean/schema，缺省沿标准允许额外属性，不强制关闭。
- array：items（必填，单个 schema）、minItems、maxItems、uniqueItems；不接受 tuple。
- string：minLength、maxLength、pattern、format；format 仅 date/date-time/uuid/email/uri，作为字符串提示，不自动转换为 Date、URL 或解码对象。
- number/integer：minimum、maximum、exclusiveMinimum、exclusiveMaximum、multipleOf，exclusive 边界为数值，multipleOf>0。

scalar 参数采用相同标量关键词，但不接收 readOnly/writeOnly/deprecated、可空类型、ref、对象或嵌套数组；其准确白名单见附件。query array 只额外允许 minItems/maxItems/uniqueItems。默认值是契约注释，不自动填参、不消除 required。类型提示不是运行时完整 schema 校验；只生成类型仍不能证明服务端实际返回满足声明。

不支持 oneOf/anyOf/allOf/discriminator/not/if/then/else、动态引用、patternProperties/unevaluatedProperties、外部自定义 ref、任意 x-* 扩展及推断类型的缩写。遇到未支持关键词定位后拒绝，不删字段或降级 any。原生 OpenAPI/Swagger 的能力检查保持原范围，不因这个简洁子集而收缩，也不承诺原生输入的所有高级语义都已实现。

## 4. 转换前必须完成的语义校验

1. identity：path 无协议/查询串/fragment/空白/点段，花括号只能以完整段 {name} 出现，name 匹配 ^[A-Za-z_][A-Za-z0-9_]*$；同一路径占位符不得重名。声明的 pathParams 与占位符一一对应，无缺失/多余；非 placeholder 段保留原文，不自动修正或 decode。相同 method 下仅占位符名称不同的等价路径拒绝；既有名字/分组冲突仍按公共契约处理。
2. 参数：query 名非空、不含控制字符；header 为 HTTP token 名，大小写无关的重复头拒绝。headers 不接受 Authorization/Proxy-Authorization/Cookie/Host/Accept/Content-Type、Sec-/Proxy- 前缀、Fetch 禁止手写头及已声明的 apiKey/header 名；认证走 security，媒体走 kind/mediaType。query 参数不能与已声明 apiKey/query 名冲突。不据此扫描参数值猜凭据。
3. 类型：关键词必须适用于对应非 null 基础类型；array 必须 items；required 必须引用已声明 properties，不能重复；enum/default/examples 如存在须满足声明的类型与约束，nullable enum 若允许 null 则必须明确列入（否则有效值域仍排除 null），不因 type 联合自动扩充 enum。readOnly 与 writeOnly 不可同时 true；方向模型/字段存在性按既有 Q6/管线，不擅自删除原模型。约束上下界矛盾、非法 pattern、空值域须报错，不默默生成 never。对无法可靠判定的复杂可满足性不作证明；超出明确子集则拒绝。
4. 引用：#/schemas/Name 必须存在；不允许纯 ref 别名链构成无实体循环；经 object/array 的递归合法但遍历有界，保留共享引用。外部 ref 不触发网络/文件访问。
5. body/status/media：GET/HEAD 不允许 body；HEAD 所有响应必须 empty，204/205/304 必须 empty；每个 operation 至少一个精确 2xx。kind/media 不匹配则失败，不改成“看起来能用”的类型。请求 binary 明确为 Blob（含 File），生成适配与实际编码均须验证；ArrayBuffer/ReadableStream 等不在此自定义 v1 签名承诺内。
6. security：保留标准 AND/OR、根继承、匿名 [] 与匿名分支 {}；名称必须已登记，非 OAuth/OIDC 的 scope 数组必须空。OAuth scopes 须在 flows 声明集合内，OIDC scope 仅保留并交既定 resolver 校验，不发 discovery；http bearerFormat 仅适用于 bearer；URL/头名按标准校验。unsupported scheme 可保留为已识别声明并按 U14-3 矩阵诊断，不能自动视为匿名或虚构可用凭据；运行期可满足性/adapter 仍按公共契约 §15.5 在 I/O 前判定。

## 5. 到 OpenAPI 的确定性映射

先验证整个输入，再转换并用标准规范校验器校验转换结果；任一步失败不提交部分候选或生成物。转换仅改结构，禁止补业务规则或要求宿主手改生成文件。

| 原字段/事实 | OpenAPI 3.1.0 结果 |
| --- | --- |
| 根信息 | openapi="3.1.0"；info.title=sourceId，info.version="1"；不加时间/机器路径；不生成 servers |
| schemas | components.schemas，逐关键词保留受支持语义 |
| #/schemas/Name | 仅在已识别 schema 的 $ref 位置改为 #/components/schemas/Name；default/examples 等数据中的同名字符串不改 |
| METHOD /path | paths[path][method.toLowerCase()]，method/path 原身份继续用于 policy/aliases |
| pathParams | parameters，in=path，required=true，style=simple，explode=false |
| query | parameters，in=query，style=form，explode=true；数组重复键，标量保留 false/0，缺省值不注入 |
| headers | parameters，in=header，style=simple，explode=false |
| body | requestBody.required 默认 false；json/text/binary 按以下 content 映射 |
| responses[status] | responses[status]，固定或显式 description，响应头转换为标准 Header Object |
| kind=json | content[mediaType或application/json].schema=转换后的 schema |
| kind=text | content["text/plain"].schema={type:"string"} |
| kind=binary | content[mediaType或application/octet-stream]={}，不伪造 JSON type:blob；Q6 媒体关联负责准确生成 Blob/请求类型 |
| kind=empty | 无 content，不额外生成 schema |
| operationId/tags/summary/description/deprecated | 对应标准字段原样保留；缺失 operationId 在统一管线按现有规则补 |
| securitySchemes/security | components.securitySchemes、根/operation security；不增减候选/匿名语义，不在 CLI 调 provider |

query 数组显式空数组按 form/explode 不产生键；required 或 minItems>=1 的空数组须在发送前明确拒绝，不能伪造一个空字符串元素。这是受控参数编码要求，不代表启用完整 DTO 运行时校验。其余可选空数组等价缺省，文档/生成 JSDoc 应提示；需要区分“空数组”和“未提供”的服务改用 JSON body 或适用的原生规范表达。

转换附带 canonical pointer→原 documentId/pointer 的位置映射，生成补充字段标记 derived 与依据，不能伪造原始行号；共享 ref 的定义位置与使用位置都保留。CLI/报告优先原文件定位，必要时附规范位置。没有 servers 的自定义输入不触发远端路由推断；仍不将 source URL 当作请求环境。

## 6. 生命周期、来源记录与混合使用

沿用 pull→报告/预演→apply、discard、按 baseline generate；check 为手动一次，不新增命令/监控/CI。已有候选时继续原“不能静默覆盖候选”的规则；输入失败不损坏旧候选。generate 不重新读 authoring 文件、远端、环境变量或未采用 candidate；若格式工具需要配置，则仍按 Q9 读取格式环境，不改变 baseline。

- 自定义原始输入保存在候选目录的 definition.raw.json（原字节供排查，不入 Git），不冒称 openapi.raw.json；原生输入原文件约定不变。canonical 仍叫 openapi.json；原文和派生来源不得进入浏览器 bundle。
- U14-2 的 adopted 非敏感输入快照内增加 inputAdapter 对象：{format:"nds-api",definitionVersion:1,converterVersion:"固定版本",schemaSha256:"实际摘要",sourceSha256:"实际原字节摘要"}；hash 按真实内容计算，公开消息仍脱敏。与转换结果关联的位置映射是自动生成的非敏感来源资料，随同基线事务保存，键排序/UTF-8/LF；documentId 为逻辑文档 ID，不存绝对路径/凭据，parser 行列仅非敏感且可靠时存。模型/文档不得填真实 token/敏感示例，原文不因 hash 自动被视为可公开。
- manifest 仅记该 adopted 输入快照/adapter 摘要及既定 profile 关联，不加入实时文件内容/凭据/运行时代码；复用 Q9/U14-2 字段，不另造 registry。report v1 通过允许的扩展 profile.inputAdapter/位置字段承载转换版本和原文定位，不改既有闭合枚举和计数语义。
- 同 sourceId 从自定义切到等价原生规范或升级转换器时，不清空名字映射/基线；API 语义与客户端实际变化分别报告。raw/profile 不同不自动标 API BREAKING；无法确定则 REVIEW/partial。等价不要求原始 hash 相等，且元信息采用也只经 apply。
- 补缺失接口时可新增 source 共用 origin。不做 overlay；跨 source 同逻辑 origin+method+模板路径重叠输出 REVIEW 元数据提示并列双方 source/symbol，供用户选择所有权，不自动覆盖/合并/改根配置，不新增严重度门禁。真正生成符号/目录冲突仍是原有技术错误。

## 7. 失败诊断与安全边界

诊断区分 input 解析/格式、structure、semantic、conversion、generation 阶段，不建立第二个运行期错误树。每条至少给 code/level/message/sourceId/stage/location(documentId,pointer)/suggestion；line/column 可选且必须可靠，JSON Pointer 使用 ~0/~1 转义。JSON 无法解析时 pointer 可为根空串并标位置不可用。先判断版本/格式，再按 schema/语义定位；同位置优先给最具体的一个原因，同一根因不重复累计。转换器内部失败可给脱敏 cause，不输出正文/请求头/绝对缓存路径。

| code | 触发/处理 |
| --- | --- |
| SOURCE_FORMAT_MISMATCH | 显式格式与版本标记不符、多格式标记并存或无法识别；error |
| CUSTOM_JSON_INVALID | 非法 JSON、重复键；error |
| CUSTOM_VERSION_UNSUPPORTED | 缺 ndsApi 或非 1；error |
| CUSTOM_FIELD_UNKNOWN | 外层未知/不属于此对象的字段；error |
| CUSTOM_OPERATION_INVALID / CUSTOM_OPERATION_DUPLICATE | 非法方法/path/body 或同源等价路径；error |
| CUSTOM_PATH_PARAMETER_MISMATCH / CUSTOM_PARAMETER_UNSUPPORTED | 占位符不匹配、参数类型/位置/头名/序列化不支持；error |
| CUSTOM_SCHEMA_UNSUPPORTED / CUSTOM_SCHEMA_INVALID | 未支持关键词/结构或类型与约束矛盾；error |
| CUSTOM_REF_UNSUPPORTED / CUSTOM_REF_UNRESOLVED | 外部 ref/不支持形式或名称不存在/非法纯 ref 循环；error |
| CUSTOM_RESPONSE_MISSING / CUSTOM_RESPONSE_UNSUPPORTED / CUSTOM_MEDIA_CONFLICT | 缺响应/schema/成功状态、状态码形式不支持或 kind/status/media 冲突；error |
| CUSTOM_SECURITY_INVALID | 非法 security 结构、未知 scheme/scope 等；error |
| CUSTOM_RESOURCE_LIMIT / CUSTOM_CONVERSION_FAILED | 预算超限或转换/标准校验失败；error，不能包装成兼容报告成功 |
| CUSTOM_UNKNOWN_SCHEMA | 显式 {}；warning，unknown，不推断 any |
| SOURCE_OPERATION_OVERLAP | 跨 source 同逻辑目标接口；warning，并输出 REVIEW finding，不自动覆盖 |

结构 schema 的原始 anyOf/required 错误必须适配为上表可读诊断。比如 json 响应缺 schema 为 CUSTOM_RESPONSE_MISSING，不报几十条不匹配分支。版本/参数上下文错误优先于泛化 schema 错误。

```json
{
  "code": "CUSTOM_PATH_PARAMETER_MISMATCH",
  "level": "error",
  "sourceId": "orders",
  "stage": "semantic",
  "location": {
    "documentId": "source:orders",
    "pointer": "/operations/GET ~1orders~1{id}/pathParams"
  },
  "message": "路径包含 id，但未声明 pathParams.id",
  "suggestion": "补充 id 的标量 schema，或修正接口路径"
}
```

本次操作有失败 report 时，技术失败进入 analysis.issues（scope=api、code/level/message，以上字段作为兼容扩展），标 analysis=failed，不覆写既有候选报告；输入未能成合法候选时，可仅输出同形 CLI 诊断，不伪造已生成报告/成功比较。CUSTOM_UNKNOWN_SCHEMA 可进入 issue；跨 source 重叠复用既有 finding（scope=metadata/direction=none/compatibility=unknown，ruleId=SOURCE_OPERATION_OVERLAP，action=REVIEW_CONFIG），保留现有稳定编号/计数规则。code 是 CLI/report 诊断码，不是宿主业务 code，也不增加公共 runtime 异常类。

## 8. 本地验收样例与完成标准

附件 valid D01–D08、invalid N01–N20、原始文本 N21 和 I01–I08 为固定设计样本；结构反例必须被 schema 拒绝，semantic 反例特意结构合法，必须被后续语义校验拒绝。不能因为 JSON Schema 检查通过就将后者误标为可用。

| 样本 | 待执行的行为/类型验收 |
| --- | --- |
| D01 | Order 的 id/status 必需、remark 可选且 nullable，404 按 operation.isError 身份/status/decoded 关联；用真实生成调用验证，而非手写 DTO |
| D02 | page/active=false/status 数组的 URL 编码；保留 rows/total；显式 unwrap 后 TBody/TData 各自准确，默认不猜业务码 |
| D03 | 下载成功 Blob，失败 JSON；withResponse 保留原始体/HTTP 元信息；Content-Disposition 仍受浏览器 CORS 暴露规则约束，不承诺可见 |
| D04 | 整个 body 必需与字段必需分开，201+204 状态关联，错误参数/非法字段访问应编译失败 |
| D05 | 根继承、登录 []、OR 匿名、AND 凭据组合；CLI 不读 token、不调用 resolver，运行时按 U14-3/Q3 验证 |
| D06/D07/D08 | 显式 unknown 不伪造类型、HEAD empty、引用共享与递归有界、文本/二进制的真实输入输出与生成签名 |
| N01–N21 | 错误阶段/码/原文位置/建议正确；失败保留旧候选、baseline/names/meta/正式目录；不隐式访问外部 ref |
| I01–I08 | 等价原生规范对照、local/url/auto、完整命令状态和事务、版本切换、重叠与类型/实例/认证、跨系统真实生成和 templ 联调 |

AC-71–AC-80/E19 在公共契约/台账登记；联合 E11/E12/E14/E16–E18。文档附件可做解析、schema 编译、正反结构检查；这不执行产品 parser/语义校验/转换器/Orval/运行时或宿主，不计 E19 已验收。后续实现必须锁实际 converter/schema/Orval/模板版本并记录真实网络、类型正反例和文件状态证据，Node22/macOS/Windows 未具备的环境保持未验证，不进入 CI。

## 9. 来源、版本与失效条件

本设计以 2026-11-02 用户确认、既有 Q6/Q7/Q9/Q13、U14-1–U14-3 为边界；以上子集和简化语法是本项目决策，不宣称标准要求如此。标准语义依据 [OpenAPI 3.1 Schema](https://spec.openapis.org/oas/v3.1.1.html#schema-object)、[参数](https://spec.openapis.org/oas/v3.1.1.html#parameter-object)、[二进制](https://spec.openapis.org/oas/v3.1.1.html#working-with-binary-data)、[JSON Schema 对象/required](https://json-schema.org/understanding-json-schema/reference/object)。[Orval input](https://orval.dev/docs/reference/configuration/input/)接受规范输入；本文不依赖宿主提供自定义 transformer，AE 负责转换边界。原始状态码/Fetch 限制沿公共契约引用的官方标准。

四份 JSON 附件的初始资料版本均为 v1.0、日期 2026-11-02，实质修改随本文修订记录登记；schema 的 $comment 与样本集 documentVersion 记录资料版本，实际宿主示例不掺入时间戳/非契约字段。原生规范样本是人工维护的预期对照，不是转换器已运行的结果。

定义版本、允许关键词/默认值、目标 OAS 方言、转换器/生成器、媒体/参数编码或运行时类型规则变化时复核 schema 与正反例；破坏性变动须定义新 ndsApi 版本及明确诊断，不静默重释 v1。当前没有发布的 schema 子路径或新增安装模板，后续随真实包交付固定 schema 并由模板提供正确编辑器定位，不能让宿主把 docs 附件 import 成产品依赖。
