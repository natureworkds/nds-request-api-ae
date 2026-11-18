# DEV-16：alpha.9 RL01–RL44证据归属与新增验证

2026-11-18：[alpha.9 RL09/10满载与移交](dev16-alpha9-rl09-10-20261118.md)：同alpha.9两组各三轮，864HTTP/33WS/14类型负例；128业务单刷新与RL10固定移交通过，8个ticket满额结算重复记账三轮未达标。原失败保留，SDK/归档/templ不改，完整平台未验。

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.11 | 2026-11-18 | 同alpha.9两组各三轮，864HTTP/33WS/14类型负例；128业务单刷新与RL10固定移交通过，8个ticket满额结算重复记账三轮未达标。原失败保留，SDK/归档/templ不改，完整平台未验。 |
| v1.10 | 2026-11-18 | 同alpha.9 RL05–08两组各三轮：15秒累计队列不重置、1.7秒总期限、退避留存、9个迟到读体竞态及3000join通过；46HTTP/14类型负例。私有只读计数/读体注入/sharedWork128隔离边界明确，完整资源/平台未验。 |
| v1.9 | 2026-11-17 | 同alpha.9 RL22/23/34三轮6种发送计量与真实bufferedAmount精确边界通过；18超大/75缓冲拒绝、3显式重试，健康消费者/生成SSE继续。15HTTP/9握手、7类型负例；完整资源/平台未验。 |
| v1.8 | 2026-11-17 | 同alpha.9 RL24/25三轮心跳容量拒绝不伪报超时/刷新，正常网络重连对照通过；SSE/WS资源终止200ms无重连，9次原生close均无参。18HTTP/12握手与7类型负例，首轮类型失败保留；完整资源/平台未验。 |
| v1.7 | 2026-11-17 | 同alpha.9 RL26三轮已发503后重试排队超时保留may-have-executed，未发接纳/排队为not-sent；POST不自动重放、SSE作用域与真实503模型通过。16HTTP/7+3类型负例，完整资源/平台不升级；下一项RL24/25。 |
| v1.6 | 2026-11-17 | 同alpha.9 RL27真实SSE/WS容量错误同对象、HTTP接纳/取消/422与JSON白名单通过；8类构造样本/10码宿主分支分列，4提示/1普通取消。保留Chrome目录复用启动失败，完整资源/平台未验；下一项RL26。 |
| v1.5 | 2026-11-17 | 同alpha.9 RL11固定矩阵364反例均在凭据/I/O前拒绝；最小/相等限额、retry0及真实生成HTTP正向对照通过。完整资源/平台状态不升级，下一项RL27。 |
| v1.4 | 2026-11-17 | 补WS版RL19及RL21订阅前/async监听固定样例；保留匿名配置失败，完整验收不升级。 |
| v1.3 | 2026-11-17 | 补同包RL19的SSE 1待决+100额外next与登记/关闭固定场景；WS及完整验收仍未验。 |
| v1.2 | 2026-11-17 | 补RL29同包SSE显式业务checkpoint恢复，固定样例与持久化/完整验收分开。 |
| v1.1 | 2026-11-17 | 补同包RL35慢消费者局部失败/健康及同伴继续，额度复用；固定小容量与完整验收分开。 |
| v1.0 | 2026-11-17 | 逐项登记44条设计输入/预期与同包有限证据，新增双source共origin真实生成调用及安装包8组件测试，保留完整验收边界。 |

按RL01–RL44登记同包证据/精确剩余边界；新补RL04双source共origin共享128留存（各100调用，拒72/取消128/复用2，3HTTP），另对安装包解析器/消费者执行8项Node组件测试。组件与浏览器证据分开，完整RL/E/AC不升级完成。

[机器台账](dev16-alpha9-rl-ledger-20261117.json)保留全部原始设计输入/expected、证据摘要和逐条缺口；[本轮日志](dev16-alpha9-rl-ledger-20261117.txt)保留生成/运行和Node TAP。下表不是44条全部通过，也不把源码测试存在视为真实新包/浏览器验收。

