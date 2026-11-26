# DEV-17 · 共享 SSE/WS 在重连期间卸载

本次补验共享服务端推送（SSE）与 WebSocket（WS）断线时，子应用能否独立卸载。父页面使用生成 API 创建 SSE 句柄，创建同一实例所属的 WS 客户端，两个同源 iframe 借用句柄。宿主显式释放卸载方的迭代器和回调。[两版浏览器的逐阶段记录](dev17-alpha11-shared-reconnect-20261126.json)

在 macOS 26.7.3、Node 22.22.2 上，Chrome 119.0.6045.105 和 158.0.8127.88 均完成两组。复用已安装的同一 alpha.11，归档 SHA256 为 `55dbee45ed2f32efcbd19243aa26128ec3373c5431adc9c3f76e4a83dcf1e850`；每轮比对 69 个客户端模块，运行严格类型检查和生产构建。[安装来源](dev17-alpha11-platform-20261125.md)

## 两组对照

初次建连后，A、B 都收到同一条 SSE 和 WS 回显。服务端结束 SSE 响应，以关闭码 4000 关闭 WS。两个句柄实际进入 reconnecting 后才开始卸载。配置允许 1 次重连，基础与最大延时均为 600 毫秒，运行时仍使用其随机延时。

| 操作 | 实测结果 |
| --- | --- |
| 只卸载 A | A 释放自己的迭代器与回调，移除 iframe。B 保留订阅，两个句柄重新进入 open。服务端累计各 2 次 SSE GET、ticket POST 和 WS 升级。B 接收第二条 SSE、主动发送第二条 WS 并收到回显。A 回调计数停在 1，B 为 2。 |
| 重连等待期间卸载 A、B | 两个句柄进入 closed。等待 1 秒后仍为 closed，服务端累计各 1 次 SSE GET、ticket POST 和 WS 升级，未发生第二次建连或 ticket 请求。 |
| 最后释放与实例销毁 | 两组最终服务端 SSE/WS 各为 0，SDK 所测 11 项资源计数全为 0。父实例销毁后的结果同样归零。 |

两组都向宿主错误监听器报告两项 `API_NETWORK_FAILED`，消息分别为 `SSE stream ended; reconnecting` 与 `WS connection ended`。这些预期断线信号与阶段快照一起保存，恢复成功后的回调仍可收到新消息。初次共 8 个消费者计数包含 6 个数据订阅和 2 个错误监听；A 释放后为 5，最后释放后为 0。该计数来自候选包内部状态的只读观测。

本轮同时复跑之前的 16 次生成 HTTP 调用、显式释放与仅移除 DOM 的长连接样例。测试完成后，所有回环服务的活动 HTTP/SSE/WS 均为零。[DOM 自动退订未成立的原记录](dev17-alpha11-iframe-dom-20261125.md)和[在途 HTTP 负例](dev17-alpha11-iframe-http-dom-20261126.md)继续保留。

## 复现与范围

在 AE 仓库根目录使用 Node 22.22.2 和上述已安装的宿主。CHROME119 指向本机最低版可执行文件。每轮使用新的输出目录，原始 result.json 保留本次阶段、错误与服务端记录。

```sh
host=.workbuddy/platform-alpha11-ssr-20261125/bundles/child-a
node scripts/verify-iframe-realm-v3.mjs "$host" "$CHROME119"
node scripts/verify-iframe-realm-v3.mjs "$host"
```

已验证范围为同源显式借用、文本消息、一次可恢复断线和重连延时内的显式释放。父实例在重连等待期间销毁的对照见[后续实测](dev17-alpha11-reconnect-owner-destroy-20261126.md)。多次断线、断线期间消息补发、真实后端 ticket、跨源 iframe、其他浏览器的此场景和完整平台矩阵仍未验证。有效 token 鉴权保持未验证，Windows 留到最后。DEV-17 继续开发。

## 修订记录

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.1 | 2026-11-26 | 关联重连等待期间所有者销毁与私有实例隔离的后续样例。 |
| v1.0 | 2026-11-26 | 登记双版本的兄弟恢复与所有借用者释放对照、预期网络错误和最终资源计数。 |
