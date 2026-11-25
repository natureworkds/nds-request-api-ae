# DEV-16 · alpha.11 长期堆稳定性

alpha.11 使用两个独立 Chrome 进程串行复验。开启与从未开启 Network 的两组均通过原 600 秒和 720 秒窗口。

候选包 SHA256 为 `55dbee45ed2f32efcbd19243aa26128ec3373c5431adc9c3f76e4a83dcf1e850`。两组分别从同包生成 API、完成类型检查和生产构建；采集器核对客户端模块、两组规范、生成文件和生产文件摘要一致。

| 组 | 暖场轮数 / 秒 | 观察轮数 / 秒 | HTTP / WS（含暖场） | Network 事件（观察期） | 原生 ResourceData（初 / 中 / 末） |
| --- | --- | --- | --- | --- | --- |
| 开启 Network | 292 / 180.597 | 1115 / 720.306 | 53466 / 36582 | 783602 | 21590 → 56578 → 104091 |
| 从未开启 Network | 286 / 180.508 | 1104 / 720.308 | 52820 / 36140 | 0 | 0 → 0 → 0 |

每轮各产生 38 次 HTTP 请求和 26 次 WS 握手；结束时两组的服务端活动 HTTP/SSE/WS 均为零。浏览器原生 Network 记录数量单列，JS 指标按回收后采样值计算。

| 组 | 窗口（秒） | JS 斜率 B/min | JS 漂移 B | JS 范围 B | backing 范围 B | 判定 |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| 开启 Network | (0, 600] | -81.00 | -324 | 388 | 0 | 达标 |
| 开启 Network | (120, 720] | 16.00 | 64 | 64 | 0 | 达标 |
| 从未开启 Network | (0, 600] | -601.00 | -2404 | 2468 | 0 | 达标 |
| 从未开启 Network | (120, 720] | 16.00 | 64 | 64 | 0 | 达标 |

每轮显式 GC。本次结论限于固定负载与观测窗口。自然 GC、整夜运行、后台挂起、进程 RSS 仍未验证，Windows 留到最后。

[预登记门槛](dev16-alpha11-long-budget-20261125.md) · [六份快照摘要与采集汇总](dev16-alpha11-long-comparison-20261125.json) · [执行日志](dev16-alpha11-long-comparison-20261125.txt)

在 AE 根目录用 Node 22.22.2 执行以下命令，复算两组 CSV 并核对产物。原始堆快照位于各 profile 指定的本机 .workbuddy 输出目录。

```sh
node scripts/verify-long-profile-v3.mjs docs/verification/dev16-alpha11-network-20261125.json docs/verification/dev16-alpha11-long-20261125.json
node scripts/verify-long-profile-v3.mjs docs/verification/dev16-alpha11-long-20261125.json
```

## 修订记录

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.0 | 2026-11-25 | 登记同包双组实测、原固定窗口及验证边界。 |
