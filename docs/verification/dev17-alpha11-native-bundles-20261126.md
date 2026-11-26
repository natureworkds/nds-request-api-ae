# DEV-17 · Firefox 与最低版 Chrome 的同页独立应用

本轮使用同一 alpha.11 复验正式范围内的同页独立生产 bundle。Firefox 161、Chrome 119 的实例隔离和共享所有权两组均通过；Firefox 124 的共享所有权组通过，基础实例组在第二条同址 SSE 建连处超时，列为未达标。[每组结果与服务端记录](dev17-alpha11-native-bundles-20261126.json)

## 同包与结果

复用[先前已分别安装并构建的 shell、child-a、child-b](dev17-alpha11-platform-20261125.md)。每组重新核对三个安装目录各 69 个客户端模块，以及全部实际生产 JS 摘要。没有替换候选、重新生成 DTO 或改动旧生产 bundle。归档 SHA256 为 `55dbee45ed2f32efcbd19243aa26128ec3373c5431adc9c3f76e4a83dcf1e850`。

在 macOS 26.7.3、Node 22.22.2、pnpm 10.29.2 上执行，Firefox 124/161 的 BuildID 分别为 20240311145044、20261118180411，镜像重新校验及验证签名后只读挂载。Chrome 实际为 119.0.6045.105。浏览器自己执行独立模块并向本轮回环服务报告。

| 浏览器 | 基础实例与显式卸载组 | 共享刷新、物理流所有权组 |
| --- | --- | --- |
| Firefox 124.0 | 未达标。A 的首条 /runtime/events 已返回200，B 的同址连接在 30 秒请求期限结束时失败，尚未执行后续卸载步骤。普通初始 SSE 注释和额外延迟注释两轮均失败。 | 通过，11 HTTP、1 WS 升级 |
| Firefox 161.0 | 通过，9 HTTP | 通过，11 HTTP、1 WS 升级 |
| Chrome 119.0.6045.105 | 通过，9 HTTP | 通过，11 HTTP、1 WS 升级 |

五个通过组共 51 次协议 HTTP、3 次 WS 升级，结束时服务端活动 HTTP/SSE/WS 均为 0。两个失败组各只有首条 SSE GET，错误消息为 Request exceeded its total deadline；结束清理后服务端活动计数也为 0。原始记录没有被通过结果覆盖。

## 通过组核对了什么

基础组在三个独立 bundle 间借用同一生成 API。A 显式卸载仅取消自己的在途 HTTP 和 SSE，B 的调用与订阅继续。专属 A 销毁后旧绑定拒绝调用，B 专属实例可用；重新挂载得到新实例。默认实例始终未初始化。

所有权组验证三种刷新卸载时序，每种只有一次刷新回调。A 单独卸载不影响 B 的安全重放；两个借用者都退出后，所有者仍可发布凭据；所有者销毁则禁止迟到凭据发布。共享 SSE/WS 在借用者退出后由所有者继续消费，最后释放后连接归零。实际旧版本实例与序列化对象的 6 次绑定均被拒，未产生额外发网。

上述共享所有权路径在 Firefox 124 通过，不能用它替代同一浏览器基础组的失败。两组调用顺序不同，失败组在挂载时先 await stream.connect，再开始 next；其余已通过样例包括先发起 next 的路径。该差异在本稿初版仅为定位线索。后续补充原生缓存对照，alpha.12 已修复并通过基础组，见[新候选专项记录](dev17-alpha12-sse-cache-20261126.md)。本页仍保留 alpha.11 原始失败。

## 复现

在 AE 根目录使用 Node 22.22.2 和上述实际安装/构建产物，保持 9560、9561、9570 空闲。两组须依次执行，避免端口冲突。

```sh
base=.workbuddy/platform-alpha11-ssr-20261125
pnpm test:platform-native "$base/bundles" --firefox .workbuddy/firefox-rl30-20261125/mount-124.0/Firefox.app
pnpm test:platform-native "$base/ownership-20261125" --firefox .workbuddy/firefox-rl30-20261125/mount-124.0/Firefox.app
```

将 Firefox 参数换为 161.0 对应应用可复验稳定版。Chrome 使用 --chrome 和真实可执行文件路径。额外 SSE 注释对照使用 --sse-warmup，该选项只作用于协议夹具，默认不启用。失败结果同时保存 result.json、protocol.json 和协议服务的 network.json；原生运行器后续也会把失败时的网络摘要收进结果。

本轮不涉及 iframe。Safari iframe 原反例继续保留。alpha.11 的 Firefox124基础同址SSE反例保留；alpha.12专项复验另列，完整协议/平台矩阵及真实 RuoYi 有效 token 鉴权仍未完成，Windows 留到最后，DEV-17 开发中。

## 修订记录

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.1 | 2026-11-26 | 根据逐请求观测纠正首条 SSE 误判，实际为第二条同址连接停滞；链接 alpha.12 修复，旧失败记录不改。 |
| v1.0 | 2026-11-26 | 登记五组通过、Firefox124 两次基础组建连反例及未确认的调用顺序线索。 |
