# DEV-16：alpha.9 流、幂等与去重保留链复验

| 版本 | 日期       | 修订                                                                                                                                     |
| ---- | ---------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| v1.0 | 2026-11-16 | 同一冻结候选重新生成四组探针，完成30份堆快照、混合流五轮、28个类型负例及旧证据只读回归；保留两次工具失败，堆仍增长，完整验收不提前完成。 |

本轮所跟踪对象的生命周期、局部容量和真实调用检查通过，但没有证明长期堆稳定。接续[迟到响应/资源复验](dev16-alpha9-retention-20261116.md)，补上同一 alpha.9 的 SSE、WS、幂等与去重对照。证据见[综合 JSON](dev16-alpha9-flow-20261116.json)、[实际命令及失败日志](dev16-alpha9-flow-20261116.txt)。

## 候选、安装与类型前提

- 固定 `3.0.0-alpha.9`，SHA256 为 `0f5471891c0ac7cb6e639f99d05a4366911bc6854b3e3bdad5b823479f9c905b`；未重新打包、改 SDK 或改 templ。
- 复用此前实际安装的含空格 SSR 宿主依赖，每组使用已安装 CLI 重新 pull/apply、严格类型检查和 Vite 生产构建；本轮没有再次安装宿主，也没有进行新的 templ UI／SSR 导航。探针依赖指向实际安装目录，不指向 SDK 源码。
- Node `22.22.2`、Chrome `157.0.8103.52`。按 tarball 文件集合核对全部 **69** 个客户端 JS 模块；四组和上轮六组共十个 profile 均通过安装字节、归档、规范、生成代码和夹具摘要复核，旧快照不计作本轮新验收。
- 四组各独立执行参数、原始 body、完整响应的 body/data、状态200、错误422模型正例和 **7** 个负例，共 **28** 个负例通过；不手写 DTO、不加业务泛型或 any。类型检查前后生产文件逐项 SHA 相同。详见[类型记录](dev16-alpha9-stream-helper-types-20261116.json)。该类型函数只编译，不单独发网。

## SSE／WS：活动、关闭但持有、宿主释放

各采四份快照。state 是实例状态，hub 是消息消费者管理对象，frame 是仍在消费者队列中的消息包装对象。

| 阶段        | state/hub/frame | 非 weak 保留关系                                    |
| ----------- | --------------- | --------------------------------------------------- |
| baseline    | 0/0/0           | 未创建实例                                          |
| live        | 1/1/3           | 宿主持有连接及消费者，三帧是 queue Array 的直接元素 |
| closed-held | 1/1/0           | 原 state/hub ID 仍在宿主根下；三帧原 ID 已消失      |
| released    | 0/0/0           | 宿主释放后原 state/hub ID 也消失                    |

WS 的 state/hub ID 为 `64277/65189`，frame 为 `65547/65549/65551`；SSE 为 `63417/66867` 和 `67161/67163/67165`。数字仅在各自 Chrome isolate 内追踪，不能跨组按数字判断同一对象。

`value/release` 属性只是弱指纹：SSE 原始候选数是 `0/10/1/1`，不能把它直接当消息队列长度；必须检查 Array 元素关系。最后一项候选经 `FeedbackVector → AllocationSite → transition_info`（V8 对象创建模板）保留，单列保存，不计作活动消息。原阈值与原 ID 消失要求均未放宽。

WS 实际为一次 HTTP ticket、一次 WS 握手、四帧；SSE 为一次真实生成的 GET、四次事件发送。最终活动 HTTP/SSE/WS 均为零。WS 使用显式 SDK 连接和 ticket；不声称 OpenAPI 已生成 WS 消息 DTO。详见 [WS](dev16-alpha9-ws-positive-20261116.json) 和 [SSE](dev16-alpha9-sse-positive-20261116.json)。

## 幂等／去重：十六阶段真实生成调用

详见[阶段、Map/Set成员、原ID与网络记录](dev16-alpha9-helper-positive-20261116.json)。flight 是显式去重的共享执行记录；operation context 是宿主创建的操作上下文，保存同一次写操作的身份与幂等键。

- 三个调用共享一次 GET，取消其中一个只拒绝该调用（`API_ABORTED`），另外两个取得原始响应；三次内容冲突均被拒绝。
- 全部等待者取消后共享 flight 移出注册；新调用可重新使用。首个 flight `67741` 与下一轮 `110909` 在各自 settle 后消失，AllocationSite 模板另记。
- 首个上下文 `147405` 创建和使用时存在注册 Set；请求仍在执行时显式 release，会先移出 Set、清除 snapshot 并标为 released，仍需执行的 source/session 留到物理工作 settle。结束后这些引用清空；宿主仍持有包装对象时 ID 可见，宿主丢弃后 ID 消失。
- 第二上下文 `206687` 对应服务端已执行、响应头之后 body 截断的确定夹具。调用方得到结果未知；只有宿主显式同 key 重试，状态才由 `unknown` 转为 `succeeded`，上下文 ID 和请求摘要保持一致。销毁清理内容，宿主释放后原 ID 消失。
- 总计 **6 HTTP**：三个 GET、三个 POST；服务端实际执行两次，第三个 POST 回放既有结果。最终活动数为零。不是客户端自动安全重试，也没有将发出后取消说成服务端未执行。

