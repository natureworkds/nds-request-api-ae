# DEV-16 · alpha.12 RL01–RL44 同包资源复验

按同一冻结 alpha.12 重新核对全部44项。当前已达标43项，未达标0项，未验证1项。DEV-16/DEV-17保持开发中。[机器证据](dev16-alpha12-rl-matrix-20261127.json)保存每组真实生成、生产字节、类型断言、协议计数及资源清理结果。

候选SHA256为 `f612f3387fc3ec71e0f019d378a65e4eb35a06ca20f58908b4354fd931826590`，版本为 `3.0.0-alpha.12`。使用已实际安装的含空格路径SSR宿主，逐一核对69个客户端模块。探针复用该安装包依赖，独立执行pull/apply、严格类型检查和生产构建。没有源码SDK替换，没有重打归档。历史alpha.11只用于44行判据及证据键映射，不继承通过状态。

本机Node22.22.2、macOS arm64。这里验证固定P0样例，不将其当作实际业务生产容量已校准。已重新执行24组Chrome生成API场景，共1233次协议HTTP、101次WS握手；通过组的未捕获异常为0，最终服务端活动HTTP/SSE/WS为0。安装包解析器组件与55项Node回环/生命周期用例单列，不冒充浏览器结果。具体Chrome构建号逐组保存在JSON中。

| 规则 | 状态 | 同包证据键 | 验收判据摘要 | 待补/失败 |
| --- | --- | --- | --- | --- |
| RL01 | 已达标 | admission-idle | 同源一次提交 1000 个调用，接纳 128，拒绝 872，最多 8 个在途。 | — |
| RL02 | 已达标 | admission-idle | 满额后新调用没有触发 provider 或发网，取消后容量可复用。 | — |
| RL03 | 已达标 | admission-idle,total | 多 origin 共用实例的 512 个留存名额，各 origin 的上限为 128，独立实例仍能工作。 | — |
| RL04 | 已达标 | rl04 | 两个 source 各提交 100 个调用，映射到同一 origin 后共用 128 个名额，拒绝 72 个。 | — |
| RL05 | 已达标 | rl05-07 | 三轮重新排队均沿用累计 15 秒等待上限，短总期限也能提前结束调用。 | — |
| RL06 | 已达标 | rl06-08 | 切换取消、超时、销毁顺序，迟到读体均未重新交付，额度可复用。 | — |
| RL07 | 已达标 | rl05-07,rl26 | 退避时释放在途槽，保留调用名额。已发请求重试排队失败时保留执行不确定性。 | — |
| RL08 | 已达标 | rl06-08 | 同键 1000 个调用各自计量，128 个获准，共用一次底层请求，单个取消不影响其余调用。 | — |
| RL09 | 已达标 | rl09 | 业务队列满载时仍能完成刷新；控制通道在 origin 和实例两层满额时均能拒绝并复用容量。 | — |
| RL10 | 已达标 | rl10 | SSE 建连和 WS ticket 移交时只占相应阶段的名额，取消、超时、失败和销毁后释放。 | — |
| RL11 | 已达标 | rl11 | 364 组非法输入在凭据读取和网络前失败，合法生成请求通过。 | — |
| RL12 | 已达标 | parser,node | 安装包按字节输入 UTF-8 中文和 emoji，跨块解码正确。 | — |
| RL13 | 已达标 | parser-storage,parser | 单块 100 条事件按序交付，消费者暂停时解码受限。 | — |
| RL14 | 已达标 | parser-storage | 20 个块累计至 262144 B 正常交付，多 1 B 则终止并标明可能缺口，没有自动重连。 | — |
| RL15 | 已达标 | parser,mixed-stream | 注释、未知字段、控制字段及无换行内容同样触发行上限。 | — |
| RL16 | 已达标 | stream-budget,node,mixed-stream | 读取可暂停和恢复。默认 30 秒停滞使阻塞消费者终止，空闲对照仍可接收。 | — |
| RL17 | 已达标 | admission-idle | 生成 SSE 空闲 60 秒后仍可交付标记消息。 | — |
| RL18 | 已达标 | mixed-stream | WS 慢消费者分别碰到 128 条消息及 1 MiB 上限，健康消费者继续接收。 | — |
| RL19 | 已达标 | rl19,ws-next | SSE 与 WS 在同一迭代器已有待决读取时均拒绝额外 100 次 next，原读取仅结算一次。 | — |
| RL20 | 已达标 | mixed-stream,rl19,ws-next | 单连接 16、实例 64 个消费者分别触发登记上限，退出后名额可复用。 | — |
| RL21 | 已达标 | ws-next | 订阅前的帧未补发，宿主异步回调尚未结束时连接仍可交付及关闭。 | — |
| RL22 | 已达标 | rl22-23-34 | 覆盖 UTF-8 字符串、二进制视图和 Blob 等输入，超限时没有原生发送。 | — |
| RL23 | 已达标 | rl22-23-34 | 原生缓冲接近上限时逐字节核对接纳边界，排空后仅显式重试触发发送。 | — |
| RL24 | 已达标 | rl24-25 | 心跳被本地预算拒绝时没有伪造服务端超时或触发认证刷新。 | — |
| RL25 | 已达标 | rl24-25 | 资源终止后观察窗内没有重连，原生 close 未使用非法关闭码。 | — |
| RL26 | 已达标 | rl26 | 首次发送前返回 not-sent，已发请求的重试排队失败返回 may-have-executed。 | — |
| RL27 | 已达标 | rl27 | 校验容量错误分类、脱敏 JSON 与宿主通知；观察者和调用方得到同一 SSE/WS 错误。 | — |
| RL28 | 已达标 | rl28 | 两实例共享凭据存储。A 销毁后不恢复交付，B 仍有连接且能完成认证重放。 | — |
| RL29 | 已达标 | rl29 | 交付游标 100 与业务检查点 90 独立，局部终止后仅由宿主显式恢复。 | — |
| RL30 | 未验证 | templ,mixed-stream,stream-budget,total,safari,firefox,chromium | 本候选templ双UI联合压力、共享缓冲、卸载释放与约定平台矩阵 | templ,safari,firefox,chromium |
| RL31 | 已达标 | parser,mixed-stream | 280000 B 连续短注释后只交付 2 B 的 ok，已处理注释得到释放。 | — |
| RL32 | 已达标 | parser | 控制及未知字段反复替换 10000 次，保留计量最高 9 B，最终 id 正确。 | — |
| RL33 | 已达标 | parser-storage,parser,node | 两个 1 B 视图共享 64 B 底层只计一次；释放一个仍占 64 B，最后释放归零，复制前检查峰值。 | — |
| RL34 | 已达标 | rl22-23-34 | 本地发送被拒后句柄仍可用，其他消费者继续接收，显式重试成功。 | — |
| RL35 | 已达标 | rl35 | 生成 SSE 的慢消费者局部失败，健康消费者及独立句柄继续，连接与登记均可复用。 | — |
| RL36 | 已达标 | rl36,node | 两种消费者交接顺序及迟到 open 都经过实测，最后数据消费者退出后本句柄关闭，另一句柄继续。 | — |
| RL37 | 已达标 | rl37 | 最后等待者退出后真实刷新仍占额，迟到等待者沿用原任务及截止时间。 | — |
| RL38 | 已达标 | node,total,rl37 | 逻辑超时使发布权限失效，但直到原回调结算才归还工作名额。 | — |
| RL39 | 已达标 | total,node | 8 个未结束的工作占满后拒绝新的刷新；实际释放一个名额后才可复用。 | — |
| RL40 | 已达标 | total,node | 64 条失败记录满额时拒绝第 65 条；旧失败不会重启刷新，显式失效后可重新登记。 | — |
| RL41 | 已达标 | node | 安装包回环用例核对旧 401 遇到新凭据已失败、刷新中、空闲及版本倒退的行为。 | — |
| RL42 | 已达标 | rl42,node | 同 ID 换代后的两个任务按两种顺序结算，只有新任务可以发布与重放。 | — |
| RL43 | 已达标 | node,rl28,total | 销毁拒绝新调用，迟到刷新未获发布权限，后台工作真实结束后才释放。 | — |
| RL44 | 已达标 | rl44,rl26 | 13 次调用保留各自的 401，12 个版本共用一条失败记录；宿主释放后 89 个跟踪 ID 从快照消失。 | — |

