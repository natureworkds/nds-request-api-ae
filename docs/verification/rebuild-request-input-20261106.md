# 请求体 encoding 与参数序列化验证

用途：说明宿主如何只传业务参数，让 AE 从规范生成类型并完成实际请求编码。encoding 是 OpenAPI 的“字段如何变成线上消息”描述，例如数组重复键、JSON 表单字段或文件分部的媒体类型。本轮接续 DEV-05，并补齐生成参数错误的接口身份和声明位置；不是新 tarball、安装或 templ 验收。

## 修订记录

| 版本 | 日期       | 修订内容                                                                                                                       |
| ---- | ---------- | ------------------------------------------------------------------------------------------------------------------------------ |
| v1.0 | 2026-11-06 | 实现表单/文件字段编码、path/query/header 序列化及保留查询的认证注入；真实 Orval/类型/HTTP/CLI 验证，保留浏览器限制与未验范围。 |

## 1. 宿主如何调用

先在宿主根目录按已有约定登记 OpenAPI/Swagger source，使用 pull→apply 生成，运行期配置 origin。encoding 和参数位置来自接口规范，不让业务再维护一份映射。以下函数名来自本轮固定夹具，真实工程以自己的生成名字为准：

```ts
// 自动 JSON 编码；同时保留准确的入参及返回类型。
const result = await api.transport.default.postJson({ title: 'fixture', enabled: false }, { withResponse: true });
result.body.ok; // boolean，来自真实生成模型

// 自动组成 application/x-www-form-urlencoded；profile 是 JSON 字段。
await api.transport.default.postForm({
  title: '表单',
  profile: { title: '附加信息' },
  csv: ['a,b', 'c'],
  zero: 0
});

// 不手工 new FormData、不填写 boundary 或 Content-Type。
await api.transport.default.postMultipart({
  file, // File 或 Blob；原生文件选择器取得的 File 可直接传
  meta: { title: '附件信息' },
  tags: ['one', 'two']
});

// 自动放入 URL/query；0、false 不会当成“没有值”。
await api.transport.default.getQuery({ required: ['one'], zero: 0, flag: false });
```

宿主仍管理运行地址、认证提供者和业务生命周期。后端负责准确声明 requestBody/content/schema/encoding、参数位置及 style/explode，并真正按这些格式解析。AE 不从路径猜格式、不用响应配置代替请求编码，不手改规范或要求宿主补 DTO。

原始 XML 等非首选模型继续导出。一个 operation 声明多种请求媒体时，目前确定选择 JSON→urlencoded→multipart→text→其他二进制，同一优先级按键排序；函数只接收所选编码的真实类型，不把其他媒体的对象放进联合后统一 JSON 化。当前没有运行期切换请求 codec 的新选项；需要另一编码时可使用已有自由 http。响应媒体仍遵守独立的全部类型联合规则。

## 2. 当前支持矩阵

| 输入                     | 当前行为                                                                                                                         |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------- |
| JSON 请求体              | 原生模型类型、单次 JSON 序列化；可选对象属性的 undefined 省略，0/false/null 保持；不可表示的数字、循环、函数/BigInt 等明确失败   |
| text / XML 文本          | string 输入，按所选媒体发送；不把 DTO 自动转换成 XML                                                                             |
| 原始二进制               | Blob/File 输入；具体媒体与 Blob.type 冲突时发网前失败，通用 octet-stream 可承载原始文件                                          |
| urlencoded 无 style 字段 | 标量文本，复杂对象 JSON 字符串；数组逐项重复字段；显式 contentType=JSON 会连字符串引号一起编码                                   |
| urlencoded 显式 encoding | form 的 explode 开关、平面 deepObject、spaceDelimited/pipeDelimited，以及受控 allowReserved；0/false 保留，不注入 schema.default |
| multipart                | 原生 Fetch boundary；标量/数组重复分部；对象/对象数组为 JSON Blob 分部；Blob/File 与文件数组，contentType 单一或允许列表/范围    |
| path                     | simple、label、matrix 的标量/数组/平面对象及 explode 开关；编码数据后插入分隔符；重复占位符全部替换                              |
| query                    | form、平面 deepObject、spaceDelimited/pipeDelimited 的数组/平面对象；可选空数组省略，required/minItems 违规发送前拒绝            |
| header                   | simple 与单一 JSON/text/plain content；规范中的 Accept/Content-Type/Authorization 参数按标准忽略，使用已有请求选项/认证机制      |
| 参数 content             | 单一 JSON 或 text/plain；沿真实 schema 生成输入类型，JSON 不会退化为 object.toString                                             |

