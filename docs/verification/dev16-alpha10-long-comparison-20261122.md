# DEV-16 alpha.10 Network 长时对照

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.0 | 2026-11-22 | 同 alpha.10 完成两组 180 秒暖场、720 秒观察。按原 600/720 秒窗口，开启 Network组双窗口达标，从未开启 Network组双窗口达标。原生 Network 记录分别为 21812 → 56483 → 102183 与 0 → 0 → 0。完整平台及自然 GC/RSS 未验证。 |

**开启与从未开启 Network 两组均达到原 600/720 秒门槛。** 结论适用于本次 Chrome 显式垃圾回收下的 JS 堆与 backing storage（缓冲区底层存储）观察。两窗共享 480 秒的采样区间。执行条件与门槛见 [本轮预登记](dev16-alpha10-long-budget-20261122.md)。

- [机器汇总](dev16-alpha10-long-comparison-20261122.json)与[命令及采样日志](dev16-alpha10-long-comparison-20261122.txt)。
- 开启 Network组 [运行和快照分析](dev16-alpha10-network-20261122.json)、[逐轮 CSV](dev16-alpha10-network-20261122.csv)、[类型证据](dev16-alpha10-network-20261122-types.json)。
- 从未开启 Network组 [运行和快照分析](dev16-alpha10-long-20261122.json)、[逐轮 CSV](dev16-alpha10-long-20261122.csv)、[类型证据](dev16-alpha10-long-20261122-types.json)。

## 实验环境与负载

同一 `3.0.0-alpha.10` 归档，SHA256 `0f7f1fff3412c83fe524033fd27f680434151b99ff473977f4d6c40c07fe2c40`。Node22.22.2，Chrome/157.0.8103.80，macOS arm64。两个探针各执行包内 CLI pull/apply、严格类型和 Vite 生产构建，逐个核对安装目录内 69 个客户端 JS 模块。两组规范、夹具、生成代码、生产文件及浏览器元数据一致。各 7 个类型负例及相应正例通过，验证前后生产文件摘要相同。探针复用原含空格宿主真实安装的依赖。沿用 MEM-0162 确认的环境隔离，在启动验收子进程前逐项核对应用内站点远端 Git 配置的作用域，隔离 10 条，配置值未落入日志。

两组串行运行在独立 Chrome 进程、用户目录和页面会话中。开启组在页面导航前调用 Network.enable，直到采样结束。从未开启组全程没有调用。每轮包含 38 个业务协议 HTTP 请求、26 个 WS 握手以及真实生成 API 的 HTTP/SSE 恢复。负载包含连接与消费者额度、接收与发送超限、SSE 背压、跨协议共享刷新。正式观察每轮显式 GC，暖场结束统一清理后采 start 快照。

| 组 | 暖场轮数 / 秒 | 正式观察轮数 / 秒 | 总 HTTP / WS（含暖场） | 正式观察 Network 事件 | 原生 ResourceData（start/middle/end） |
| --- | --- | --- | --- | --- | --- |
| 开启 Network | 296 / 180.384 | 1095 / 720.433 | 52858 / 36166 | 766247 | 21812 → 56483 → 102183 |
| 从未开启 Network | 288 / 180.269 | 1117 / 720.378 | 53390 / 36530 | 0 | 0 → 0 → 0 |

两组合计 106248 HTTP、72696 WS 握手。结束时活动 HTTP/SSE/WS 均归零，Chrome 和夹具服务均停止。9560、9561 两个回环端口经短暂重绑确认释放。原始六份快照留在各自的 .workbuddy 目录，文件字节数、SHA256、节点类别及代表路径见运行分析。开启组的原生 ResourceData 记录持续增加，浏览器整体内存是否稳定仍未验证。组间的对照没有随机化，因果归属仍需其他实验。

## 固定窗口复算

窗口为 (0,600] 和 (120,720] 秒。每窗五个 120 秒段，末三段各至少 3 个样本。usedSize 斜率绝对值须 ≤4096 字节/分钟，首末漂移绝对值须 ≤32768 字节，中位数范围须 ≤65536 字节。backing 中位数范围须 ≤65536 字节。两个固定窗均达标才判定该组在本次观察内形成平台期。

| 组 | 终点 | 判定 | 末三段样本数 | usedSize 斜率（字节/分钟） | 漂移（字节） | 中位数范围（字节） | backing 范围（字节） |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 开启 Network | 600 秒 | 达标 | 180/182/179 | 28 | 112 | 112 | 0 |
| 开启 Network | 720 秒 | 达标 | 182/179/175 | 16 | 64 | 64 | 0 |
| 从未开启 Network | 600 秒 | 达标 | 187/188/184 | -561 | -2244 | 2308 | 0 |
| 从未开启 Network | 720 秒 | 达标 | 188/184/183 | 16 | 64 | 64 | 0 |

四个固定窗口的实测指标均在原门槛内。

## 证据与剩余范围

两组本次准备、类型检查和浏览器执行均以退出码 0 完成。完整 CSV 共 2212 条样本，由原判定脚本逐行复算，窗口与堆图现有测试共 21 项通过。核对了两份历史报告引用的 130 条原始文件摘要，alpha.9 的首轮 EPERM、alpha.10 上轮的生成拒绝及短窗增长记录均保留。[alpha.9 长时对照](dev16-alpha9-long-comparison-20261116.md) · [alpha.10 短窗资源](dev16-alpha10-resources-20261122.md)

在 AE 根目录使用 Node22.22.2，可以仅凭仓库中的 JSON/CSV 分别复算并核对两组的产物和浏览器信息。

```sh
node scripts/verify-long-profile-v3.mjs docs/verification/dev16-alpha10-network-20261122.json docs/verification/dev16-alpha10-long-20261122.json
node scripts/verify-long-profile-v3.mjs docs/verification/dev16-alpha10-long-20261122.json
```

重跑时复制两份 profile，并给 output、report、typeRecordOutput 使用新的路径。在 AE 根目录使用下列命令逐组执行，将 HOST 替换为已实际安装同包的宿主路径，PROFILE 替换为该组的新配置文件。原始快照仍在本机时，可以单独运行最后一条命令核对快照 SHA 和原生记录。

```sh
node scripts/prepare-entry-runtime-v3.mjs "$HOST" "$PROFILE"
node scripts/verify-retention-types-v3.mjs --profile "$PROFILE"
node scripts/run-long-profile-v3.mjs "$PROFILE"
node scripts/analyze-extended-profile-v3.mjs "$PROFILE"
```

自然 GC、后台/休眠、整夜和进程 RSS、Windows 与最低/稳定浏览器矩阵、真实后端及完整资源压力组合仍未验证。DEV-16/17 仍在开发中，180 项完整验收状态保持。下一优先级为同包生产入口及冷暖预算复验。
