# DEV-16 · alpha.11 资源限制验收矩阵

本表回答同一安装包在什么场景下达到资源契约。每行的证据键可在[机器台账](dev16-alpha11-rl-matrix-20261124.json)查到实测结果或原始报告。判定按[固定的 44 个样例](../development/request-api-ae-resource-limits.examples.json)进行。RL30 要求多个平台，即使本机通过，其整项仍列为未验证。

**44 项按完整样例计，已达标 43 项，未达标 0 项，未验证 1 项（RL30）。** 本轮在 macOS、Node 22.22.2、Chrome 157.0.8103.80 下新跑 19 个隔离的生成 API 浏览器组，共 1161 次协议 HTTP 和 97 次 WS 握手；每组结束时服务端活动 HTTP/SSE/WS 和浏览器未捕获异常均为零。另用同包执行解析器边界探针和 55 项 Node 回环或组件用例。计数不含之前的 alpha.11 定向采集或 templ 双 UI 的 72 HTTP、50 WS。

- **本机补齐。** 五个 origin 同时提交 550 次调用，接纳 512、拒绝 38。三轮满载控制通道和三轮 HTTP/长连接移交通过。未覆写停滞期限时，阻塞 SSE 在 30001.8 ms 终止；空闲对照仍可交付。组件层的逐字节解析、失败版本和迟到 401 等用例与生产浏览器组分别记账。
- **RL30 本机已达标。** 两套 templ 生产 UI 各自实测 32 MiB 实例接收上限、64 B 共享底层只计一次，组件卸载后 16 B 待取帧与活动资源均归零。[原始双 UI 证据](dev16-alpha11-templ-rl30-20261124.md)
- **平台进展。** macOS 上 Chrome 119、157、Safari 27.2，以及提供 SSE 首字节时的 Firefox 124.0、161.0 已完成双 UI 压力。Firefox 仅响应头对照超时。Windows、Edge 119 及稳定版、Safari 17.4 及其余缺少环境的浏览器继续待验。

本轮两版 Chrome 共 4 组，各组 36 次 HTTP、25 次 WS，卸载后的活动数均为零。[四组实测](../verification/dev16-alpha11-chromium-rl30-20261125.json) · [Windows 最终验收交接](../verification/dev16-alpha11-windows-handoff.md)。

