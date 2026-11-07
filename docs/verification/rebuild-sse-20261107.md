# DEV-12：SSE 源码与有界消费者验证

用途：记录本轮真正实现和验证的 SSE 范围，作为下一轮继续生成 `.stream`、WS/ticket 和宿主验收的起点。本文不是完整 DEV-12 或安装候选验收报告。

## 修订记录

| 版本 | 日期 | 修订内容 |
| --- | --- | --- |
| v1.0 | 2026-11-07 | SSE 运行时、共享存储/消费者、真实 loopback 协议及声明类型验证；保留生成、WS、安装、浏览器和 templ 的未验边界。 |

## 1. 版本和复现入口

- 基线：AE `feat/nds-api-rebuild@6443a66653302e148d9548f66cb5d43af872e350`；本轮源码版本进入 `3.0.0-alpha.7`，**未打包、未发布、未推送**。
- 已有 alpha.6 归档及其 SHA 不变；templ 继续使用已验证的 alpha.6，没有将本轮源码测试冒充同一 tarball 验收。
- 本机 macOS arm64，Node 22.22.2、pnpm 10.29.2、TypeScript 6.0.3、Ky 2.0.0。HTTP 测试使用 Node 原生 Fetch 加显式 `window.location` 夹具；这不等于真实浏览器或服务端 SSR 支持。
- 从 AE 仓库根目录，在上述 Node 环境运行 `pnpm test:sse`；完整已有实现回归入口为 `pnpm test:rebuild`。汇总见本目录同名 JSON，本地原始输出位于 `.workbuddy/sse-v3/`。

## 2. 本轮实现

| 内容 | 源码 / 可复查测试 |
| --- | --- |
| `createSseClient`、惰性创建、幂等 connect、首次 next 自动连接、终态不可复活 | `ae/src/client/sse.ts`、`tests/sse-v3-runtime.test.mjs` |
| 配置快照、origin/句柄覆盖、显式请求及重放资格 | `streams/sse-config.ts`、`tests/sse-v3-replay.test.mjs` |
| Ky HTTP 握手、重定向阻断、取消和认证、握手后释放 HTTP 许可 | `core/request.ts` 的私有 `OpenResponse`、`streams/sse-reader.ts` |
| 逐字节 UTF-8、BOM、CR/LF/CRLF、多行 data、空/NUL id、retry、EOF 丢弃未完事件 | `streams/sse-parser.ts`、`tests/streams-v3-parser.test.mjs` |
| 总连接/接收存储、原始 backing buffer、共享消息仅计一次 | `streams/resources.ts`、`tests/streams-v3-consumers.test.mjs` |
| 独立有界消费者、最多一个 pending next、慢消费者局部终止、停滞期限、错误只抛一次 | `streams/consumers.ts`、SSE 真实 HTTP 测试 |
| 声明文件中默认 unknown、decoder 推导、rawData 文本和控制方法 | `tests/sse-v3-types.test.mjs`，检查真实编译输出及类型正反例 |

实现按职责分为配置、解析、存储计量、消费者和读取循环，没有另建业务事件总线或连接池。一个句柄独占物理连接；error 监听也占消费者额度。最后一个数据消费者离开会关闭连接；仅显式 connect 尚未订阅时，连接仍占额度，但 AE 不主动读取正文。

AR-03 职责评估：`core/state.ts` 的 HTTP 许可、`core/control-work.ts` 的宿主工作额度及本轮 `streams/resources.ts` 都有一次性归还，但归还时点分别为调用结束、实际 Promise 结束、物理存储最后引用释放。保留各自所有者，避免用一个通用池把逻辑结束与物理结束混为一谈；流内解析和消费者统一复用 StreamBudget/StreamFrame，不再各建总字节账。格式化后新源码按职责控制在300非空行内，不增加治理豁免。

解析 chunk 时按整个 backing allocation 留存计量，小切片不提前减账。解析字段与完成事件也计量；各消费者只记自己的逻辑条数/原始 data 字节，底层消息引用最后释放才归还实例存储。所有消费者都满时暂停读取；部分消费者满、其他人有需求时，结束慢消费者并继续交付。超限/停滞明确带 `gapPossible`，不自动重连。