deepObject 必须显式 explode=true；默认值不能被改成 true 来猜测服务端。嵌套样式参数、space/pipe 值本身含同名分隔字符、展开后键冲突、未声明字段编码等情况明确失败，不输出含糊消息或 `[object Object]`。这不是完整 DTO/枚举/业务规则运行时校验；JSON 型字段仍由真实 schema 提供静态类型，服务端负责完整校验。

### 文件分部的细节

meta 的 JSON 分部由 Blob 表达，因此浏览器可能提供默认 filename=blob；它是 JSON 数据，不是宿主另外上传了一份业务附件。后端按分部 Content-Type 解析，例如分别接收文件和 JSON metadata。显式文本分部 Content-Type 同样使用 Blob 以保持媒体头；普通未配置文本字段使用字符串。

File 的文件名保留；未显式要求具体类型的二进制分部按 octet-stream 发送。encoding 限定 image/png、image/jpeg 等时，文件类型须满足声明；AE 不做文件内容嗅探，也不把 jpeg 静默标成 png。宿主不能通过 options.headers 破坏已生成的 Content-Type，尤其不能给 FormData 手填 boundary。

## 3. 线上格式与认证如何保持一致

```mermaid
flowchart TD
  A[完整 OpenAPI/Swagger 规范] --> B[保留全部原始模型与声明位置]
  B --> C[Orval 隔离视图生成真实输入类型]
  B --> D[编译参数及字段编码计划]
  C --> E[宿主调用生成函数 只传业务值]
  D --> E
  E --> F[检查可序列化形状 编码数据 再插入分隔符]
  F --> G[绑定 source/operation/实例]
  G --> H[原 HTTP 认证和资源执行链]
  H --> I[追加认证query 保留已有编码]
  I --> J[Ky/Fetch 发送及原响应/异常链]
```

生成 query 使用内部预编码绑定，不扩展公共 HttpRequestOptions.query 类型，也不把原始 query 塞进 path。路径与运行 origin 的原有校验保持。追加 query API key 时检查所有已有同名值，任何冲突均拒绝；新增认证字段不重新用 URLSearchParams 解析/打印业务 query，否则可能把结构分隔符与数据中的转义混在一起。

allowReserved 保留适用的 URI 保留字符及有效 percent triples，但仍编码会破坏查询结构的字符，包括 &、=、+、#、方括号等；不允许借参数增加另一查询键或片段。space/pipe 本身位于数据中时拒绝含糊序列化。label/explode 中的数据点号也独立转义，不与 label 的结构点号混同。

CLI 编译错误含 source、generation 阶段和规范 Pointer。参数位置保留 path 声明与 operation 覆盖的实际数组位置；默认字段编码无法指向显式 encoding 时定位 schema，不伪造不存在的字段路径。位置是规范/生成视图位置，不冒充原文件行号。运行期准备错误是 ApiConfigError，携带接口身份、routing 阶段和可定位的参数/字段消息；已有初始化阶段不被改成 routing。原始值不写进错误消息或默认 toJSON。

## 4. 技术边界与明确失败