| 规则 | 状态 | 证据键 | 本候选的观测 |
| --- | --- | --- | --- |
| RL01 | 已达标 | admission-idle | 同源一次提交 1000 个调用，接纳 128，拒绝 872，最多 8 个在途。 |
| RL02 | 已达标 | admission-idle | 满额后新调用没有触发 provider 或发网，取消后容量可复用。 |
| RL03 | 已达标 | admission-idle,total | 多 origin 共用实例的 512 个留存名额，各 origin 的上限为 128，独立实例仍能工作。 |
| RL04 | 已达标 | rl04 | 两个 source 各提交 100 个调用，映射到同一 origin 后共用 128 个名额，拒绝 72 个。 |
| RL05 | 已达标 | rl05-07 | 三轮重新排队均沿用累计 15 秒等待上限，短总期限也能提前结束调用。 |
| RL06 | 已达标 | rl06-08 | 切换取消、超时、销毁顺序，迟到读体均未重新交付，额度可复用。 |
| RL07 | 已达标 | rl05-07,rl26 | 退避时释放在途槽，保留调用名额。已发请求重试排队失败时保留执行不确定性。 |
| RL08 | 已达标 | rl06-08 | 同键 1000 个调用各自计量，128 个获准，共用一次底层请求，单个取消不影响其余调用。 |
| RL09 | 已达标 | rl09 | 业务队列满载时仍能完成刷新；控制通道在 origin 和实例两层满额时均能拒绝并复用容量。 |
| RL10 | 已达标 | rl10 | SSE 建连和 WS ticket 移交时只占相应阶段的名额，取消、超时、失败和销毁后释放。 |
| RL11 | 已达标 | rl11 | 364 组非法输入在凭据读取和网络前失败，合法生成请求通过。 |
| RL12 | 已达标 | parser,node | 安装包按字节输入 UTF-8 中文和 emoji，跨块解码正确。 |
| RL13 | 已达标 | parser-storage,parser | 单块 100 条事件按序交付，消费者暂停时解码受限。 |
| RL14 | 已达标 | parser-storage | 20 个块累计至 262144 B 正常交付，多 1 B 则终止并标明可能缺口，没有自动重连。 |
| RL15 | 已达标 | parser,mixed-stream | 注释、未知字段、控制字段及无换行内容同样触发行上限。 |
| RL16 | 已达标 | stream-budget,node,mixed-stream | 读取可暂停和恢复。默认 30 秒停滞使阻塞消费者终止，空闲对照仍可接收。 |
| RL17 | 已达标 | admission-idle | 生成 SSE 空闲 60 秒后仍可交付标记消息。 |
| RL18 | 已达标 | mixed-stream | WS 慢消费者分别碰到 128 条消息及 1 MiB 上限，健康消费者继续接收。 |
| RL19 | 已达标 | rl19,ws-next | SSE 与 WS 在同一迭代器已有待决读取时均拒绝额外 100 次 next，原读取仅结算一次。 |
| RL20 | 已达标 | mixed-stream,rl19,ws-next | 单连接 16、实例 64 个消费者分别触发登记上限，退出后名额可复用。 |
| RL21 | 已达标 | ws-next | 订阅前的帧未补发，宿主异步回调尚未结束时连接仍可交付及关闭。 |
| RL22 | 已达标 | rl22-23-34 | 覆盖 UTF-8 字符串、二进制视图和 Blob 等输入，超限时没有原生发送。 |
| RL23 | 已达标 | rl22-23-34 | 原生缓冲接近上限时逐字节核对接纳边界，排空后仅显式重试触发发送。 |
| RL24 | 已达标 | rl24-25 | 心跳被本地预算拒绝时没有伪造服务端超时或触发认证刷新。 |
| RL25 | 已达标 | rl24-25 | 资源终止后观察窗内没有重连，原生 close 未使用非法关闭码。 |
| RL26 | 已达标 | rl26 | 首次发送前返回 not-sent，已发请求的重试排队失败返回 may-have-executed。 |
| RL27 | 已达标 | rl27 | 校验容量错误分类、脱敏 JSON 与宿主通知；观察者和调用方得到同一 SSE/WS 错误。 |
| RL28 | 已达标 | rl28 | 两实例共享凭据存储。A 销毁后不恢复交付，B 仍有连接且能完成认证重放。 |
| RL29 | 已达标 | rl29 | 交付游标 100 与业务检查点 90 独立，局部终止后仅由宿主显式恢复。 |
| RL30 | 未验证 | templ,mixed-stream,stream-budget,total,safari,firefox,chromium | macOS Chrome 119/157、Safari 27.2 已达标；Firefox 124.0/161.0 在服务端发出 SSE 首字节时达标，仅响应头时握手超时。Windows 和其他缺少环境的平台继续待验。 |
| RL31 | 已达标 | parser,mixed-stream | 280000 B 连续短注释后只交付 2 B 的 ok，已处理注释得到释放。 |
| RL32 | 已达标 | parser | 控制及未知字段反复替换 10000 次，保留计量最高 9 B，最终 id 正确。 |
| RL33 | 已达标 | parser-storage,parser,node | 两个 1 B 视图共享 64 B 底层只计一次；释放一个仍占 64 B，最后释放归零，复制前检查峰值。 |
| RL34 | 已达标 | rl22-23-34 | 本地发送被拒后句柄仍可用，其他消费者继续接收，显式重试成功。 |
| RL35 | 已达标 | rl35 | 生成 SSE 的慢消费者局部失败，健康消费者及独立句柄继续，连接与登记均可复用。 |
| RL36 | 已达标 | rl36,node | 两种消费者交接顺序及迟到 open 都经过实测，最后数据消费者退出后本句柄关闭，另一句柄继续。 |
| RL37 | 已达标 | rl37 | 最后等待者退出后真实刷新仍占额，迟到等待者沿用原任务及截止时间。 |
| RL38 | 已达标 | node,total,rl37 | 逻辑超时使发布权限失效，但直到原回调结算才归还工作名额。 |
| RL39 | 已达标 | total,node | 8 个未结束的工作占满后拒绝新的刷新；实际释放一个名额后才可复用。 |
| RL40 | 已达标 | total,node | 64 条失败记录满额时拒绝第 65 条；旧失败不会重启刷新，显式失效后可重新登记。 |
| RL41 | 已达标 | node | 安装包回环用例核对旧 401 遇到新凭据已失败、刷新中、空闲及版本倒退的行为。 |
| RL42 | 已达标 | rl42,node | 同 ID 换代后的两个任务按两种顺序结算，只有新任务可以发布与重放。 |
| RL43 | 已达标 | node,rl28,total | 销毁拒绝新调用，迟到刷新未获发布权限，后台工作真实结束后才释放。 |
| RL44 | 已达标 | rl44,rl26 | 13 次调用保留各自的 401，12 个版本共用一条失败记录；宿主释放后 89 个跟踪 ID 从快照消失。 |

