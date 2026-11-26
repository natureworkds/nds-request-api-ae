# DEV-17 · 重连等待期间销毁父实例

在 SSE 与 WS 都进入 reconnecting 后，销毁所有者的共享实例，可以终止两个 iframe 的待接收操作和重连等待。Chrome 119.0.6045.105 与 158.0.8127.88 在 macOS 26.7.3 上均通过此次固定样例。[机器记录](dev17-alpha11-reconnect-owner-destroy-20261126.json)

使用同一 alpha.11 的已安装宿主，归档 SHA256 为 `55dbee45ed2f32efcbd19243aa26128ec3373c5431adc9c3f76e4a83dcf1e850`。每轮核对 69 个客户端模块，在 Node 22.22.2 下执行严格类型检查与生产构建。SSE 使用生成的 API，WS 使用所属实例的 ticket 客户端。[安装来源](dev17-alpha11-platform-20261125.md)

## 实测步骤与结果

1. 父页面创建共享实例和两种长连接。两个同源 iframe 借用同一对句柄，先完成一次 SSE 接收与 WS 收发。
2. 服务端结束 SSE 响应，并以关闭码 4000 关闭 WS。两个句柄都进入 reconnecting 后，A、B 各自等待下一条 SSE 和 WS，共四项待接收操作。
3. 此时直接销毁父实例，尚未释放消费者或移除 iframe。四项待接收操作都被拒绝，错误码为 `API_ABORTED`，消息为 `Instance destroyed`。
4. 等待 1 秒后，两种句柄均为 closed。服务端此场景仍只有 1 次 SSE GET、1 次 ticket POST、1 次 WS 升级。没有第二次建连。SDK 所测 11 项计数全部为零，服务端活动 SSE/WS 也为零。
5. B 用旧 WS 句柄再发送时，同样得到 `API_ABORTED`。B 的生成工厂绑定独立实例后，echo 返回 HTTP 200 和正确 label。

在重连等待时，服务端物理连接已结束，但 SDK 仍为两个句柄保留连接额度，共计 2，消费者计数为 8。销毁后这些额度与消费者均归零。8 个消费者包含 6 个数据订阅和 2 个错误监听。测试通过只读内部状态观测 11 项资源，不能据此断言整个分离页面的 JavaScript 堆已被回收。

宿主错误监听器各记录一次 SSE/WS 的 `API_NETWORK_FAILED`，随后分别记录实例销毁的 `API_ABORTED`。原回调只收到销毁前的消息。完整错误和阶段快照已保留。运行器同时复跑此前的共享重连与所有消费者释放对照、DOM 移除场景以及 17 次生成 HTTP 调用，最终回环服务的 HTTP/SSE/WS 活动数均为零。

## 复现与未验证范围

在 AE 仓库根目录使用 Node 22.22.2 和上述已安装宿主，CHROME119 指向最低版可执行文件。每次运行创建新的 .workbuddy/iframe-alpha11-* 目录，原始 result.json 记录本次所有场景。

```sh
host=.workbuddy/platform-alpha11-ssr-20261125/bundles/child-a
node scripts/verify-iframe-realm-v3.mjs "$host" "$CHROME119"
node scripts/verify-iframe-realm-v3.mjs "$host"
```

重连配置允许 1 次，基础和最大延时均为 600 毫秒。已验证的是等待期间销毁；重连 ticket 已发出时销毁已另行补验，见[ticket 在途实测](dev17-alpha11-ticket-inflight-destroy-20261126.md)。反复断线、真实后端 ticket、其他浏览器和完整平台仍待验。真实 RuoYi 有效 token 鉴权保持未验证，Windows 留到最后。DEV-17 开发中。此前[自动退订负例](dev17-alpha11-iframe-dom-20261125.md)、[自动取消负例](dev17-alpha11-iframe-http-dom-20261126.md)与[ticket 响应头失败证据](dev17-alpha11-iframe-streams-20261125.json)继续保留。

## 修订记录

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.1 | 2026-11-26 | 关联 ticket 已发出时的后续原生传输验收。 |
| v1.0 | 2026-11-26 | 登记重连期间所有者销毁、四项读取拒绝、旧发送拒绝、私有实例隔离与资源归零。 |
