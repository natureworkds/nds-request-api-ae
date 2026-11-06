# 多媒体响应与类型一致性验证

用途：说明同一接口可返回 JSON、文本或文件时，AE 如何让编辑器提示与实际返回值保持一致。本轮接续 DEV-05/Q6/R1，仅是重构分支的本机源码验证；没有新安装包或 templ 验收。

## 修订记录

| 版本 | 日期       | 修订内容                                                                                                           |
| ---- | ---------- | ------------------------------------------------------------------------------------------------------------------ |
| v1.0 | 2026-11-06 | 补齐逐状态的全部媒体类型、运行期匹配及错误守卫；验证真实 Orval/CLI/类型/HTTP、HEAD/204/205，记录明确不支持的边界。 |

## 1. 宿主会看到什么

同一 GET 接口声明 `application/json` 的 Item、另一 JSON 媒体的 Alternate、XML 和文件时，调用仍是一个生成函数，不要求宿主填写 method、URL 或 DTO：

```ts
const body = await api.transport.default.getMedia();
// 此固定夹具的实际类型：Item | Alternate | string | Blob
if (typeof body === 'string') {
  console.log(body); // 本轮 XML 解码为文本，未实现 XML 对象映射
} else if (body instanceof Blob) {
  console.log(body.size);
} else if ('id' in body) {
  console.log(body.id); // Item
} else {
  console.log(body.label); // Alternate
}
```

XML 规范中的 XmlModel 仍作为模型导出，返回值则按真实解码能力是 string，不能把 XML 字符串标成 XmlModel。原始 schema 和运行时解码值是不同层次。宿主可通过既有 `options.headers.Accept` 请求服务端选择某种媒体，但任意字符串头不会在 TypeScript 中自动缩窄联合；服务端仍应按契约响应。

`withResponse: true` 返回 body/data/status/headers/url。没有 unwrap 时 body 与 data 是同一解码值。不同状态保持类型关联，按 status 可缩窄；同一状态下多种媒体保留联合，不能仅通过读取 Headers 就声称 TypeScript 已知道具体 DTO。HEAD/204/205 没有响应体，类型与实际结果均为 void/undefined。

失败仍从 unknown 开始；`operation.isError(error, status)` 只在身份、状态、可用体及实际匹配媒体成立时提供声明模型的联合。比如 400 声明 Problem 和 text，则得到 Problem|string；不是“调用守卫后永远得到 Problem”。没有匹配媒体、缺少头且多个分支无法确定、JSON 解析失败时，不授予错误 DTO 类型，仍保留可用原始异常内容。

## 2. 实现如何协作

旧基线 eb2e9b9 的 generator-metadata.js 对每个状态只保留 preferredMedia，generator-responses.js 只取第一分支；core/media.ts 却可能按实际响应 fallback 到文本或 Blob，存在声明比结果窄的缺口。本轮没有修改 canonical 规范来掩盖它。

```mermaid
flowchart TD
  A[完整规范 保留所有媒体及原始模型] --> B[Orval 生成实际模型与逐媒体类型]
  A --> C[AE 编译全部响应媒体描述]
  B --> D[默认数据联合及状态关联的完整结果]
  C --> D
  C --> E[实际 HTTP 响应]
  E --> F[exact status 再 range 再 default]
  F --> G[精确媒体 再 type wildcard 再全局 wildcard]
  G --> H[单次解码与核心错误检查]
  H --> I[宿主可选业务策略]
  I --> J[默认数据 或完整结果]
```