## Firefox 124 与稳定版（2026-11-25）

检查应用目录、PATH、Spotlight 和浏览器缓存时未找到可直接运行的 Firefox。取 Mozilla 的最低目标 124.0 和当日稳定版 161.0，按各版本 SHA256SUMS 核对 dmg，并验证 Mozilla Corporation 签名。用真实 macOS Firefox 的 headless 模式，每种 UI 启动独立 profile。复用 Chrome 和 Safari 验过的两个生产目录，核对同包哈希、69 个安装模块、生产入口和实际 UA。[Mozilla 稳定版清单](https://product-details.mozilla.org/1.0/firefox_versions.json) · [逐组读数、构建号、下载来源与首轮失败](dev16-alpha11-firefox-rl30-20261125.json)

| 回环服务的 SSE 行为 | 124.0 Naive / Ant | 161.0 Naive / Ant |
| --- | --- | --- |
| 仅 flush 响应头，然后等待宿主命令 | 两套均握手超时，各 7 HTTP、0 WS | 两套均握手超时，各 7 HTTP、0 WS |
| 首次响应立即写入 SSE 字节 | 两套均通过，各 36 HTTP、25 WS | 两套均通过，各 36 HTTP、25 WS |

独立原生 Fetch 对照在 2200 ms 终止等待。仅头部和增加 nosniff 头部时，两版均未取得 Response；即刻写入注释或单个 LF 时，两版均在 1–5 ms 收到 200。这解释了原夹具的等待顺序：宿主等 connect 成功才通知服务端发送，而 Firefox 在本次环境中要收到首批正文才交回 Response。需要立即确认连接的 SSE 服务可在握手时写出并刷新一条合法注释。原始失败继续留档。

首字节对照中，普通 SSE 发送不产生业务事件的注释。两条精确长度的共享存储流各提前发出其唯一的 1 B 换行；后续控制命令确认这两个字节已经发送。生产页面、SDK、压力阈值及浏览器内部的计量断言与首轮相同。

- 四组均在 2 SSE + 14 WS 时占满连接；单连接 16、实例 64 名消费者均遇到预期边界。32 MiB 正好可用，多收 256 KiB 后受影响连接终止，其他连接继续通信。
- 64 B 底层的两个视图峰值只计 64 B。两名慢消费者共享 16 B 待取帧；退出一名后仍计 16 B。Vue 组件卸载前在途 HTTP 为 1、连接和消费者各 2，卸载一次后客户端自有额度和服务端活动 HTTP/SSE/WS 全部归零。
- 复验时保留同包生产目录。自 AE 根目录使用 Node 22.22.2 执行下列命令，把最后的模式换成 `headers-only` 可运行原始失败对照。完整平台和实际生产容量校准继续待验。

```sh
node scripts/run-templ-rl30-firefox-v3.mjs "/path/to/Firefox-124/Firefox.app" 124.0 initial-byte
node scripts/run-templ-rl30-firefox-v3.mjs "/path/to/Firefox-161/Firefox.app" 161.0 initial-byte
```

## Safari 27.2 接续验收

Safari 应用版本 27.2，两套页面请求的 User-Agent 均为 Version/27.2 Safari/605.1.15。复用了原 templ 生产产物，重新核对归档、69 个安装模块及两个入口 HTML 的哈希。SafariDriver 在创建两套页面的会话时分别返回 500。随后用系统直接打开 Safari，本机测试页在同源 iframe 内加载原生产页面，调用组件的 runChecks，并将实际返回值发回回环服务。两次驱动失败与成功的页面观测均保存在[Safari 机器记录](dev16-alpha11-safari-rl30-20261124.json)。

| Safari 上的样例 | Naive UI | Ant Design Vue |
| --- | --- | --- |
| 协议请求及 WS 握手 | 36 HTTP、25 WS | 36 HTTP、25 WS |
| 实例接收上限 | 32 MiB 可用，再收 256 KiB 触发局部连接终止 | 相同 |
| 共享计量 | 64 B 底层两视图峰值 64 B；共享帧释放一人后仍保留 16 B | 相同 |
| 组件卸载 | 1 个在途 HTTP、2 条连接、2 个消费者、16 B；卸载一次，全部归零 | 相同 |
| 逻辑超时与实际回调 | 2 秒超时后保留 1 个工作名额，旧任务发布 0 次 | 相同 |

复验时保留上次双 UI 构建目录 `.workbuddy/dev16-alpha11-rl30-joint`。在 macOS 的 AE 根目录用 Node 22.22.2 运行 `node scripts/run-templ-rl30-safari-v3.mjs`。两个本机页面分别报告结果后可关闭。驱动状态独立记录，本次浏览器运行无需管理员密码。

## 复验

安装包 SHA256 为 `55dbee45ed2f32efcbd19243aa26128ec3373c5431adc9c3f76e4a83dcf1e850`。在 AE 根目录用 Node 22.22.2、同包独立安装宿主和新输出目录执行以下命令。prepare 对每组重新生成、类型检查并构建；capture 顺序使用回环端口 9560/9561，逐组保留成功或失败日志。

```sh
host='.workbuddy/rl33-alpha11/TS host'
out='.workbuddy/dev16-alpha11-matrix-repeat02'
node scripts/run-resource-matrix-v3.mjs prepare "$out" "$host"
node scripts/run-resource-matrix-v3.mjs capture "$out" "$host"
node scripts/check-installed-resource-parser-v3.mjs "$host" alpha.11
node scripts/check-installed-resource-lifecycle-v3.mjs "$host" "$out"
```

[templ 双 UI 复验步骤与此前四次失败](dev16-alpha11-templ-rl30-20261124.md) · [alpha.10 原矩阵与 RL33 的 128 B 失败](dev16-alpha10-rl-matrix-20261123.md) · [alpha.11 首轮 RL37 失败及复验](dev16-alpha11-rl37-20261124.md)。这些历史失败保留各自的版本和实验条件。同一 alpha.11 已完成两组显式 GC 的[固定窗口长期堆复验](dev16-alpha11-long-comparison-20261125.md)。生产负载下的默认容量校准及完整 E24/E25 仍待验收。

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.5 | 2026-11-25 | 关联同包长期堆报告，RL30 平台状态保持未验证。 |
| v1.4 | 2026-11-25 | 加入重建双 UI 的 Chrome 119/157 原生结果，列出 Windows 最终复验入口。 |
| v1.3 | 2026-11-25 | 增补两个 Firefox 版本的双 UI 条件性结果、仅响应头失败与原生 Fetch 对照。 |
| v1.2 | 2026-11-24 | 加入 Safari 原生双 UI 的同包实测与驱动失败记录。 |
| v1.1 | 2026-11-24 | 登记 Safari 27.2 的第二次真实会话诊断、待启用步骤与同包产物预检。 |
| v1.0 | 2026-11-24 | 首次逐行核对 alpha.11 安装包，登记独立宿主、组件、双 UI 证据和平台缺口。 |
