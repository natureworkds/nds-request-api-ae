# DEV-17 · 本机浏览器能力缺失诊断

Safari 27.2、Firefox 124.0、Firefox 161.0 各通过 23 项能力诊断，原 Chrome 158.0.8127.88 入口回归也通过相同 23 项，共 92 项。每版实际发生 17 次协议 HTTP、4 次 WS 握手，最后服务端活动 HTTP/SSE/WS 均为 0。[逐项观测与错误消息](dev17-alpha11-native-capabilities-20261126.json)

这里的“能力”指浏览器提供的 fetch、ReadableStream、WebSocket 等 API。每个样例在新页面环境中先屏蔽一个指定 API，再导入实际安装包构建的 SDK 与生成代码。Safari/Firefox 使用新的同源 iframe 隔离样例，恢复被屏蔽属性、完成实例清理后才移除该页面；Chrome 保留原独立标签页执行方式。

## 相同样例的四版结果

| 样例组 | 每版数量 | 观测 |
| --- | ---: | --- |
| 完整浏览器 | 1 | 生成 HTTP、SSE 标记接收、WS 回显成功 |
| 缺少 HTTP 必需能力 | 14 | 初始化时报 API_CAPABILITY_MISSING；凭据读取、fetch 和 WS 创建计数均为 0 |
| 缺少 SSE 或 WS 必需能力 | 5 | 普通 HTTP 先成功，再创建相应流时失败。流创建阶段凭据读取、fetch 和 WS 创建均为 0 |
| 屏蔽 EventSource、AbortSignal.any、Promise.withResolvers | 3 | 分别屏蔽时，生成 HTTP、SSE、WS 仍全部成功 |

14 项 HTTP 反例覆盖 fetch、Request、Response、Headers、URL、URLSearchParams、AbortController、AbortSignal、TextEncoder、structuredClone、Blob、FormData、crypto、crypto.randomUUID。5 项流反例覆盖 ReadableStream、getReader、TextDecoder、decode 和 WebSocket。错误均核对为 config 类、准确执行阶段和 API_CAPABILITY_MISSING。例如缺 fetch 时提示 Missing http capabilities: fetch. Check the browser or host polyfills.

流反例是在普通 HTTP 成功之后重置三项计数，再尝试创建流。父页面的控制请求和采集请求不计入 SDK fetch 指标；服务端独立统计实际协议请求，验证结果与各组调用次数相符。原本已不存在的可选 API 再次屏蔽仍可验证该环境中的缺失路径，未据此推断其原生实现。

## 同包和执行入口

复用同一已安装的 alpha.11，归档 SHA256 为 `55dbee45ed2f32efcbd19243aa26128ec3373c5431adc9c3f76e4a83dcf1e850`。macOS 26.7.3、Node 22.22.2、pnpm 10.29.2。三版原生浏览器的运行器重新核对 69 个已安装客户端模块与原生产 probe.js 摘要，复用[此前严格类型检查和构建](dev17-alpha11-capabilities-20261125.md)。Chrome 回归重新运行严格类型检查和生产构建，保留独立摘要。

Firefox 使用本机重新校验并验证签名后的只读镜像，BuildID 分别为 20240311145044 和 20261118180411。Safari 直接打开真实浏览器并由页面向回环服务报告；此前 WebDriver 未开启的证据继续保留。样例清单、判定函数和能力屏蔽执行器已共享，避免浏览器执行入口分别维护标准。原 Chrome 入口在抽取样例/判定后、统一屏蔽执行器后各回归一次；机器记录保留两次结果。

在 AE 根目录使用 Node 22.22.2，准备好[独立宿主](dev17-alpha11-platform-20261125.md)，保持 9560、9561、9570 空闲。示例 compiled 指向已核对的生产能力探针，Firefox 参数指向实际挂载的应用。

```sh
prepared=.workbuddy/platform-alpha11-ssr-20261125/prepare.json
compiled=.workbuddy/platform-alpha11-capabilities-20261125-current
pnpm test:capabilities-native "$prepared" "$compiled"
pnpm test:capabilities-native "$prepared" "$compiled" --firefox .workbuddy/firefox-rl30-20261125/mount-124.0/Firefox.app
pnpm test:capabilities-native "$prepared" "$compiled" --firefox .workbuddy/firefox-rl30-20261125/mount-161.0/Firefox.app
```

新机器需要先用原 test:platform-capabilities 命令生成对应 probe.js，--run 应选择新的名字，再把 compiled 指向该输出目录。新原生运行器每次自动创建独立输出目录，失败也保存 result.json。

## 验收边界

本轮 92 项均通过。已验证的是上述浏览器 API 缺失与正常调用固定样例，不能替代完整协议、分页/文件下载、Edge、Safari 17.4 或完整平台矩阵。DEV-17 保持开发中，E13、AC-26/27 均保留整项待验状态。

Safari iframe 透明 DOM 移除的[原始反例](dev17-alpha11-safari-realm-20261126.md)与[后续诊断](dev17-alpha11-safari-supported-20261126.md)继续保留。有效 token 鉴权未验证，Windows 留到最后。

分页与文件的后续固定样例见[五版响应验证](dev17-alpha11-browser-responses-20261126.md)，完整平台范围继续待验。

## 修订记录

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.1 | 2026-11-26 | 关联后续五版分页、文件及完整响应固定样例。 |
| v1.0 | 2026-11-26 | 登记三版原生浏览器及 Chrome 回归的 92 项能力样例、共享执行器和零发网边界。 |
