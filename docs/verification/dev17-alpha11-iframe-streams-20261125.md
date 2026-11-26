# DEV-17 · 同源 iframe 共享 SSE 和 WebSocket

同一父页面创建一个 AE 实例，通过生成的 `events.stream()` 打开服务端推送（SSE）句柄，通过 `createWsClient` 创建双向通信（WebSocket，简称 WS）句柄。两个同源 iframe 分别加载生产 bundle，在各自的 JavaScript 环境中借用父页面的活句柄。每个 iframe 订阅一个 SSE 迭代器、一个 WS 迭代器和一个 WS 消息回调。卸载时，宿主显式注销回调、释放迭代器，再移除 iframe。

macOS 上的 Chrome 119.0.6045.105 和 158.0.8127.88 均通过下列两组对照。每组服务端只接受一次 SSE GET、一次 ticket POST 和一次 WS 升级，路径均属于父实例的 backend origin。服务端记录和浏览器句柄状态逐阶段对应。[四轮机器记录](dev17-alpha11-iframe-streams-20261125.json)

| 观察点 | 只有 A、B 订阅 | 父页面也独立订阅 |
| --- | --- | --- |
| 初次收发 | A 发出 WS 消息，A、B 均收到回显和同一条 SSE 推送 | 三方均收到 |
| A 释放并移除 | B 主动发第二条 WS 消息并收到回显，也收到第二条 SSE。A 的回调累计 1 次，已释放的迭代器返回 done | B 与父页面均继续收到，两条物理连接各保持 1 条 |
| B 释放并移除 | 两个句柄进入 closed，服务端活动 SSE/WS 各为 0 | 两个句柄仍为 open，父页面继续收到第三条 SSE，并完成第三次 WS 收发 |
| 最后一个实际订阅释放 | 最后一个订阅来自 B | 父页面释放其回调和迭代器后，两条物理连接归零 |

两组中，**最后一个订阅释放时父实例均为 ready**。浏览器仍持有句柄引用。探针在显式关闭句柄、销毁父实例之前核对两端状态。服务端 WS 库记录的 close code 均为 1005（未收到状态码），每组累计升级次数仍为 1。宿主可以根据自身是否需要持续接收来决定是否保留父页面订阅。

## 复现与失败记录

在 AE 仓库根目录使用 Node 22.22.2 和[已准备的独立宿主](dev17-alpha11-platform-20261125.md)。复用已安装的 `3.0.0-alpha.11`，归档 SHA256 为 `55dbee45ed2f32efcbd19243aa26128ec3373c5431adc9c3f76e4a83dcf1e850`。探针逐一核对 69 个客户端模块，然后执行严格类型检查、生产构建及浏览器调用。CHROME119 指向本机最低版可执行文件。

```sh
host=.workbuddy/platform-alpha11-ssr-20261125/bundles/child-a
node scripts/verify-iframe-realm-v3.mjs "$host" "$CHROME119"
node scripts/verify-iframe-realm-v3.mjs "$host"
```

两版首轮均在同一点停止。夹具的 ticket 响应缺少 `Cache-Control: no-store`，SDK 提示 `Expected a nonexpired, short-lived, noncacheable WS ticket`。每版收到 1 次 ticket POST、0 次 WS 升级。为夹具补上响应头后复验，两版各完成 2 组长连接验证和既有 8 次生成 HTTP 调用。机器记录保存每次原始结果摘要、首轮错误与服务端计数、最终逐阶段快照和各方回调记录。

本轮覆盖显式释放、同源直接引用、文本事件及无自动重连的回环协议。仅移除 DOM 的情况见[同包后续实测](dev17-alpha11-iframe-dom-20261125.md)。跨源 iframe、其他浏览器的 iframe 和真实 RuoYi 有效 token 鉴权仍未验证。Windows 留到最后。DEV-17 开发中。

## 修订记录

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.1 | 2026-11-25 | 关联仅移除 DOM 的后续对照，保留原 ticket 失败。 |
| v1.0 | 2026-11-25 | 登记同包双版本的连接归属、兄弟收发、两种最后释放顺序及首轮 ticket 失败。 |