- 生成器按每个状态的全部媒体组成准确解码类型，不用别的媒体声明兜底 JSON DTO；Orval 对应类型缺失时明确技术失败。
- 类型与运行时都遵守 HEAD/204/205 无体。已有 operationPolicy.responseType 只覆盖成功响应，明确下载仍可得到 Blob；不改原始规范事实。
- 运行期按真实 Content-Type 选择精确键、type/_、_/\*；类型/子类型大小写归一，响应头的 charset 等参数不误伤普通声明。多分支缺头无法判定或成功媒体未声明时，API_PARSE_FAILED 在业务策略之前 reject，保留可用的解码体和 HTTP 元信息。
- 单一声明缺少 Content-Type 时保留已有单分支解析；自由 http 仍可按响应头推断、从 unknown 开始，或由宿主显式指定 responseType/decoder。新规则没有要求手写 http 先补规范。
- 错误分类优先级不变：403/401 保持认证错误，其他非2xx保持 HTTP 错误，解析问题可作为次级诊断；守卫不把错误体的解码失败伪装成声明 DTO。
- SSE 大小写或带参数的媒体名也会识别为流；流实现尚未交付，生成期明确报 GENERATION_STREAM_UNIMPLEMENTED，不降级普通文本请求。

OpenAPI 规定同一响应可声明多个媒体，匹配时最具体的媒体键优先，见[Response Object](https://spec.openapis.org/oas/v3.0.4.html#response-object)。本轮保留模型并按解码方式关联类型，遵循既有 R1/Q6，不引入新配置或公共 API。

## 3. 实际验证

在 AE 根目录，以 Node22.22.2/pnpm10.29.2、Orval8.46.0、TypeScript6.0.3、Ky2.0.0 运行：

```sh
pnpm test:rebuild
pnpm check:cli
pnpm check:governance
```

结果以[完整日志](./rebuild-response-media-20261106.txt)与[版本、源码摘要、真实类型和请求样本](./rebuild-response-media-20261106.json)为准。新增9项媒体测试，最终组合回归 **146/146 通过**，包含严格CLI/Worker JSDoc检查。

1. 真正从 OAS3.1 经 source/Orval/生成树硬检查生成，再运行 tsc 的类型正反例；精确联合、完整返回、状态收窄、原始 XML 模型、错误模型、无体和显式 Blob 均校验。没有手写 DTO 或为生成调用补泛型。
2. 本地真实 HTTP 返回 JSON、另一 JSON 媒体、XML、二进制、状态范围/default、缺失头、未声明媒体和坏 JSON，验证请求结果及错误守卫；核心媒体错误不运行宿主业务策略，自由 http 仍可用。
3. OAS3.0 及 Swagger2 produces 转换后走同一真实生成链；生成前后 canonical 字节序列不变，非默认模型不丢失。
4. 正式 pull/apply 保留全部媒体进入基线和产物；把当前 source 故意破坏后，generate/preview 仍从 adopted 基线生成，代码/基线摘要均不变。

复验过程中修正了测试构造错误：临时探针/类型表达式的语法、较小 Swagger 夹具误带不存在的 download policy，以及把 TypeScript 联合打印顺序当作语义。最终采用实际类型等价断言与正式基线/字节验证，没有扩展产品行为迁就测试。

职责复核：生成器编译声明，运行期负责解码，生成绑定负责给宿主授予错误模型类型。运行期和生成模板各有媒体匹配，两者属于不同构建边界，本轮以真实成功/错误协议用例验证相同优先级；不新增公共导出或让浏览器依赖 Node 生成器。实际类型检查由一个媒体夹具 helper 复用，避免证据采集另维护一份类型规则。

## 4. 未完成范围

- 响应声明键包含媒体参数（例如 profile），或只有大小写不同的重复键，当前明确报 GENERATION_MEDIA_UNSUPPORTED 并给 source/Pointer；没有实现参数化媒体协商，不静默合并不同 schema。响应头包含 charset 等常规参数已在本轮实际验证。
- XML 对象解析、完整请求媒体/encoding/参数位置与序列化、全部 schema 方言、业务投影和方向性变化规则仍待完成；不能把本轮多媒体联合当作整个 E11/Q6 已验收。
- 没有更改 HTTP header 就自动缩窄返回类型的重载，没有给未知响应做完整 DTO 校验。类型正确以服务端遵守声明为前提，未声明/违约响应不能授予错误模型保证。
- Node HTTP 配显式浏览器位置 shim 是协议夹具，不是服务端 SSR 支持或最低浏览器验收。Windows、真实新 tarball/安装、templ、有效真实后端认证和最低浏览器仍未验。E/AC 仅补局部证据，整体状态不标已验收；不推送、不发布、不进入CI。
