# DEV-17 · 浏览器能力诊断

alpha.11 在 macOS Chrome 119.0.6045.105 和 158.0.8127.88 各通过 23 个浏览器能力场景。

使用已安装同一 tarball 的含空格独立宿主，逐一核对 69 个客户端模块。每个场景在新页面中保留或屏蔽指定浏览器 API，使用生成门面调用本机 HTTP/SSE 服务和需要 ticket 的 WS。[逐项结果与实际错误](dev17-alpha11-capabilities-20261125.json)

| 每版本场景 | 数量 | 实测结果 |
| --- | ---: | --- |
| 完整浏览器 | 1 | HTTP、SSE、WS 均成功 |
| 缺少 HTTP 必需能力 | 14 | 初始化时报 API_CAPABILITY_MISSING，提示具体 API；凭据读取、fetch、建 WS 均为零 |
| 缺少 SSE 或 WS 必需能力 | 5 | 普通 HTTP 先成功，再创建相应流时提示缺失的 API；该创建阶段凭据读取和发网均为零 |
| 分别屏蔽 EventSource、AbortSignal.any、Promise.withResolvers | 3 | 均完成生成 HTTP、SSE 消息接收和 WS 回显 |

每个浏览器各产生 17 次协议 HTTP 请求、4 次 WS 握手，结束后活动 HTTP/SSE/WS 均为零。两次严格类型检查通过。核对时直接比较构建摘要未通过，检查发现产物内含各自的构建目录名称；仅统一这两个目录名后，两份 JS 逐字节相同。机器记录保留两份原始摘要。

在 AE 根目录使用 Node 22.22.2、pnpm 10.29.2 和[上轮安装宿主](dev17-alpha11-platform-20261125.md)。CHROME119 指向最低版真实可执行文件；第二条采集命令使用常规 Chrome 安装。每次重跑选用新 run 名。

```sh
prepared=.workbuddy/platform-alpha11-ssr-20261125/prepare.json
pnpm test:platform-capabilities --prepared "$prepared" --run repeat-chrome119 --chrome "$CHROME119" --strict
pnpm test:platform-capabilities --prepared "$prepared" --run repeat-current --strict
```

后续已补[Safari/Firefox 与 Chrome 共享执行器验证](dev17-alpha11-native-capabilities-20261126.md)。本页证据限于两个版本及上述固定场景。真实 RuoYi 有效 token、其他 realm 和完整平台矩阵仍待验，Windows 留到最后。[历史版本失败记录](dev17-capabilities-20261116.md)

## 修订记录

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.1 | 2026-11-26 | 关联原生浏览器能力诊断与共享执行器回归。 |
| v1.0 | 2026-11-25 | 登记两版 Chrome 的同包观测、负例及构建摘要差异。 |
