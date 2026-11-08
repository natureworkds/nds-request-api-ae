# DEV-12：生成 SSE API 与宿主调用

用途：让宿主通过生成的 `api.<source>.<group>.<operation>.stream(...)` 接收 SSE，业务无需重复填写路径、method 和参数位置。本文接续[直接 SSE 源码验证](./rebuild-sse-20261107.md)，记录新的生成链证据及仍未完成的工作。

## 修订记录

| 版本 | 日期 | 修订内容 |
| --- | --- | --- |
| v1.1 | 2026-11-08 | 追加后续SSE比较完成范围链接，保留本记录当时partial及原机器证据，不追改原验收。 |
| v1.0 | 2026-11-08 | 接通真实 Orval、静态/source/factory 门面、正式 CLI 采用/重生成及宿主类型/协议测试；明确 SSE 客户端差异比较、混合协议及安装平台未验边界。 |

## 1. 宿主现在如何调用

以下示例来自本轮实际生成和编译的 `tests/fixtures/stream-generated-usage.ts.txt`。示例 source ID 为 `push`，后端声明了 topic 路径参数、filter 查询对象及 X-Trace 请求头，因此编辑器会提示这些参数。

前提：新源码已生成 API，客户端 boot 已按宿主配置完成。alpha.7 **尚未打包**，当前 templ 使用的 alpha.6 没有本轮能力；不能把下例直接复制到 alpha.6 后期待可用。

```ts
import { api } from '@/api';
import { ApiError } from 'quasar-app-extension-nds-request-api';

const events = api.push.events.watch.stream(
  'orders',
  { filter: { name: 'active' } },
  { 'X-Trace': 'page-events' },
  { reconnect: false }
);
try {
  // 创建句柄不发请求；首次迭代才连接，也可以显式 await events.connect()。
  for await (const event of events) {
    console.info(event.event, event.rawData.length);
    // event.rawData 是 string，event.data 默认 unknown。
    // 需要业务对象时，由宿主明确解析并校验，不能直接假定是 HTTP envelope。
  }
} catch (error) {
  if (ApiError.is(error)) console.warn(error.errorCode, error.context.operation);
  else throw error;
} finally {
  events.close();
}
```

生成的 SSE operation 是带 `.stream` 的对象，具有 `$meta` 和私有稳定操作身份；它不是普通 HTTP 函数、Promise 或整段文本下载。GET/POST、路径、query/header、JSON body 来自真实 Orval 参数和 AE 序列化规则。错误参数、缺少默认实例或失效的显式实例在创建句柄时同步抛错；握手失败由 `connect()` 或首次迭代交付，已建流错误由迭代和 `onError` 交付。每个迭代器最多交付一次终止错误。

默认静态 API、source 独立入口及 `createGeneratedApi(instance)` 都可使用 `.stream`；显式工厂完整绑定所给实例，销毁后不能回退到默认实例。错误保留 source/group/operation 与规范路径，实例运行地址仍独立配置，不能取 OpenAPI servers 或 Swagger host/basePath 作为运行目标。

HTTP schema 不等于 SSE 消息 schema。例如规范声明一个对象描述整条 HTTP 响应，不足以证明每条 data 都是该对象。本轮保留 Orval 真实导出的声明模型，但 `.stream` 返回 `SseClient<unknown>`；类型负例证明不能把 data 当作该 DTO。普通 HTTP API 的模型、完整响应及错误守卫继续原规则。SSE 句柄的异常使用既定 ApiError，原始握手错误体是 unknown，不伪造普通 HTTP 的 `isError` 泛型入口。

## 2. 实现链和边界

```mermaid
flowchart LR
  A[宿主 source 配置与规范] --> B[规范化 Swagger2 / OAS3.0 / OAS3.1]
  B --> C[检测独立 200 event-stream operation]
  C --> D[Orval 生成真实参数与声明模型]
  D --> E[bindStreamOperation 与静态/source/实例工厂]
  E --> F[共用参数与请求头准备]
  F --> G[createSseClient 与绑定实例]
  G --> H[Ky 握手 / 认证 / 取消 / 重定向保护]
  H --> I[有界解析 / 消费者 / 结构化错误]
```