## 本轮新证据

固定3.0.0-alpha.9、SHA256 `0f5471891c0ac7cb6e639f99d05a4366911bc6854b3e3bdad5b823479f9c905b`，未重打包/改SDK/templ。新隔离探针复用已实际安装的含空格SSR宿主依赖，全部69客户端JS与归档逐项相同，包内CLI对orders/reports两个source重新pull/apply、strict及生产构建。不是本轮新安装。Node22.22.2/Chrome157.0.8103.52，独立本地协议夹具/Chrome；实际结果已收尾。

RL04精确样例：两个source同origin，各100次hold，共200尝试；128接纳、72 API_QUEUE_FULL，错误limit/current均128、requestState=not-sent。取消后128 API_ABORTED；两个source各echo一次成功，实例销毁，最终HTTP/SSE/WS为0。服务端实际收到1条hold和2条echo，共3HTTP，峰值在途1；逻辑留存128不等于128个发网或8物理在途。source身份元数据分别为orders/reports。

组件补验：复用tests/streams-v3-parser.test.mjs与tests/streams-v3-consumers.test.mjs，只替换指向源码dist的import为实际安装alpha.9模块的file URL，断言不改。原测试/适配文本及导入模块均留SHA；5个解析器+3个消费者测试共8通过。覆盖UTF8/BOM/CRLF逐字节、多行/EOF/非法UTF8、注释/未知字段不累计、行/事件超限、128字节底层存储的小视图、2000事件批处理、共享帧最后引用释放、登记容量与监听移除。

这些是**Node私有组件级实测**，使用合成state，无真实SSE连接或宿主生成.stream；不能当成RL12/13/15/31/32/33全量浏览器验收。特别是设计RL33的64字节/两个1字节view及复制新旧峰值、RL32的一万次控制字段替换，仍不能因相似小样本而标完全通过。完整类型/浏览器组合另验；本轮RL04已有实际生成树strict，不冒充额外类型负例。

## 44条归属

证据链接均指同一alpha.9已有有限记录（本轮没有重跑这些浏览器组）。没有匹配精确规模、时序或完整预期的部分在“缺口”保留，不能用链接数量代替验收。JSON中的status均保留完整验收未完成，RL04及RL35仅固定样例通过。

