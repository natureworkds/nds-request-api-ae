# DEV-16：alpha.8不开Network跟踪的有限长时观察

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.0 | 2026-11-16 | 执行前预登记后完成287轮暖场/1119轮观察和三份快照，原600/720秒门槛均达标；单组结果不代表全进程或整夜稳定。 |

本轮never-enabled（独立target全程不启用Network跟踪）两个固定窗口都满足原平台门槛。完整结果见[JSON](dev16-alpha8-long-20261116.json)、[1119行CSV](dev16-alpha8-long-20261116.csv)，执行条件先于实验写入[预登记](dev16-alpha8-long-budget-20261116.md)。这是有限显式GC窗口的结果，不是全场景无泄漏证明。

## 输入与真实工作量

同一冻结alpha.8，SHA256为64d10ecb4776d363a10308613d741537810850e276d4b5a92689400e597e1499。使用保留的含空格TS宿主依赖重新执行包内CLI/Orval、严格类型与生产构建，安装关键模块及完整生产dist逐文件核对；没有源码link、重打包或复用alpha.7生产dist。CLI宿主检查缺口仍保留，独立tsc不冒充完整内置宿主影响分析。

Node22.22.2、macOS、实际Chrome/157.0.8103.52。运行UTC 2026-11-16T03:14:32.960Z至2026-11-16T03:29:34.132Z。暖场287轮/180388.1ms；正式观察1119轮/720134.9ms。含暖场共53428次协议HTTP、36556次WS握手；每轮原HTTP/SSE/WS资源及跨协议刷新断言通过、活动连接归零，累计计数与38HTTP/26握手每轮对账。服务与独立Chrome已关闭。

本轮只做一个never-enabled组；开启Network的同alpha.8对照尚未执行。旧alpha.7两组、旧Chrome版本结果保留原范围，不能将版本、暖场或dist差异单独归因为SDK修复。

## 原门槛与两个窗口

原函数及阈值不变：5个120秒窗，取末3窗中位数；每个尾窗至少3样本，斜率绝对值≤4096字节/分钟、漂移绝对值≤32768、范围≤65536、backing范围≤65536。600秒取[0,600]，720秒取(120,720]并减120秒；两窗重叠，不算独立重复。下表原判定全部保留，没有挑窗或降低数值。

| 结束秒 | 原判定 | 斜率 字节/分钟 | 漂移 字节 | 范围 字节 | backing范围 字节 |
| --- | --- | --- | --- | --- | --- |
| 600 | observed-window-plateau | -601 | -2404 | 2516 | 0 |
| 720 | observed-window-plateau | 28 | 112 | 112 | 0 |

窗口结论针对预登记的尾窗中位数，不表示起点到终点每个读数都不增长。全部样本已入库；不是用一个GC后的数字替代观察。

## 三份快照

| 快照 | 节点数 | 可见浅大小 字节 | Network原生记录数 |
| --- | --- | --- | --- |
| never-enabled-start | 45482 | 2557606 | 0 |
| never-enabled-middle | 45565 | 2591313 | 0 |
| never-enabled-end | 45556 | 2589125 | 0 |

三份快照均无NetworkResourcesData::ResourceData，且记录的Network事件为0；这与本target未启用该域一致。快照浅大小、Runtime usedSize/backing和整个进程RSS是不同指标，不能相加或互相代替。快照包含代码/分配模板等结构；本轮只做census及前后差异，没有新增dominator/SDK指纹保留链结论。

## 条件和复核

每轮清控制台/Log/Resource Timing并显式GC；原始堆与完整日志在忽略目录，Git只保存脱敏摘要、哈希和CSV。SSE停滞仍为显式150ms、恢复5000ms及reconnect=false，本轮没有反复测默认30秒；该默认期限有[另行三轮证据](dev16-alpha8-retention-20261116.md)。AE运行时没有为用户关闭DevTools。

从AE根目录、Node22执行`node scripts/verify-long-profile-v3.mjs docs/verification/dev16-alpha8-long-20261116.json`，仅凭入库JSON/CSV复核1119行、摘要与两个窗口，不重新运行压力。原始堆存在时可执行`node scripts/analyze-extended-profile-v3.mjs tests/fixtures/entry-alpha8-long-profile-v3.json`。新实验须换输出目录，不覆盖本轮。14项图/窗口测试及旧CSV只读复核通过，不计为重新执行旧浏览器实验。治理硬检查、变更文件格式/语法及git diff --check通过，保留3项既有拆分提示；180项E/AC整体状态不变。

职责复盘：既有长时运行器增加显式候选/已准备dist与组选择，默认alpha.7路径保持；既有分析器按profile接收候选和输出名。窗口算法未修改，没有第三套采集或计量规则。暖场定期写只读进度，既有正式采样、快照和终止顺序保持。

DEV-16本机证据汇总见[矩阵](dev16-alpha8-local-matrix-20261116.md)。本轮子项完成，E/AC/F整体不提前完成。仍未验证：同alpha.8开启Network对照、整夜/多日、自然GC、后台/休眠、进程RSS/精确峰值、其他目标浏览器/Windows/SSR客户端/独立bundle和真实后端协议。生产入口313接口/冷暖比较当前仍是alpha.7证据，不能自动升级为alpha.8。下一步优先补同候选入口体积/冷暖复验或开启组对照；不进入CI、不发布、不推送。
