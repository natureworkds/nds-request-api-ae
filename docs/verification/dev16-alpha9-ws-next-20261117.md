# DEV-16：alpha.9 WS并发next、订阅前消息和async监听（RL19/RL21）

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.0 | 2026-11-17 | 实际安装WS工厂与Chrome补RL19/RL21固定场景，保留匿名配置首轮失败；非全堆/宿主任务有界保证。 |

同alpha.9 WS补RL19/RL21：100额外next拒绝、原等待者/登记复用/关闭正常；订阅前3帧未解码无隐式历史，2个宿主async回调未完成时仍可继续交付和关闭。2ticket/2WS通过；保留首轮匿名配置拒绝，完整RL/平台及堆保证仍未验。

[完整JSON](dev16-alpha9-ws-next-20261117.json)、[准备/失败/重跑日志](dev16-alpha9-ws-next-20261117.txt)、[共享类型记录](dev16-alpha9-ws-next-types-20261117.json)。

## 候选与配置

固定3.0.0-alpha.9、SHA256 `0f5471891c0ac7cb6e639f99d05a4366911bc6854b3e3bdad5b823479f9c905b`。全部69客户端JS逐项匹配归档，复用已实际安装的含空格SSR宿主依赖，新目录通过包内CLI生成/strict/生产构建。SDK、tarball、templ未改，非源码link，也非本轮新安装或SSR导航。Node22.22.2/Chrome157.0.8103.52。

运行使用公开createWsClient(instance)，显式origin/path/ticket及字符串decoder，不声称OpenAPI生成了WS消息DTO。fixture中的生成树仍编译以验证宿主共存；共享HTTP 7个负例不是WS协议类型负例，生产SHA前后不变。origin明确auth:none（仅匿名夹具），reconnect:false，实例消费者总额4、每连接2，为小容量登记边界，非默认profile校准。

## RL21：订阅前与宿主async回调

第一连接在无数据消费者时发送3个单字节帧，等待服务端发送计数为3后再等80ms；decoder调用仍0。之后登记messages迭代器并发送echo，首个值恰为echo，没有0/1/2历史数据。此80ms本地窗口不是任意网络/后台时间保证。

随后登记async onMessage监听，与迭代器同时接收echo和after-pressure两消息。两个宿主Promise都阻塞在宿主gate，进入数2、完成数0；迭代器仍收到后续消息。移除监听并close时，物理WS已结束，宿主完成数仍0；宿主释放gate后，两任务才完成并主动抛出测试错误，SDK观察器的拒绝处理使本样例没有未捕获运行时异常。移除监听不取消已经开始的宿主异步任务。

源码辅助定位：ae/src/client/streams/observers.ts的Observers.notify（约16–32行）直接调用监听，给返回的thenable附拒绝处理，不维护SDK Promise集合/等待池；安装包observers模块SHA保存在69模块映射中。本轮观察证明不串行等待/不阻塞关闭，不是堆快照或所有retainer分析；宿主可以自行创建无界任务，不能由SDK额度承诺其内存上限。

## RL19：WS独立连接实测

第二连接上first.messages迭代器有1个next待决，100个额外next均API_CONFIG_INVALID、kind=config，原等待者尚未结算。另一个迭代器仍可登记；第三登记得到API_STREAM_CONSUMER_LIMIT（connection/limit2），随后done。发送echo后原等待者结算一次，其他消费者也收到。

first.return连续两次后名额可复用，但额外第四登记仍被拒绝，排除重复归还导致超额接纳。第二条echo后，两个迭代器再次next，再close均正常done；晚登记next为done，closed.connect拒绝API_INSTANCE_NOT_READY。SSE已验结论没有代替这次真实WS调用。

成功组共2条匿名POST /runtime/ticket、2次WS握手、峰值WS1；服务端收到命令39字节，预订阅burst计数3、after-pressure canary1，最终HTTP/SSE/WS活动0，Runtime.exceptionThrown为0。server.sentFrames只对显式burst等计数，不包含所有echo，不能把3写成全部发出帧数。

## 首轮失败和复核

首轮夹具漏配origin auth:none，ticket在I/O前认证拒绝，0HTTP/0握手，未进入RL19/RL21。原目录保留为-auth-failed，捕获/网络/准备记录及日志纳入JSON/TXT。仅补明确匿名origin后，在新-anonymous目录重新生成/类型/生产并重跑通过；SDK认证策略不改，不按接口路径推断匿名。

AE根目录/Node22，有原始.workbuddy资料时执行`node scripts/record-ws-next-observer-v3.mjs`，应输出2HTTP/2WS、100额外拒绝和2宿主任务，并校验首轮0I/O失败仍在；只重算证据，不发请求。新采集必须新output，复用prepare-entry-runtime/run-entry-parity。

RL19的SSE/WS及RL21固定样例已补入44条台账，第十四份同候选矩阵可定位；180项完整E/AC状态不变，DEV-16/17保持开发中。下一优先级RL11非法参数/关联配置的发网前拒绝矩阵，随后RL27结构化错误序列化/宿主提示。任意竞态、生产profile、堆/RSS/自然GC/后台/整夜、最低/稳定浏览器与Windows、真实后端协议仍未验证。无CI/推送/发布。