| 规则 | 同包已有证据或本轮补验 | 仍缺精确样例/组合 |
| --- | --- | --- |
| RL01 同 origin 千次未结束调用有界接纳 | [dev16-alpha9-http-defaults-20261117](dev16-alpha9-http-defaults-20261117.json)，[dev16-alpha9-parity-20261117](dev16-alpha9-parity-20261117.md)，[dev16-alpha9-retention-20261116](dev16-alpha9-retention-20261116.md) | 默认限额/取消仅部分；重试累计队列时钟及全部等待阶段未完整覆盖 |
| RL02 超额调用不执行认证或隐藏排队 | [dev16-alpha9-http-defaults-20261117](dev16-alpha9-http-defaults-20261117.json)，[dev16-alpha9-parity-20261117](dev16-alpha9-parity-20261117.md)，[dev16-alpha9-retention-20261116](dev16-alpha9-retention-20261116.md) | 默认限额/取消仅部分；重试累计队列时钟及全部等待阶段未完整覆盖 |
| RL03 多 origin 仍受实例总预算约束 | [dev16-alpha9-http-defaults-20261117](dev16-alpha9-http-defaults-20261117.json)，[dev16-alpha9-parity-20261117](dev16-alpha9-parity-20261117.md)，[dev16-alpha9-retention-20261116](dev16-alpha9-retention-20261116.md) | 默认限额/取消仅部分；重试累计队列时钟及全部等待阶段未完整覆盖 |
| RL04 不同 source 绑定同一 origin 共用额度 | 本轮RL04实测/Node组件见正文，或尚缺同包专项 | 本轮两source各100调用同origin共享128/拒72固定样例通过；更多平台/控制并发组合仍未验 |
| RL05 重排累计等待不重置 | [RL05–08同包固定样例](dev16-alpha9-rl05-08-20261118.md) | 三轮15秒累计队列/1.7秒总期限/退避留存、9个迟到读体竞态及三轮1000join通过；读体门闩/只读私有计数、sharedWork128隔离配置，非全默认/自然网络迟到/平台完整验收 |
| RL06 取消超时销毁竞态只释放一次 | [RL05–08同包固定样例](dev16-alpha9-rl05-08-20261118.md) | 三轮15秒累计队列/1.7秒总期限/退避留存、9个迟到读体竞态及三轮1000join通过；读体门闩/只读私有计数、sharedWork128隔离配置，非全默认/自然网络迟到/平台完整验收 |
| RL07 退避释放在途但不重新接纳 | [RL05–08同包固定样例](dev16-alpha9-rl05-08-20261118.md) | 三轮15秒累计队列/1.7秒总期限/退避留存、9个迟到读体竞态及三轮1000join通过；读体门闩/只读私有计数、sharedWork128隔离配置，非全默认/自然网络迟到/平台完整验收 |
| RL08 join 等待者也占留存额度 | [RL05–08同包固定样例](dev16-alpha9-rl05-08-20261118.md) | 三轮15秒累计队列/1.7秒总期限/退避留存、9个迟到读体竞态及三轮1000join通过；读体门闩/只读私有计数、sharedWork128隔离配置，非全默认/自然网络迟到/平台完整验收 |
| RL09 满载认证恢复不与业务队列循环等待 | [dev16-alpha9-rl09-10-20261118](dev16-alpha9-rl09-10-20261118.md) | 已测未达标，完整验收未完成；三轮128业务/单刷新/每origin2控制通过；实例8个ticket满额结算重复申请许可，三轮API_SHARED_WORK_LIMIT，已测未达标；失败释放与降至7后复用通过，新候选待修 |
| RL10 HTTP 到流的额度移交 | [dev16-alpha9-rl09-10-20261118](dev16-alpha9-rl09-10-20261118.md) | 固定样例通过，完整验收未完成；三轮真实生成SSE/HTTP和WS票据移交、活跃流超出500ms HTTP期限仍open、取消/销毁/超时/错误媒体/204/坏票据/403/握手网络错误释放通过；不外推任意竞态/长期/平台 |
| RL11 非法参数与关联矛盾在发网前失败 | [RL11同包固定矩阵](dev16-alpha9-rl11-20261117.md) | 33实例资源字段×8非法值、9关联、HTTP/SSE/WS局部共364反例通过，凭据与I/O均0；非全部认证/重试/心跳/JS对象形状或跨平台验收 |
| RL12 UTF8 跨分块按完整行事件累计 | [dev16-alpha9-flow-20261116](dev16-alpha9-flow-20261116.md)，[dev16-alpha9-retention-20261116](dev16-alpha9-retention-20261116.md) | 浏览器边界已有部分；本轮安装包Node组件8测试补UTF8/多事件/注释/底层存储与引用释放，精确设计规模和完整链路未全覆盖 |
| RL13 一个 chunk 多条小事件不误判超大事件 | [dev16-alpha9-flow-20261116](dev16-alpha9-flow-20261116.md)，[dev16-alpha9-retention-20261116](dev16-alpha9-retention-20261116.md) | 浏览器边界已有部分；本轮安装包Node组件8测试补UTF8/多事件/注释/底层存储与引用释放，精确设计规模和完整链路未全覆盖 |
| RL14 单事件跨 chunk 总量超限 | [dev16-alpha9-flow-20261116](dev16-alpha9-flow-20261116.md)，[dev16-alpha9-retention-20261116](dev16-alpha9-retention-20261116.md) | 浏览器边界已有部分；本轮安装包Node组件8测试补UTF8/多事件/注释/底层存储与引用释放，精确设计规模和完整链路未全覆盖 |
| RL15 注释未知字段和未结束行也受限制 | [dev16-alpha9-flow-20261116](dev16-alpha9-flow-20261116.md)，[dev16-alpha9-retention-20261116](dev16-alpha9-retention-20261116.md) | 浏览器边界已有部分；本轮安装包Node组件8测试补UTF8/多事件/注释/底层存储与引用释放，精确设计规模和完整链路未全覆盖 |
| RL16 缓冲压力暂停，持续停滞终止 | [dev16-alpha9-retention-20261116](dev16-alpha9-retention-20261116.md) | 默认30秒/空闲样例通过；设计60000ms空闲及全部后台/恢复组合未覆盖 |
| RL17 没有消息不算消费者停滞 | [dev16-alpha9-retention-20261116](dev16-alpha9-retention-20261116.md) | 默认30秒/空闲样例通过；设计60000ms空闲及全部后台/恢复组合未覆盖 |
| RL18 慢消费者局部失败而健康消费者继续 | [dev16-alpha9-flow-20261116](dev16-alpha9-flow-20261116.md) | 浏览器有限消息/消费者/发送边界，精确设计输入和所有transport/视图组合尚未逐项覆盖 |
| RL19 同迭代器并发 next 不创建无界等待者 | [dev16-alpha9-rl19-20261117](dev16-alpha9-rl19-20261117.md)，[dev16-alpha9-ws-next-20261117](dev16-alpha9-ws-next-20261117.md) | SSE及WS各1待决+100额外next、登记/退出/关闭固定场景通过；任意竞态、平台和堆保留仍未验 |
| RL20 消费者和监听登记受总量约束 | [dev16-alpha9-flow-20261116](dev16-alpha9-flow-20261116.md) | 浏览器有限消息/消费者/发送边界，精确设计输入和所有transport/视图组合尚未逐项覆盖 |
| RL21 订阅前与 async 回调没有隐藏任务缓存 | [dev16-alpha9-ws-next-20261117](dev16-alpha9-ws-next-20261117.md) | WS订阅前3帧/80ms窗口无历史、async宿主未完成仍交付/关闭固定样例通过；不保证全堆/宿主任务有界或任意负载平台 |
| RL22 发送计量覆盖 UTF8 和二进制视图 | [RL22/23/34同包固定样例](dev16-alpha9-rl22-23-34-20261117.md) | 三轮6种字节边界、真实bufferedAmount1048570+7拒绝/6接纳、满额拒绝与显式重试及健康消费者/生成SSE继续通过；非OS内核耗尽/长期/任意输入/平台 |
| RL23 原生发送缓冲加本条消息超限拒绝 | [RL22/23/34同包固定样例](dev16-alpha9-rl22-23-34-20261117.md) | 三轮6种字节边界、真实bufferedAmount1048570+7拒绝/6接纳、满额拒绝与显式重试及健康消费者/生成SSE继续通过；非OS内核耗尽/长期/任意输入/平台 |
| RL24 心跳受容量约束但不伪造服务端错误 | [RL24/25同包固定样例](dev16-alpha9-rl24-25-20261117.md) | 三轮1字节预算拒绝心跳且不伪报超时/刷新、正常网络重连正对照、SSE/WS资源终止200ms无重连和9次原生无参close通过；非真实内核缓冲饱和/长期/默认profile/平台 |
| RL25 资源终止不重连且不传非法关闭码 | [RL24/25同包固定样例](dev16-alpha9-rl24-25-20261117.md) | 三轮1字节预算拒绝心跳且不伪报超时/刷新、正常网络重连正对照、SSE/WS资源终止200ms无重连和9次原生无参close通过；非真实内核缓冲饱和/长期/默认profile/平台 |
| RL26 结构化错误保留作用域与执行不确定性 | [RL26同包固定样例](dev16-alpha9-rl26-20261117.md) | 三轮已发503→重试排队超时保留may-have-executed、未发接纳/排队not-sent、POST不自动重放及SSE消费者作用域通过；500ms小配置，不外推断网/累计多轮/真实业务/平台 |
| RL27 JSON 和宿主提示不泄露且不吞容量错误 | [RL27同包固定样例](dev16-alpha9-rl27-20261117.md) | 真实SSE/WS溢出同一错误与HTTP接纳/取消/422、8类构造JSON白名单及10码宿主分支通过；非任意JS值/直接打印原错误/templ框架UI/平台完整验收 |
| RL28 释放和多实例所有权隔离 | [dev17-alpha9-ownership-20261116](dev17-alpha9-ownership-20261116.md)，[dev16-alpha9-parity-20261117](dev16-alpha9-parity-20261117.md)，[dev16-alpha9-flow-20261116](dev16-alpha9-flow-20261116.md) | 共享所有权/句柄释放有限样例；全部关闭/迟到open/data/新登记竞态未逐一验收 |
| RL29 解析游标不冒充业务检查点 | [RL29同包SSE](dev16-alpha9-rl29-20261117.md) | 真实生成SSE已交付100但业务checkpoint90，资源终止后显式resumeFrom90发网回放；固定内存样例通过，真实持久化/幂等/服务端回放可靠性未验 |
| RL30 真实联合压力与 profile 验收 | [dev16-alpha9-flow-20261116](dev16-alpha9-flow-20261116.md)，[dev16-alpha9-retention-20261116](dev16-alpha9-retention-20261116.md)，[dev16-alpha9-long-comparison-20261116](dev16-alpha9-long-comparison-20261116.md) | 有限Chrome样例不等于templ/最低稳定浏览器/所有RL及生产profile完整联合验收 |
| RL31 完整短心跳长期累计不冒充超大事件 | [dev16-alpha9-flow-20261116](dev16-alpha9-flow-20261116.md)，[dev16-alpha9-retention-20261116](dev16-alpha9-retention-20261116.md) | 浏览器边界已有部分；本轮安装包Node组件8测试补UTF8/多事件/注释/底层存储与引用释放，精确设计规模和完整链路未全覆盖 |
| RL32 控制元数据替换而非存无限历史 | [dev16-alpha9-flow-20261116](dev16-alpha9-flow-20261116.md)，[dev16-alpha9-retention-20261116](dev16-alpha9-retention-20261116.md) | 浏览器边界已有部分；本轮安装包Node组件8测试补UTF8/多事件/注释/底层存储与引用释放，精确设计规模和完整链路未全覆盖 |
| RL33 小切片仍保留大底层存储 | [dev16-alpha9-flow-20261116](dev16-alpha9-flow-20261116.md)，[dev16-alpha9-retention-20261116](dev16-alpha9-retention-20261116.md) | 浏览器边界已有部分；本轮安装包Node组件8测试补UTF8/多事件/注释/底层存储与引用释放，精确设计规模和完整链路未全覆盖 |
| RL34 发送容量拒绝不是句柄关闭 | [RL22/23/34同包固定样例](dev16-alpha9-rl22-23-34-20261117.md) | 三轮6种字节边界、真实bufferedAmount1048570+7拒绝/6接纳、满额拒绝与显式重试及健康消费者/生成SSE继续通过；非OS内核耗尽/长期/任意输入/平台 |
| RL35 SSE 慢消费者失败不关闭健康句柄 | [RL35同包SSE](dev16-alpha9-rl35-20261117.md) | 小容量真实生成SSE慢消费者局部溢出、健康/同伴句柄继续及额度复用固定样例通过；默认大容量/平台与全部终止组合未验 |
| RL36 最后数据消费者和登记关闭竞态 | [dev17-alpha9-ownership-20261116](dev17-alpha9-ownership-20261116.md)，[dev16-alpha9-parity-20261117](dev16-alpha9-parity-20261117.md)，[dev16-alpha9-flow-20261116](dev16-alpha9-flow-20261116.md) | 共享所有权/句柄释放有限样例；全部关闭/迟到open/data/新登记竞态未逐一验收 |
| RL37 最后等待者取消仍保留工作占额 | [dev16-alpha9-retention-20261116](dev16-alpha9-retention-20261116.md)，[dev17-alpha9-ownership-20261116](dev17-alpha9-ownership-20261116.md)，[dev16-alpha9-flow-20261116](dev16-alpha9-flow-20261116.md) | 共享任务/记录/会话/销毁有有限证据；精确设计输入、上下文长度和全部不合作回调组合未逐项完整验收 |
| RL38 超时 race 不等于原始回调结束 | [dev16-alpha9-retention-20261116](dev16-alpha9-retention-20261116.md)，[dev17-alpha9-ownership-20261116](dev17-alpha9-ownership-20261116.md)，[dev16-alpha9-flow-20261116](dev16-alpha9-flow-20261116.md) | 共享任务/记录/会话/销毁有有限证据；精确设计输入、上下文长度和全部不合作回调组合未逐项完整验收 |
| RL39 不合作回调占满时保守拒绝新工作 | [dev16-alpha9-retention-20261116](dev16-alpha9-retention-20261116.md)，[dev17-alpha9-ownership-20261116](dev17-alpha9-ownership-20261116.md)，[dev16-alpha9-flow-20261116](dev16-alpha9-flow-20261116.md) | 共享任务/记录/会话/销毁有有限证据；精确设计输入、上下文长度和全部不合作回调组合未逐项完整验收 |
| RL40 失败记录满额不 LRU 淘汰 | [dev16-alpha9-retention-20261116](dev16-alpha9-retention-20261116.md)，[dev17-alpha9-ownership-20261116](dev17-alpha9-ownership-20261116.md)，[dev16-alpha9-flow-20261116](dev16-alpha9-flow-20261116.md) | 共享任务/记录/会话/销毁有有限证据；精确设计输入、上下文长度和全部不合作回调组合未逐项完整验收 |
| RL41 当前版本失败状态优先于旧401版本差 | [dev16-alpha9-retention-20261116](dev16-alpha9-retention-20261116.md)，[dev17-alpha9-ownership-20261116](dev17-alpha9-ownership-20261116.md)，[dev16-alpha9-flow-20261116](dev16-alpha9-flow-20261116.md) | 共享任务/记录/会话/销毁有有限证据；精确设计输入、上下文长度和全部不合作回调组合未逐项完整验收 |
| RL42 旧任务不能因键重新出现而发布 | [dev16-alpha9-retention-20261116](dev16-alpha9-retention-20261116.md)，[dev17-alpha9-ownership-20261116](dev17-alpha9-ownership-20261116.md)，[dev16-alpha9-flow-20261116](dev16-alpha9-flow-20261116.md) | 共享任务/记录/会话/销毁有有限证据；精确设计输入、上下文长度和全部不合作回调组合未逐项完整验收 |
| RL43 销毁不把不合作回调伪报为物理结束 | [dev16-alpha9-retention-20261116](dev16-alpha9-retention-20261116.md)，[dev17-alpha9-ownership-20261116](dev17-alpha9-ownership-20261116.md)，[dev16-alpha9-flow-20261116](dev16-alpha9-flow-20261116.md) | 共享任务/记录/会话/销毁有有限证据；精确设计输入、上下文长度和全部不合作回调组合未逐项完整验收 |
| RL44 固定大小恢复决定与宿主错误 | [dev16-alpha9-retention-20261116](dev16-alpha9-retention-20261116.md)，[dev17-alpha9-ownership-20261116](dev17-alpha9-ownership-20261116.md)，[dev16-alpha9-flow-20261116](dev16-alpha9-flow-20261116.md) | 共享任务/记录/会话/销毁有有限证据；精确设计输入、上下文长度和全部不合作回调组合未逐项完整验收 |

