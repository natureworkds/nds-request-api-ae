# DEV-17 · 重连 ticket 已在途时销毁父实例

在同一 alpha.11 中，父实例销毁会中止正在获取的 WebSocket（WS）重连 ticket。Chrome 119.0.6045.105 与 158.0.8127.88 在 macOS 26.7.3 上均完成两组实测。[逐阶段机器记录](dev17-alpha11-ticket-inflight-destroy-20261126.json)

使用[原独立宿主安装](dev17-alpha11-platform-20261125.md)，归档 SHA256 为 `55dbee45ed2f32efcbd19243aa26128ec3373c5431adc9c3f76e4a83dcf1e850`。每轮核对 69 个客户端模块，使用 Node 22.22.2 严格类型检查和生产构建。SSE 使用生成 API，WS 归属同一父实例。两个同源 iframe 各自借用共享句柄。

## 在途阶段与结果

初次收发成功后，服务端以关闭码 4000 断开 WS，并结束 SSE。两个句柄进入 reconnecting 后，探针等待服务端实际接收第二次 ticket POST。此时 SDK 内仍有活动请求、共享工作和 origin 控制请求计数，再执行父实例销毁。每组均配置最多 1 次重连，基础和最大等待均为 600 毫秒。

| 被暂停的位置 | 原生传输观测 | 销毁后结果 |
| --- | --- | --- |
| 服务端已完整读取 ticket POST，未返回响应头 | 服务端记录 1 个暂停中的响应；父实例销毁后记录未完成响应的连接关闭 | 服务端随后尝试补完响应，观察 1 秒，未产生第二次 WS 升级 |
| 已发送响应头及响应体前 12 个字符，剩余部分暂缓 | SDK 无法从片段取得完整 ticket；父实例销毁后服务端记录连接关闭 | 服务端随后尝试写入剩余响应体，观察 1 秒，未产生第二次 WS 升级 |

两组的 A、B 各等待一条 SSE 和一条 WS 数据，共四项操作，全部返回 `API_ABORTED` / `Instance destroyed`。旧 WS 再发送也返回同一错误。两个句柄均 closed，实例为 destroyed。服务端活动 SSE/WS、暂停 ticket 响应数和 SDK 所测 11 项资源计数全部为 0。兄弟 iframe 用独立实例调用生成 echo 返回 HTTP 200 和正确 label。

SSE 的重连与 ticket HTTP 请求并行。Chrome 119 的响应体暂停组在销毁时 SSE 仍处于重连阶段，其余三组 SSE 已恢复。每组都以销毁前的实际计数为参照，销毁后 SSE GET、ticket POST 和 WS 升级均未增加。报告保留这个时序差异。

## 复现与证据边界

在 AE 根目录使用 Node 22.22.2 和上述宿主，CHROME119 指向真实最低版浏览器可执行文件。每次运行创建新目录，并持久化原始 result.json。运行器复跑先前样例，本轮每版合计 19 次生成 HTTP 调用，所有回环连接最终归零。

```sh
host=.workbuddy/platform-alpha11-ssr-20261125/bundles/child-a
node scripts/verify-iframe-realm-v3.mjs "$host" "$CHROME119"
node scripts/verify-iframe-realm-v3.mjs "$host"
```

服务端的补完尝试发生在浏览器取消原生 HTTP 传输之后。本轮证明中止请求后未复活句柄；取消后仍向 SDK 交付完整成功响应的受控传输、真实后端 ticket、反复断线、其他浏览器及完整平台仍未验证。资源计数来自只读内部状态，堆回收不在本次验收范围。有效 token 鉴权保持未验证，Windows 留到最后。DEV-17 开发中。

本轮两版均完成，预期的网络及取消错误已写入机器记录。[此前 ticket 响应头失败](dev17-alpha11-iframe-streams-20261125.json)、[自动退订负例](dev17-alpha11-iframe-dom-20261125.md)和[自动取消负例](dev17-alpha11-iframe-http-dom-20261126.md)继续保留。

## 修订记录

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.0 | 2026-11-26 | 登记响应头和部分响应体两种 ticket 在途销毁、服务端补完尝试及原生取消的验证边界。 |
