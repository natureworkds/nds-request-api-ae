# DEV-17 · 同源 iframe 的实例绑定与卸载

在 macOS 26.7.3、Node 22.22.2 上，Chrome 119.0.6045.105 与 158.0.8127.88 各通过 8 次真实生成 API 调用。两个版本的服务端记录均为 5 次 echo、3 次 hold。每个实例使用同名 backend origin 和不同路径前缀，服务端逐条核对实际使用的实例。两版结果、响应体字段、HTTP 状态、错误消息和服务端请求记录见[机器记录](dev17-alpha11-iframe-realm-20261125.json)。

## 同包与宿主

复用[独立宿主安装记录](dev17-alpha11-platform-20261125.md)中的 child-a 安装与已生成的 API。归档 SHA256 为 `55dbee45ed2f32efcbd19243aa26128ec3373c5431adc9c3f76e4a83dcf1e850`。每次运行逐个比对已安装包的 69 个客户端模块，针对真实生成门面运行 TypeScript strict 检查，然后构建生产 bundle。父页面、A、B 及重新挂载的 iframe 从同一台回环服务器加载同一 bundle，在各自的全局环境分别执行。探针核对同源、不同 Object 构造器和不同工厂函数。

| 场景 | 两个版本的观测 |
| --- | --- |
| 双向绑定 | A 的生成工厂绑定父实例，命中父实例路径。父页面的生成工厂绑定 A 的实例，命中 A 的路径。两次均收到 HTTP 200 和相应 label。 |
| 三项并发 | A 和 B 各借用父实例发起一个 hold，父页面用 A 的专属实例发起第三个。三个均已到达服务端才开始卸载。 |
| 卸载 A | 宿主先取消 A 借用期间的工作，再销毁 A 的专属实例并移除 iframe。两次取消均报告 `API_ABORTED`，消息分别为 `Request cancelled` 和 `Instance destroyed`。服务端观察到仅 B 的 hold 仍活动。B 完成该请求后继续用父实例成功调用 echo。 |
| 旧绑定与重挂载 | 父页面保留的 A 旧门面返回 `API_INSTANCE_DESTROYED`。新 iframe 的专属实例 ID 与 A 不同，新调用命中新实例路径。父实例销毁后，其旧引用同样被拒，B 的专属实例仍可发起请求。清理完成后服务端活动请求为零。 |
| 序列化与缺省门面 | 浏览器对活实例执行 structuredClone 和 postMessage 均抛出原生 `DataCloneError`。将仅保留 id 和 runtimeProtocol 的普通对象交给工厂得到 `API_INSTANCE_INVALID`。未初始化的静态门面返回 `API_DEFAULT_NOT_READY`。负例没有新增业务请求，各活动页面的默认实例状态均为 uninitialized。 |

## 复现与证据边界

在 AE 仓库根目录使用上述独立宿主，CHROME119 指向最低版浏览器可执行文件。每次运行将生产构建与原始 result.json 写入新的 .workbuddy/iframe-alpha11-* 目录。

```sh
host=.workbuddy/platform-alpha11-ssr-20261125/bundles/child-a
node scripts/verify-iframe-realm-v3.mjs "$host" "$CHROME119"
node scripts/verify-iframe-realm-v3.mjs "$host"
```

首轮 Chrome 158 在页面导航切换时中止 CDP 求值，报 `Execution context was destroyed`，业务请求数为 0。修正探针的就绪等待后完成初测，再加入独立实例路径、postMessage 负例和服务端关闭观测，完成上述双版本复验。机器记录分别保存首轮失败、初测和两版最终结果。

本次覆盖同源页面直接传递活实例引用、显式清理后的 HTTP 行为。仅移除 DOM 时的在途 HTTP 已补验，见[后续观测](dev17-alpha11-iframe-http-dom-20261126.md)。跨源 iframe、其他浏览器的 iframe、真实 RuoYi 有效 token 鉴权均未验证。Windows 留到最后。跨 realm 的 SSE/WS 已另行完成双版本固定样例，见[长连接补验](dev17-alpha11-iframe-streams-20261125.md)。DEV-17 继续开发，跨上下文透明共享的产品边界见[平台支持契约](../development/request-api-ae-api-surface-contract.md)。

## 修订记录

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.3 | 2026-11-26 | 关联同包生成 HTTP 的 DOM 移除和父实例销毁观测。 |
| v1.2 | 2026-11-25 | 区分普通 HTTP 待验范围与[长连接 DOM 移除实测](dev17-alpha11-iframe-dom-20261125.md)。 |
| v1.1 | 2026-11-25 | 关联同包 SSE/WS 后续补验。 |
| v1.0 | 2026-11-25 | 登记双版本同包实测、错误归属、首轮失败及未验证范围。 |
