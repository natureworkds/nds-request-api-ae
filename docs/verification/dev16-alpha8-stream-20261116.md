# DEV-16：同alpha.8流资源五轮关联验证

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.0 | 2026-11-16 | 同alpha.8完成五轮连接/消费者/缓冲/发送及跨协议刷新；190次HTTP/130握手；保留堆正增长及默认30秒/32MiB未重跑边界。 |

本轮验证SSE与WS共用实例资源时，容量错误是否只终止应受影响的对象，并核对真实发送与服务端收帧。机器记录见[JSON证据](dev16-alpha8-stream-20261116.json)。同包总额512/共享8/认证64见[上一轮](dev16-alpha8-total-20261116.md)，本轮不重复计数。

## 同一归档与真实生成调用

使用冻结的`3.0.0-alpha.8`，SHA256为`64d10ecb4776d363a10308613d741537810850e276d4b5a92689400e597e1499`。含空格独立TS宿主的真实安装依赖、包内CLI pull/apply、Orval生成、严格类型与生产构建均通过。消费者、SSE解析、WS连接/消息四个关键安装模块与归档逐文件摘要匹配。SDK和归档未改，不以源码link替代安装包。CLI记录中的HOST_CONFIG_MISSING/HOST_TYPECHECK_UNAVAILABLE保留原义，独立严格编译通过不等于CLI内置宿主影响分析已完成。

macOS/arm64、Node22.22.2、Chrome157.0.8103.52。复用既有stream/quota/data/support夹具，通过实际生成的HTTP和SSE .stream入口、公开createWsClient调用本地协议服务。普通OpenAPI未声明WS通信协议，WS仍由宿主显式配置ticket/path；未为验证捏造生成WS操作或消息DTO。

## 五轮结果

| 关联场景 | 每轮实测 |
| --- | --- |
| 实例连接额度16 | 2条SSE+14条WS真实占满；第17条在取ticket前拒绝；关一条SSE后可增一条WS，成为1+15 |
| 消费者16/64 | 单连接第17个拒绝，四连接共64后实例满额；释放一个注册后其他连接可复用 |
| 慢消费者隔离 | 分别触发128条和1MiB缓冲限制，仅慢消费者失败；健康消费者收齐并可继续接收 |
| WS接收消息256KiB | 262145字节被拒绝并关闭受影响句柄，未交付宿主 |
| SSE单行64KiB/消息256KiB | 精确边界数据保留，多1字节拒绝；错误包含source/limit/gapPossible |
| SSE完整注释释放 | 连续10000条注释后仍收到alive，不将已释放注释累计为超大事件 |
| SSE停滞 | 显式150ms后关闭且不重连；此项没有验证默认30000ms |
| WS原生发送压力 | 24次256KiB突发各接受4、拒绝20；缓冲观测非零且不超过1MiB，服务端每轮恰收4帧 |
| 发送后复用 | 超大消息本地不发送；拒绝不关闭通道，排空后canary成功；send成功不代表业务ACK |
| 跨协议认证 | HTTP、生成SSE、两条独立WS的ticket共用一次refresh；旧凭据4请求、新凭据4请求，HTTP/SSE恢复成功 |

五轮合计190次协议HTTP和130次接受的WS握手。每轮38次HTTP，26次握手；服务端binary收帧合计20，与实际接受的发送数一致。SSE发射控制35次、WS测试发帧700条、发送压力pause/canary各5次。逐轮及最终HTTP/SSE/WS活动数归零；历史数组逐轮清理，累计计数保留并对账。

本地资源错误携带准确作用域和可能缺口信息；没有自动刷新或重连掩盖容量失败。主动401是夹具响应，不声称零浏览器资源错误。数据由服务端有限生成，未用伪造native bufferedAmount替代本轮真实WS观测。

## 内存、覆盖与尚未验证

五轮显式GC后相对起点usedSize仍增加880124、1063632、1099008、1128016、1145824字节。没有判定平台期，也不能把后续增幅变小写成稳定。采样会清Resource Timing/Log，不开启Network agent；未采新保留链、自然GC或整个进程RSS。以前堆阳性与长期记录保持各自版本和采集范围。

本轮仍有显式覆盖：SSE停滞150ms、认证恢复期限5000ms、reconnect=false。实例32MiB总接收预算和默认30秒停滞尚未在alpha.8重跑，旧alpha.7对应证据不自动升级。无法据这五轮宣布完整默认profile、长期混合压力或全部RL/AC通过。

## 复核与职责

AE根目录、Node22执行`node scripts/record-alpha8-stream-v3.mjs`，预期cycles=5、http=190、ws=130、binaryAccepted=20。此命令只验证既有结果与哈希。新采集使用entry-alpha8-stream-profile-v3.json，先由prepare-entry-runtime-v3.mjs真实生成，再执行`node scripts/run-alpha8-total-v3.mjs tests/fixtures/entry-alpha8-stream-profile-v3.json 5`；必须使用新输出目录，不能覆盖本轮冻结数据。

AR-03复盘：total和stream共用可接收profile/轮数的薄CDP驱动，保留默认total参数；两代流记录器共用纯五轮断言，避免校验规则分叉。历史alpha.7主/对照两批通过相同断言的只读复核，未改写历史产物或冒充重新运行。HTTP2/TLS驱动、逐阶段堆驱动仍承担各自不同生命周期。治理硬门禁、变更文件格式/语法和git diff --check通过，保留3项既有拆分提示，180项E/AC状态不提前完成。没有新增SDK私有出口或产品页面。

文档、任务及修订同步，E/AC整体状态不提前完成。DEV-16下一步补同alpha.8的32MiB总接收预算及默认30秒停滞/空闲对照。完整profile、自然GC/整夜/后台/休眠/RSS、平台矩阵、HMR/manual/卸载与真实后端协议继续未验证。不进入CI、不发布、不推送。