服务端使用本机内存幂等表，不证明生产持久化、跨节点或进程重启后的幂等保证。旧 alpha.8 首轮失败12快照仍保留在原证据中，没有混入本轮 alpha.9 的16份成功快照。

## 混合流五轮：容量、刷新与发送

每轮重新实例化、通过生成 HTTP/SSE 和显式 WS 调用真实本机协议夹具；完整断言见[协议记录](dev16-alpha9-mixed-stream-20261116.json)。

| 本轮边界                            | 实测                                                                                                   |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------ |
| 物理流连接16、消费者每连接16/实例64 | 第17连接在取 ticket 前拒绝；局部／实例消费者拒绝后，释放额度均可复用                                   |
| 慢 WS 消费者                        | 128条／1MiB局部终止，健康消费者继续                                                                    |
| 消息与 SSE 解析                     | WS接收/发送256KiB；SSE行64KiB、事件256KiB精确边界与超额拒绝；10000注释不误积压                         |
| 原生 WS 发送1MiB预算                | 每轮24次，4次接纳、20次拒绝，bufferedAmount为1MiB；服务端收到4条二进制帧；超大消息未发出，排空后可再用 |
| HTTP/SSE/WS共享认证恢复             | 每轮一次刷新；HTTP/SSE各两次、ticket四次、两条独立WS；真实生成HTTP/SSE恢复成功                         |

共 **190 HTTP、130 WS握手**，服务端二进制20条、发送帧700、SSE事件35次，最终活动数为零。原生 send 接纳不等于业务 ACK。此夹具显式 SSE stall=150ms、认证恢复超时5秒、禁重连；不是全默认值验收。32MiB和默认30秒停滞的同候选三轮证据在[上轮记录](dev16-alpha9-retention-20261116.md)，不重复计数。

## 六份混合流快照：已释放与堆增长分开

baseline 与五轮结束各采一份，采集时清理 Resource Timing，不启用 Network agent。详见[类型浅大小、对象ID与代表保留路径](dev16-alpha9-mixed-stream-heap-20261116.json)。六份中，state/queue/call/task/record/hub/frame 有效候选均为零，NetworkResourcesData记录均为零；保留原始候选及经过 AllocationSite 的模板路径，不把模板当活动对象。

显式 GC 后 `Runtime.usedSize` 相对起点仍增加 **894392、1077308、1112280、1139388、1159128 字节**。第1→5轮快照节点浅大小净增 **266184字节**，其中 code **241828字节（约90.8%）**，object shape 12356、native 5112、object 5072、array 1816。新增ID包括138个 InstructionStream（自身170304字节）、TrustedByteArray、FeedbackVector、AllocationSite；代表路径仍可经宿主 `runChecks`／闭包和编译反馈到达。

浅大小只统计节点自己，不包括引用子图；新增ID的总量也不是净增量。不能与 Runtime.usedSize、retained size 或进程RSS混为一谈。观察支持这个有限窗口主要可见代码／反馈增量；不能据此认定所有增长来源，也未证明全局无泄漏或长期进入平台期。本轮30份快照不是预登记600/720秒长时试验。

## 复核入口、失败与剩余边界

在 AE 仓库根目录，用 Node22.22.2 执行。原 `.workbuddy` 原始证据需仍在本机；Git 中保存的是摘要、分析与可复核日志，不包含堆二进制。

```sh
node scripts/analyze-positive-profile-v3.mjs tests/fixtures/entry-alpha9-ws-positive-profile-v3.json --verify-only
node scripts/analyze-positive-profile-v3.mjs tests/fixtures/entry-alpha9-sse-positive-profile-v3.json --verify-only
node scripts/analyze-helper-positive-profile-v3.mjs --profile tests/fixtures/entry-alpha9-helper-positive-profile-v3.json --verify-only
node scripts/analyze-resource-heap-v3.mjs tests/fixtures/entry-alpha9-mixed-stream-profile-v3.json --verify-only
node scripts/record-alpha9-flow-v3.mjs
```

预期前四项严格通过，汇总输出候选SHA、30快照、28负例及实际增长。采集器原目录采用独占创建，不要覆盖原目录重采。14项堆图/Map/队列路径单测通过；原 WS/SSE、alpha.8 helper（含旧失败12快照）及上轮 alpha.9资源快照只读回归通过，没有修改历史证据或测试门槛。

两次只读工具失败及修正日志均纳入 TXT/JSON：串联命令只给第一段设置PATH，第二段Node25被版本断言拒绝；旧helper分析器从最新安装session取到alpha.9归档，与原alpha.8不匹配，被摘要断言拒绝。改为显式Node22子进程及各自原宿主归档后通过。另有一次猜测SSE分析脚本名的只读定位失败，按MEM-0112累计，不计SDK缺陷。

本机子项通过；DEV-16/DEV-17及全部E/AC完整状态不变。下一优先级：同alpha.9按原预算补开启／从未开启Network两组暖场与长时600/720秒窗口，再更新同候选本机矩阵。自然GC、后台/休眠、整夜、RSS、最低/稳定浏览器及Windows、真实后端认证/ticket/持久幂等仍未验证。服务端SSR、跨窗口共享仍范围外。无CI、推送、发布。