本轮默认总接收上限为32MiB，满额后额外256KiB被拒并仅关闭受影响句柄；空闲同伴继续。默认停滞实测30002.1ms，空闲对照继续收消息。RL44的89个阳性ID在宿主释放后与销毁后均为0；有限快照不作长期堆稳定结论。

## 结果边界

只有本轮checked.json及其原始摘要核对成功的组才进入通过证据；失败保留原始capture和日志，未执行的组列未验证。RL30仍缺本候选的templ联合压力与完整平台验证，不能用普通UI调用或旧候选结果代替。RL44若通过，另核对三阶段堆快照中89个阳性对象ID在宿主释放后消失；该有限样例不等于长期堆稳定。

Safari iframe旧反例保持原样，有效token鉴权未验证，Windows最后。长期堆、性能预算和缺少的浏览器平台仍待验，不进入CI，没有推送或发布。

## 本机复现

在AE根目录使用Node22.22.2。以下目录须为空，重跑时换新目录并更新收集器输入，保留旧失败。先prepare，再capture；capture需要回环端口9560/9561空闲及本机Chrome。可在末尾追加组名只执行指定组。

```sh
node scripts/run-resource-matrix-v3.mjs prepare .workbuddy/dev16-alpha12-matrix-audit-20261127 '.workbuddy/platform-alpha12-ssr-20261126/SSR host with spaces'
node scripts/run-resource-matrix-v3.mjs capture .workbuddy/dev16-alpha12-matrix-audit-20261127 '.workbuddy/platform-alpha12-ssr-20261126/SSR host with spaces'
node scripts/check-installed-resource-parser-v3.mjs '.workbuddy/platform-alpha12-ssr-20261126/SSR host with spaces' alpha.12
node scripts/check-installed-resource-lifecycle-v3.mjs '.workbuddy/platform-alpha12-ssr-20261126/SSR host with spaces' .workbuddy/dev16-alpha12-matrix-audit-20261127
node scripts/record-alpha12-resource-matrix-v3.mjs
```

解析器输出需保存为本目录components.json；生命周期执行器自动保存TAP。收集器只读核对固定采集目录，不替代重新测试。

## 修订记录

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.0 | 2026-11-27 | 建立alpha.12同包44项矩阵，按实际重跑结果分列达标、未达标、未验证，保留平台与真实鉴权边界。 |