## 复核、失败与下一步

AE根目录/Node22执行`node scripts/record-resource-ledger-v3.mjs`：会核对RL04原始capture/网络/生成/归档摘要，再对安装模块重跑8个Node测试并更新本轮JSON/TXT；不会重新采集Chrome，也不执行链接中的其他浏览器组。原目录需仍存在，新浏览器采集须新output。适配文件在忽略目录installed-components；不修改原测试或已安装SDK。

本轮没有浏览器协议断言或Node测试失败；补丁曾假定adapter字段仍是旧片段，被预校验拒绝，按当前代码重读后修正，按MEM-0107记一次独立工具事件，未改断言迁就结果。历史alpha.8/旧包失败、lazy体积未达及Network原生增长继续保留，不改写为缺环境。

RL35/RL29、RL19的SSE/WS及RL21本机固定样例已补；RL11/22/23/24/25/26/27/34固定样例已补，RL05–RL08固定样例现已补齐，RL09/10本轮已补且发现MEM-0159，优先新候选修复。统一按已冻结契约验证，不改变默认值。完整生产profile/RL联合、自然GC/后台/休眠/整夜/RSS、最低/稳定浏览器/Windows及真实后端继续未验证；服务端SSR等原范围外不变。DEV-16/17保持开发中，180项完整E/AC状态不变。无CI/推送/发布。