| 场景                                        | 行为与可用替代                                                                                                                                                           |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 任意 Cookie 参数                            | 浏览器不能直接写 Cookie 请求头，GENERATION_PARAMETER_UNSUPPORTED；由浏览器 cookie/既定 credentials/auth-cookie 契约接入                                                  |
| multipart 自定义分部头                      | FormData 无相应设置节点，GENERATION_ENCODING_UNSUPPORTED；服务端改用普通请求头或已声明 metadata 字段。分部 headers 中 Content-Type 按规范忽略，使用 encoding.contentType |
| urlencoded 原始 Blob                        | 明确失败；使用已声明 base64 文本或 multipart，不猜测转换                                                                                                                 |
| multipart base64/Content-Transfer-Encoding  | 当前明确不支持，不悄悄发送另一种内容                                                                                                                                     |
| 无法确定的表单联合/递归、冲突的 allOf 字段  | 明确失败；支持可确定的平面属性组合，不用覆盖合并抹掉约束                                                                                                                 |
| 动态字段                                    | 可声明可确定的 additionalProperties schema；没有编码定义的额外字段发网前拒绝，不猜深层格式                                                                               |
| 参数化/重复/通配请求媒体、其他 content 参数 | 当前范围外明确失败；不会生成错误的便利函数来冒充可用                                                                                                                     |

上述行为以锁定版本实测为边界。OpenAPI 的[参数样式](https://spec.openapis.org/oas/v3.0.4.html#style-values)、[Encoding Object](https://spec.openapis.org/oas/v3.0.4.html#encoding-object)是解释依据；本工具的受控子集不等于完整实现任意方言/协议。FormData 的 boundary 应由 Fetch 生成，见[MDN](https://developer.mozilla.org/en-US/docs/Web/API/XMLHttpRequest_API/Using_FormData_Objects#gotchas)。

## 5. 本机验证与复验

在 AE 根目录使用 Node22.22.2/pnpm10.29.2、Orval8.46.0/TypeScript6.0.3/Ky2.0.0：

```sh
pnpm test:rebuild > docs/verification/rebuild-request-input-20261106.txt 2>&1
node --import ./node_modules/tsx/dist/loader.mjs scripts/verify-request-input-v3.mjs
pnpm check:governance
```

采集命令要求先在同一源码树完成完整回归；它读取并校验日志，不代替测试运行。结果见[完整日志](./rebuild-request-input-20261106.txt)和[源码/版本/真实请求与类型](./rebuild-request-input-20261106.json)。最终组合回归 **162/162 通过**，新增16项，包含严格 CLI/Worker JSDoc。

- 真实 Orval 生成后，strict/noEmit/skipLibCheck=false 编译宿主正反例；JsonInput、XmlInput、UploadInput、参数和完整响应来自实际模型，不能用 DTO、泛型或断言隐藏缺口。
- Node HTTP/Fetch 与原生 FormData 实际接收并解析 bytes、URL、header、boundary、分部类型/文件名/重复字段，验证 0/false、中文、结构字符、数组/对象、文件以及失败前零网络请求。
- OAS3.0、OAS3.1 真实类型/请求，以及 Swagger2 collectionFormat/formData/file 转换进入同一生成链；原始 canonical 在生成前后不变。
- 正式 pull/apply 保留 encoding；来源损坏后 generate/preview 仍按只读基线零差异重生成。不支持的新 encoding 在 apply 准备时失败，代码、基线和候选摘要不变。

首次真实生成暴露 Orval 对 text/plain header content 的缺口，已仅在其隔离视图使用等价 schema 提供类型，原始 content 及运行编码保留。首次文件测试暴露 Blob 被按 schema.string 检查，已修正为文件编码分支。测试对象语法错误由格式检查挡住，修正后才执行；未放宽产品或增加假成功。

职责复核：generator-metadata 不再包办输入编译；字段计划、参数绑定、有限 schema 解析与私有 Orval 视图分开，生成模板共享标量/分隔规则。三处实际宿主类型验证（原生成测试、媒体测试、输入测试）复用一套严格编译入口，避免再复制配置；现有用例共同回归，不另造 TypeScript 类型解释器。

## 6. 尚未验收

Node 协议夹具使用显式浏览器位置 shim，不代表浏览器、服务端SSR支持或真实业务后端成功。Windows、最低浏览器、同一新 tarball 的安装/自动 boot/templ、流与 helper/投影/全部方向规则仍待完成。本轮仅补 DEV-05 及 E4/E11/相关 AC 的局部证据，不把整轮重构标为已验收，不引入CI/watch/自动采用或推送/发布。