默认 decoder 输入是 SSE 的 data 文本；未配置时 data 的 TypeScript 类型仍为 unknown。同步 decoder 抛错是 `API_PARSE_FAILED`；非法 Promise 结果是配置错误，其实际工作占额保留至 Promise 结束。原始文本字节不是任意解码对象的堆大小。

## 3. 宿主使用与服务端约定

下面是**下一候选的直接 SSE 入口示例**。当前已安装 alpha.6 没有 `/sse`，不要直接复制到仍用 alpha.6 的 templ。生成 `.stream` 尚未接通，此示例不是要求普通宿主以后逐接口手写路径。

```ts
import { getNdsRequest, ApiError } from 'quasar-app-extension-nds-request-api';
import { createSseClient } from 'quasar-app-extension-nds-request-api/sse';

// 在客户端 boot 已完成后调用，复用宿主已有 origins 和认证配置。
const events = createSseClient(getNdsRequest(), {
  origin: 'main',
  path: '/events',
  reconnect: false
});
const stopObserving = events.onError(error => console.warn(error.toJSON()));
try {
  for await (const event of events) {
    // rawData 是文本；data 默认 unknown。需要模型时显式提供同步 decoder。
    console.info(event.event, event.rawData.length);
  }
} catch (error) {
  if (ApiError.is(error)) console.warn(error.errorCode);
  else throw error;
} finally {
  events.close();
  stopObserving();
}
```

服务端成功返回 HTTP 200 和 `Content-Type: text/event-stream`，每个事件以空行结束，例如 `id: 12\ndata: hello\n\n`；可以用注释心跳，但不能把注释累计为业务事件。HTTP 204 表示结束，不重连。代理应允许及时刷新输出；其超时、缓存、缓冲行为仍需真实部署验收。

Last-Event-ID 使用 UTF-8 字节，空 id 清空，NUL id 忽略；它表示解析恢复游标，不是业务 ACK。协议依据为 [WHATWG SSE 处理与解析标准](https://html.spec.whatwg.org/multipage/server-sent-events.html#parsing-an-event-stream)。本轮按 AE C39 拒绝重定向，不继承 EventSource 的自动跳转行为。

缺省重连候选参数：句柄生命周期最多 5 次，1/2/4/8/16 秒起点、30 秒封顶，jitter 为 0.8–1.2；不因短暂 open 重置总次数。服务端合法 retry 限在 1–30000ms（显式 maxDelayMs 可覆盖上限），不允许无界瞬时循环。取消、配置/解析/认证/资源/重定向终止不走网络重连。POST 还必须通过明确安全重放及可重建请求体检查。已接纳队列在网络恢复时保序保留；手工 close 和资源终止会释放缓存，宿主应按服务端 replay 窗口/业务检查点恢复。

## 4. 结果与边界

- 解析器、真实 HTTP、消费者和真实声明类型专项 **24/24**，完整新实现回归 **472/472**（含上述24项），没有跳过或取消；最终计数与命令结果见同名 JSON。
- 额外执行 `tsc -p ae/tsconfig.json --noEmit`，在基线和本轮均得到 **36 项**诊断，规范化后新增为 **0**；这项扩大严格检查**未通过**。基线用 `git archive 6443a66 ae` 建立隔离副本，分别装配同一 root/AE node_modules 后比较；不能用最初缺依赖的隔离结果认定基线错误数。诊断包括既有 CLI/core 的 exactOptionalPropertyTypes/noUncheckedIndexedAccess 问题，后续工程检查需处理，不能用构建成功覆盖。
- 源码构建、`check:cli`、`check:integration` 与上述扩大严格检查分开记录；没有修改检查配置来隐藏诊断。
- **未实现/未验收：**生成 SSE `.stream` 及其真实规范/CLI/宿主调用；WS/ticket/4401/4403/心跳/发送额度；跨 HTTP/SSE/WS 的完整认证恢复；实际新 tarball/独立宿主、浏览器、templ、RuoYi 推送协议；Windows、最低/稳定浏览器矩阵和完整 E7/E24/E25/E26。
- SSE 当前仅验证在读取、发布和重连边界检查认证会话，不将这一局部证据说成全部流认证生命周期已验收。完整公开流 ABI、服务端协议与其他资源样例继续按架构和契约补齐。
- P0 默认容量及本轮重连参数都没有生产压力校准；DEV-12/E/AC 仍为开发中。
