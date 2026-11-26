# DEV-17 · Safari 27.2 的同包验证与未达标样例

Safari 27.2 的实例绑定、共享 SSE/WS 和重连销毁固定样例已取得本机证据。仅移除同源 iframe DOM 后，父实例销毁时的生成 HTTP 请求清理出现不一致，当前列为未达标，根因未确认。[四轮机器记录](dev17-alpha11-safari-realm-20261126.json)

使用 macOS 26.7.3、Node 22.22.2 和[已安装同一 alpha.11 的独立宿主](dev17-alpha11-platform-20261125.md)。归档 SHA256 为 `55dbee45ed2f32efcbd19243aa26128ec3373c5431adc9c3f76e4a83dcf1e850`。每轮逐一比对 69 个客户端模块、执行严格类型检查与生产构建。版本来自本机 Safari Info.plist，并记录浏览器自己上报的 userAgent。

## 判定与失败证据

| 轮次 | 结果 |
| --- | --- |
| 原生 WebDriver | Safari 提示必须启用 Allow remote automation，会话创建失败，业务请求为 0。记录保留。 |
| 直接打开页面，第 1 轮 | 实例绑定与共享 SSE/WS 完成。无 signal 的 DOM 移除 HTTP 组在父实例销毁后，约定窗口内未收到两个请求的结果，探针报 destroy did not settle promises。原始结果采集时，服务端仍有两个 hold 请求。后续组未执行。 |
| 增补资源阶段观测，第 2 轮 | 全部四组完成，共 19 次生成 HTTP 调用，结束时 HTTP/SSE/WS 活动数均为 0。两种 HTTP signal 组都取得 API_ABORTED 和 SDK 计数归零的结果。 |
| 相同诊断探针，第 3 轮 | 无 signal 的 DOM 移除 HTTP 组报 destroy left SDK resources，清理未在窗口内完成，服务端仍有两个 hold。在保留此失败后，后续重连组继续执行并完成。 |

两次 HTTP 失败均发生在只移除 DOM、未主动取消自身请求的组。增加资源观测只改变探针的等待顺序，没有替换 SDK。一次通过不能消除前后两轮反例；观察窗口以探针 until 的最多 200 次、每次 20 毫秒定时等待为准，未额外推断 Safari 实际调度延迟。本轮结束后，服务端清理测试连接。

## 已取得的局部证据

- 工厂显式绑定、生成 HTTP 调用、A 显式卸载后的 B 调用、重挂载和无效绑定诊断均完成。
- 共享 SSE/WS 中，A 显式释放后 B 继续收发，最后订阅释放后关闭。仅移除 DOM 的对照保留了旧回调与缓冲继续存在的观测。
- 重连期间 A 释放后 B 恢复收发；所有借用者释放后取消重连。父实例销毁使待接收操作和旧发送返回 API_ABORTED。
- ticket 请求在等待响应头及部分响应体两种状态下，父实例销毁会中止原生传输，随后补完尝试未新增握手，相关实例资源归零。

第 3 轮重连各组的归零结果针对各自独立实例。该轮 HTTP 失败实例留下的两个服务端请求始终保留在原始统计中，整轮仍为失败。实例资源观测来自候选包内部状态的只读检查，不代表堆已回收。

## 复现与后续缺口

在 AE 根目录使用 Node 22.22.2，直接模式会打开真实 Safari 页面，让其执行测试并向本次回环服务上报，使用与 Firefox 相同的页面脚本。本次未修改 Safari 的远程自动化设置。

```sh
host=.workbuddy/platform-alpha11-ssr-20261125/bundles/child-a
node scripts/verify-iframe-realm-v3.mjs "$host" --safari-direct
```

若手动启用远程自动化，也可选用 `--safari` 创建独立 WebDriver 会话，该入口会在结束时关闭本次会话。每轮结果保存在新的 .workbuddy/iframe-alpha11-* 目录。

后续[正式同页验证与取消诊断](dev17-alpha11-safari-supported-20261126.md)已补齐更多对照，反例仍未消除。继续定位失败组的原生 Fetch 取消、子页面异步回调与 SDK 清理计数之间的保留路径，保留同包对照。该问题尚未定性为 SDK 缺陷或浏览器行为。Safari 17.4、SSR 客户端 boot、能力屏蔽、分页/下载、完整平台矩阵和真实 RuoYi 有效 token 鉴权仍未验证，Windows 留到最后。DEV-17 开发中，未扩大跨 iframe 的正式支持承诺。

## 修订记录

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.1 | 2026-11-26 | 关联同页独立 bundle 通过及取消诊断进展，原始反例保留。 |
| v1.0 | 2026-11-26 | 保存 WebDriver 拒绝、一次直接模式通过及两次 HTTP 清理失败，明确局部通过与未达标范围。 |
