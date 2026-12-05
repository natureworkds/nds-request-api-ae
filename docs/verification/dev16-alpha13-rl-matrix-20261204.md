# DEV-16 · 3.0.0-alpha.13 RL01–RL44 资源复验

后续：6102ace/babe37bc已推送；同alpha.13确认普通Safari因非自动化启动模式拒绝会话。经授权退出后由驱动启动，共享/每UI新建/保留旧标签反序12UI全过（432HTTP/300WS、6会话各DELETE一次）。退出前固定origin7次Naive模块导入失败保留，原生控制9过7败（324HTTP/225WS）；RL30仍未达标，Windows最后。 [新实测](dev16-alpha13-safari-modules-20261205.md) 本页旧机器JSON保持原字节；此前“会话未验证”由本轮本机三模式证据接续，普通进程失败仍保留。

后续实测：同alpha.13实际连接用户Terminal驱动：8次创建均HTTP500，45秒观测窗口确认驱动自身约30秒创建超时，真实会话行为未验证。原生控制固定origin为1通过/1失败，独立origin两UI通过，合计108HTTP/75WS；失败首次有Naive正确入口DOM和静态200证据。RL30仍未达标，Windows最后。 [新记录](dev16-alpha13-safari-terminal-20261205.md) 本页JSON仍保留原字节，历史“待启动”状态以本轮已执行记录接续。

2026-12-05后续：f4c5945/ef7fc12c已推送；同alpha.13原生打开双UI两轮4次通过（144HTTP/100WS）。共享/新建驱动仍在POST /session超时；已定位AppIsReady之后的阻塞阶段，GUI bootstrap仅线索，严格会话对照未验证。旧反例及RL30未达标保留，Windows最后。 [新证据](dev16-alpha13-safari-driver-20261205.md) 本页旧JSON保持原字节，后续进展以新证据为准。

后续：[固定origin与原生会话记录](dev16-alpha13-safari-sessions-20261205.md)在原固定origin反转后复现Naive启动失败，41次40通过1失败；严格WebDriver会话受本机认证阻塞未验证，原JSON不改。

后续：[Safari隔离与复验](dev16-alpha13-safari-isolation-20261204.md)已完成11组/21UI Safari对照，全部通过；夹具404缺陷已修正，原挂载失败根因仍未知，原矩阵43/1状态不改。原JSON及失败摘要保持原样。

按同一冻结归档重新核对44项：**已达标43、未达标1（RL30）**。这是每条规则的主状态；RL30内部的Windows/完整平台仍未验证，不能将机器统计的“主状态未验证0”理解为全部环境已验。逐项结果及原始摘要见[机器记录](dev16-alpha13-rl-matrix-20261204.json)。DEV-16/17继续开发中，Windows原生留到最后。

候选SHA256：`5f6f94854fcb96e8b900cba8f90a78fdca3f5b420dc5e28b1b90155ee1e94cea`。使用已安装的含空格路径SSR宿主，核验69个已发布客户端模块；没有重打归档、替换SDK源码或自动采用远端变更。探针复用其真实安装依赖，执行pull/apply、严格类型检查及生产构建，再发出生成API请求。alpha.11表格仅提供判据和证据键，alpha.12成功状态不继承。

## 同包实测

24组Chrome浏览器样例共1234 HTTP/101 WS握手，具体版本在JSON各组browser中。通过组未捕获异常0，结束活动HTTP/SSE/WS均0。解析器组件及55项安装包Node回环/生命周期检查单列，不冒充浏览器。P0限额是固定试验配置，不能据此宣称已完成真实业务容量校准。

RL30另以同包templ生产构建通过4版浏览器/8组UI压力（288 HTTP/200 WS），具体通过/失败逐组留在localRl30。通过组核对实际32MiB、共享64B→0、带16B缓冲卸载后六项资源归零；Firefox仅initial-byte，原headers-only失败保留。额外重试/诊断单列observations，不自动抹除首轮失败，该计数不并入上述24组。

| 规则 | 状态 | 同包证据键 | 判据 | 待补或失败 |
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
| RL30 | 未达标 | templ,mixed-stream,stream-budget,total,safari,firefox,chromium | 本候选templ双UI联合压力、共享缓冲、卸载释放与约定平台矩阵 | 失败：templ,safari；未验证：Windows/完整浏览器平台矩阵 |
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

默认32MiB总接收预算、共享底层存储及30秒停滞由total/stream-budget/parser-storage分别留证；本轮实际停滞计时为30003.1ms。RL44若达标，需同时核对89个阳性对象ID在宿主释放和销毁后消失；有限快照不证明长期堆稳定。

