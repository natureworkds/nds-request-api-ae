# DEV-17 · Safari 同页独立应用与取消诊断

Safari 27.2 已完成首期正式支持范围内的同页多应用显式卸载固定样例。两组分别产生 9 次和 11 次 HTTP，结束时服务端活动 HTTP/SSE/WS 均为 0。iframe 只移除 DOM 的清理反例继续保留，根因未确认。[本轮机器记录](dev17-alpha11-safari-supported-20261126.json)

## 正式路径的同包复验

使用 macOS 26.7.3、Node 22.22.2、pnpm 10.29.2、真实 Safari 27.2。复用[已分别安装、生成和构建的宿主](dev17-alpha11-platform-20261125.md)，每组 shell、child-a、child-b 均为独立生产 bundle。本轮重新比对已安装的每个候选客户端模块和所有生产 bundle 摘要，未重做安装或类型检查。

归档 SHA256 为 `55dbee45ed2f32efcbd19243aa26128ec3373c5431adc9c3f76e4a83dcf1e850`，三个宿主各核对 69 个客户端模块。页面在 Safari 中直接执行生产脚本，通过本机回环服务报告结果。协议服务向 SSE 立即写入初始注释字节。

| 固定样例 | 观测 |
| --- | --- |
| 借用与专属实例 | A 显式卸载取消自身 HTTP 与订阅，B 的调用与订阅继续。销毁 A 专属实例后旧门面拒绝，新实例重挂载可用，B 专属实例继续调用。默认实例保持未初始化。共 9 HTTP。 |
| 共享刷新 | 仅 A 卸载、两个借用者都卸载、所有者销毁三组各执行一次刷新回调。前两组发布凭据版本 1；所有者销毁组观察到 aborted、上下文失效，保持版本 0，未使用新凭据发网。 |
| 共享物理流 | A 释放后 B 与所有者继续收到 SSE/WS，借用者回调数为 1、2。B 也释放后所有者保留其订阅，仍各有一条连接。所有者最终释放后归零。 |
| 不兼容绑定 | 实际 2.0.0 实例与序列化对象分别在三个模块中被拒绝，共 6 次拒绝、无新增请求，当前实例随后仍可调用。所有权组合计 11 HTTP、1 WS 升级。 |

同页协作的所有权和显式卸载属于[公共契约 §0.12](../development/request-api-ae-api-surface-contract.md)。同一表格对 iframe/跨窗口透明共享列为首期不作正式支持承诺。此前探针反例保留为范围外的探索结果；这些结果仍需单独调查，不能据此声称 iframe 透明卸载已实现。

## Safari 取消问题的定位进展

本轮继续使用未改动的 alpha.11 进行对照：

- 原生 Fetch 的直接 signal、AbortSignal.any 和 Request 克隆，12 个样例均成功取消。另 8 个丢弃中间 Request/signal、施加有界对象分配压力的样例也成功取消；该压力不能证明实际发生了垃圾回收。
- 独立执行四种 SDK 组合，比较父页面/子页面生成调用、无 signal/子页面 signal，全部完成。失败清理路径未在独立组合中复现。
- 完整流程再次出现失败。父实例已 destroyed，两个活动请求的源 signal 都已 aborted、原因 API_ABORTED，活动请求、保留量和执行槽位仍各为 2，服务端仍有两个请求。断点已缩小到源取消之后的传输或异步收尾。
- 以弱引用观测最终 Fetch signal 的一次完整运行中，HTTP 两组通过，但重连组出现计数变化反例。另一次将最终 Fetch 临时直连父实例 signal 的诊断仍超时，该改写不构成 SDK 修复或验收证据。两项都留存原结果。
- 后续两轮完整流程通过，间歇反例仍未消除。尚不能将原因归于 Ky、浏览器或 SDK。

本轮没有替换产品传输实现。新增取消探针会在诊断结束后主动返回失败样例的服务端 hold，避免后续组合受到残留请求影响；返还之前的失败计数和状态均保留。源 signal、资源计数及最终 Fetch signal 的观测只读，最终 Fetch 包装和 signal 覆盖只在显式诊断入口中使用，不能外推为生产运行方式。

## 复验

在 AE 仓库根目录使用 Node 22.22.2 和上述已准备宿主，保持 9560、9561、9570 空闲。首次直接用 node 启动同页运行器，被既有 process 模块的 pnpm 入口检查拒绝；已登记 pnpm 命令并以该入口实际通过。

```sh
pnpm test:platform-native .workbuddy/platform-alpha11-ssr-20261125/bundles
pnpm test:platform-native .workbuddy/platform-alpha11-ssr-20261125/ownership-20261125
node scripts/verify-iframe-realm-v3.mjs .workbuddy/platform-alpha11-ssr-20261125/bundles/child-a --safari-direct --cancel-only
```

最后一条是诊断收集命令；应检查结果中的 sdkCases.failure 和各原生样例结果，进程完成不等于所有诊断样例达标。Safari WebDriver 远程自动化当前未开启，本轮使用直接打开真实 Safari 的方式，没有更改个人设置。

Safari 的 SSR 客户端 boot 已在[后续双模式样例](dev17-alpha11-native-ssr-20261126.md)通过。Safari 能力缺失诊断已在[后续23项样例](dev17-alpha11-native-capabilities-20261126.md)通过。Safari 的 DOM 移除 HTTP 问题、分页/下载、Safari 17.4 和完整平台矩阵仍未收口。真实 RuoYi 有效 token 鉴权未验证，Windows 留到最后。DEV-17 开发中。

分页与文件的后续固定样例见[五版响应验证](dev17-alpha11-browser-responses-20261126.md)，完整平台范围继续待验。

后续[Firefox 与 Chrome 同页验证](dev17-alpha11-native-bundles-20261126.md)已完成五个通过组，并保留 Firefox124 基础 SSE 建连反例。

## 修订记录

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.4 | 2026-11-26 | 关联同页多浏览器正式路径及 Firefox124 反例。 |
| v1.3 | 2026-11-26 | 关联后续五版分页、文件及完整响应固定样例。 |
| v1.2 | 2026-11-26 | 关联 Safari 能力屏蔽诊断通过，原反例保持。 |
| v1.1 | 2026-11-26 | 关联 Safari SSR 双模式通过，iframe 反例保持。 |
| v1.0 | 2026-11-26 | 登记 Safari 正式同页协作路径通过、原生/SDK 取消诊断及范围外 iframe 反例边界。 |