## RL35接续

[RL35固定场景](dev16-alpha9-rl35-20261117.md)已通过本机真实生成SSE验证，台账该行转为“固定样例通过，完整验收未完成”。此前优先RL35的下一步现已补齐；现接续RL29/RL19。旧未达与未验证边界保留。

## RL29接续

[RL29显式checkpoint固定场景](dev16-alpha9-rl29-20261117.md)本机通过，台账该行保留完整验收未完成。已交付100、已提交90与恢复wire90分开，重复交付不冒充恰好一次；下一项RL19。

## RL19/SSE接续

[RL19/SSE固定场景](dev16-alpha9-rl19-20261117.md)本机通过，台账仍保留完整验收未完成。此前该轮仅补齐RL19/SSE；WS messages和RL21固定样例由下节接续，任意登记/关闭竞态仍待验。

## WS版RL19/RL21接续

[WS固定样例](dev16-alpha9-ws-next-20261117.md)已补，不能把非阻塞交付等同全部宿主异步任务内存有界。此前WS缺项现仅固定样例通过；后续RL11/RL27及平台/任意竞态仍待验。

## RL11配置预检接续

[RL11固定矩阵](dev16-alpha9-rl11-20261117.md)补齐364反例、零凭据/协议I/O及正向对照；仅固定样例通过。完整资源/平台不升级，下一优先级RL27。