- `generator-streams.js` 识别 SSE；`generator.js` 在同一次 Orval 生成中选定绑定器；没有通过字符串修补最终 client 或伪造请求参数类型。
- `invocation.template.ts.txt` 抽出 HTTP/SSE 共用的参数数量、options、参数搬运、Content-Type 保护和错误定位；同步 SSE 与异步 HTTP 各自负责错误出口。AR-03 评估：共同不变量集中一处，协议返回值和生命周期保留独立，避免再复制一套请求准备逻辑。
- `stream.template.ts.txt` 只组装 `.stream`；真实 SDK 的 `GeneratedStreamOperation` 约束实际返回类型，没有 `any` 或手写业务 DTO 补洞。操作身份补齐契约要求的 origin，HTTP 同步对齐，`$meta` 字段不扩张。
- 静态产物检查识别两种真实绑定器；硬类型检查同时验证 HTTP 函数与 SSE 门面，失败仍阻断采用。模板新增文件进入 profile 摘要；重复 generate 不写基线。
- `sse-config.ts` 保留内部 operation 描述，参数编码、认证要求和错误定位进入同一 HTTP/资源链。生成 SSE 资源超限实测能定位规范路径，不把路径参数或消息当日志上下文。

本轮生成受控范围：独立 HTTP 200、单一 `text/event-stream` 成功媒体，可另有204和非流错误响应。混合 JSON/SSE 成功媒体、其他成功状态/range、HEAD、错误响应自身声明 SSE，以及普通 responseType 改写均有明确诊断和 Pointer；参数化媒体仍沿既有诊断。它们是**未完成的技术适配范围**，不是新的架构排除决定，后续须补验证后支持，不能默默降级到 HTTP 文本读取。

## 3. 本地验证证据

基线 `feat/nds-api-rebuild@2d7076f`，源码继续 `3.0.0-alpha.7`，未创建新 tarball、npm 发布或推送。Node22.22.2/pnpm10.29.2、TypeScript6.0.3、Orval8.46.0、Ky2.0.0；macOS arm64。临时宿主通过源码包软链接运行，**不是独立安装验收**；loopback Fetch 的 window shim 不代表浏览器或 SSR 支持。

在 AE 根目录执行 `pnpm test:stream-generated` 可复现6项专项；`pnpm test:rebuild` 覆盖本轮与已有实现。最终命令结果、计数和源码摘要见[机器记录](./rebuild-stream-generated-20261108.json)，本地原始日志在 `.workbuddy/stream-generated-v3/`。

最终结果：生成专项 **6/6**，完整回归 **478/478**（包含6项新增测试），无跳过或取消；构建、CLI检查和安装装配检查通过。扩大严格项目检查仍为36项诊断，规范化后相比此前基线新增0，不能宣称该检查通过。

| 样例 | 实际核对 |
| --- | --- |
| OAS3.1 生成/严格宿主编译 | 真实正反类型例、参数顺序、header对象、unknown消息、禁止普通调用/withResponse；格式与实际导出检查 |
| OAS3.0 与 Swagger2 | 实际规范化、Orval、生成门面和真实 SSE 调用；运行URL与声明服务器分离 |
| 三入口与实例 | 默认未就绪同步失败、静态/source/工厂、双实例并行、销毁隔离及不回退默认实例 |
| 请求与错误 | 编码 path/deepObject/header、POST JSON、403原始握手体、生成流超限与完整操作上下文 |
| 正式CLI与规范更新 | pull/apply/diff --code/generate、必填query增加、实际宿主调用不兼容提示；diff不改候选/基线/代码，generate不改基线，宿主不兼容不阻断合法采用 |
| 范围失败 | 混合媒体/状态/HEAD/responseType有定位诊断，不生成假 HTTP 或错误消息类型 |

## 4. 继续待完成

- **本记录当时SSE客户端比较为partial**；后续[已知ABI比较](./rebuild-stream-types-20261108.md)已补范围，原机器记录不追改。以下描述本阶段状态：现有比较器只支持已知 HTTP GeneratedOperation ABI；本轮实际新旧 SSE 产物会产生 `CLIENT_TYPE_OPERATION_UNSUPPORTED`，正式报告不得宣布客户端比较 complete/兼容。规范方向性变化报告和真实宿主类型诊断已验证；它们不等于完整 SSE ABI/消息类型比较。
- WS/ticket/关闭码/心跳/发送额度与跨流认证恢复，完整资源压力矩阵，以及可靠消息 schema/decoder 的生成接入仍待实现和验收。
- alpha.7新包、独立安装、真实浏览器、templ/RuoYi流协议、Windows/浏览器版本矩阵及容量校准未执行；templ 原alpha.6归档保持不变。
- 扩大严格项目检查依然未通过，基线遗留36项诊断没有借本轮生成工作掩盖或放宽。最终对照与命令结果见机器记录。DEV-12和E/AC保持开发中。
