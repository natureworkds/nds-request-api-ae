# DEV-17 · Firefox 最低版和稳定版的同包实例与卸载验证

Firefox 124.0 与 161.0 在 macOS 26.7.3 完成同一 alpha.11 的四组浏览器样例。每版最终复验均有 19 次生成 HTTP 调用，服务端最后活动 HTTP/SSE/WS 均为零。[版本、阶段与失败记录](dev17-alpha11-firefox-realm-20261126.json)

本轮复用独立宿主已安装的 tarball，SHA256 为 `55dbee45ed2f32efcbd19243aa26128ec3373c5431adc9c3f76e4a83dcf1e850`。每轮核对 69 个客户端模块，执行 Node 22.22.2 的 TypeScript strict 检查和生产构建。两个 Firefox 使用本机已下载的镜像，重新比对其校验文件、验证 Mozilla 签名并只读挂载；实际版本/BuildID 分别为 124.0/20240311145044、161.0/20261118180411。各轮使用独立 profile，以浏览器自己执行的脚本向本轮回环服务器报告结果。

## 完成范围

| 样例 | 两版最终观测 |
| --- | --- |
| 显式工厂与生成 HTTP | 父页面与 iframe 双向绑定实例，实际请求命中所属实例路径。A 显式卸载取消自身工作，B 继续调用，旧绑定与序列化描述对象正确拒绝，无默认实例回退。 |
| SSE/WS 共享消费者 | A 显式释放后 B 继续收发。最后一个实际订阅释放后连接关闭。只移除 DOM 的对照中，旧回调仍执行、计数仍在；销毁父实例后归零。 |
| DOM 移除与在途 HTTP | 无 signal、子页面 signal 两组均观察到请求继续，B 调用成功，A 在 DOM 移除后仍可收到响应。父实例销毁后剩余请求 API_ABORTED，SDK 所测资源归零。 |
| 重连及父实例销毁 | A 卸载后 B 恢复收发；全部借用者释放则取消重连。等待期间销毁父实例，四项读取和旧发送被拒。ticket 已发出后，等待响应头和部分响应体两组均在销毁时中止传输，后续补完尝试未产生新握手。 |

上述原始阶段、错误消息、回调记录和只读资源计数均在机器记录中。样例含两个独立 JavaScript 环境，句柄及实例显式借用。各场景的具体前提与判断窗口继续沿用[HTTP 验证](dev17-alpha11-iframe-http-dom-20261126.md)、[重连验证](dev17-alpha11-shared-reconnect-20261126.md)和[ticket 验证](dev17-alpha11-ticket-inflight-destroy-20261126.md)。

## 失败与修正

Firefox 124 首轮总等待 180 秒超时。加入每组 45 秒超时和阶段诊断后，第二轮定位在重连组的 cleanup。恢复消息已经收到，服务端连接和 SDK 所测资源都归零，探针随后再次调用已释放且 iframe 已移除的消费者异步 release，等待未结束。

已修正探针的资源所有权记录。消费者第一次释放后即从待清理集合删除，最终只清理仍持有的消费者。修正后两版 Firefox 均完成全部组。SDK 继续使用同一归档。原两轮失败、Firefox 161 首轮、修正前 Chrome 回归和两个 Firefox 最终结果及其原始摘要均保留。此结论仅定位到本探针的重复跨页面异步清理路径。

## 复现与未验证范围

在 AE 仓库根目录使用 Node 22.22.2。先按本机已有的镜像校验脚本只读挂载，或将参数指向经核对版本的 Firefox.app。宿主准备见[独立安装记录](dev17-alpha11-platform-20261125.md)。

```sh
host=.workbuddy/platform-alpha11-ssr-20261125/bundles/child-a
node scripts/verify-iframe-realm-v3.mjs "$host" --firefox .workbuddy/firefox-rl30-20261125/mount-124.0/Firefox.app
node scripts/verify-iframe-realm-v3.mjs "$host" --firefox .workbuddy/firefox-rl30-20261125/mount-161.0/Firefox.app
```

本次覆盖同源 iframe 的固定样例。Firefox 两版 SSR 客户端 boot 已在[后续双模式样例](dev17-alpha11-native-ssr-20261126.md)通过。Firefox 两版能力缺失诊断已在[后续23项样例](dev17-alpha11-native-capabilities-20261126.md)通过。Firefox 的分页/下载、Safari/Edge 对应样例、跨源 iframe和完整平台矩阵仍待验。真实 RuoYi 有效 token 鉴权保持未验证，Windows 留到最后。DEV-17 开发中，AC-26–AC-30 和 E13 保持部分证据状态。

分页与文件的后续固定样例见[五版响应验证](dev17-alpha11-browser-responses-20261126.md)，完整平台范围继续待验。

## 修订记录

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.3 | 2026-11-26 | 关联后续五版分页、文件及完整响应固定样例。 |
| v1.2 | 2026-11-26 | 关联 Firefox 两版能力缺失诊断通过。 |
| v1.1 | 2026-11-26 | 关联 Firefox 两版 SSR 双模式通过的后续证据。 |
| v1.0 | 2026-11-26 | 登记两版 Firefox 的同包样例、两次超时、重复清理修正与最终复验边界。 |
