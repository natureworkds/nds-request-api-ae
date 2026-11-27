# DEV-16 · alpha.12 两组长期堆复验

enabled：已达标；never-enabled：已达标。本轮使用同一冻结alpha.12，两个独立Chrome进程串行运行，每组暖场至少180秒、正式观察至少720秒，按原600/720秒固定窗口判断。[原始指标及快照摘要](dev16-alpha12-long-comparison-20261127.json)与[执行日志](dev16-alpha12-long-comparison-20261127.txt)保留全部结果，不覆盖旧候选。

| 组 | 窗口结束s | 判定 | 斜率B/min | 漂移B | 中位数范围B | backing范围B |
| --- | ---: | --- | ---: | ---: | ---: | ---: |
| enabled | 600 | observed-window-plateau | -81 | -324 | 388 | 0 |
| enabled | 720 | observed-window-plateau | 16 | 64 | 64 | 0 |
| never-enabled | 600 | observed-window-plateau | -601 | -2404 | 2468 | 0 |
| never-enabled | 720 | observed-window-plateau | 16 | 64 | 64 | 0 |

两窗均满足斜率绝对值≤4096B/min、漂移绝对值≤32768B、中位数范围≤65536B、backing范围≤65536B，才认定该组有限窗达标；采样不足为未验证。预算在[采样前登记](dev16-alpha12-long-budget-20261127.md)，没有放宽。

| 组 | 暖场轮数 | 正式轮数 | 正式HTTP / WS | start/middle/end原生Network记录 |
| --- | ---: | ---: | --- | --- |
| enabled | 294 | 1065 | 40470 / 27690 | 21620 → 55071 → 100068 |
| never-enabled | 277 | 1054 | 40052 / 27404 | 0 → 0 → 0 |

候选SHA256：`f612f3387fc3ec71e0f019d378a65e4eb35a06ca20f58908b4354fd931826590`。实际浏览器为Chrome/158.0.8127.88，Node22.22.2、macOS arm64。两组独立生成API、7项类型负例及生产字节已核对一致，69个安装客户端模块匹配同包。每轮固定38HTTP/26WS，结束时服务端活动HTTP/SSE/WS归零。观察每轮执行显式GC和既定清理，原生Network记录与JS/backing指标分别计量。

每组保存start/middle/end三张真实堆快照，分析器核对摘要、节点变化及候选指纹；若窗口未达标，按已测未达标保留，不能由候选对象为零推断不存在增长。自然GC、RSS、后台/整夜、其他浏览器平台及真实后端仍未验证。

编排首次在执行日志终态写入前收集过中间摘要，后续日志写入会使该摘要过期。本轮最终摘要已在全部阶段结束后重新收集，核对终态日志SHA；原采样、快照、CSV和阶段日志保留。执行器已将最终收集移到日志最后一次写入之后，该后处理单独复验，没有重跑或覆盖采样。

## 复核方法

在AE根目录使用Node22.22.2执行以下命令可核对持久化CSV和JSON；它们不会重新采样。真实重跑须先改profile输出目录，保留旧结果；两组浏览器串行，暖场180秒和观察720秒不变。

```sh
node scripts/verify-long-profile-v3.mjs docs/verification/dev16-alpha12-network-20261127.json
node scripts/verify-long-profile-v3.mjs docs/verification/dev16-alpha12-long-20261127.json
```

## 修订记录

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.0 | 2026-11-27 | 同alpha.12两组独立进程完成原定暖场和双窗口；JS/backing与原生记录分列，保留未达标及未验边界。 |
