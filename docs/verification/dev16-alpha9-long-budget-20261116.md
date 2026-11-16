# DEV-16：alpha.9 Network 双组长时对照预登记

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.1 | 2026-11-16 | 执行中核对原脚本，澄清逐轮显式GC仅在正式观察期；暖场连续压力后start快照统一GC。门槛/执行器不变，v1.0原稿另留摘要。 |
| v1.0 | 2026-11-16 | 运行前登记开启/从未开启两组，保持180秒暖场、720秒观察及原600/720秒重叠窗口全部阈值；不重打候选。 |

本页是执行前预算，不是通过证据。使用冻结 `3.0.0-alpha.9`，SHA256 `0f5471891c0ac7cb6e639f99d05a4366911bc6854b3e3bdad5b823479f9c905b`，复用实际安装的含空格SSR宿主依赖，两组独立CLI/Orval生成、严格编译和生产构建，核对相同输入、生成文件、dist及浏览器。SDK、归档、templ不修改。

依次运行 `entry-alpha9-network-profile-v3.json` 和 `entry-alpha9-long-profile-v3.json`；每组新独立Chrome profile/进程/target。开启组owner会话在导航前Network.enable并保持；另一组全程从未调用Network.enable。串行执行，不以同时运行引入额外争用，也不宣称随机化因果试验。

每组暖场至少10轮且180秒，随后连续压力至少720秒。保持相同38HTTP/26WS的每轮协议、容量、发送和跨协议恢复断言，结束活动数归零；服务端历史有界、累计计数不清，正式观察期每轮显式GC、清控制台/Log/Resource Timing。SSE stall=150ms、恢复超时5秒、reconnect=false为显式条件，默认30秒/32MiB由独立证据覆盖，不在本组重复计数。

原 `long-profile-window-v3.mjs` 不改：每个600秒窗分成五个120秒段，最后三个段各至少3样本；usedSize段中位数斜率绝对值≤4096字节/分钟、首末漂移绝对值≤32768、范围≤65536，backing段中位数范围≤65536。第600秒取(0,600]，第720秒取(120,720]并平移120秒；两窗均通过才标该组本次有限窗口平台成立。两窗重叠，不是两次独立复现。

保存各组start/middle/end三份快照及完整逐轮CSV、SHA、Network事件与原生ResourceData计数。快照放忽略目录，摘要/分析/日志入Git；不得覆盖首轮失败或挑选达标窗口。任一阈值未达标标“已测未达标”；中断/缺环境标“未完成/未验证”并保留已采样数据，不因统计失败修改门槛。

Network原生记录或其他内存持续增长时，JS/backing窗口通过不能改写成“浏览器整体稳定”。自然GC、整夜/多日、后台/休眠、进程RSS、最低/稳定浏览器及Windows、真实后端仍未验证；不把上一alpha.8结果计作本候选。无CI、发布或推送。

GC范围勘误：原执行器暖场循环只执行协议轮次，暖场结束的start快照先清理/GC；正式观察循环才每轮clearAndMeasure。v1.0“每轮”表述过宽，原稿保存在.workbuddy/alpha9-long-budget-original-20261116.md并随汇总记录摘要；本勘误不改变已运行流程或任何阈值。来源：scripts/run-long-profile-v3.mjs暖场/观察循环及scripts/cdp-profile-v3.mjs的clearAndMeasure。