## RL27错误与提示接续

[RL27固定样例](dev16-alpha9-rl27-20261117.md)已补真实错误和构造序列化/宿主分支；本机Chrome结果不外推任意logger、templ UI或平台。前述待补RL27现仅固定样例通过，下一优先级RL26重试已发后的不确定性。

## RL26已发重试接续

[RL26固定样例](dev16-alpha9-rl26-20261117.md)已补三轮已发/未发状态、POST保护和消费者作用域，完整验收不升级；先前待补RL26现仅固定样例通过。下一优先级RL24/25心跳与资源终止。

## RL24/25心跳与终止接续

[RL24/25固定样例](dev16-alpha9-rl24-25-20261117.md)已补三轮心跳小预算、网络重连对照与资源终止原生关闭参数；先前待补项仅固定样例通过，完整资源/平台不升级。下一优先级RL22/23/34发送计量与原生缓冲压力。

## RL22/23/34发送边界接续

[同包固定样例](dev16-alpha9-rl22-23-34-20261117.md)已补UTF8/二进制/Blob字节计量、真实bufferedAmount边界与局部拒绝；保留先前失败，完整资源/平台不升级。不是OS内核耗尽/业务ACK证明；下一优先级RL05–RL08累计排队/重试/取消。

## 2026-11-18 RL05–08接续

[队列/重试/竞态/join固定样例](dev16-alpha9-rl05-08-20261118.md)已补；私有计数只读、读体门闩注入和sharedWork128均明确，不能算自然网络/全默认/平台全部通过。维护索引日期更新，原实验日期/失败记录保持；RL09/10接续见下文，优先修复MEM-0159。

## 2026-11-18 RL09/10接续

[两组各三轮](dev16-alpha9-rl09-10-20261118.md)补满128恢复、控制2/8与移交；RL09默认8满额结算三轮未达标，新候选待修；RL10固定成功/失败移交通过。原失败及完整边界保留，不改变180项完整状态。下一优先级为MEM-0159修复及新候选复验。
