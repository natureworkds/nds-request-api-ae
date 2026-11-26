# DEV-17 · 仅移除同源 iframe 后的 SSE/WS

宿主需要在卸载子页面时释放自己的订阅。此次实测中，直接调用 `iframe.remove()` 后，已移除页面登记的 WebSocket 回调仍会执行。只要父实例继续运行，服务端推送（SSE）和 WebSocket（WS）都能继续占用连接。宿主在 A 卸载时可以注销 A 的回调并释放 A 的迭代器，保留 B 借用的连接；整组应用退出时可由所有者销毁父实例。[显式释放对照](dev17-alpha11-iframe-streams-20261125.md)

## 本机观测

在 macOS 26.7.3 的 Chrome 119.0.6045.105 和 158.0.8127.88 上各运行两次。父实例创建生成 API 的 SSE 句柄和 WS 客户端；A、B 两个同源 iframe 各登记一个 SSE 迭代器、一个 WS 迭代器、一个 WS 回调，共 6 个消费者。父页面持有句柄，没有订阅。移除时只删除 DOM 元素，并清空探针中对应的 frame/consumer 引用。父页面的观测器仅记录回调的文本标记。每轮此场景只产生 1 次 SSE GET、1 次 ticket POST、1 次 WS 升级。[逐轮观测与原始结果摘要](dev17-alpha11-iframe-dom-20261125.json)

| 时点 | 客户端和服务端观测 | 回调与收发 |
| --- | --- | --- |
| A、B 均挂载 | 服务端 SSE/WS 各 1 条，SDK 登记 6 个消费者，缓冲 0 B | 两个 iframe 均收到 SSE 与 WS 回显 |
| 仅移除 A | 两句柄 open，消费者仍为 6，缓冲 19 B | B 发送 WS 并收到回显，也收到第二条 SSE；已移除的 A 仍执行 WS 回调 |
| 再移除 B，等待 1 秒 | DOM 中 iframe 为 0，服务端 SSE/WS 各 1 条，消费者 6，缓冲 19 B | 父实例仍为 ready |
| 无 iframe 时再发送一个标记 | 父页面使用原 WS 句柄发送，服务端同时推送 SSE。250 毫秒后缓冲为 44 B | 服务端收到 WS 消息；A、B 的旧 WS 回调都记录了回显 |
| 仅调用父实例 destroy | 父实例 destroyed、两句柄 closed。服务端活动 SSE/WS 各 0，实测 WS 关闭码 1005 | SDK 连接、消费者、缓冲、清理回调、活动请求及请求队列等 11 个计数均为 0 |

**验收判定。** 兄弟 iframe 的实际收发、父实例销毁后的两端清理均已验证。“移除 DOM 即自动退订”在两个版本上均未成立。使用父实例销毁后的计数时，观测发生在测试收尾调用句柄 close 之前。实例计数取自同一候选包的只读内部状态，不能据此断言分离的 JavaScript 环境已被垃圾回收。测量窗口之外的长期行为、跨源 iframe、其他浏览器的此场景、真实 RuoYi 有效 token 鉴权均未验证。Windows 留到最后。

## 复现

在 AE 仓库根目录使用 Node 22.22.2 和[已安装 alpha.11 的独立宿主](dev17-alpha11-platform-20261125.md)。探针核对 tarball 的 SHA256 与 69 个已安装的客户端模块，然后运行严格类型检查、生产构建、生成 HTTP 调用、显式释放对照和本页的 DOM 移除场景。CHROME119 指向本机 Chrome 119 可执行文件。

```sh
host=.workbuddy/platform-alpha11-ssr-20261125/bundles/child-a
node scripts/verify-iframe-realm-v3.mjs "$host" "$CHROME119"
node scripts/verify-iframe-realm-v3.mjs "$host"
```

每次生成独立 result.json。首次观察与加入回调、消费者计数断言后的复验均完成；机器记录保留四轮自动退订未成立的观测。前轮 ticket 响应头缺失导致的失败仍保存在[原验证记录](dev17-alpha11-iframe-streams-20261125.json)。

## 修订记录

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.0 | 2026-11-25 | 记录两个浏览器版本中移除 DOM 后继续收发、旧回调和缓冲仍在、父实例销毁后归零的对照。 |