两仓指定提交均已推送：AE 071d4be、templ 8aba5b04。首次普通权限命令均exit128，报Could not resolve host: github.com；提升本任务网络执行权限后分别观察到431c59c..071d4be、2c6cb43a..8aba5b04。精确DNS根因未验证，失败不抹除。MEM-0188记录该环境事件；MEM-0112第二十八次为只读路径误选，均不计SDK资源断言失败。

Safari原观测三轮：Naive均通过；Ant两次100秒无回传、第三次等15秒后runChecks未挂载，协议记录均0。开发中页面阶段诊断轮通过，同一SDK/生产构建没有改动，但新增观测会改变时序，不能据此推断修复。完整附加记录与最终显式--diagnostics结果在JSON observations中单列。MEM-0189保持open：已定位到验收页面入口未就绪/无回传，精确浏览器或宿主根因仍未验证；不把它描述成已确认SDK资源缺陷。RL30当前标未达标，Windows/完整平台同时仍未验证。

一次自动权限审查超时发生在命令启动前；按工具返回约定重试后执行，未运行的那次不计浏览器失败（MEM-0190）。

最终显式诊断轮也未达标：Ant的module-start/frame-load已回传，15秒后checks-start仍undefined；静态记录存在页面及部分脚本请求，协议调用0，不能声称完全未加载页面。诊断默认关闭，--diagnostics显式打开；该观测不是SDK修复。RL30首轮及全部额外对照共504HTTP/350WS（包括失败轮Naive已完成的调用），与仅正式通过四版的288/200计数分列。

收集器首次因额外探针页而拒绝纯生产树比较，日志保留；修正仅允许当前UI的rl30-ui.html并单独存摘要，其他新增或改写仍拒绝（MEM-0191）。没有放宽生产文件一致性或资源预算。

## 失败和范围

原始capture、日志、堆快照不覆盖；失败的规则标未达标，缺少执行证据标未验证。RL30完整平台继续未验，普通页面调用不替代压力。Safari原DOM-only iframe反例、Firefox headers-only失败和lazy体积失败均保留；真实RuoYi/token按旧候选独立记录，不声称本轮复验。长期堆稳定、生产入口性能及Windows原生仍未验证，不引入CI或发布。

## 本机复现

AE根目录、Node22.22.2。将本页JSON的config对象保存为本机profile文件后交给收集器；重跑须更换全新base/stem，不覆盖旧证据。需要Chrome及空闲回环端口9560/9561，先prepare后capture；可追加单组名。

```sh
node scripts/run-resource-matrix-v3.mjs prepare .workbuddy/dev16-alpha13-matrix-audit-20261204 '.workbuddy/alpha13-ssr-20261204/SSR host with spaces'
node scripts/run-resource-matrix-v3.mjs capture .workbuddy/dev16-alpha13-matrix-audit-20261204 '.workbuddy/alpha13-ssr-20261204/SSR host with spaces'
node scripts/check-installed-resource-parser-v3.mjs '.workbuddy/alpha13-ssr-20261204/SSR host with spaces' alpha.13
node scripts/check-installed-resource-lifecycle-v3.mjs '.workbuddy/alpha13-ssr-20261204/SSR host with spaces' .workbuddy/dev16-alpha13-matrix-audit-20261204
node scripts/record-resource-matrix-v3.mjs <profile.json>
```

解析器标准输出需存为base/components.json；生命周期执行器保存TAP。收集器只核对证据，不重新执行测试，也不自动将未验证判为成功。

最终执行器回归11/11、两仓治理测试各10/10通过；alpha.13审计25个导出目标、8份公共声明，151份唯一证据路径断链0。新版工具校验通过不改变Safari原模式失败状态。templ本轮验收记录已保存为本地提交 `01c0e1f9`，尚未推送。

## 修订记录

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.5 | 2026-12-05 | 关联本机驱动启动模式解决与共享/新建通过，不覆盖普通进程失败和历史JSON。 |
| v1.4 | 2026-12-05 | 关联Terminal已执行与客户端竞争修正，历史机器证据不覆盖，RL30状态不升级。 |
| v1.3 | 2026-12-05 | 关联驱动阶段诊断和新原生打开控制，不改历史机器证据或升级RL30状态。 |
| v1.2 | 2026-12-05 | 关联固定origin重复新反例与会话未验边界，原始数据保留。 |
| v1.1 | 2026-12-04 | 关联Safari隔离网格与夹具修正，原失败和RL30未达标保留。 |
| v1.0 | 2026-12-04 | 建立同包44项新矩阵，分列实测、失败及平台未验。 |
