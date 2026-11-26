# DEV-17 · 移除 iframe 时的在途生成 HTTP 请求

同源 iframe 借用父实例调用生成 API 时，宿主应在卸载阶段取消其请求。本次在 macOS 26.7.3 的 Chrome 119.0.6045.105 和 158.0.8127.88 实测，直接移除 DOM 后在途请求继续执行。兄弟 iframe 能继续调用；父实例销毁后，在途请求结束，服务端和 SDK 所测资源归零。[逐轮结果](dev17-alpha11-iframe-http-dom-20261126.json)

## 同包与样例

使用已安装的同一 `3.0.0-alpha.11` tarball，SHA256 为 `55dbee45ed2f32efcbd19243aa26128ec3373c5431adc9c3f76e4a83dcf1e850`。每轮核对 69 个客户端模块，通过 Node 22.22.2 的 TypeScript strict 检查和生产构建后调用生成 API。该宿主的安装来源见[独立宿主记录](dev17-alpha11-platform-20261125.md)。

两版各执行两组，分别省略请求 signal，以及传入子 iframe 创建的 AbortController.signal。两组都只移除 DOM、清空探针的 frame 引用，没有调用 abort。父实例创建在顶层页面；子页面自己的生成工厂显式绑定它。每组 A 发出两个 hold 请求，B 发出一个 hold 请求。服务端接收三个请求后才开始移除。

| 时点 | 两版的两组共同结果 |
| --- | --- |
| 移除 A，等待 1 秒 | 三个 hold 均未取消。服务端在途 3，SDK 活动请求、保留请求与执行槽位均为 3。 |
| B 调用及 A 响应 | B 的生成 echo 返回 HTTP 200 与正确 label。服务端显式返回 A 的一个 hold 后，已移除页面发起的 Promise 收到准确响应体。剩余两个 hold 仍在途。 |
| 再移除 B，等待 1 秒 | DOM 中 iframe 为 0，服务端和 SDK 在途计数均为 2。两个请求仍未完成。 |
| 父实例 destroy | 两个请求返回 `API_ABORTED`，消息为 `Instance destroyed`。父实例为 destroyed，服务端在途请求为 0，SDK 所测 11 项计数均为 0。 |

每组严格核对 4 次服务端业务请求均指向父实例路径，未出现重复请求。每版本轮新增 8 次生成调用，并复跑此前的 8 次绑定验证、SSE/WS 显式释放与仅移除 DOM 场景。服务端最后活动 HTTP/SSE/WS 均为零。

**验收边界。** 自动取消在上述 DOM 移除样例中未成立，其观测作为负例保留。兄弟调用、已移除页面请求继续收到响应和父实例销毁清理已验证。资源计数来自固定 alpha.11 内部状态的只读检查，11 项包括连接、消费者、缓冲、清理回调、活动请求、总保留、共享工作、origin 保留与控制请求、执行槽位、排队长度。长期超时行为、浏览器关闭、跨源 iframe、其他浏览器此场景以及垃圾回收后的堆保留仍未验证。有效 token 鉴权保持未验证，Windows 留到最后，DEV-17 继续开发。

## 复现

在 AE 根目录使用 Node 22.22.2 和上述独立宿主。CHROME119 指向本机 Chrome 119 可执行文件。运行器为每次测试新建 .workbuddy/iframe-alpha11-* 目录，写入原始 result.json，失败时也保留错误和服务端记录。

```sh
host=.workbuddy/platform-alpha11-ssr-20261125/bundles/child-a
node scripts/verify-iframe-realm-v3.mjs "$host" "$CHROME119"
node scripts/verify-iframe-realm-v3.mjs "$host"
```

本轮两版测试均完成。前轮 SSE/WS 的 ticket 响应头失败记录保留在[长连接验收](dev17-alpha11-iframe-streams-20261125.json)，仅移除 DOM 的长连接负例保留在[长连接 DOM 观测](dev17-alpha11-iframe-dom-20261125.md)。

## 修订记录

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.0 | 2026-11-26 | 登记无 signal 与子页面 signal 两组的在途请求、兄弟调用、移除后的响应及父实例销毁清理。 |
