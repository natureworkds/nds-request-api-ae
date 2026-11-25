# 宿主应用接入与使用指南

本轮资源含义：留存512是尚未结束的逻辑调用上限，不能当成同时发网512。宿主refresh取消/超时后，真实回调未结束仍占工作额度；Promise应覆盖真实任务，发布前同步检查signal/isCurrent。普通宿主继续用默认配置，不应因本测试消费者显式64MiB就扩大生产配置。连接归零只说明样例清理完成，不代表整个浏览器堆已稳定；本轮未改变首期默认值。

2026-11-22：[alpha.10资源与清理后堆](../verification/dev16-alpha10-resources-20261122.md)：同alpha.10两组各三轮512/8/64及32MiB/默认30秒通过，316HTTP/12WS、各7类型负例与8堆快照留证；所跟踪对象清理而有限窗堆仍增，长时平台期未验证。

2026-11-19：[alpha.10共享刷新与物理流所有权](../verification/dev17-alpha10-ownership-20261119.md)：同alpha.10三个新安装/生成应用及四bundle严格类型/生产通过；Chrome11HTTP/1WS，三种single-flight卸载、共享物理SSE/WS与六次无效绑定隔离通过。原证据保留，完整资源/平台未验。

2026-11-19：[alpha.10 SSR与独立应用](../verification/dev17-alpha10-platform-20261118.md)：同alpha.10四处独立安装/生成/严格类型与构建通过；SSR双模式12HTTP/2WS、独立三应用9HTTP/四实例隔离通过。原证据保留，共享刷新/物理流及完整资源/平台未验。

2026-11-18：[alpha.10宿主接续](../verification/dev16-alpha10-hosts-20261118.md)：同alpha.10 templ双UI类型/生产/各8项及各4HTTP、6生成器通过，6基线/9API不变；独立JS/TS生命周期16GET/各21文件保护，templ依赖迟到响应10快照/7类型负例通过；完整平台/资源未验。

2026-11-18：[alpha.10控制额度修复](../verification/dev16-alpha10-control-20261118.md)：alpha.10修复满额ticket重复占额，WS31/完整659通过；同新tarball JS/TS安装/boot和RL09/10各三轮通过（867HTTP/39WS，另4boot HTTP）。同Chrome旧alpha.9仍三轮未达标；完整平台/templ等待验。

2026-11-18：[alpha.9 RL09/10满载与移交](../verification/dev16-alpha9-rl09-10-20261118.md)：同alpha.9两组各三轮，864HTTP/33WS/14类型负例；128业务单刷新与RL10固定移交通过，8个ticket满额结算重复记账三轮未达标。原失败保留，SDK/归档/templ不改，完整平台未验。

版本边界：alpha.9在8个WS取票控制工作全满时，成功票据可能因内部重复记账收到API_SHARED_WORK_LIMIT；alpha.10已修复该本机固定样例，见顶部记录。资源错误继续按既定catch处理，不自动当token失效；新包templ双UI与JS/TS生命周期本机子项已补，完整平台/协议矩阵仍待验，旧包不会随源码更新获得修复。

2026-11-18：[alpha.9 RL05–08队列与取消](../verification/dev16-alpha9-rl05-08-20261118.md)：同alpha.9 RL05–08两组各三轮：15秒累计队列不重置、1.7秒总期限、退避留存、9个迟到读体竞态及3000join通过；46HTTP/14类型负例。私有只读计数/读体注入/sharedWork128隔离边界明确，完整资源/平台未验。

2026-11-17：[alpha.9 RL22/23/34发送边界](../verification/dev16-alpha9-rl22-23-34-20261117.md)：同alpha.9 RL22/23/34三轮6种发送计量与真实bufferedAmount精确边界通过；18超大/75缓冲拒绝、3显式重试，健康消费者/生成SSE继续。15HTTP/9握手、7类型负例；完整资源/平台未验。

2026-11-17：[alpha.9 RL24/25心跳与终止](../verification/dev16-alpha9-rl24-25-20261117.md)：同alpha.9 RL24/25三轮心跳容量拒绝不伪报超时/刷新，正常网络重连对照通过；SSE/WS资源终止200ms无重连，9次原生close均无参。18HTTP/12握手与7类型负例，首轮类型失败保留；完整资源/平台未验。

2026-11-17：[alpha.9 RL26已发重试](../verification/dev16-alpha9-rl26-20261117.md)：同alpha.9 RL26三轮已发503后重试排队超时保留may-have-executed，未发接纳/排队为not-sent；POST不自动重放、SSE作用域与真实503模型通过。16HTTP/7+3类型负例，完整资源/平台不升级；下一项RL24/25。

2026-11-17：[alpha.9 RL27错误与提示](../verification/dev16-alpha9-rl27-20261117.md)：同alpha.9 RL27真实SSE/WS容量错误同对象、HTTP接纳/取消/422与JSON白名单通过；8类构造样本/10码宿主分支分列，4提示/1普通取消。保留Chrome目录复用启动失败，完整资源/平台未验；下一项RL26。

2026-11-17：[alpha.9 RL11预检](../verification/dev16-alpha9-rl11-20261117.md)：同alpha.9 RL11固定矩阵364反例均在凭据/I/O前拒绝；最小/相等限额、retry0及真实生成HTTP正向对照通过。完整资源/平台状态不升级，下一项RL27。

2026-11-17：[alpha.9 WS next/async监听](../verification/dev16-alpha9-ws-next-20261117.md)：同alpha.9 WS补RL19/RL21：100额外next拒绝、原等待者/登记复用/关闭正常；订阅前3帧未解码无隐式历史，2个宿主async回调未完成时仍可继续交付和关闭。2ticket/2WS通过；保留首轮匿名配置拒绝，完整RL/平台及堆保证仍未验。

2026-11-17：[alpha.9 SSE显式checkpoint恢复](../verification/dev16-alpha9-rl29-20261117.md)：同alpha.9真实生成SSE补RL29：已交付ID100不推进宿主checkpoint90；资源终止后句柄closed，120ms无自动请求，宿主显式resumeFrom90，服务端收到Last-Event-ID90并回放91/100。2HTTP/4发送通过；内存样例不保证持久化或零丢失，完整E/AC未完成。

2026-11-17：[alpha.9四入口HTTP/留存](../verification/dev16-alpha9-parity-20261117.md)：同alpha.9四生成HTTP入口各12项行为及160突发接纳/取消/复用通过；69HTTP/2WS、无未捕获异常，7个共享类型负例通过。动态模块已静态引用，不算冷lazy；共享流缩小限额单列，完整跨协议组合/平台仍未验。

2026-11-17：[alpha.9生产入口/冷暖](../verification/dev16-alpha9-entry-20261117.md)：同alpha.9重新生成313+3接口、四生产构建/360冷暖样本和732夹具请求通过；最终磁盘字节复核后静态/source达预算，lazy节省7999字节、full首载35724字节，两项未达，继续延期。保留首轮钩子计量失败，完整行为/平台仍未验。

2026-11-16：[alpha.9双组有限长时](../verification/dev16-alpha9-long-comparison-20261116.md)：同alpha.9两独立Chrome进程完成180秒暖场/720秒观察，原600/720秒固定窗口：开启：本次JS/backing双窗口达标；从未开启：本次JS/backing双窗口达标；原生记录开启 21749→56400→104272；从未开启 0→0→0。保留沙箱首轮失败；完整长时/平台未验，SDK/归档/templ不改。

2026-11-16：[alpha.9流/helper保留链](../verification/dev16-alpha9-flow-20261116.md)：同alpha.9重新生成四组探针、30快照与28类型负例通过；SSE/WS关闭后清队列、helper原ID/Map/Set释放、五轮混合190HTTP/130WS留证。堆仍增长，完整长时/平台未验，保留工具失败，不改SDK/归档/templ。

2026-11-16：[alpha.9逐组类型补验](../verification/dev16-alpha9-retention-20261116.md)：补齐六个alpha.9探针各自的参数/原体/full/状态/错误模型类型正反例：每组7个负例严格通过，产物SHA不变；类型覆盖不再从刷新组外推，保留原始快照与门槛。

2026-11-16：[alpha.9迟到响应/资源/堆](../verification/dev16-alpha9-retention-20261116.md)：同alpha.9六组真实生成/严格生产与Chrome调用、34快照及14图测试通过；旧体策略/交付0，原ID与Map保留链释放；512/8/64及32MiB/默认30秒各三轮通过。堆仍增长，资源窗口主要可见code浅大小增量，长期未验。

2026-11-16：[alpha.9共享所有权](../verification/dev17-alpha9-ownership-20261116.md)：同alpha.9三应用独立安装/生成、四bundle类型/生产与Chrome11HTTP/1WS通过；三种刷新卸载各single-flight，物理SSE/WS借用者释放与六次无效绑定零发网留证。完整平台/资源未验。

2026-11-16：[alpha.9 SSR与独立应用](../verification/dev17-alpha9-platform-20261116.md)：同alpha.9新SSR dev/production服务端零凭据/I/O、客户端12HTTP/2WS通过；三个应用各自冻结安装/CLI生成/严格生产及浏览器9HTTP通过。保留404/缺LF失败及无锁恢复，完整平台和资源未验。

2026-11-16：[alpha.9生命周期与templ复验](../verification/dev16-alpha9-hosts-20261116.md)：同alpha.9新JS/TS安装、自动HMR/manual/销毁与卸载通过16GET/各21文件保护；templ双UI类型/生产/各8UI及各4请求、6生成器通过，6基线不变。完整资源/平台及同包SSR/多应用待验。

2026-11-16：[能力诊断与alpha.9安装验证](../verification/dev17-capabilities-20261116.md)：保留alpha.8能力缺口，修复源码17项单测/656项回归通过；新alpha.9同包独立TS安装/类型/生产及Chrome23场景通过，Safari自动化阻塞，完整平台及新候选templ/生命周期未验。

2026-11-16：[alpha.8共享所有权/不兼容实例](../verification/dev17-alpha8-ownership-20261116.md)：同alpha.8独立bundle补齐三种刷新卸载、共享SSE/WS消费者及真实2.0.0实例拒绝：四strict/生产构建、11HTTP/1WS通过，六次无效绑定零发网，最终连接归零。归档/SDK不改，完整平台仍未完成。

2026-11-16：[alpha.8 SSR客户端/独立bundle](../verification/dev17-alpha8-platform-20261116.md)：同alpha.8新SSR宿主dev/production服务端零初始化/零协议调用，客户端12HTTP/2WS通过；独立三bundle借用取消/订阅、私有实例销毁/重新挂载通过9HTTP。保留安装/CSP/认证夹具失败，完整平台与E/AC未完成。

2026-11-16：[alpha.8开启Network对照](../verification/dev16-alpha8-network-20261116.md)：同alpha.8开启Network组完成295轮暖场/1085轮720秒观察，52440HTTP/35880握手；双JS/backing窗口达标，但原生记录21691→101448持续增加，不宣称浏览器整体稳定。两组同输入/生成/dist/浏览器已核对，完整E/AC仍未完成。

2026-11-16：[alpha.8生产入口/冷暖](../verification/dev16-alpha8-entry-20261116.md)：同alpha.8重新生成313+3接口并完成四生产构建、360冷暖样本/732协议请求；静态/source达本轮预算，实验lazy仅省8009字节且full首载35687字节，继续延期。SDK/归档不变，完整平台/资源验收未完成。

2026-11-16：[alpha.8有限长时/本机矩阵](../verification/dev16-alpha8-long-20261116.md)：同alpha.8不开Network单组完成287轮暖场/1119轮720秒观察，53428HTTP/36556WS握手；600/720秒原门槛均达标。汇总本机矩阵，开启组/整夜/RSS及alpha.8入口冷暖仍未验。

2026-11-16：[alpha.8生命周期](../verification/dev16-alpha8-lifecycle-20261116.md)：同alpha.8全新JS/TS宿主均通过HMR/慢配置替换/manual所有权/默认销毁及真实卸载，16GET、各21个文件保护和迁移后构建留证；原资源宿主保留，完整平台/长期仍未验。

2026-11-16：[alpha.8总接收预算/默认停滞](../verification/dev16-alpha8-retention-20261116.md)：同alpha.8三轮32MiB/默认30秒通过：精确预算接纳、追加256KiB局部终止并复用，停滞约30002–30003ms且空闲不误判；18HTTP/12WS握手。消费者显式放宽，堆正增量/完整平台仍未验。

2026-11-16：[alpha.8流资源](../verification/dev16-alpha8-stream-20261116.md)：同alpha.8五轮流资源关联通过：190HTTP/130WS握手，16连接、16/64消费者、接收/发送边界与跨协议single-flight留证。堆仍正增长，32MiB/默认30秒及完整平台继续未验。

2026-11-16：[alpha.8总额/恢复记录](../verification/dev16-alpha8-total-20261116.md)：同alpha.8五source真实生成调用三轮512/8/64关联验证通过，293次HTTP；取消/逻辑超时不提前归还共享工作，认证失败记录满额不淘汰、失效后复用。完整流profile/长期/平台仍未验。

2026-11-16：[HTTP默认边界](../verification/dev16-http-defaults-20261116.md)：同alpha.8 HTTP2不同query三轮默认8/128/15000ms边界通过：24个超额拒绝、360个排队超时、24个在途取消，27次实际HTTP2请求；保留相同URL未达标及检查器失败，完整profile/平台仍未完成。

2026-11-16：[幂等/去重堆阳性](../verification/dev16-helper-positive-20261116.md)：同alpha.8真实生成调用及16阶段堆阳性已分析：去重单个/全部取消、上下文释放和unknown显式同key重试通过原ID/Map/Set/网络对照；首轮失败12快照保留，完整资源/平台仍未验。

2026-11-15：[alpha.8同归档复验](../verification/dev16-alpha8-20261115.md)：alpha.8同SHA完成独立JS/TS安装/生成/Chrome自动boot、20份迟到响应快照和templ双UI类型/生产/UI/请求；旧体进入策略与最终交付均为0。alpha.7冻结，DEV-16/完整平台及资源矩阵仍未完成。

以下进展按历史时点保留；其中“新候选/Chrome/templ待验”已由上方alpha.8记录收敛，其他未验范围不变。

2026-11-15：[迟到响应/解码隔离修复](../verification/dev16-late-positive-20261115.md)：同alpha.7/Chrome十阶段迟到响应拒绝最终交付，但半响应旧体曾进入宿主策略；源码已补解码后会话/取消校验，45项恢复及639项完整回归通过。旧归档不变，修复后新候选/Chrome/templ仍待验。

2026-11-15：[成功刷新/上下文失效堆对照](../verification/dev16-auth-positive-20261115.md)：同alpha.7/Chrome157.0.8103.52完成成功刷新与同实例上下文失效十阶段堆对照：成功Task释放，有效Record保留至失效；迟到回调阻断后Task/失效Record释放，同实例新会话调用成功。13项单测及旧HTTP/WS/SSE只读回归通过；幂等/去重、长期和平台仍未验。

2026-11-15：[HTTP/刷新生命周期阳性](../verification/dev16-http-positive-20261115.md)：同alpha.7/Chrome157.0.8103.52完成HTTP与刷新八阶段阳性：排队取消不发网，销毁调用终止与宿主回调实际结束分开，Task/Record原ID按阶段释放；10项单测及WS/SSE只读回归通过。成功刷新/上下文/整夜/平台仍未验。

2026-11-15：[SSE指纹阳性校准](../verification/dev16-sse-positive-20261112.md)：整理11月12日SSE四阶段快照：state/hub/直接队列帧为0/0/0→1/1/3→1/1/0→0/0/0；原始弱候选0/10/1/1独立保留，模板不冒充消息，实际ID释放已核对。9项单测和WS只读复核通过；其他对象/平台仍未验。

2026-11-12：[WS指纹阳性校准](../verification/dev16-positive-20261112.md)：Chrome157同alpha.7完成WS堆指纹阳性/关闭/宿主释放四阶段：state/hub/frame为0/0/0→1/1/3→1/1/0→0/0/0，按实际ID验证；其他协议/平台仍未验。

2026-11-12：[延长暖场复测](../verification/dev16-extended-20261112.md)：enabled：两个固定窗均达标（600秒=observed-window-plateau，720秒=observed-window-plateau）；never-enabled：两个固定窗均达标（600秒=observed-window-plateau，720秒=observed-window-plateau）。实测Chrome157，上轮为156，不能把差异单独归因于暖场；156同条件复测未验证。已测未达标与缺环境未验证分开，DEV-16仍开发中。

> **所属体系**：入口是[目标架构方案](./request-api-ae-target-architecture-proposal.md)（架构基线 · 唯一入口）。本文是**使用者视角的操作手册**——方案的对外投影；术语与优先级一律以方案和[契约](./request-api-ae-api-surface-contract.md)为准。
>
> **本指南描述已确认的新架构接入目标，尚未完成新实现/验收。** U14-3/A6 已确定公共符号、认证与自动客户端 boot；此前alpha.7已有[同包JS/TS准备及Node协议局部验证](../verification/rebuild-alpha7-install-20261108.md)，此前alpha.6的[浏览器与安装生命周期记录](../verification/rebuild-install-20261107.md)保持历史范围；实际支持和限制同时以包内README及各记录为准；旧2.0.0不能套用。普通宿主只维护开发期 JSON 和运行期模块，业务静态调用生成 api；手动初始化只用于明确的 manual/非 Quasar 场景。

最新交付进度见[2026-11-09同包Chrome/卸载与templ验证](../verification/rebuild-alpha7-browser-templ-20261109.md)。alpha.7已有基础HTTP和安装生命周期证据，流/高级投影/资源的完整浏览器矩阵仍待做；旧日期记录不代表当前未打包或templ仍alpha.6。

入口选择见[完整规范生产实验](../verification/dev16-full-20261109.md)：当前保留默认静态API与source独立入口；lazy原型未满足预登记预算，首期暂缓，不提供可直接使用的公开loader。实验页函数不属于SDK导出。

同包[四入口/容量复验](../verification/dev16-runtime-20261109.md)已补真实Chrome原体/完整响应、认证和错误；origin的`auth:'none'`只是低于规范要求的匿名默认。规范声明protected时，没有材料仍会失败；单次明确覆盖用请求`auth:'none'`，关闭默认材料继承用origin的`auth:{provider:false}`，不混淆两者。容量被拒绝时读取机器码和resource信息，不用“收到128调用”推断128个请求已经发网。

此前[持续压力/Network对照](../verification/dev16-long-20261109.md)已补每组至少10分钟及真实owner关闭验证；开启组本窗未稳定、同页关闭组本窗JS/backing达标、从未开启组本窗未稳定。宿主诊断须区分SDK留存预算、浏览器调试记录和整个进程RSS；不能仅清Resource Timing或另开session发送disable就认定关闭了原记录。这是本地工具的CDP对照，AE运行时不接管用户DevTools，也不把关闭Network当生产修复。不以本观察窗保证整夜运行或全平台无泄漏，SDK默认值保持。

## 文档修订记录

最新资源协作见[512/8/64实测](../verification/dev16-total-20261109.md)：请求取消不等于刷新回调实际结束，宿主应遵守signal/isCurrent和版本核对；满额读resource机器码。失败上下文须由真实会话失效释放，不能靠清缓存重试。单次采样堆仍有正增量，完整生产校准未完成。

| 版本 | 日期       | 修订内容                                                                                 |
| ---- | ---------- | ---------------------------------------------------------------------------------------- |
| v1.98 | 2026-11-25 | 补充 alpha.11 的宿主入口选择与同包实测。 |
| v1.97 | 2026-11-22 | alpha.10 三种生产入口共 360 次导航、732 次请求。静态和 source 达标，实验 lazy 的绝对节省量差 197 B，full 首载超 2960 B，继续延期。 |
| v1.96 | 2026-11-22 | 同alpha.10两组各三轮512/8/64及32MiB/默认30秒通过，316HTTP/12WS、各7类型负例与8堆快照留证；所跟踪对象清理而有限窗堆仍增，长时平台期未验证。 |
| v1.95 | 2026-11-19 | 同alpha.10三个新安装/生成应用及四bundle严格类型/生产通过；Chrome11HTTP/1WS，三种single-flight卸载、共享物理SSE/WS与六次无效绑定隔离通过。原证据保留，完整资源/平台未验。 |
| v1.94 | 2026-11-19 | 同alpha.10四处独立安装/生成/严格类型与构建通过；SSR双模式12HTTP/2WS、独立三应用9HTTP/四实例隔离通过。原证据保留，共享刷新/物理流及完整资源/平台未验。 |
| v1.93 | 2026-11-18 | 同alpha.10 templ双UI类型/生产/各8项及各4HTTP、6生成器通过，6基线/9API不变；独立JS/TS生命周期16GET/各21文件保护，templ依赖迟到响应10快照/7类型负例通过；完整平台/资源未验。 |
| v1.92 | 2026-11-18 | alpha.10修复满额ticket重复占额，WS31/完整659通过；同新tarball JS/TS安装/boot和RL09/10各三轮通过（867HTTP/39WS，另4boot HTTP）。同Chrome旧alpha.9仍三轮未达标；完整平台/templ等待验。 |
| v1.91 | 2026-11-18 | 同alpha.9两组各三轮，864HTTP/33WS/14类型负例；128业务单刷新与RL10固定移交通过，8个ticket满额结算重复记账三轮未达标。原失败保留，SDK/归档/templ不改，完整平台未验。 |
| v1.90 | 2026-11-18 | 同alpha.9 RL05–08两组各三轮：15秒累计队列不重置、1.7秒总期限、退避留存、9个迟到读体竞态及3000join通过；46HTTP/14类型负例。私有只读计数/读体注入/sharedWork128隔离边界明确，完整资源/平台未验。 |
| v1.89 | 2026-11-17 | 同alpha.9 RL22/23/34三轮6种发送计量与真实bufferedAmount精确边界通过；18超大/75缓冲拒绝、3显式重试，健康消费者/生成SSE继续。15HTTP/9握手、7类型负例；完整资源/平台未验。 |
| v1.88 | 2026-11-17 | 同alpha.9 RL24/25三轮心跳容量拒绝不伪报超时/刷新，正常网络重连对照通过；SSE/WS资源终止200ms无重连，9次原生close均无参。18HTTP/12握手与7类型负例，首轮类型失败保留；完整资源/平台未验。 |
| v1.87 | 2026-11-17 | 同alpha.9 RL26三轮已发503后重试排队超时保留may-have-executed，未发接纳/排队为not-sent；POST不自动重放、SSE作用域与真实503模型通过。16HTTP/7+3类型负例，完整资源/平台不升级；下一项RL24/25。 |
| v1.86 | 2026-11-17 | 同alpha.9 RL27真实SSE/WS容量错误同对象、HTTP接纳/取消/422与JSON白名单通过；8类构造样本/10码宿主分支分列，4提示/1普通取消。保留Chrome目录复用启动失败，完整资源/平台未验；下一项RL26。 |
| v1.85 | 2026-11-17 | 同alpha.9 RL11固定矩阵364反例均在凭据/I/O前拒绝；最小/相等限额、retry0及真实生成HTTP正向对照通过。完整资源/平台状态不升级，下一项RL27。 |
| v1.84 | 2026-11-17 | 同alpha.9 WS补RL19/RL21：100额外next拒绝、原等待者/登记复用/关闭正常；订阅前3帧未解码无隐式历史，2个宿主async回调未完成时仍可继续交付和关闭。2ticket/2WS通过；保留首轮匿名配置拒绝，完整RL/平台及堆保证仍未验。 |
| v1.83 | 2026-11-17 | 同alpha.9真实生成SSE补RL29：已交付ID100不推进宿主checkpoint90；资源终止后句柄closed，120ms无自动请求，宿主显式resumeFrom90，服务端收到Last-Event-ID90并回放91/100。2HTTP/4发送通过；内存样例不保证持久化或零丢失，完整E/AC未完成。 |
| v1.82 | 2026-11-17 | 同alpha.9四生成HTTP入口各12项行为及160突发接纳/取消/复用通过；69HTTP/2WS、无未捕获异常，7个共享类型负例通过。动态模块已静态引用，不算冷lazy；共享流缩小限额单列，完整跨协议组合/平台仍未验。 |
| v1.81 | 2026-11-17 | 同alpha.9重新生成313+3接口、四生产构建/360冷暖样本和732夹具请求通过；最终磁盘字节复核后静态/source达预算，lazy节省7999字节、full首载35724字节，两项未达，继续延期。保留首轮钩子计量失败，完整行为/平台仍未验。 |
| v1.80 | 2026-11-16 | 同alpha.9两独立Chrome进程完成180秒暖场/720秒观察，原600/720秒固定窗口：开启：本次JS/backing双窗口达标；从未开启：本次JS/backing双窗口达标；原生记录开启 21749→56400→104272；从未开启 0→0→0。保留沙箱首轮失败；完整长时/平台未验，SDK/归档/templ不改。 |
| v1.79 | 2026-11-16 | 同alpha.9重新生成四组探针、30快照与28类型负例通过；SSE/WS关闭后清队列、helper原ID/Map/Set释放、五轮混合190HTTP/130WS留证。堆仍增长，完整长时/平台未验，保留工具失败，不改SDK/归档/templ。 |
| v1.78 | 2026-11-16 | 补齐六个alpha.9探针各自的参数/原体/full/状态/错误模型类型正反例：每组7个负例严格通过，产物SHA不变；类型覆盖不再从刷新组外推，保留原始快照与门槛。 |
| v1.77 | 2026-11-16 | 同alpha.9六组真实生成/严格生产与Chrome调用、34快照及14图测试通过；旧体策略/交付0，原ID与Map保留链释放；512/8/64及32MiB/默认30秒各三轮通过。堆仍增长，资源窗口主要可见code浅大小增量，长期未验。 |
| v1.76 | 2026-11-16 | 同alpha.9三应用独立安装/生成、四bundle类型/生产与Chrome11HTTP/1WS通过；三种刷新卸载各single-flight，物理SSE/WS借用者释放与六次无效绑定零发网留证。完整平台/资源未验。 |
| v1.75 | 2026-11-16 | 同alpha.9新SSR dev/production服务端零凭据/I/O、客户端12HTTP/2WS通过；三个应用各自冻结安装/CLI生成/严格生产及浏览器9HTTP通过。保留404/缺LF失败及无锁恢复，完整平台和资源未验。 |
| v1.74 | 2026-11-16 | 同alpha.9新JS/TS安装、自动HMR/manual/销毁与卸载通过16GET/各21文件保护；templ双UI类型/生产/各8UI及各4请求、6生成器通过，6基线不变。完整资源/平台及同包SSR/多应用待验。 |
| v1.73 | 2026-11-16 | 保留alpha.8能力缺口，修复源码17项单测/656项回归通过；新alpha.9同包独立TS安装/类型/生产及Chrome23场景通过，Safari自动化阻塞，完整平台及新候选templ/生命周期未验。 |
| v1.72 | 2026-11-16 | 同alpha.8独立bundle补齐三种刷新卸载、共享SSE/WS消费者及真实2.0.0实例拒绝：四strict/生产构建、11HTTP/1WS通过，六次无效绑定零发网，最终连接归零。归档/SDK不改，完整平台仍未完成。 |
| v1.71 | 2026-11-16 | 同alpha.8新SSR宿主dev/production服务端零初始化/零协议调用，客户端12HTTP/2WS通过；独立三bundle借用取消/订阅、私有实例销毁/重新挂载通过9HTTP。保留安装/CSP/认证夹具失败，完整平台与E/AC未完成。 |
| v1.70 | 2026-11-16 | 同alpha.8开启Network组完成295轮暖场/1085轮720秒观察，52440HTTP/35880握手；双JS/backing窗口达标，但原生记录21691→101448持续增加，不宣称浏览器整体稳定。两组同输入/生成/dist/浏览器已核对，完整E/AC仍未完成。 |
| v1.69 | 2026-11-16 | 同alpha.8重新生成313+3接口并完成四生产构建、360冷暖样本/732协议请求；静态/source达本轮预算，实验lazy仅省8009字节且full首载35687字节，继续延期。SDK/归档不变，完整平台/资源验收未完成。 |
| v1.68 | 2026-11-16 | 同alpha.8不开Network单组完成287轮暖场/1119轮720秒观察，53428HTTP/36556WS握手；600/720秒原门槛均达标。汇总本机矩阵，开启组/整夜/RSS及alpha.8入口冷暖仍未验。 |
| v1.67 | 2026-11-16 | 同alpha.8全新JS/TS宿主均通过HMR/慢配置替换/manual所有权/默认销毁及真实卸载，16GET、各21个文件保护和迁移后构建留证；原资源宿主保留，完整平台/长期仍未验。 |
| v1.66 | 2026-11-16 | 同alpha.8三轮32MiB/默认30秒通过：精确预算接纳、追加256KiB局部终止并复用，停滞约30002–30003ms且空闲不误判；18HTTP/12WS握手。消费者显式放宽，堆正增量/完整平台仍未验。 |
| v1.65 | 2026-11-16 | 同alpha.8五轮流资源关联通过：190HTTP/130WS握手，16连接、16/64消费者、接收/发送边界与跨协议single-flight留证。堆仍正增长，32MiB/默认30秒及完整平台继续未验。 |
| v1.64 | 2026-11-16 | 同alpha.8五source真实生成调用三轮512/8/64关联验证通过，293次HTTP；取消/逻辑超时不提前归还共享工作，认证失败记录满额不淘汰、失效后复用。完整流profile/长期/平台仍未验。 |
| v1.63 | 2026-11-16 | 同alpha.8 HTTP2不同query三轮默认8/128/15000ms边界通过：24个超额拒绝、360个排队超时、24个在途取消，27次实际HTTP2请求；保留相同URL未达标及检查器失败，完整profile/平台仍未完成。 |
| v1.62 | 2026-11-16 | 同alpha.8真实生成调用及16阶段堆阳性已分析：去重单个/全部取消、上下文释放和unknown显式同key重试通过原ID/Map/Set/网络对照；首轮失败12快照保留，完整资源/平台仍未验。 |
| v1.61 | 2026-11-15 | alpha.8同SHA完成独立JS/TS安装/生成/Chrome自动boot、20份迟到响应快照和templ双UI类型/生产/UI/请求；旧体进入策略与最终交付均为0。alpha.7冻结，DEV-16/完整平台及资源矩阵仍未完成。 |
| v1.60 | 2026-11-15 | 同alpha.7/Chrome十阶段迟到响应拒绝最终交付，但半响应旧体曾进入宿主策略；源码已补解码后会话/取消校验，45项恢复及639项完整回归通过。旧归档不变，修复后新候选/Chrome/templ仍待验。 |
| v1.59 | 2026-11-15 | 同alpha.7/Chrome157.0.8103.52完成成功刷新与同实例上下文失效十阶段堆对照：成功Task释放，有效Record保留至失效；迟到回调阻断后Task/失效Record释放，同实例新会话调用成功。13项单测及旧HTTP/WS/SSE只读回归通过；幂等/去重、长期和平台仍未验。 |
| v1.58 | 2026-11-15 | 同alpha.7/Chrome157.0.8103.52完成HTTP与刷新八阶段阳性：排队取消不发网，销毁调用终止与宿主回调实际结束分开，Task/Record原ID按阶段释放；10项单测及WS/SSE只读回归通过。成功刷新/上下文/整夜/平台仍未验。 |
| v1.57 | 2026-11-15 | 整理11月12日SSE四阶段快照：state/hub/直接队列帧为0/0/0→1/1/3→1/1/0→0/0/0；原始弱候选0/10/1/1独立保留，模板不冒充消息，实际ID释放已核对。9项单测和WS只读复核通过；其他对象/平台仍未验。 |
| v1.56 | 2026-11-12 | Chrome157同alpha.7完成WS堆指纹阳性/关闭/宿主释放四阶段：state/hub/frame为0/0/0→1/1/3→1/1/0→0/0/0，按实际ID验证；其他协议/平台仍未验。 |
| v1.55 | 2026-11-12 | 延长暖场至至少180秒、观察至720秒，原门槛分别复核两个固定窗口；enabled：两个固定窗均达标（600秒=observed-window-plateau，720秒=observed-window-plateau）；never-enabled：两个固定窗均达标（600秒=observed-window-plateau，720秒=observed-window-plateau）。整夜/平台矩阵及完整验收仍未验证。 |
| v1.54 | 2026-11-09 | 同alpha.7直接CDP三组各10分钟持续压力，开启组本窗未稳定、同页关闭组本窗JS/backing达标、从未开启组本窗未稳定；owner关闭Network回收记录、异会话关闭无效，整夜/平台/完整验收仍未验证。 |
| v1.53 | 2026-11-09 | 同alpha.7实际三快照及非weak路径定位本批主要增长为浏览器Network记录和V8代码/分配元数据；六轮228HTTP/156握手归零，长期/平台与无泄漏证明继续未验。 |
| v1.52 | 2026-11-09 | 同alpha.7实际Chrome补32MiB精确边界和默认30秒停滞/空闲对照；堆快照因自动审批额度限制未执行，保留链与完整校准待验。 |
| v1.51 | 2026-11-09 | 同包真实Chrome两批各5轮流默认边界/原生发送/跨协议刷新及重复堆，Timing清理未消除增长；保留链/完整校准待验。 |
| v1.50 | 2026-11-09 | 补实例512/共享8/上下文64协作与回调实际寿命；采样堆正增量不作无泄漏结论。 |
| v1.49 | 2026-11-09 | 同包四入口/HTTP与流容量补验，澄清origin匿名默认与规范/请求策略、逻辑接纳与实际发送边界。 |
| v1.48 | 2026-11-09 | 补完整source生产实验与首期暂缓lazy结论；静态/source仍是主路径，实验loader不作为公开能力。 |
| v1.47 | 2026-11-09 | 关联alpha.7同包Chrome生命周期/卸载与templ双UI新证据；完整平台和浏览器协议边界保持。 |
| v1.46 | 2026-11-08 | 关联alpha.7同包JS/TS准备与包内CLI/生成/Node协议验证，区分此前alpha.6浏览器证据及后续templ/HMR卸载。 |
| v1.45 | 2026-11-08 | 补共享嵌套联合/optional/null的map调用解释和新源码证据；不再沿用该形状全部拒绝的旧限制，不宣称alpha.6已支持。 |
| v1.44 | 2026-11-08 | 可选投影源码接入、原始/投影类型、默认/full错误与配置预演；明确已验证与嵌套map/新包/平台未验边界。 |
| v1.43 | 2026-11-08 | DEV-13源码接入：包根helper导入、生成输入单参/元组、未知结果恢复、batch及显式去重示例；明确初次认证快照/宿主主体责任和服务端未验范围。 |
| v1.42 | 2026-11-08 | 新增WS源码接入/独立ticket/显式codec与限额示例，关联服务端与Chrome验证；alpha.6不含新入口，原生日志不能由SDK改写。 |
| v1.41 | 2026-11-07 | 补alpha.6安装/双配置/自动与manual实际步骤、@别名、HMR和卸载边界；关联同包JS/TS/Chrome及未验矩阵。 |
| v1.40 | 2026-11-07 | 补可运行形状的HTTP刷新配置、宿主同步发布职责、重放/错误与本机验证边界；跨流/安装仍待验。 |
| v1.39 | 2026-11-07 | 补共享认证、局部覆盖与自定义adapter的实际边界；关联31项专项/真实生成调用，Cookie与恢复的未验范围分开。 |
| v1.38 | 2026-11-07 | 补E17样例入口、历史输入unknown处理及本机/跨平台验收边界；无新配置、CI或采用门禁。 |
| v1.37 | 2026-11-07 | 补客户端签名/参数、默认数据/原体/完整响应、错误和公开DTO报告的读法；说明complete/partial/failed及纯配置generate流程，关联真实生成/宿主/HTTP证据。 |
| v1.36 | 2026-11-06 | 补变化报告的实际开发使用方式、方向性例子、proof/partial与原文位置说明；真实规范更新/生成调用有本机证据，未将宿主类型错误变成采用门禁。 |
| v1.35 | 2026-11-06 | 补请求encoding和参数调用入口，解释JSON表单字段、自动FormData/文件、媒体选择和发送前错误；关联162项源码回归与明确平台限制，非安装完成。 |
| v1.34 | 2026-11-06 | 解释多媒体返回联合、状态/无体和错误模型守卫，区分原始模型与XML文本；关联真实生成/协议证据，参数化声明/新包/templ仍待验。 |
| v1.33 | 2026-11-06 | 补Git工具和项目/实际工作树文本规则、三类受管目录的LF示例及重试/恢复提示；关联本机真实checkout与CLI证据，新包/平台仍待验。 |
| v1.32 | 2026-11-06 | 解释缺省内部ID与公开分组短名，派生提示、后端补ID与命名锁；关联局部真实生成/调用验证，不冒充已安装的新包。 |
| v1.31 | 2026-11-06 | 补充C36的TS/JS宿主调用诊断实际开发验证、四类提示与scope边界；普通采用不加确认，Vue/新包/templ与完整交付仍未完成。 |
| v1.30 | 2026-11-05 | 用户采纳 R3-3/C39：浏览器统一阻断、Node 默认拒绝及显式同源逐跳读取；同步错误/宿主/服务端与 RD01–RD28、AC-143–AC-154/E26，持久化协议探针并区分待验收，不开始 SDK 实现或 CI。 |
| v1.29 | 2026-11-04 | 同步用户采纳 C38：共享工作/上下文可选预算、实际结束/失败记录语义、SSE 注释留存与分层终止，首期独立句柄；宿主不逐接口登记，有限模型与新 runtime 验收分开，无 CI。 |
| v1.28 | 2026-11-04 | 同步 C37：运行期统一资源配置/局部限制、排队与流超限提示、显式恢复及监听/迭代分工；算法引用资源契约，P0 参数未压测，新增 E24 仍待真实宿主验收，无 CI。 |
| v1.0 | 2026-10-21 | 新增面向初次接入者的使用方式选择、OpenAPI 生成、HTTP、多实例、认证、错误与生命周期说明。 |
| v1.1 | 2026-10-21 | 调整使用方式层级：单实例多 origin 为常态；独立实例和外部生成器 adapter 明确为高级场景。  |
| v1.2 | 2026-10-24 | 命令块改为 `pull → apply` 默认路径（Q1 决策 B）；头部加"与新契约不一致处"提示。          |
| v1.3 | 2026-10-25 | 明确可登记 Swagger 2.0、OpenAPI 3.0.x 和 3.1.x 文档；AE 会先把 Swagger 2.0 转换为 OpenAPI 3.0 规范形态。 |
| v1.4 | 2026-10-25 | 将 `apply` 的“原子替换”说明改为可恢复事务；补充中断后自动恢复及状态无法判定时保留现场的行为。 |
| v1.5 | 2026-10-25 | 补充 WebSocket ticket 服务端接口及稳定错误码、错误阶段区别、close code 与 AE 重试行为。 |
| v1.6 | 2026-10-25 | 补充 Q3 受控刷新接入目标与宿主责任，明确上下文、凭据版本、写请求重放限制及 HTTP/SSE/WS 共享范围；区分目标契约与当前实现。 |
| v1.7 | 2026-10-25 | 补充 Q4 操作上下文伪代码、自动/手动重试复用规则和服务端接入检查；说明结果未知、幂等冲突、处理中及过期时宿主如何处理。 |
| v1.8 | 2026-10-25 | 补充 Q5 静态总入口、source 独立导出和可选显式 lazy 的目标示例、加载失败/元数据边界；首期 lazy 由 E10 生产构建证据决定，示例不代表当前包已支持。 |
| v1.9 | 2026-10-25 | 补充 Q6 原始响应/解包结果的自动提示与可选 HttpResult 示例，生成 API/http 使用相同语义；纠正默认嗅探解包表述，并指向 AC-16–AC-20/E11 硬验收。 |
| v1.10 | 2026-10-25 | 按 Q7 重写高级方式三：正式 createGeneratedApi(instance) 复用生成 API；明确 ready/实例归属、禁止默认回退、销毁/重建及共享认证边界，新增 AC-21–AC-25/E12 指引。 |
| v1.11 | 2026-10-25 | 按 Q8 方案 B 补充桌面浏览器兼容目标、SSR 宿主客户端专用 boot，以及同页多应用 API 注入/专属实例接入与卸载责任；明确服务端 SSR/特定框架完整适配不在首期范围，AC-26–AC-30/E13 尚待本地验证。 |
| v1.12 | 2026-10-25 | Q9/A4 补充默认格式识别、歧义时根级 formatting.engine、最终路径预览格式化、LF/稳定头与 manifest 的用途；说明工具升级的 generate --preview/正式生成、基线不变及差异分类，未知文件保护与 E14 本地验收未完成，无 CI。 |
| v1.13 | 2026-10-25 | 同步 Q10：zy-api 仅作产品参考，宿主按新架构独立接入；不提供旧项目映射/迁移指南/codemod/兼容层，区分通用工具适配与迁移承诺，不改变新架构的稳定性和变化治理。 |
| v1.14 | 2026-10-25 | 同步 Q11 已定 suggested/sourceId 路径与别名文件完整位置，精确忽略列表补 suggested；明确可重建建议不入 Git/不自动生效，生效配置与正式生成目录不变，纠正重复待决策表述。 |
| v1.15 | 2026-10-26 | 补齐 Q13 宿主接入目标示例：默认原始响应、boot 一次注入策略、source/operation/单次替换与关闭、自定义分类与可选 helper、独立解包/准确类型及原始错误上下文；标记 AC-37–AC-44/E15 待本地验收，无 CI。 |
| v1.16 | 2026-10-26 | 同步 Q12：首期仅宿主根目录手动执行一次性 nds-api check，说明退出/失败与后续 pull/apply，明确无 --watch/周期提示；不新增初始化、后台配置或 CI，新 CLI 验收仍待执行。 |
| v1.17 | 2026-10-26 | 增加 A11 四项接入结论/契约的查阅入口及 U14-1–U14-4 未明确边界，区分现有示例和未冻结自定义定义；纠正准备步骤中的旧 generated 输出路径，不新增宿主接线或 CI，不计实现/联调通过。 |
| v1.18 | 2026-11-01 | 补 U14-1 宿主查看诊断、保留网关或手动拆 source、直连/代理前缀核对及字面重复路径示例；不新增 host 映射/确认项，状态指向剩余 U14-2–U14-4；AC-45–AC-52/E16 尚未验证，无 CI。 |
| v1.19 | 2026-11-02 | U14-2/C30 已定：新增宿主查看 API/客户端影响、partial/初始化、报告位置与 --code 的步骤及示例，规则/schema 唯一链接 spec 管线；剩余 U14-3/U14-4，AC-53–AC-60/E17 待验证，不新增宿主配置或 CI。 |
| v1.20 | 2026-11-02 | 按 U14-3/A6 重写普通接入为运行期模块＋AE 自动客户端 boot；修正旧 factory/provider/HTTP 参数/错误用法，补 explicit ready、认证双链/Cookie、Q4 与 SSE/WS 接入；C31/AC-61–AC-70/E18 待实测，仅余 U14-4，无 CI。 |
| v1.21 | 2026-11-02 | U14-4 新增自定义 JSON 接入步骤：文件/根配置/同一 runtime、生成调用与完整响应/错误示例、编辑后主动采用及限制；链接精确 schema/正反例，清理未定状态，E19 未实现/联调，无 CI。 |
| v1.22 | 2026-11-02 | 全量梳理：入口明确仅为新架构目标，补开发/运行/服务端协作速览与文档读取顺序；区别原 A/U14 成文与新 U15 待明确，现行精确类型与旧候选用法分开，无新行为或实现验收。 |
| v1.23 | 2026-11-02 | 用户确认 U15-1，补显式 alias 预演/正式生成与采用、删除前后差别、纯命名候选和仅 apply 接受上游建议；区分报告锁定与实际代码、失败/候选保护，指向 C33/AC-81–AC-90/E20；尚未实现，无 CI。 |
| v1.24 | 2026-11-03 | 用户确认 U15-2/C34：把默认完整响应及零解包配置作为主路径，先演示完整模式，再说明可选高级规则/语法/预览与失败；链接精确契约/附件及 AC-91–AC-100/E21；仅 U15-3 未明确，新实现/templ 待验，无 CI。 |
| v1.25 | 2026-11-03 | 用户确认 U15-3/C35：补模板 init、pull 建议与 --source 单/多项工作流、默认 apply 范围/状态/离线/退出和单 source JSON；批次失败/恢复/未选来源链接唯一契约，CL01–CL40/AC-101–AC-112/E22 待新包/templ 本地验收，A/U 为 0，无 CI。 |
| v1.26 | 2026-11-03 | 关联全新实施架构 v3.0 的定位/分工/A–F 和完整决策覆盖；补齐自定义 source 示例的必填 output；普通宿主与高级/流协议仍用 A6 精确接口，不恢复旧 http.stream/sendRaw；无新公共行为、实现验收或 CI。 |
| v1.27 | 2026-11-03 | 同步 C36：解释生成物硬错误与宿主调用影响，示例允许先采用/生成再修复；明确部分/未完成检查不代表兼容，无新增确认参数，补充 AC-113–AC-118/E23 入口。新 CLI/templ 尚未验收，无 CI。 |

本文写给第一次在业务宿主中使用 `nds-request-api-ae` 的开发者。宿主是安装 AE 并调用它的 Quasar 应用，也可以是直接导入浏览器运行时能力的 TypeScript 应用。

AE 有两部分：

- **开发期工具**：Node 命令 `nds-api` 从 OpenAPI/Swagger 文件或 URL 读取接口定义、检查变化并生成类型化 API。支持 Swagger 2.0、OpenAPI 3.0.x 和 3.1.x；Swagger 2.0 会先转换为 OpenAPI 3.0 规范形态。
- **浏览器运行时**：`NdsAPI` 与 `http` 发送 HTTP 请求，也提供 SSE、WebSocket、认证注入、错误处理、取消和销毁能力。

OpenAPI 生成发生在开发或构建阶段。浏览器运行时不会在线下载 Swagger，也不会在应用运行时改变 TypeScript 接口。

Q10 已确定：zy-api 仅作产品功能和使用体验参考，新宿主按本指南独立接入，不需要准备旧项目或先迁移接口。目标范围不提供 zy-api 映射表、迁移指南、codemod 或旧调用兼容层；通用第三方工具适配是独立选配，不构成旧项目迁移承诺。新架构自身的别名/名字锁和接口变化报告继续服务当前宿主的后续演进。

## 先分清三方需要做什么

| 参与方 | 提供/维护什么 | 什么时候生效 |
| --- | --- | --- |
| 宿主开发者 | 根 JSON 的来源/逻辑 origin/生成策略；可选自定义定义；运行期模块中的地址、provider 和可选业务策略 | 前两项供本地 CLI；运行期模块由客户端 boot 使用 |
| AE | 输入校验/转换、报告、Orval 调用、受管生成物；公共 runtime、自动 boot、实例/认证/请求/错误/生命周期 | 使用者 apply 后更新生成物；客户端只执行已生成代码 |
| 服务端 | OpenAPI/Swagger 准确声明、鉴权、CORS/代理要求，以及 ticket/事件恢复/真实幂等协议 | 真实服务/协议验证，不能由客户端类型替代 |

推荐阅读：本文选择接入方式 → 方式一/自定义 JSON/自由 http → 认证与错误；实现者先读[实施架构 v3.14](./request-api-ae-target-architecture-proposal.md)的整体链路、§0.4 领域契约和 §13 A–F。本文同时包含已实现HTTP/CLI/装配与后续目标示例，按本轮验证记录区分；旧候选请回到旧包内README，不混用createGeneratedClient与新createGeneratedApi(instance)。

U15-1 名字采用与 U15-2 可选投影均已确认目标，见[契约 §5/§0.10.7](./request-api-ae-api-surface-contract.md)。普通接入不配 unwrap 即有完整返回提示；高级语法见配置 §3.9。U15-3/C35 也已确认，CLI 读取/选择规则见[契约 §15.9](./request-api-ae-api-surface-contract.md)，下文提供目标操作；generate 不修改基线。当前 A/U 待补为 0，不等于新 CLI 已支持。

## 先选一种接入方式

| 方式                            | 适合什么情况                                                       | 建议                                                                               |
| ------------------------------- | ------------------------------------------------------------------ | ---------------------------------------------------------------------------------- |
| 一个 `NdsAPI`，配置多个 origin  | 大多数单宿主应用：访问多个服务，但由同一个应用统一管理请求生命周期 | **常态默认**；服务可以继承同一 token provider，也可按 origin 覆盖或关闭认证        |
| OpenAPI 自动生成 API            | 有 OpenAPI/Swagger 文档，希望业务代码不写路径、method 和参数搬运   | **主要调用体验**；使用生成的分组函数，只传业务参数                                 |
| 直接调用 `http`                 | 少量请求、临时验证，或接口暂时没有规范文档                         | endpoint path/method/参数仍由宿主维护；AE 不宣称比 Axios 等通用 HTTP client 更完整 |
| 独立 NdsAPI + createGeneratedApi(instance) | 同时存活的独立工作区/环境，或确有独立资源与销毁需要 | 高级方式完整复用生成 API；createHttp 另用于自由请求，不按服务数量机械拆实例 |
| 三方生成器显式绑定 | 宿主主动选择绕开 nds-api 主路径 | 由生成器自动接 createHttp/实例；不承诺 AE 的完整生成治理，见方式四 |
| SSE / WebSocket                 | 服务使用事件流或双向长连接                                         | 独立协议能力；显式连接，并由连接所有者负责释放                                     |

普通宿主的目标方案是：nds-api 生成业务 API，AE 自动客户端 boot 根据运行期模块初始化一个 NdsAPI 配置多个 origin，业务静态 import 默认 api 即可。高级调用方才通过实例工厂绑定一次；生成代码负责接口细节，runtime 负责实际请求，不要求逐 operation 接线或为每个服务另建实例。

## 先确认平台范围（Q8已定，完整矩阵待验）

首期目标是桌面 Chrome/Edge 119+、Firefox 124+、Safari 17.4+。最低目标版本与稳定版须按 E13 实测，当前不能据此声称已经通过；常规接入不要求宿主自行拼装 polyfill。HTTP、SSE、WS 分别检查所需能力，缺少未使用的长连接能力不应阻止 HTTP；能力缺失时给出可定位的配置错误。宿主的输出语法也要满足目标版本，单改构建 target 不会自动补齐 Web API。

alpha.9的[独立JS/TS生命周期与templ双UI](../verification/dev16-alpha9-hosts-20261116.md)已本机复验。卸包构建以宿主先迁移入口消费者为前提，保留文件不等于缺包后仍能typecheck；同包SSR/三个独立安装应用本机样例已补，共享刷新/物理流本机样例已补，完整平台尚未验。

alpha.9已实现发网前能力诊断：缺基础HTTP能力时初始化失败，缺流读取/解码或WebSocket时只在创建对应协议失败；错误为`ApiConfigError`/`API_CAPABILITY_MISSING`，`error.message`说明缺哪个API，`error.context`说明阶段与协议。读取凭据和发网计数在本轮缺失用例均为0；`toJSON()`仍脱敏，不保证携带原始message。具体检查集合、23场景与Safari环境阻塞见[安装包实测](../verification/dev17-capabilities-20261116.md)。这不代表目标最低浏览器版本已通过；templ现已升级同alpha.9并完成双UI本机复验；历史alpha.8结果仍按原候选保留。

SSR（服务端先生成页面 HTML，再由浏览器接管）的宿主首期**只在浏览器使用 AE**。default 模式由 AE 自动登记 server:false 的 boot；manual 模式的宿主初始化 boot 仍须自己标为 client-only。不要在服务端预取或 setup 的服务端路径调用 AE；入口可安全导入不表示支持服务端请求，实例/凭据也不序列化进 SSR HTML。平台细则见[公共契约 §0.12/§15.7](./request-api-ae-api-surface-contract.md)，同alpha.8的[真实SSR dev/production记录](../verification/dev17-alpha8-platform-20261116.md)已补，本机通过；完整E13/E18和平台矩阵仍未完成。

同alpha.9的[SSR开发/生产与独立应用记录](../verification/dev17-alpha9-platform-20261116.md)已本机验证：服务端安全导入而不初始化，客户端boot接管后调用；三个应用各有自己的安装和CLI生成目录。借用API时子应用只释放自身请求/订阅；专属实例由所有者销毁，旧门面不回退默认实例。锁文件、.gitattributes和可复现命令见记录，不需要在业务里重复路径/method。[共享物理流/刷新本机样例](../verification/dev17-alpha9-ownership-20261116.md)已补，完整平台仍未验。

同页多个独立应用可通过显式 API 注入或实例工厂接入，见方式三下的协作说明。服务端 SSR 请求、qiankun/single-spa/Module Federation 等具体框架的完整适配、跨 iframe/窗口透明共享不在首期承诺内；移动端、WebView、Electron 等按实际宿主另行验收。平台细则唯一来源为[公共 API 契约 §0.12](./request-api-ae-api-surface-contract.md)，本节按目标边界描述，SSR客户端与独立bundle已有本机子项证据，AC-26–AC-30/E13完整验收仍未完成。

## 四项接入边界怎样查（A11 文档已归并）

需要确认“一份规范怎样绑定服务、变化怎样采用、流/批量由谁负责、没有文档怎样请求”时，先读[目标方案 §14.1](./request-api-ae-target-architecture-proposal.md)的结论与对应契约链接。它们已按最新 Q 决策回填，不再逐项重复确认；实际地址仍在运行期配置，普通宿主一次初始化即可使用生成门面。

多 servers 诊断、变化报告、A6/认证与 boot、自定义定义输入均已按 U14-1–U14-4 形成目标契约，分别由 E16–E19 本地验证；[§14.2 回填结果](./request-api-ae-target-architecture-proposal.md)的 U14 回填已完成；U15 三项已分别转 C33/E20、C34/E21、C35/E22，当前无已列 U 待明确，见 §14.4。具体输入见[自定义定义契约/schema/样本](./request-api-ae-custom-definition-contract.md)，不要从旧候选推导这些能力已可用。

A11/U14 完成只说明对应文档结论已归并，当前候选能力及本手册目标示例须按实际发布版本辨别；新生成器、运行时和 templ 联调保持未验收。本次不引入新调用层或 CI。

## 开始前准备

1. 在宿主安装并 invoke AE。当前试用包为3.0.0-alpha.10，尚未公开发布；使用维护者交付的同一tarball并核对SHA。完整E18仍待验。分发方式见[分发手册](./distribution-and-release.md)。
2. invoke 只创建缺失的 src/nds-request.config.ts/js 模板；已有配置保留，重复 invoke 不覆盖。首次安装/prepare 不要求已有业务 API，也不自动拉 Swagger。
3. 在宿主根执行 nds-api init 创建开发期 JSON 模板，填写 source/逻辑 origin；在运行期模块填同名 origin 的实际地址及认证来源。两者均入 Git，凭据只动态读取，不能硬编码。
4. 普通 default 模式自动登记客户端 boot，不再手写初始化；复杂顺序或多应用借用时选 manual，再明确初始化/工厂及所有权，见方式三。

### 本轮可执行的安装步骤

在宿主根目录，以交付的文件路径替换示例：

```sh
pnpm add -D ./vendor/quasar-app-extension-nds-request-api-3.0.0-alpha.10.tgz
pnpm exec quasar ext invoke nds-request-api
```

首次prepare允许尚无运行期配置；invoke按宿主TS/JS创建缺失模板，两个后缀同时存在会诊断并保留。打开`src/nds-request.config.ts`或`.js`，填写origins和动态认证来源；空origins只是模板，不代表业务已可用。开发期JSON仍由`pnpm exec nds-api init`创建。生成API使用宿主`@/api`入口。默认模式由AE等待configure后初始化，业务代码不再调用init。已有手动初始化时选择manual，不能与自动模式并用。

配置同模式HMR会中止旧准备、销毁所属实例并等待新配置；迟到结果不能覆盖新实例。mode改变会重载以重新执行宿主boot顺序。卸载只撤去扩展登记/包，不删除配置或生成文件、不替业务改import；迁移消费者后再卸包和构建。本机JS/TS、Chrome证据和缺少环境项见[验证记录](../verification/rebuild-install-20261107.md)，同alpha.10的[SSR客户端宿主与独立应用](../verification/dev17-alpha10-platform-20261118.md)已实际执行dev/production；完整平台范围仍未验收。

### SSR与多个应用怎么接入

SSR宿主服务端先输出HTML，AE业务请求只在浏览器执行。普通宿主继续使用上述default模式：AE自动登记client-only boot，无需再调用createNdsAPI初始化默认实例。运行期地址和认证仍在`src/nds-request.config.ts/js`配置；把localStorage等浏览器读取放进客户端configure/provider函数，不在共享模块顶层读取。在Vue的onMounted或点击事件中调用已生成API，服务器渲染/setup服务端路径不请求数据；初始化前可先显示加载状态。HTTP/SSE/WS只在客户端创建，离开页面时结束本页持有的请求/连接。

同页多个独立应用属于高级装配：主应用用显式实例工厂创建生成门面，把API传给子应用。借用方卸载仅取消自身请求、释放自身订阅；不能销毁主应用拥有的实例。需要独立地址/认证的子应用自建实例并调用`createGeneratedApi(instance)`，由它负责销毁；重挂载用新实例/新门面，旧门面保持失效。普通单宿主无需因此改成多实例或逐接口绑定。普通单实例、借用API和私有实例均不回退到另一个默认实例。

同alpha.10的[实际安装、生成、类型、构建与浏览器记录](../verification/dev17-alpha10-platform-20261118.md)可查看完整步骤、固定SHA和结果。首次安装使用冻结锁；SSR模式/部署依赖补装使用非冻结命令，三应用再分别冻结安装。这里验证本机固定样例；[同alpha.10共享刷新/同一物理流](../verification/dev17-alpha10-ownership-20261119.md)已补三种卸载和借用隔离。两个子应用共享生成API时，请分别传入自身AbortSignal；借用流只释放自己的迭代器/监听器，关闭连接和销毁实例由所有者负责。若所有者仍持有消费者，最后借用方退出也不关其连接。宿主refresh须协作检查signal/isCurrent后发布凭据；测试只确认回调被合并，不证明真实后端刷新HTTP端点。其他浏览器/操作系统、无所有者消费者及共享连接恢复/压力仍未验证。服务端SSR业务请求不在首期范围，不可把服务端安全import理解为允许服务端调用接口。

## CLI 操作范围：初始化、单 source 与多个 source（U15-3 已定，重构验收中）

以下均在**宿主根目录**执行，是新架构目标命令，当前旧候选不保证可用。source 是根 JSON 的 sources[].id，不是 origin/tag；精确参数和默认范围只见[公共契约 §15.9](./request-api-ae-api-surface-contract.md)。

```sh
nds-api init
```

预期只创建缺失的 nds-api.config.json 模板，已有文件原样保留；先填写 source 的真实 file/url、逻辑 origin 等，不会自动拉规范、读凭据或生成建议。需要的下载环境变量只供后续 check/pull 使用，运行期模块由 install/invoke 的既定流程准备。

```sh
# 普通路径：所有已配置来源
nds-api pull
nds-api apply
```

pull 才读取真实规范并输出变化及命名/policy/可选投影建议，建议在 .nds-api/suggested/<sourceId>/，不自动生效。不配 unwrap 仍有完整响应及准确提示。**不带选择器的 apply 会采用全部待审候选**，包括此前留下的其他 source；终端会列范围，不能理解成“只采用刚才最后拉的那一项”。只想更新 orders 时，在各条命令显式保持选择：

```sh
nds-api check --source orders
nds-api pull --source orders
nds-api diff --source orders --code
nds-api apply --source orders
```

check 可省，只完成一次检查；发现变化不创建候选，失败不是“未变化”。初次无基线显示未采用。pull 读取选定来源及必要受限引用，diff/apply 使用已经保存的候选，不在采用时临时重拉；建议摘要对应本次候选，首次不需要先有 baseline。

```sh
# 同批处理两个来源：重复参数，不写逗号或通配符
nds-api pull --source orders --source reports
nds-api apply --source orders --source reports

# orders 已采用且无候选时，离线重生成或预演
nds-api generate --source orders --preview
nds-api generate --source orders
```

多 source 先把全部选中项校验/暂存完成，再统一发布；其中一项硬检查失败不先提交另一项；宿主调用影响按 C36 只报告，不算硬失败。显式 apply/discard/diff 选到无候选项会整批失败；默认这三条命令只处理待审项，没有候选时文本提示后正常结束。generate 要求选中项均 synced；全量 generate 遇到任何未采用/待审项会提示状态，局部选择可继续处理健康 source。preview 不写正式文件，generate 仅用已采用基线，不读当前规范或候选内容，也不改基线。

只选 orders 不读取 reports 的规范/下载凭据，不采用 reports 新 alias/候选；共享 factory/index/manifest 仍保留其实际导出/来源。进程中断时，下次合法命令先恢复整个项目的遗留事务；即使只选 orders，涉及共享路径的 reports 未知现场也不能跳过。恢复动作单独显示，不算本次 generate 偷改基线。规则见[管线 §2.14](./request-api-ae-spec-pipeline.md)。

```sh
# JSON 沿用单 source 报告 v1；多 source 改用文本/Markdown
nds-api diff --source orders --format=json --out=.nds-api/reports/orders-review.json
```

diff 的 json 模式必须恰好一个有效目标；零个/多个会明确失败，不返回拼接 JSON 或数组。退出 0 表示完成（包括发现 BREAKING、普通文本无候选），1 表示读取/校验/状态/生成/恢复失败，2 表示参数/source 选择或 JSON 范围非法。提示不新增采用门禁或 CI。CL01–CL40、AC-101–AC-112/E22 尚待新 CLI/Orval/真实包及 templ 本地验证，样本存在不等于功能通过。

## 方式一：用 OpenAPI 生成类型化 API（推荐）

这种方式最能减少业务开发者要写的接口细节。生成器根据 OpenAPI 的 `operationId`、tag、method、path、参数和 schema 生成分组函数及 TypeScript 类型。

### 1. 在宿主根目录声明数据源

新建 `nds-api.config.json`。下例假设规范 tag=order、operationId=getOrder，sourceId=orders、逻辑 origin=orders-api；实际函数以规范生成结果为准。`spec.type` 二选一：`url`（远端规范）或 `file`（提交在宿主仓库里的静态规范，路径相对宿主根目录）。

```json
{
  "version": 1,
  "sources": [
    {
      "id": "orders",
      "spec": {
        "type": "url",
        "url": "https://api.example.com/v3/api-docs",
        "headersEnv": { "Authorization": "OPENAPI_TOKEN" }
      },
      "origin": "orders-api",
      "output": "src/api/orders",
      "include": { "tags": ["order"] }
    }
  ]
}
```

三个最容易配错的点：

- **`origin` 是逻辑标签，不是地址**。真实 `baseURL` 在运行期模块给（第 3 步），所以同一份构建产物能跨环境部署。写成 `http://127.0.0.1:8080` 就等于把环境地址烧进产物。
- **`headersEnv` 存的是环境变量名，不是 token**。缺变量时 `pull` 会失败并点名，不会静默发一个不带 token 的请求。本地规范改用 `"spec": { "type": "file", "path": "openapi/orders.yaml" }`。
- **`include` 可省**；`output` 建议按 `src/api/<sourceId>/` 命名。`sources` 是数组，多后端就多一条。

字段全表、两个真实实例（RuoYi / Petstore）和 15 条校验见[配置 schema v1](./request-api-ae-config-schema-v1.md)。

`.nds-api/` 下只忽略中间产物与建议（`candidates/`、`normalized/`、`preview/`、`snapshots/`、`suggested/`、`transactions/`），`baseline/` 与 `reports/` 继续入库，不能整目录忽略。`transactions/` 保存临时日志/恢复备份，成功后清理；Q11 的建议在 `.nds-api/suggested/<sourceId>/`，别名完整路径为 `.nds-api/suggested/<sourceId>/nds-api.aliases.suggested.json`。这些可重建建议不入 Git、不自动生效，审阅后只把需要的片段采纳到根 `nds-api.config.json`；正式 API 仍在 src/api。细则唯一见[公共 API 契约 §9.3](./request-api-ae-api-surface-contract.md)。

### 2. 拉取、查看变化，再落地

Q12 已确认：首期只有手动一次性检查，不做 check --watch、后台轮询或周期提示。新架构实现后，想先确认远端是否变化，可在宿主根目录执行 `nds-api check`，预期打印变化/未变结果或明确的检查失败后退出；变化不会自动拉取/采用，失败不等于未变化。它是可选步骤，可以直接 pull；完整范围及本地验证见[契约 §0.2](./request-api-ae-api-surface-contract.md)，当前不据此声称新 CLI 已验收。

确保宿主已把 AE 加入依赖，再在宿主根目录执行：

```sh
OPENAPI_TOKEN='从本机安全凭据获取的值' nds-api pull
nds-api apply        # 确认 → 生成 → 可恢复提交 → 推进基线
```

`pull` 结束会直接打印摘要（风险计数 + operation 变更表），需要逐字段核对时再插入一条 `nds-api diff`。若基线没变、只想按当前配置重新生成，用 `nds-api generate`（它按基线生成，**不读候选**）。

若当前 shell 里 `nds-api` 不在 PATH（AE 的 bin 只在包管理器的执行上下文里可见），用 `pnpm exec nds-api …` 或 `npx nds-api …`，或者写进 `package.json` 的 `scripts`（`"api:pull": "nds-api pull"`）后用 `pnpm api:pull`。下文一律写 `nds-api <cmd>`，指同一个命令。

Windows PowerShell 可先设置当前终端变量，再运行命令：

```powershell
$env:OPENAPI_TOKEN = '从本机安全凭据获取的值'
nds-api pull
nds-api apply
```

第一次 `pull` 建立候选，`apply` 落地后才有基线。之后每次 `pull` 都把远端规范拉成**候选**，`diff` 比较的是"候选 vs 已采用基线"（不是"最新快照 vs 上一份快照"）。检查报告中的新增、修改、删除和兼容风险提示后，再决定 `apply` 还是 `discard`。`apply` 是唯一推进基线的命令，`pull`/`diff`/`generate` 都不推进。

`apply` / `generate` 都会把产物写进 `output` 指向的生成目录（`src/api/<sourceId>/`）。不要把命令成功当作后端行为已验证：还需要运行宿主类型检查、构建，并对关键接口做真实环境验收。`apply` / `generate` 在写入前强制校验拟提交生成物；代码、共享入口或 runtime 类型依赖有错则保留预览，正式输出不替换、基线不推进。宿主调用不兼容或原有业务类型错误单独提示，不阻止采用或生成；宿主检查不可用会明确提示未完成，不冒充兼容。生成目录与 baseline 由事务日志、备份和可重复恢复协议协调；若进程中断，下次运行 `nds-api` 会先恢复。若文件状态与事务记录无法匹配，工具会停止写入并保留所有现场文件，提示人工处理。

#### 2.1 报告提示宿主类型错误时怎么办

例如后端删除 getOrder，新生成的 API 已不再导出它，而业务仍在调用：AE 报告调用影响；只要生成物自身及其他硬检查通过，你可以在宿主工作分支先采用，再修复调用，也可以先根据预览修复，或保留/丢弃候选。

```sh
# 在宿主根目录查看真实新产物和影响，命令不改正式 API
nds-api diff --source orders --code
# 选择采用：不需要 --force，也没有新增的确认环节
nds-api apply --source orders
```

后续自行修改业务调用，运行宿主已有的类型检查、构建和关键接口联调。退出 0 只表示生成/采用完成，不保证宿主能构建或可发布；AE 不自动修改你的调用点。若报告的是生成物自身错误，普通 apply 会退出 1，正式 API 与基线保持，不存在绕过安全检查的参数。规则唯一见[管线 §2.15](./request-api-ae-spec-pipeline.md)；TV01–TV10/AC-113–AC-118/E23 均为待新实现验证的目标。

**当前开发验证（2026-11-06）**：重构分支已在静态tsconfig/jsconfig的TS/JS宿主中接入上述双视图检查，[真实报告与验证范围](../verification/rebuild-host-impact-20261106.md)可复核；还没有新可安装候选。HOST_CALL_INCOMPATIBLE给出新增相关调用的位置，HOST_TYPES_EXISTING是原有诊断，HOST_TYPES_UNATTRIBUTED表示归因未确定，HOST_TYPECHECK_UNAVAILABLE表示检查未完成。它们都不要求额外确认或绕过参数。Vue、插件、项目references目前报告不可用；关闭类型检查或未解析模块明确partial，不据此宣布兼容。完整E23、新包和templ仍待验收。

### 3. 填写运行期模块，业务直接调用生成 API

假设 sourceId=orders、逻辑 origin=orders-api。下面的配置只演示形状；readSnapshot 应接到宿主自己的认证 store，并返回一致 token/上下文，不能把这里的变量当成 AE 已替你实现登录。

```ts
// src/nds-request.config.ts
import { defineNdsRequestConfig } from 'quasar-app-extension-nds-request-api/quasar';
import { createBearerAuthProvider } from 'quasar-app-extension-nds-request-api/auth';
import { hostAuthState } from './auth/request-auth'; // 宿主提供 readSnapshot/subscribe

export default defineNdsRequestConfig({
  mode: 'default',
  configure: () => ({
    origins: [{ tag: 'orders-api', baseURL: '/api', timeoutMs: 15000 }],
    auth: {
      provider: createBearerAuthProvider({
        readSnapshot: () => hostAuthState.readSnapshot(),
        subscribe: listener => hostAuthState.subscribe(listener)
      }),
      inheritOrigins: ['orders-api'],
      fallback: { type: 'http', scheme: 'bearer' }
    }
  })
});
```

运行期模块在客户端 boot 中求值配置；需要 Pinia 时在 configure 的参数里取得 store 后再读状态，避免模块顶层取用户。AE await 初始化后应用继续启动，业务直接静态使用：

```ts
import { api } from '@/api';
const order = await api.orders.order.getOrder('order-123');
// 参数、函数和返回类型由实际规范生成，示例名字以你的产物为准。
```

不再创建旧 createOrdersServiceApi，也不需要 app.provide 后在每个组件注入。default boot 默认追加；若其他 boot 需调用 API，就在 Quasar 标准 boot 列表中把 AE 入口明确放前面，AE 保留该位置并去重。更早调用会报未 ready，不等待后面的 boot。HMR 由 AE 仅释放自己创建的实例。

## 在宿主选择生成 API 的加载入口

alpha.11 首期提供静态总入口和 source 独立入口。需要按需加载时可直接动态导入对应 source。实验 lazy 的两项体积预算仍未达标。[alpha.11 生产入口复验](../verification/dev16-alpha11-entry-20261125.md)。

加载入口决定“接口函数的前端代码什么时候取得”；真正发送业务 HTTP 请求仍发生在调用 operation 时。所有 source 仍由 AE 在开发期生成并纳入 Git，浏览器不在线读取 Swagger 来生成 API。

alpha.10 已验证以下两种静态入口。示例使用本轮生成的 full 数据源和 getCode 操作，宿主用自己的生成名称替换。两种入口都保留返回类型提示。[生产入口冷暖复验](../verification/dev16-alpha10-entry-20261122.md)。

```ts
// 默认：总入口保持普通静态对象，调用方式简单
import { api } from '@/api';
const captcha = await api.full.auth.getCode();
```

```ts
// 只使用一个 source 的页面，可直接导入；仍保持参数和返回值提示
import { full } from '@/api/full';
const captcha = await full.auth.getCode();
```

第二种方式只依赖自身 source，不经过汇总根入口；如果页面本身是延迟路由，生产构建可能让相关代码随页面加载。实际效果须检查产物，不能仅凭 import 写法保证体积下降。公共 boot/store 若提前导入总 `api`，可能抵消这种收益。

```ts
// 需要时直接加载生成的 source 入口
const { full } = await import('@/api/full');
const captcha = await full.auth.getCode();
```

本轮 source 方案在首次需要 full 时使用上述写法，首载新增 26798 B gzip。单独的实验 lazy 对每个 source 缓存加载 Promise，full 优先时新增 35728 B，已超过 32768 B 原预算。首期暂缓公开 `loadSource`；其认证、并发、加载失败与重试规则留待独立验收。

在宿主页面上，模块加载和请求执行各有自己的生命周期。

- 默认入口在调用时使用默认 runtime。显式工厂返回的门面绑定到指定实例。页面卸载后，宿主应取消后续操作，避免模块到达后再发请求。
- `$sources` 列出生成时登记的 source。需要某个 source 的操作元数据时，从它的入口取得 `$meta`。
- 如果标准 `import()` 失败，宿主可提示重新加载模块或检查部署。预留的 SDK loader 契约另以 `phase: 'module-load'` 标记加载错误；该契约仍待验收。

完整约束与生产验证方法见[公共 API 契约 §7.2](./request-api-ae-api-surface-contract.md)及[本地验收 E10](./request-api-ae-open-decisions.md)。

## 缺少 operationId 时，你需要做什么

不要求为了接入逐接口手写名字。AE按完整路径补规范内部ID，例如getOrdersPage；公开调用仍按分组显示getPage，并使用同一命名锁。另一个reports分组可以也有getPage。确切短名取决于整组路径；内部ID可在函数$meta.operationId查看，公开名在$meta.operation，二者无需相同。

pull显示OPERATION_ID_DERIVED，候选报告列出接口和来源。通常按原流程diff/apply即可；只有真正内部ID冲突时才需上游提供不同ID，公开alias不能消除规范ID冲突。后端补ID后，默认沿用已采用调用名；希望改公开名时继续使用现有alias或接受建议流程。精确规则见[契约§3.3.1](./request-api-ae-api-surface-contract.md)，[局部真实生成/调用证据](../verification/rebuild-operation-ids-20261106.md)不代表新包、自动boot或templ已验收。

## 改接口名字、移动分组与命名锁（U15-1 已定，待实现）

本节为新架构目标，当前旧候选不能据此声称支持。先区分三个概念：N 是上次 apply 锁定名；G 是本次按基线和当前显式配置计算的实际导出；D 是工具从规范推导的建议。只有 apply 更新 N，generate/preview 不写 N，manifest 只记录 G 的实际来源。

### 1. 显式 alias 可以先预演和生成

假设 source=orders，GET /orders/{id} 已锁为 order.getOrder。在宿主根 nds-api.config.json 的对应 sources[] 项内添加：

```json
{
  "operationAliases": {
    "GET /orders/{id}": "fetchOrder"
  }
}
```

这是 source 中的字段片段，不是完整根配置。只改配置不会立即改业务文件；在 synced（已有基线、无候选）时执行：

```sh
nds-api generate --preview
# 查看名字/类型/调用影响；可先修复调用，也可先生成再修复。
nds-api generate
```

目标生成调用成为 api.orders.order.fetchOrder(id)，默认/source/显式实例工厂共用这个名字；参数与返回类型仍由规范产生。N 暂时仍是 getOrder。生成物自身检查须通过；宿主调用诊断关联拟提交产物，发现旧名字调用只报告、不阻止 generate。不自动修改调用点或保留旧名兼容 API，generate 仍不改 N。

### 2. 希望“删 alias 后名字仍稳定”时，再采用

```sh
nds-api pull
nds-api diff --code
nds-api apply
```

规范未变但命名声明改变时，也会保留纯命名配置候选；apply 后 fetchOrder 才成为新锁。显式 alias 已经表达你的选择，这里不再要求 --accept-renames。如果正式代码早已是 fetchOrder，本次主要改变采用记录，不应再报告一次代码改名或重写所有文件。

| 什么时候删除 alias | 再次 generate 的结果 |
| --- | --- |
| 只 generate，未 apply | 回到原 N=getOrder，实际导出变化会报告 |
| 已通过 apply 采用 | 保持新 N=fetchOrder，不退回服务端名字 |

删除已采用 alias 后，下一次 pull 仍可出现命名声明记录变化的候选，即使代码无差异。discard 只删除候选，不回滚你的 JSON，也不撤销之前 generate 的文件；希望撤回本地改名，恢复声明后重新生成。

### 3. 后端改名/分组时，默认保持旧调用

后端 operationId/tag 改变会产生 RENAME/MOVE 建议；它们描述接口的名字/分组，不代表 URL 路由改变。已有锁定名默认保持，不强制业务改调用。如果你选择接受候选中相应推导变化，可以在采用时执行：

```sh
nds-api apply --accept-renames
# 或只接受移动分组：nds-api apply --accept-moves
# 两者都接受：nds-api apply --accept-renames --accept-moves
```

两个参数独立、只对本次合法候选/范围的对应非 alias 建议生效。显式 alias 优先，参数不会盖掉你指定的名字；工具必须展示实际影响并按该带参数计划重新预演/检查，不能把之前无参数 diff 当作同一结果。没有新变化时不能用参数制造改名，不增加严重度审批。

generate/preview 不接收这两个采用参数。处于 reviewing（存在候选）时，generate/preview 都拒绝，应通过 diff --code 查看候选并 apply/discard；首次无基线也不能直接 generate。source 选择按已定契约 §15.9，例如 apply --source orders --accept-renames；不因此处理其他候选。

### 4. 怎么看报告、处理失败

报告分别回答“N→拟采用名字”和“当前正式导出→拟提交导出”。前者改变锁，后者才说明实际代码是否改动；历史不足会标 partial。manifest.namesSha256 是实际 G，不等于要求命名锁 N 同步改写。分组别名/失配键/冲突按既定规则校验，整张映射完成后再检查，不能覆盖丢接口。

候选后又改生成配置，应重新建立候选，不混用旧输入；生成物完整性/格式/命名或未知文件硬失败不提交半套文件，宿主调用错误只提示。只有 apply 可写基线，generate 的故障恢复只恢复输出；部分 source 操作也不会把其他 source 的新配置标成已生成。

精确规则唯一见[公共契约 §5](./request-api-ae-api-surface-contract.md)和[管线 §2.13](./request-api-ae-spec-pipeline.md)；[NM01–NM24 样本](./request-api-ae-naming.examples.json)、AC-81–AC-90/E20 待新 CLI/Orval/templ 本地验证，不计文档检查为实现，无 CI。

## 生成文件的格式与变化审阅（Q9/A4 已定，待实现）

AE 负责生成并格式化自己的文件，普通宿主无需再搭一套生成后处理。默认识别宿主明确使用的 Oxfmt/Prettier，读取它对最终路径的规则；完全没有格式体系时，使用 AE 随 Node 工具交付的固定 Oxfmt profile。不会因为机器装了全局工具或某个传递依赖就改变风格；无法判断多套规范时才要求一次明确选择。

需要选择时，在已有宿主根目录 `nds-api.config.json` 中合并以下字段，不替换原来的 version/sources：

```json
{ "formatting": { "engine": "prettier" } }
```

engine 可为 auto（默认）/oxfmt/prettier/ae-default；其中 oxfmt/prettier 使用宿主本地工具，缺失或配置错误时生成失败，不悄悄更换兜底。ae-default 明确选择 AE 自带固定规则，不代表兼容宿主所有自定义检查。字段细则见[配置参考 §3.11](./request-api-ae-config-schema-v1.md)。

生成文件统一 LF 和稳定注释头；引号/缩进等取宿主风格，但要求 CRLF 或语义自动修复等冲突时会给出路径级调整建议，不修改宿主根配置或全局 Git。以下是可审阅后合并到宿主 `.gitattributes` 的规则，不是 AE 自动执行的修改：

```gitattributes
src/api/** text eol=lf
.nds-api/baseline/** text eol=lf
.nds-api/reports/** text eol=lf
```

在宿主根目录先确认git --version可运行。代码预演/apply/generate会验证上述规则能随项目保存，并只读检查当前工作树的真实有效属性；没有初始化Git时也不会替你初始化。如果报FORMAT_GIT_LF_REQUIRED，按提示的最终路径检查更近的.gitattributes和.git/info/attributes，修正后用原命令重试。仅本机core.autocrlf或个人属性不足以保证新克隆。自定义output要提供对应规则，ae-default也不能绕过。

有Git过滤/标记/编码转换时，可审阅后为受管范围加!filter !ident !crlf !working-tree-encoding清除转换；工具不会执行它们或自动修改配置。预览后再改属性会让旧计划失败；若已有中断事务，须先按诊断恢复其预期属性字节，恢复本身不需要Git。详见[本机验证与错误表](../verification/rebuild-git-text-20261106.md)，不把它当作Windows/新包验收。

预期流程是在忽略的预览区生成代码，以正式路径（如 src/api/ruoyi/index.ts）解析格式规则并格式化，检查成功后才按同一事务安装。格式失败不会留下半套正式文件。允许受控格式化，禁止靠文本补丁修改函数名/类型/认证/请求实现；宿主不需要手动改生成代码来满足风格检查。

`src/api/nds-api.manifest.json` 和生成代码一起纳入 Git，工具记录规范/配置/名字映射、实际工具与格式环境、受管文件及其最终 hash。它不是宿主需要填写的新注册表，也不由运行时导入；文件头不再复制全量规范 hash、工具版本或时间。只更新一个 source 时，不把其他 source 误标成新工具生成；不知道来源的文件或被手改的受管内容会明确报冲突，AE 不直接清空 src/api。

工具升级或调整格式后，若已存在采用基线且当前处于 synced（没有待处理候选），可在**宿主根目录**按以下目标流程查看并更新：

```sh
# 重构分支已有本机源码验证；新tarball/自动boot/templ全流程仍待验收。
nds-api generate --preview  # 只从已采用基线生成预览，不替换正式文件/manifest
nds-api generate            # 正式更新受管产物/manifest，baseline 的 spec/names/meta 不变
```

有候选时仍按既有 `diff --code` 查看候选与基线的生成差异，再决定 apply/discard；generate 不读取候选，也不会为了升级工具改写上次采用时间。所有命令先处理旧事务恢复的规则不变，恢复单独报告，本次生成以恢复后的基线为只读输入。

报告保留 L1–L4：规范和生成配置变化单列；L4 的 CODE_REVIEW 是需要复核的代码差异，FORMAT_ONLY 只折叠可确认的纯打印变化，METADATA_ONLY 表示来源记录变而代码字节不变。工具升级不自动意味着安全，类型检查通过也不等于行为相同；真实改风格造成的一次 Git 重排可以审阅，AE 不抹除实际差异。无变化生成不重写源码/manifest、不自动添加时间戳归档报告。

完整规则及 A4 字段唯一见[公共 API 契约 §7.3/§7.4](./request-api-ae-api-surface-contract.md)，恢复流程见[spec 管线](./request-api-ae-spec-pipeline.md)。AC-31–AC-36/E14 的新管线及 Windows/macOS 验证尚未执行；本节是目标接入方式，不是当前发行支持声明，不引入 CI。

## 怎样阅读接口变化报告（开发分支已部分实现，完整验收待完成）

前提：在宿主根目录登记 source。以下工作流已在重构分支的源码测试宿主运行；尚无可安装的3.0候选，不能套用旧2.0包或据此声称全部规则已支持：

```sh
nds-api pull
nds-api diff
nds-api diff --code
# 查看报告后，由你决定是否采用；需要时才执行：
nds-api apply
```

预期：pull 保存候选及摘要；diff 展开接口变化；--code 在忽略的预览目录生成候选代码，供核对公开函数、参数与返回类型。正式源码和 baseline 在 apply 前不变；想暂缓可保留候选，想丢弃用 discard。只有按已采用规范重新生成时用 generate；没有候选的基线预览用 generate --preview。

在重构仓库复验使用 `pnpm test:rebuild`。未来安装合格新包后，在宿主根目录执行 `nds-api diff --source orders --format=json` 可看完整机器报告；`--format=markdown` 可保存可读报告。首次无基线是初始化，不表示已兼容。

举例：请求允许 `A/B`，新版只收 `A`，旧的 `B` 调用可能失效；响应原来只声明 `A`，新版又可能返回 `B`，旧的穷举消费可能失效。工具会分别报告方向，不会因为都是“枚举加减”而使用同一级别。共享模型用于多个接口时按同一事实聚合接口清单，不丢引用者。

JSON的 `evidence.proof` 中，`subset-proved` 表示在当前支持子集已证明所需包含关系；`counterexample-checked` 表示有消息在该方向使旧消费假设失效，消息内容不会写入报告；`not-proved` 表示 REVIEW。`evidence.changes` 指canonical字段，`locations` 指真实来源映射的原文对象，可能不是标量那一行；无法定位不会编造位置。终端提示影响、建议动作、前后位置，代码预演后还会带实际 API 符号。

`diff --code` 还会用同一份宿主源码比较正式代码和预演代码。宿主旧调用报类型错误时由你决定先修改调用还是先采用；apply不自动改业务文件。生成物自身不合法仍会阻断。2026-11-07已补齐已知HTTP模板ABI的客户端类型比较；即使类型比较或某份宿主检查已完成，也不代表所有未来消费都验证过。可照[真实前后规范/类型/HTTP案例](../verification/rebuild-direction-report-20261106.md)复验，安装/templ/平台仍待完成。

客户端报告还会分别提示参数、默认返回数据、原始响应体、完整HTTP响应、错误模型和公开DTO（类型定义）。模型名字相同而字段变了也能发现；共享模型会列出相关接口。生成文件位置与上游原文位置分开，终端的`generated before/after`指你工程里的真实TS声明，`members`帮助定位具体字段。

例如响应从“必有id”改成“id可缺省”，旧的`result.id.toUpperCase()`可能报类型错误。只删除一个可选字段，也可能让原来读取该字段或传对象字面量的代码失效；工具不会仅因两个对象类型仍能互相赋值就忽略。错误状态被删除时，旧的`isError(error, 404)`也会单独提示。

- `clientComparison.status=complete`：当前已知HTTP生成ABI的类型检查已完成，不等于实际后端行为或全部宿主程序已验证。
- `analysis.client=partial`：可能是宿主检查不可用、历史采用输入缺失，或某些模板/泛型/any/预算尚不能证明。查看对应issue；工具不会用当前配置重生成旧API来补历史。
- `failed`：比较Worker技术失败（如超时/崩溃），不能读作“没有变化”。生成物自身硬错误仍阻断；客户端风险报告不自动改宿主或增加严重度确认门禁。

返回保证加强可能在API层是INFO，而公开DTO构造/mocks需要新增字段会在client层提示BREAKING：它们检查的是不同使用方式。只改变decoder、alias、origin等生成配置时，在synced状态执行`nds-api generate --preview`核对，再选择`nds-api generate`，基线不变；只有规范/命名候选更新才按pull→diff→apply走。这里不提供generate的JSON参数，也不要求额外Orval配置。详见[本轮真实案例](../verification/rebuild-client-types-20261107.md)。

历史基线完整但缺少当时生成输入时，check会显示`naming/config unknown`；这与规范校验失败不同。先pull/diff审阅，预演会继续比较实际生成文件并提示历史缺失；generate不补写历史，只有明确apply当前候选才记录本次已知输入。候选缺字段或摘要损坏仍失败，不应手改快照绕过校验。可按[E17本机复验](../verification/rebuild-e17-local-20261107.md)查看实际命令和缺环境清单。

阅读顺序：先看分析是否完整及输入版本，再看 API 契约风险和生成客户端影响，最后看原文位置与建议。已有接口新增必填 tenantId 会提示旧输入可能失效；全新接口自带必填参数则不破坏旧调用。同样是 enum 增值，请求和响应的影响方向可能相反，不按字段名称自行推断等级。完整规则唯一见[spec 管线 §2.8](./request-api-ae-spec-pipeline.md)。

```text
orders · API BREAKING 1 · client 未预演 · servers 单独展示
POST /orders → api.orders.order.create
请求新增必填 tenantId；检查调用参数后再决定是否采用。
```

partial 表示报告明确存在未确定范围；failed 表示技术分析没有完成，不能当“没有变化”。首次拉取没有 baseline 会显示“初始化，尚无比较基线”；0 BREAKING 不保证业务兼容。未执行宿主关联的类型检查时，也不声称全部调用点已验证。报告目录仍是 .nds-api/reports/<sourceId>/<ISO8601>Z/，其中 report.md 便于阅读、report.json 供本地工具使用、summary.txt 是摘要；baseline 和 reports 按既有约定入 Git。

BREAKING/REVIEW 是供你决定的风险提示，不新增严重度阻断或确认环节。生成物完整性、格式和事务硬错误仍阻断；宿主调用影响只报告，完成/未完成和归因未知须写清。AE 自动记录非敏感生成输入和规则/工具版本，不要求再写一份 Orval 配置、diff 配置或业务包装；运行期 token/业务策略不进入报告。JSON 字段见[报告 schema](./request-api-ae-change-report.schema.json)，准确性及本地分发须经过 AC-53–AC-60/E17 验收，不进入 CI。

## 收到多 servers／前缀提示时怎样处理（U14-1 已定，待实现）

规范下载地址、规范声明 server、宿主运行时 origin/baseURL 分工不同。[公共 API §0.4.2](./request-api-ae-api-surface-contract.md)定义检测/等级；下面是目标场景，不表示当前候选已经输出这些诊断。宿主无需增加配置字段、server 映射或逐接口确认。

1. 在宿主根目录按原流程执行 nds-api check 或直接 pull。多环境候选共享时只看 info 摘要；存在局部 server 覆盖和完整候选差异时，报告会列稳定 METHOD/path、原文档位置和受影响分组。
2. 若所有接口能由当前网关承接，保留 source→origin。若确需不同运行时 origin，再用现有 include 手动拆 source，分别绑定；不要直接把规范 server URL 复制为运行期配置。不同 source 仍可共享 origin/认证体系，覆盖规则不变。
3. 检查挂载前缀时，先明确直连还是代理。假设规范为 https://api.example.test/api/v3，接口为 /orders，直连示例 baseURL 是 https://api.example.test/api/v3；走宿主代理可配置 baseURL 为 /orders-api，浏览器请求 /orders-api/orders，由代理映射到上游 /api/v3/orders。这需要部署配置真实支持，AE 不自动创建代理或确认转发成功。
4. 如果报告出现 server /api 与 path /api/orders，字面结果 /api/api/orders 只表示有重复段需核实；它可能有意存在，不要自动删 path 或前缀。变量/局部空数组/相对地址来源不足会标分析不完整，工具不据此强制拆分或猜测环境。
5. info/warning 不阻断采用；审阅后由宿主决定 apply 或 discard。generate/preview 只按已采用基线重生成，不会为解释 server 而在线请求 API，也不会把 server 地址作为缺 origin 时的兜底。仅 server 元数据变化也会提示，不能由“API diff 为空”推断没有任何变化。

目标提示示例：

```text
SERVER_TARGET_VARIATION (warning)
source=business，绑定 origin=business
GET /orders：根级 server，挂载 /order-api
GET /reports：/paths/~1reports/servers，挂载 /report-api
规范声明不同，AE 仍使用宿主配置的 origin。
请检查网关承接；确需独立运行时路由才手动拆 source。
```

真实连调时用宿主 Network 和代理/服务端日志核对浏览器请求、上游路径及认证去向。规范分析不读取宿主代码猜代理规则；报告可帮助定位但不能证明真实部署可达。执行仍只走宿主 origin，认证注入与 Q6/Q13 原始响应/类型语义保持；AC-45–AC-52/E16 待用新实现进行本地验证，不进入 CI。

## 没有 OpenAPI，但愿意维护接口清单：自定义 JSON（U14-4 已定，待实现）

这也是方式一的生成入口，只是输入换成简洁 JSON；不是第五种 runtime。**以下为新架构目标步骤，当前旧包不能直接照此验收。** 如果只是先调一个接口，直接使用后文 http，无需创建定义。

### 1. 在宿主保存一份定义

在宿主根目录下推荐新建 api-definitions/orders.nds-api.json，将[完整订单示例](./request-api-ae-custom-definition.example.json)内容放入。它声明 GET /orders/{id}、分组 order、函数 getOrder、Order 模型和 404 错误模型；Order.remark 可缺省或为 null。文件由宿主维护并入 Git，不能放进 src/api/orders 的受管生成目录。

更复杂的分页、创建订单、下载、登录匿名和文本/二进制输入见[设计样本 D01–D08](./request-api-ae-custom-definition.examples.json)。结构/字段定义查[契约及 schema](./request-api-ae-custom-definition-contract.md)，不能从一份响应样例推断必填或空值类型。随包编辑器 schema 的实际路径须由新包模板提供，当前不声称存在该已发布子路径。

### 2. 在宿主根目录登记 source

```json
{
  "version": 1,
  "sources": [
    {
      "id": "orders",
      "origin": "backend",
      "output": "src/api/orders",
      "spec": {
        "type": "file",
        "path": "api-definitions/orders.nds-api.json",
        "format": "nds-api"
      }
    }
  ]
}
```

保存为 nds-api.config.json，已有文件只增加/调整对应 source，不覆盖其他配置。type 决定本地/远端，format 决定输入格式；远端改为 type=url/url，仍可用 headersEnv 拉取。output 按配置 §3.5 必填，显式写 src/api/<sourceId>/；grouping/policy/unwrap 沿原配置，不再写进定义。

运行期仍用方式一的 src/nds-request.config.ts/js 和 AE 自动客户端 boot。将例子中的 origin tag 改为 backend，并把 baseURL 指向宿主实际 /api 代理/部署根地址；认证 provider/fallback/inheritOrigins 只在运行期配置。已有 backend 就复用，无需为自定义 source 再创建实例或重复认证。定义中的 security 描述接口要求，缺省不能直接当匿名；登录等明确匿名时可在定义标 security:[]。

### 3. 拉取候选，查看报告，再采用

在**宿主根目录**执行以下目标命令；具体调用 bin 的方式沿“开始前准备”，不是本轮已执行的结果。

```sh
nds-api pull
nds-api diff --code
# 确认报告和预演后选择采用；不采用则 nds-api discard。
nds-api apply
```

预期：AE 校验 JSON，转换标准 OpenAPI，生成候选/变化报告；apply 后 src/api/orders/ 出现类型化接口和模型。AE 自己调用 Orval，不需要宿主另写 orval.config 或转换脚本。首次必须 apply 建立基线，不能直接 generate 读取尚未采用的定义。

### 4. 业务直接调用，保留类型和错误

```ts
import { api } from '@/api';

const order = await api.orders.order.getOrder('order-1001');
order.status; // "pending" | "paid"
order.remark; // string | null | undefined

const result = await api.orders.order.getOrder('order-1001', {
  withResponse: true
});
result.body.id; // 原始解码响应体
result.data.id; // 本例没有 unwrap，数据仍是 Order
result.status;

try {
  await api.orders.order.getOrder('missing');
} catch (error: unknown) {
  if (api.orders.order.getOrder.isError(error, 404)) {
    console.log(error.response.body.message);
  } else {
    throw error;
  }
}
```

这是待真实生成链验证的目标示例；不需要业务写 method/path、补响应泛型或复制 DTO。模型可从生成的 source 独立入口导入，准确命名由实际产物给出，不预设不存在的 DTO 文件路径。错误守卫只关联已声明且已解码的 body，不证明已执行完整 DTO 校验。完整类型/显式实例工厂继续按 Q6/Q7。

### 5. 后续修改与注意事项

编辑定义后再次 pull→查看 diff→选择 apply/discard；generate 只重生成已采用版本，不偷读刚修改的定义。原始定义、根配置、非敏感 adopted 基线/输入和生成 API 按既定 Git 规则管理，raw 候选/preview 不入 Git。首次/技术失败不会替换已有正式代码或损坏旧候选。

首期仅自定义 JSON、基本 DTO/内部引用、常见 path/query/header 参数及 JSON/text/binary/empty 媒体；复杂组合、外部自定义 ref、multipart/XML、多媒体和流消息协议不在此子集。别删掉不支持的约束来制造通过：应选原生规范输入或自由请求。路径参数遗漏、未知字段/引用等会定位原文件并给建议，详见[失败码和样本](./request-api-ae-custom-definition-contract.md)。

已有远端 source、仅补少量缺失接口时，可另建自定义 source 共用 backend；不要在两个 source 里重复维护同一接口。重叠会提示 REVIEW 并列归属，不自动合并或覆盖。以上 C32/AC-71–AC-80/E19 均待新 CLI/生成器/templ 本地验证，不进入 CI。

## 方式二：少量接口直接用 http

适合临时接口或缺少规范的场景，不需要先补自定义定义。每次明确逻辑 origin，路径和 method 由宿主维护；生成 API 不需要这些重复内容。

```ts
import { http } from 'quasar-app-extension-nds-request-api';
const raw: unknown = await http.get('/legacy', { origin: 'orders-api' });
const page = await http.get<{ rows: Order[]; total: number }>('/orders', {
  origin: 'orders-api', query: { pageNum: 1, pageSize: 20, active: false }
});
await http.post('/orders', { origin: 'orders-api', json: { customerId: 'customer-8' } });
const full = await http.get<Blob>('/download', {
  origin: 'orders-api', responseType: 'blob', withResponse: true
});
full.headers.get('Content-Disposition');
```

Order 是宿主自己的类型。手填泛型不等于 runtime 验证；默认 unknown，可提供 decoder。body/json 互斥，快捷方法不能改 method，不用 data/params/defaultOrigin 等旧参数。自由请求共享所选实例的认证/错误/取消/队列，withResponse 语义与生成 API 相同；没有元数据时不按 URL 猜 source 或自动套生成 unwrap。

生成 API 是主线；选择自由 http 的价值是临时调用仍共享 AE 的机制。只需要自己的 HTTP 库时，宿主可继续 fetch/axios，自行管理其生命周期和策略。

## 方式三：独立实例与生成 API 工厂（Q7 已定，待实现）

普通宿主默认一个 NdsAPI 配置多个 origin，认证可继承/覆盖/关闭。多个服务、不同超时或某个接口匿名，先用 origin/请求策略表达；只切换当前租户也不强制创建多实例。

当两个独立会话/工作区同时存活、同一份接口规范同时连接不同环境，或模块确有独立资源/销毁需要时，创建独立 runtime，并正式使用 `createGeneratedApi(instance)`。它复用同一份生成接口、DTO、参数提示、Q6 完整响应及错误能力，不要求宿主退回手写请求。

下例是**目标用法，当前候选尚未实现/验收**。假设 instanceA/B 都已通过实例创建流程完成 ready，各有逻辑 origin `ruoyi`：A 指向 `/test-api` 并使用 A 的 provider，B 指向 `/staging-api` 并使用 B 的 provider。实例创建已定为 await createNdsAPI(config)，精确声明见 A6/契约 §15：

```ts
import { createNdsAPI } from 'quasar-app-extension-nds-request-api';
import { createGeneratedApi } from '@/api/factory';

const instanceA = await createNdsAPI({ origins: [{ tag: 'ruoyi', baseURL: '/test-api' }], auth: authA });
const instanceB = await createNdsAPI({ origins: [{ tag: 'ruoyi', baseURL: '/staging-api' }], auth: authB });
const apiA = createGeneratedApi(instanceA);
const apiB = createGeneratedApi(instanceB);

const userA = await apiA.ruoyi.system.getUser(1);
const responseB = await apiB.ruoyi.system.getUser(1, { withResponse: true });
// 两边都调用生成的 operation；不用再填写路径、method 或响应泛型。

instanceA.destroy(); // 由 A 的创建者释放 A 的资源；B 继续可用。
```

authA/authB 是宿主分别提供的完整认证配置。若不需要默认实例，将运行期模块导出 defineNdsRequestConfig({mode:'manual'})；借用父应用实例同理，不能让自动 boot 再创建一份。工厂只绑定已经 ready 的实例，不创建新 runtime，也不要求默认实例先初始化。绑定后，每个 operation 都沿用该实例，不能在内部又读默认单例或临时切换全局 currentInstance。实例未 ready、已销毁或缺目标 origin 时，明确报配置错误并禁止发请求；默认实例即使有完整配置也不能兜底。

门面不拥有实例；同一 runtime 创建多个门面仍共享同一份实例资源。创建者决定何时 destroy，单页卸载不能擅自销毁其他页面还在使用的实例。销毁只处理本实例的 pending 请求、私有刷新/重试、SSE/WS、定时器和监听器，不清空共享 token store，不替宿主登出，也不撤销后端已执行的写操作。

| 状态 | 调用方应如何理解 |
| --- | --- |
| A 被销毁 | 尚未结束的 A 请求取消；以后经 apiA 调用报 API_INSTANCE_DESTROYED，不会切到默认实例 |
| 默认实例被重新初始化 | 默认 api 的新调用可使用新实例；旧 apiA 仍固定旧 A，不能复活 |
| 创建新的 A2 | 创建者完成 A2 就绪，再 createGeneratedApi(A2) 获得新门面 |
| B 有相同 origin/连接名 | 仍属于 B；A 的销毁、取消和连接重建不能影响 B |

两个实例若读取同一个全局 token store，身份并没有隔离；共享会轮换的 refresh token 时，宿主/auth 模块另行协调刷新。SDK 实例也不自动隔离浏览器 Cookie，后端租户权限仍需服务端检查。

source 独立入口须保留实例构建能力；未来若 E10 决定实现 lazy，可通过 `loadSource(sourceId, { instance })` 取得绑定 source，模块缓存共享而绑定结果按实例隔离。createHttp(instance) 继续用于无规范/自由请求，不能成为高级生成接口的唯一选择。平台范围已由 Q8/契约 §0.12 确定，工厂本身不能代替平台实测。

完整规则见[公共 API 契约 §0.11](./request-api-ae-api-surface-contract.md)，硬验收 AC-21–AC-25 与本地 E12 尚待执行。

### 同页多个应用如何接入、卸载（Q8 已定，待实现）

当订单与报表应用分别构建、在同一页面挂载时，先在应用装配处决定实例所有权。业务代码仍调用生成函数，不为每个 operation 重新配路径、method 或类型。

| 你要的关系 | 装配方式 | 子应用卸载时 |
| --- | --- | --- |
| 共用主应用的请求治理与登录态 | 主应用提供已绑定的生成 API，子应用通过 props、provide/inject 或宿主装配参数接收 | 取消自身请求、释放自身订阅；不得 destroy 借用实例或清空共享认证 |
| 独立会话/环境/队列或独立连接寿命 | 明确的所有者创建专属 runtime，再调用 createGeneratedApi(instance) | 由所有者 destroy 专属实例；重新挂载创建新实例并重新绑定，旧 API 不复活 |

以下仅示意装配边界；ordersRuntime/reportsRuntime 由约定所有者按 A6 的 await createNdsAPI 创建接口完成 ready，不是当前包可直接复制运行的初始化教程：

```ts
import { createGeneratedApi } from '@/api/factory';

const ordersApi = createGeneratedApi(ordersRuntime);
const reportsApi = createGeneratedApi(reportsRuntime);
// 在宿主装配处分别注入子应用；业务仍用 ordersApi.<source>.<group>.<operation>。
// 若 ordersRuntime 是订单专属实例，由它的所有者在约定卸载时执行：
ordersRuntime.destroy(); // reportsRuntime 继续可用。
```

借用共享实例时，用请求级 signal/取消入口管理自身请求，释放自己持有的流订阅/句柄，不能直接关闭他人仍在使用的连接。若业务无法区分自身工作，改用专属实例；不能销毁共享实例来“清理当前页面”。开发热更新也遵循相同所有权规则，具体挂载/卸载钩子由宿主框架调用，AE 不自动接管框架生命周期。

子应用不要导入默认 api 或切换全局当前实例来决定请求归属。跨应用传递 runtime 给工厂时，首期要求同一个受测 SDK 模块；独立 bundle 优先直接接收主应用已绑定 API。各自带私有 SDK 的应用只用各自兼容的实例/工厂，不保证任意副本或版本的实例互传；不兼容时明确失败，无默认回退。

共享 token store/Cookie 不因多实例而隔离；共用会轮换的 refresh token 时，由宿主/auth 服务协调刷新。子应用卸载不应登出其他应用或取消其他应用仍依赖的共享刷新。以上是通用同页协作契约，当前没有完成特定微前端框架的完整适配；[独立三bundle本机证据](../verification/dev17-alpha8-platform-20261116.md)已覆盖借用取消/订阅隔离及专属实例销毁/重新挂载；同alpha.8的[共享刷新/物理流消费者及真实2.0.0拒绝](../verification/dev17-alpha8-ownership-20261116.md)本机样例已补。借用者只return自己的iterator/解除监听；主应用要保留连接时保有自己的消费者，最终由所有者清理。其他版本/realm、完整AC-29/AC-30/E13及目标平台仍未验证。

## 方式四：主动使用三方生成器

已经有 OpenAPI/Swagger 时可直接登记 AE source，无需另一套 Orval 配置。只有宿主主动选择独立生成链时，才由其生成器自动把函数接到 createHttp(instance) 或明确实例；包装由模板完成，不要求业务逐 operation 写 group().define()。这条旁路不自动享有 nds-api 的命名锁、变化报告、投影和错误模型关联。

没有规范时仍可直接用方式二；Orval 不能凭空推导接口。补 AE 自定义定义是自愿选择，U14-4 已明确为本指南中的接入目标，不作为自由 http 的前置条件。

## 认证：把规范下载凭据和 API token 分开

这里有两种认证，常见错误是把它们当成同一个 token：

| 凭据                | 用在什么时候                        | 配置位置                                         | 去向                                              |
| ------------------- | ----------------------------------- | ------------------------------------------------ | ------------------------------------------------- |
| OpenAPI source 凭据 | Node CLI 执行 `pull` 时下载远端规范 | `headersEnv` 指向的 shell 环境变量               | 只发给规范 URL 的同源地址；不会写入快照或生成代码 |
| API 请求凭据        | 浏览器运行时调用业务 API            | runtime `auth.provider`、origin 覆盖或单请求选项 | 按所选 origin 发给业务 API                        |

实例默认 provider 只用于 inheritOrigins 明确允许的目标；origin 专用 provider、命名引用和单次覆盖按[契约 §15.5/§15.6](./request-api-ae-api-surface-contract.md)处理。provider.resolve 返回类型化材料，scheme adapter 决定 header/query/credentials，不能返回已拼好的 headers。

- 登录：规范 security:[] 或 operationPolicy.auth='none' 一次标注，跳过 AE 注入/恢复。
- 规范没写认证：配置明确 fallback，例如 Bearer，不猜它是公开接口。
- 某 origin 关闭统一材料：auth:{provider:false}；规范要求认证且无其他明确材料就失败，不静默匿名请求。
- origin.auth='none' 是匿名默认，不覆盖规范 security。单次 auth='none' 是更具体明确选择。
- query key 需要目标 origin 显式许可；Cookie 使用浏览器 credentials，不拼 Cookie header。none 不保证浏览器不带 Cookie，需要排除时明确 omit。
- Bearer/header key、明确编码 Basic、浏览器会话及宿主已取得的 OAuth/OIDC access token 按支持矩阵使用；其他协议不自动实现。手工覆盖认证 header 后不再借旧 provider 上下文自动刷新。

### 这些认证选项现在如何配合

本机源码阶段的[真实验证](../verification/rebuild-auth-20261107.md)已经覆盖以下行为，普通宿主安装入口仍待DEV-11：

- 一套登录态服务多个origin时，只配一个provider和明确的inheritOrigins。provider提供token，生成API依据规范选择header/query/浏览器credentials，不在每个业务接口重复拼认证头。
- 只写`auth:{provider:...}`只换材料，不把原本匿名的接口变成认证接口；要明确改变认证要求才配requirement。只配requirement仍保留operationPolicy中的命名provider。
- 手工Bearer/Basic头须与要求的协议相符，不能靠一个Authorization同时满足冲突的AND分支，也不能从token文本猜scope。手工覆盖的调用不借旧provider上下文做恢复。
- 有自定义协议时提供custom凭据和匹配adapter；adapter自行验证value及scope，supports同步判断、encode可异步，返回实际headers/query/credentials之一。不要返回完整URL/body或空白成功，不在encode里暗中登录/刷新。
- createBearerAuthProvider创建时不读token；只有提供真实subscribe时才带可订阅context。只用请求注入不需要维护刷新订阅；HTTP受控恢复见下节，安装/跨流仍待后续验收。

Cookie目前只验证了Fetch credentials转发，真实Cookie/HttpOnly/CORS与跨站会话仍须在浏览器验收；Node测试不能代替这些。

### 多个请求同时过期时怎样恢复（Q3 HTTP源码已实现，安装与跨流待验）

例如三个页面请求同时报告同一套凭据过期：启用受控恢复后，AE 只调用一次宿主刷新回调，其他请求等待结果；新凭据生效后，各请求再分别判断能否重放。这个“共用一次正在进行的刷新”叫 single-flight。**HTTP实现已通过本机源码与真实生成宿主验证，并纳入alpha.6本地候选。**安装/自动boot本机结果见DEV-11记录，SSE/WS参与同一协调器仍属于待实现的DEV-12；不能直接用于旧2.0.0候选。

宿主接入目标是一次配置刷新回调与认证上下文，业务页面继续调用生成 API；无需每个页面维护刷新锁。宿主仍须提供三项信息：哪些 origin 共享同一套认证、当前会话代次、凭据版本。登录/登出/切换账号更新会话代次，刷新成功发布凭据后更新版本；迟到的旧结果不得写回新会话。

- 默认不启用刷新；启用后 AE 在同一上下文内合并并发刷新，专用 provider 和单请求认证覆盖单独处理。多个页面/实例跨标签页共用 refresh token 时，宿主另行协调。
- 只对明确映射为可恢复的认证错误刷新。未知 `401`、匿名请求和 `403` 不自动触发；RuoYi 的业务码须先实测再显式映射。
- 刷新成功不表示原调用已经成功。默认只读 `GET/HEAD` 可按条件重放；写请求默认不重放，显式开启须有未执行或幂等依据，且请求体可以重新构建。每个调用认证重放最多一次。
- 一个请求取消不取消其他请求的共享刷新；刷新失败或超时结束等待。凭据已更新但原请求不能重放时，AE 返回带恢复结果的认证错误，由页面决定是否提示重新提交。
- HTTP已接入协调器；SSE和WS共用该协调器是DEV-12后续实现要求。WS的一次性ticket仍须每个连接单独获取，不能共享结果。

#### 宿主提供什么代码

下面是运行期配置中的`auth`片段，使用当前源码的公开类型。`hostAuthStore`是宿主自己的登录态服务：`readSnapshot()`同步返回一致的token/context，`subscribe(fn)`在登录、登出、版本或会话变化时通知并返回取消订阅函数，`publish()`同步一次性提交。登录、切换账号/租户须更换`sessionEpoch`且不复用旧值；ID不能含token等秘密。此例不是旧2.0.0包的安装教程，新包/自动boot仍待DEV-11。

```ts
import { createBearerAuthProvider, type AuthConfig } from 'quasar-app-extension-nds-request-api/auth';
import { hostAuthStore } from './auth-store'; // 宿主实现上述三个方法。

export const auth: AuthConfig = {
  provider: createBearerAuthProvider({
    readSnapshot: () => hostAuthStore.readSnapshot(),
    subscribe: listener => hostAuthStore.subscribe(listener)
  }),
  inheritOrigins: ['orders', 'reports'],
  recovery: {
    timeoutMs: 8000,
    async refresh(ctx) {
      // 独立Fetch绕开AE恢复拦截；URL/凭据方式按宿主的刷新协议配置。
      const response = await fetch('/auth/refresh', {
        method: 'POST', credentials: 'same-origin', signal: ctx.signal, redirect: 'error'
      });
      if (!response.ok) return { kind: 'failed' };
      const body: unknown = await response.json();
      if (!body || typeof body !== 'object' || !('accessToken' in body) ||
          typeof body.accessToken !== 'string' || !body.accessToken) return { kind: 'failed' };

      // 以下核对至publish之间不能await；AE的isCurrent不替代宿主的版本比较。
      const current = hostAuthStore.readSnapshot();
      const version = ctx.snapshot.credentialVersion + 1;
      if (ctx.signal.aborted || !ctx.isCurrent() || !current || !Number.isSafeInteger(version) ||
          current.context?.id !== ctx.snapshot.id ||
          current.context.sessionEpoch !== ctx.snapshot.sessionEpoch ||
          current.context.credentialVersion !== ctx.snapshot.credentialVersion) return { kind: 'failed' };
      hostAuthStore.publish({ token: body.accessToken, context: { ...ctx.snapshot, credentialVersion: version } });
      return { kind: 'published' };
    }
  }
};
```

此示例假定刷新接口返回`{accessToken:string}`且使用同源Cookie；这是示例后端协议，必须替换成宿主实际协议，不能据此声称RuoYi已支持。provider含真实context的单次覆盖使用自己的会话；没有context的覆盖不会借全局会话刷新。错误码/响应体须通过统一或局部`responsePolicy`显式判定为`{kind:'auth',reason:'expired'}`，未知401/403保持原错误。

业务继续调用生成API。写请求刷新成功后仍可能抛出原调用的`ApiAuthError`，通过`ApiError.is(error,'auth')`读取`error.recovery`；`outcome:'refreshed',replay:'not-allowed'`表示凭据已更新但原操作没有重放，不代表操作肯定未执行。生成函数的`isError(error,401)`继续提供规范中错误体的类型提示。只有确认服务端在认证拒绝前没有副作用、语义幂等或支持幂等协议时，才给调用传显式`authReplay:{basis,reason}`；`server-idempotency`还须实际提供原key。只添加header不能证明后端安全。

每次原调用最多认证重放一次，不重置总超时、不叠加网络重试。回调必须返回覆盖实际工作的Promise，不得启动后台刷新后提前返回；超时后AE不能强制停止任意外部工作，宿主须遵守signal/发布检查。最后等待者取消后，共享刷新可继续；失败版本不会按时间自动清除。源代码示例及验证见[DEV-10记录](../verification/rebuild-recovery-20261107.md)，完整验收按[公共 API 契约 §0.8](./request-api-ae-api-surface-contract.md)及[E8](./request-api-ae-open-decisions.md)执行。

## 创建订单等写操作怎样防重复（Q4 源码已实现，完整验收待完成）

幂等键把多次请求尝试关联到同一次业务操作。例如订单已经创建，但响应丢失，使用原 key 重试才能让支持此协议的服务端找到已有订单。**前提是服务端实际实现幂等协议；只加请求头不能获得防重保障。AE helper已有[源码与真实生成调用验证](../verification/rebuild-helpers-20261108.md)及[alpha.7同归档JS/TS header接入](../verification/rebuild-alpha7-install-20261108.md)；RuoYi幂等协议、持久化及崩溃恢复仍未验证。**

目标用法是：业务开始一次提交时创建操作上下文，之后自动重试、认证恢复及用户明确“重试这次提交”都复用它。AE 不默认给所有请求加 key，也不靠相同参数猜测用户是否要创建另一笔订单。

```ts
// alpha.7源码用法；submitOrder 是同一实例的生成函数，form来自该函数的参数模型。
import { createOperationContext } from 'quasar-app-extension-nds-request-api';
const submission = createOperationContext(instance, {
  operation: submitOrder, input: form,
  subject: opaqueSubject, target: 'orders-environment'
});
function sendThisSubmission() {
  return submitOrder(submission.input, submission.requestOptions);
}
await sendThisSubmission();
// 用户明确重试同一提交时复用它；新订单才创建新上下文。
// 结束本地复用时 submission.release()，不代表撤销服务端操作。
```

宿主也可继续通过单请求 `options.headers` 传 `Idempotency-Key`，或使用后端稳定操作编号；helper 减少生成/保持 key 的重复代码，生命周期仍由业务决定。header 与 helper 的 key 不一致时会在发请求前报配置错误。手工 header 模式的跨调用复用与持久化由宿主负责。

服务端接入时确认：operation 支持范围、key 作用域/格式、相同 key 的参数校验、并发防重、结果保存时间、故障恢复和查询接口。后端采用等价协议时配置运行期 adapter；具体字段与状态唯一来源见[公共 API 契约 §0.9](./request-api-ae-api-surface-contract.md)。

| 遇到的结果 | 宿主怎么处理 |
| --- | --- |
| 正常成功或服务端返回已有结果 | 按正常业务响应使用；helper 标记完成，不再重复提交该上下文 |
| 超时、断网、取消，结果未知 | 保留上下文，查询原结果；保证窗口内可显式重试同一操作，不自动换 key |
| `409 / IDEMPOTENCY_KEY_CONFLICT` | 原 key 与业务内容不一致，停止重试；核实原操作后再决定是否新建 |
| `409 / IDEMPOTENCY_IN_PROGRESS` | 原操作仍在处理；按协议查询或稍后显式重试，不能再开一笔替代操作 |
| `409 / IDEMPOTENCY_RESULT_UNKNOWN` | 查询/恢复原业务，不能当作“肯定失败” |
| key 已知过期，或页面状态丢失 | 先查原业务结果；不能假设换 key 或重新生成就安全 |

有 key 不会自动打开写请求重试。请求体须可重建、服务端须支持，仍受 Q3 等重试策略限制；跨页面恢复须由宿主显式保存必要上下文，AE 不默认持久化表单。验收见[待决策清单 E9](./request-api-ae-open-decisions.md)。

### 什么时候用批量、什么时候用去重

批量适合一个页面需要多个接口。业务传入函数列表，AE保留结果顺序；默认每项得到fulfilled/value或rejected/reason。`concurrency`只限制本批启动数，各origin队列继续生效。`failFast:true`遇到首个失败就拒绝并取消其他任务，不会撤销服务端已经完成的写入。

```ts
import { allSettledLimited } from 'quasar-app-extension-nds-request-api';
// getProfile/getPermissions 都是宿主真实生成的函数，无需再填写地址、method。
const results = await allSettledLimited([
  signal => getProfile({ signal }),
  signal => getPermissions({ signal })
] as const, { concurrency: 2 });
if (results[0].status === 'fulfilled') console.log(results[0].value);
else console.error(results[0].reason); // unknown，按AE错误模型收窄
```

去重默认关闭。对同一活动调用显式传`dedupe:{key:'profile-panel',mode:'join'}`，匹配的等待者共享一次物理请求；`reject`拒绝重复。相同key却输入/认证/策略/返回模式不同会抛`API_DEDUPE_CONFLICT`。每人数据、错误和取消独立；首个调用取消不影响其他等待者；最后等待者退出才取消共享请求。它不缓存已完成结果，也不能替代服务端幂等。过多join仍受留存限额限制。

```ts
await getProfile({ dedupe: { key: 'profile-panel', mode: 'join' } });
```

### 上下文输入、主体及释放的实际约束

- 生成函数有一个业务参数时`input`直接放该值（即使它是数组）；多个参数时放参数元组，调用`operation(...context.input, context.requestOptions)`；零参数用`undefined`。运行时复用生成codec核对真实请求内容，不要求业务补URL/method。旧产物缺私有codec须重新generate。
- 自由HTTP使用显式operation身份，`input`为`{query?,headers?,json?,body?}`，发请求时展开`context.input`。不把任意对象猜成JSON请求体。
- `subject`和`target`由宿主提供真实主体/环境的非敏感稳定标识，AE不解析JWT或猜租户。AE在首次认证解析时绑定会话id/epoch；宿主应在当前登录主体内创建和管理上下文，切换登录/环境时先处理旧业务结果。认证上下文缺失或手工认证不能冒充可安全跨会话恢复。
- `succeeded`只表示SDK成功交付响应。默认业务code原样返回；宿主策略明确拒绝时才是`failed`。已发送后超时/断线为`unknown`，后续发网前失败仍保留unknown。
- 通过`release()`或实例销毁释放快照，释放不撤销已发送操作。候选存储限额和支持输入见验证记录；这些数值尚未生产校准。

## 生成请求怎样处理表单、文件和参数（当前源码支持范围）

业务只传已生成的参数对象。比如postForm({title,profile,csv})自动按规范组成urlencoded，postMultipart({file,meta,tags})自动构造FormData和boundary；file可直接用File/Blob，meta按声明成为JSON分部。不要再填写URL/method或Content-Type。query/path/header的style与位置、数组展开等也来自同一规范，0/false不丢失，不擅自套用schema.default。

多个请求媒体时目前确定优先JSON，再是urlencoded、multipart、text和其他二进制；生成签名只接收该编码的准确模型，其他原始模型仍可导入。不是把所有输入合并后都JSON化，也没有新增运行期codec选项。Content-Type覆盖或文件媒体冲突、无法表达的参数在发网前拒绝；错误携带source/operation及参数/字段消息，原始输入不进默认日志。

首次接入请看[完整调用示例和支持矩阵](../verification/rebuild-request-input-20261106.md)。后端须声明encoding和实际解析约定；不要求普通宿主额外维护编码计划。Cookie参数与自定义multipart分部头有浏览器限制，明确生成失败，不能用普通HTTP头冒充分部头；自由http仍可供无规范或手动调用使用。这里是源码局部验证，新的安装/自动boot/templ与完整平台验收仍未完成。

## 生成接口怎样提示返回结构、怎样取完整响应（Q6 目标与局部实现）

规范里明确写出的字段、嵌套结构、required/可选、nullable、枚举和响应变体，都应自动成为调用处的 TypeScript 提示；宿主不需要给生成接口填写返回泛型或 `as User`。这是硬验收要求，生成了 model 文件却让函数返回 any 仍不合格。

假设规范声明 `{ code: number, msg: string, data: User }`，以下为**已具备部分源码验证的调用语义；高级投影尚未进入新候选/templ验收**。不配置 unwrap 时，默认直接得到完整响应体：

```ts
const body = await api.ruoyi.system.getUser(1);
body.code;          // number
body.data.name;     // User.name，自动提示嵌套字段
```

需要 HTTP 元信息也不用配解包规则，在同一个生成接口上选择完整模式：

```ts
const result = await api.ruoyi.system.getUser(1, { withResponse: true });
result.status;           // HTTP 状态
result.headers.get('X-Request-Id'); // string | null
result.body.code;        // 服务端业务码，不是 HTTP 状态
result.body.data.name;   // 服务端完整响应体，嵌套字段自动提示
result.data.data.name;   // 未解包时顶层 data 仍是完整响应体
```

完整结果固定为 `{ body, data, status, headers, url }`；body 是解码后的值，不是原生 Response。没有解包时 body/data 类型相同且可以引用同一个值；一次响应只解码一次，不再请求或复制整份对象。业务默认拿 body 即可，是否使用完整模式取决于是否需要 HTTP 信息。

同一状态声明多种响应媒体时，生成返回值保留联合，例如 Item | Alternate | string | Blob。运行期按服务端 Content-Type 解码，XML目前是文本，原始XML模型仍可导入。宿主通过 typeof、instanceof 或已声明字段缩窄；设置 options.headers.Accept 不会自动改变静态返回类型。HEAD/204/205得到undefined/void；完整模式仍有HTTP元信息。错误守卫满足条件后也可能得到 Problem|string，仍应缩窄。成功媒体未声明或多分支缺响应头时以API_PARSE_FAILED拒绝；单分支缺头保持既有解析，详细边界与[本机实际调用示例](../verification/rebuild-response-media-20261106.md)一致。这不是已安装新包或全部Q6验收完成；带参数媒体声明尚未支持。

**只有主动改变默认返回值时才读下面的高级用法。** 假设希望直接拿 User 而不写 body.data，才在宿主根目录 nds-api.config.json 对应 source 中选择：

```json
{
  "response": {
    "unwrap": [
      { "when": { "hasProperties": ["code", "msg", "data"] }, "path": "/data" }
    ]
  }
}
```

片段只添加到已有 source，不是整个根配置，不自动写回文件。不要为了提示字段复制本段；分页对象也可以直接取 body.rows/body.total 而不配置 map。规则在生成期选择，运行期不因对象碰巧有 data 就脱壳；结构未匹配仍完整返回。

在宿主根目录且处于 synced（有已采用基线、无候选）时，用 `nds-api generate --preview` 查看当前投影配置的实际代码/类型影响，选择 `nds-api generate` 才覆盖正式产物；都不写基线、不读远端。若正在 reviewing 则用 `nds-api diff --code` 查看冻结候选，按既定 apply/discard 流程处理，不能绕过状态保护；首次接入仍走 pull→apply。更改配置使候选过期时先重新 pull。

生成后目标调用为：

```ts
const user = await api.ruoyi.system.getUser(1);
user.name; // 选择 /data 后，自动推导 User

const full = await api.ruoyi.system.getUser(1, { withResponse: true });
full.body.data.name; // 原始结构始终保留
full.data.name;      // 明确选择的投影
```

有限 glob 的 R* 是整个原始 schema 名的大小写敏感匹配，不是正则；inline 不猜名字。Pointer 用 /data/name，字段含斜杠时用 /a~1b；可选值/合法 null 会保留 undefined/null 类型，不将缺失必填字段假装为空。首期不穿数组取下标；复杂无法证明的投影会定位失败，不静默覆盖输出。精确规则只见[配置 §3.9](./request-api-ae-config-schema-v1.md)/[管线 §1.3.1](./request-api-ae-spec-pipeline.md)，[固定样本](./request-api-ae-response.examples.json)已用于[DEV-14源码验证](../verification/rebuild-projection-20261108.md)，E21完整新包/templ/平台仍未验收。

实际操作时，在宿主根目录修改既有source的`response.unwrap`，执行`nds-api generate --source <sourceId> --preview`查看生成与宿主调用影响，再执行不带`--preview`的同一命令生成。generate仅使用已采用规范，不修改基线；有未处理候选时仍遵循既定状态约束，不会自动采用远端变化。报告按响应视图说明选中/未匹配/跳过/遮蔽与未使用规则，生成后的类型直接反映新的默认返回形状。

`API_RESPONSE_PROJECTION_INVALID`表示实际响应违反已选路径的必填、容器或null要求，属于parse错误，默认/full均reject；原始响应仍在error.response中供处理。它不是完整DTO校验。多字段map共用可选、nullable或联合中间节点、且当前无法保持字段相关性时，源码会明确拒绝生成；可以继续使用原始准确响应并由宿主封装，不能将该限制解释为已支持所有组合。

生成接口、source 独立入口，以及未来若实现的 lazy 入口都保持相同重载：省略/false 返回数据，字面量 true 返回完整结果；动态 boolean 会得到联合类型，建议在调用前明确分支。手写 `http.request` 及快捷方法使用同一语义，无规范时 body/data 默认 unknown；手写泛型是宿主声明，不等于运行时已验证。

若map同时读取/data/value和/data/kind，data是联合对象或可选/null时，当前源码会让两个输出字段保持同一分支：中间值缺失，两字段同时为undefined；中间值为null，两字段同时为null；kind是字面量时，按kind判断可收窄对应value。map的输出键仍存在，无需宿主手写DTO。独立中间节点也保持各自关联；保守组合超过128会定位失败，保留正式产物。范围和真实调用见[嵌套投影补验](../verification/rebuild-nested-projection-20261108.md)；alpha.6未含此能力；alpha.7同包JS/TS和Node调用已补，浏览器/templ完整验收仍待执行。

下载文件名、读取 Q4 幂等到期头时也直接用生成 operation 的完整模式，无需改写 URL/method。Blob/text/204 按规范表达，分页的原始 total/rows 与显式投影类型都保留；跨域响应头能否读取仍取决于服务端暴露。错误响应模型也生成，但 catch 从 unknown 开始，经过 operation/status 关联及可用体检查后再使用；HTTP/业务/认证/解析错误在两种模式下都 reject。

字段提示来自 schema→生成模型→函数签名的完整传递，JSDoc 补说明、$meta 补来源。规范缺字段须明确提示 unknown，已声明但不支持不能静默 any。完整规则见[公共 API 契约 §0.10](./request-api-ae-api-surface-contract.md)，本地验收 E11/AC-16–AC-20 与 C34 的 E21/AC-91–AC-100 尚待执行。

## 业务响应由宿主决定（Q13 源码已有部分验证）

本节全部是**新架构目标示例，当前候选尚未实现这些策略接口**。在宿主根目录操作，先完成 source 登记/生成与客户端 boot；函数名和参数以实际生成结果为准。类型/覆盖细则唯一来源为[公共 API 契约 §0.13](./request-api-ae-api-surface-contract.md)，这里演示如何选择，不要求每个接口再写一层包装。

### 1. 不需要业务封装时，直接取得原始响应

假设示例规范中 getOrder 返回 `{ code: number; msg: string; data: Order | null }`，且没有配置 unwrap：

```ts
import { api } from '@/api';

const body = await api.orders.order.getOrder(1);
body.code;       // number，来自规范，不自动推断为成功码
body.data?.id;   // Order 的字段提示，并保留 null 的可能

const full = await api.orders.order.getOrder(1, { withResponse: true });
full.body;       // 解码后的完整服务端响应体
full.data;       // 未解包时与 body 相同的结构
full.status;     // HTTP 状态，与 body.code 分开
full.headers.get('X-Request-Id');
```

预期行为：HTTP 200 即使 body.code 是 500 或 401，无策略时仍返回完整对象，由宿主自己判断。HTTP 401/403/500、网络失败、超时、取消和无法解码仍按 AE 核心契约 reject；“不判业务码”不会关闭这些错误。原始体指 JSON/text/Blob 等已解码值，不是原生 Response/未消费流。

### 2. 共享业务协议时，在运行期模块配置一次

宿主在 src/nds-request.config.ts/js 的 configure 返回值中增加 responsePolicies，不再创建第二个 runtime。下面假设 orders/reports 两个 source 各绑定同名 origin，orders 的规范还包含 GET /health；baseURL 是已配置好的宿主代理地址。认证沿用原有宿主配置，此处只展示响应策略。

```ts
import { defineNdsRequestConfig } from 'quasar-app-extension-nds-request-api/quasar';
import { createBusinessResponsePolicy } from 'quasar-app-extension-nds-request-api';
import { hostAuthConfig } from './auth/request-auth'; // 宿主已配好的 AuthConfig

const commonPolicy = createBusinessResponsePolicy({
  code: '/code', success: [200], message: '/msg'
});
export default defineNdsRequestConfig({
  configure: () => ({
    origins: [
      { tag: 'orders', baseURL: '/api/orders' },
      { tag: 'reports', baseURL: '/api/reports' }
    ],
    auth: hostAuthConfig,
    responsePolicies: {
      default: commonPolicy,
      sources: {
        reports: { default: false },
        orders: { operations: { 'GET /health': false } }
      }
    }
  })
});
```

预期行为：orders 普通接口继承 commonPolicy，成功码 200 才通过，其他普通业务码成为 ApiBusinessError；reports source 完全不判业务码；GET /health 单独关闭以保留它的原始 JSON。success:[200] 是这个示例宿主主动声明的协议，不是 AE 默认约定，也不是本轮已验证的 RuoYi 规则。helper 启用后遇到 JSON 缺/错 code 会报告协议解析错误；不启用时不要求 code 存在。204/text/Blob 不默认套这条 JSON 规则。

如果某个 source 有另一种业务协议，把它的 default 配成另一个策略函数即可。优先级是单次 → operation → source → 实例默认，省略继承、false 明确关闭、函数整条替换；不叠加执行所有策略。初始化及生成门面绑定会按各自可见元数据验证配置；键写错不能被当成已经覆盖成功。

策略放在宿主运行期 TypeScript，**不要把这些字段/函数复制到 nds-api.config.json**。只改策略不需要重新生成 API；需要改变默认数据形状时，才修改生成期 response.unwrap 并按既有流程预览/生成。boot 必须客户端执行，实例所有者按既有销毁/HMR 规则清理；本示例不另设初始化或资源所有权流程。

### 3. 特殊协议可以自定义分类，也能单次关闭

假设另一个 operation 的响应协议使用 success:boolean。宿主可定义以下同步策略；body 从 unknown 开始检查，不断言成某个生成 DTO：

```ts
import type { ResponsePolicy } from 'quasar-app-extension-nds-request-api';

const successFlagPolicy: ResponsePolicy = ({ body, status, decodedAs }) => {
  if (status === 401 || decodedAs !== 'json') return { kind: 'pass' };
  if (
    body === null || typeof body !== 'object' ||
    !('success' in body) || typeof body.success !== 'boolean'
  ) return { kind: 'invalid', message: '响应缺少布尔类型 success' };

  if (body.success) return { kind: 'pass' };
  const message = 'message' in body && typeof body.message === 'string'
    ? body.message : '操作未成功';
  return { kind: 'business', message };
};

// 假设此接口按上面的 success:boolean 协议返回。
await api.orders.order.getExternalOrder(1, {
  responsePolicy: successFlagPolicy
});

// 只关闭本次业务分类，仍保留 HTTP/认证检查和既有 unwrap。
const raw = await api.orders.order.getOrder(1, {
  responsePolicy: false,
  withResponse: true
});
raw.body; // 即使 source 开启了解包，也可从这里取得原始体
```

自定义策略只返回 pass/business/auth/invalid，不返回转换后的 data，不直接调用刷新/重试或界面提示。HTTP 401 上 pass 仍会抛核心认证错误；403 不进入可改写的业务分类。需要过期恢复时，可由策略或 helper 显式映射 expired，但仍须另行启用并满足 Q3；业务码叫 401 不足以证明 token 过期。

手写 http 使用同一实例默认策略，也可传 responsePolicy；没有 source 元数据时不猜路径属于哪个 source，无规范的返回值仍是 unknown。显式 createGeneratedApi(instance) 只使用所传实例的策略，A/B 不互相影响。SSE/WS 推送及标准 ticket 错误遵守独立契约，不被这条全局业务规则接管。

### 4. 解包和错误信息如何使用

若 source 显式配置 /data 投影，上例 getOrder 默认返回 Order | null；开关策略不会让 null 自动消失，也不会让 code:number 变成字面量 200。需要更复杂的业务结构转换，在宿主有明确输入/输出类型的业务函数中实现；不要通过运行期拦截回调更改返回结构后继续沿用旧类型。

```ts
import { ApiError } from 'quasar-app-extension-nds-request-api';

try {
  await api.orders.order.getOrder(1);
} catch (error) {
  if (ApiError.is(error, 'business')) {
    const response = error.response;
    if (response?.bodyState === 'decoded') {
      const original: unknown = response.body; // 原始体；按生成辅助/decoder 收窄
      // 宿主可从 original 提取自己的提示字段，不默认整份写日志。
    }
  }
}
```

有 HTTP 响应时错误保留 response 的 body/status/headers/url；无响应或无法解码不能假装有完整原始体，截断会明确标记。完整模式也照常 reject，不能用 withResponse 绕过策略。这里的类型守卫/正式导出与响应字段须按新契约实现后验收；AC-37–AC-44/E15 是待执行的本地要求，不是本节示例已经运行成功，不进入 CI。

## 请求过多或实时消息处理跟不上时（R3-2/C37/C38）

这是新架构目标，旧候选尚未提供这些字段。正常宿主使用 AE 内置的有限资源 profile，无需每个接口配置；下面仅展示有调整需要时如何在宿主 src/nds-request.config.ts 的 configure 返回值中覆盖。数值是待测 P0 起点，不是已验证生产默认。

```ts
import type { NdsRequestConfig } from 'quasar-app-extension-nds-request-api';

export default async function configure(): Promise<NdsRequestConfig> {
  return {
    origins: [{
      tag: 'backend', baseURL: '/api', concurrency: 8,
      queue: { maxOutstanding: 128, maxQueueWaitMs: 15000 }
    }],
    resources: {
      http: { maxOutstanding: 512 },
      sharedWork: { maxOutstanding: 8 },
      auth: { maxContexts: 64 },
      streams: {
        maxConnections: 16, maxConsumersPerConnection: 16, maxConsumers: 64,
        maxBufferedBytes: 33554432,
        sse: { maxMessages: 128, maxBufferedBytes: 1048576, maxMessageBytes: 262144, maxLineBytes: 65536 },
        websocket: { maxMessages: 128, maxBufferedBytes: 1048576, maxMessageBytes: 262144, maxSendBufferedBytes: 1048576 }
      }
    }
  };
}
```

128 是该 origin 未结束调用的总留存额度，包含在途、认证、排队和恢复等待；不是在 8 个在途之外再排 128 个。sharedWork 约束未实际结束的共享/控制工作；auth 约束仍有效的认证恢复记录。正常宿主不必手工登记上下文；它们都由 AE 按现有 provider/refresh 协作管理。不同 origin 还共享实例总预算；它们不会改变 source 的生成路径或 API 参数/响应类型。容量填运行期模块，不填 nds-api.config.json；生成后也不需要修改 API 文件。默认→origin→句柄按字段继承，实例总额始终约束局部配置。

| 宿主遇到什么 | AE 交付什么 | 宿主如何处理 |
| --- | --- | --- |
| 共享刷新或恢复记录满额 | API_SHARED_WORK_LIMIT / API_AUTH_CONTEXT_LIMIT | 提示认证恢复暂时受限；检查回调是否真正结束及上下文失效通知，不清缓存、重复登录或重建实例来绕过 |
| 请求留存已满 | API_QUEUE_FULL，普通调用 reject | 提示当前请求过多，降低批量 concurrency 或等既有调用结束再由用户重试 |
| 排队超时 | API_QUEUE_TIMEOUT | 提示等待过久；若已发送过某次尝试，先核实业务结果，不盲目重发写请求 |
| SSE 缓冲暂满 | 暂停读取；持续停滞才终止并报资源错误 | 用异步迭代按处理速度消费；终止后按检查点或业务快照显式恢复 |
| WS 某消费者过慢 | 对应迭代失败；其他健康消费者继续 | 显示实时处理跟不上，释放该消费，重新同步后新建消费/句柄 |
| WS 本次发送超限 | API_WS_SEND_BUFFER_FULL，未调用原生 send | 提示发送过快；由宿主决定稍后重新发送，不等待 SDK 自动补发 |

容量失败沿用 ApiAbortError，须先按 errorCode 区分再处理普通取消；只看 kind:abort 就全部忽略会隐藏资源提示。错误 context.resource 提供作用域/限额/当前占用及 gapPossible/requestState；不把它当服务端业务 code 或 HTTP 429。onError 建议用于日志，迭代/catch 用于交互，避免同一次故障重复提示。

```ts
// 在 AE boot 已 ready 后使用；本示例沿用 SSE 的 source 无关入口。
import { getNdsRequest, ApiError } from 'quasar-app-extension-nds-request-api';
import { createSseClient } from 'quasar-app-extension-nds-request-api/sse';

const events = createSseClient(getNdsRequest(), {
  origin: 'backend', path: '/events',
  limits: { maxMessages: 64, maxBufferedBytes: 1048576 }
});
try {
  for await (const event of events) {
    await handleEvent(event); // 宿主自己的业务处理函数
  }
} catch (error) {
  if (!ApiError.is(error)) throw error;
  // 宿主在这里根据 errorCode 展示提示；若 gapPossible，先按业务检查点/快照重新同步。
  // 不将最新解析的 Last-Event-ID 当作业务处理成功位置。
} finally {
  events.close();
}
```

生成 .stream 也可在调用选项传 limits，返回类型仍来自规范；WS 的 createWsClient 使用同样的句柄 limits 位置。首期每句柄独立连接，句柄内支持多个消费者：一个慢消费者失败时，其他正常消费者继续；只有连接/句柄级失败才 closed，发送超限只拒绝本次发送。完整心跳注释处理后释放，不累计到业务事件大小。异步业务优先 for await；onMessage 不会替你等待 async 回调或限制回调自行启动的任务。资源导致终止不会自动重连；closed 句柄不能复活，需要按业务恢复后新建。普通网络重连、4401/4403 和 Q3/Q4 的既定处理仍分别适用。

有限缓冲不等于事件零丢失，也不保证浏览器全部内部缓冲有精确堆上限。单条/推送速率由服务端约束，需要可靠补发的通道还须有保留窗口、检查点与恢复接口。取消业务调用不代表其共用刷新已经结束；逻辑超时先禁止迟到发布，回调实际结束才归还工作额度。有效会话失败记录不会被 LRU/普通 TTL 清掉；宿主须给一致快照、会话失效后不复用 epoch，同会话版本单调增加，refresh Promise 覆盖真实生命周期，发布前同步核对状态。销毁清理活动工作，但不合作回调可能继续 draining，SDK 会如实区分，不能承诺强制终止。

精确语义及 profile 校准见[资源限制契约](./request-api-ae-resource-limits-contract.md)，RL01–RL44/AC-119–AC-142/E24/E25 尚待新 runtime/新包/浏览器及 templ 本地验收。

## 收到重定向提示时怎么办（R3-3/C39，待实现）

重定向是服务要求请求另一个地址。新 AE 的浏览器请求统一不跟随，无需你在生成 API、http、匿名接口或 SSE 上逐一配置；普通初始化仍只填最终 baseURL 或宿主代理。发现 API_REDIRECT_BLOCKED 时，检查代理转发、补斜杠/HTTPS/登录页跳转；API 鉴权失败应返回约定 401/403，而不是 302 登录页。第一个请求已经发出，写操作结果可能未知，不能直接自动重提。

```ts
import { ApiError } from 'quasar-app-extension-nds-request-api';
try {
  await api.orders.order.getOrder('order-123');
} catch (error) {
  if (ApiError.is(error) && error.errorCode === 'API_REDIRECT_BLOCKED') {
    showMessage('接口发生跳转，请检查运行地址或代理配置。'); // 由宿主提供 UI
    // 不自动重新提交；不读取不存在的 error.response.status 或 Location。
  } else if (ApiError.is(error) && error.errorCode === 'API_ABORTED') {
    // 普通取消可按宿主交互忽略；不要忽略所有 kind:abort。
  } else {
    throw error;
  }
}
```

SSE 的该错误结束当前句柄，不自动重连；WS 的 ticket HTTP 同样阻断，原生 WS 握手失败仍可能只是网络错误。CORS 使浏览器看不到跳转时，AE 只报告真实可观察的网络失败，不伪造 302/401。完整响应选项也不会把失败变成假成功，原始 body/响应类型契约保持。

如果是宿主根目录执行 nds-api check/pull 报 SOURCE_REDIRECT_BLOCKED，优先将 nds-api.config.json 的 source.spec.url 改为最终文档地址；仅确需合法同源跳转时配置：

```json
{
  "type": "url",
  "url": "https://docs.example.com/v3/api-docs",
  "headersEnv": { "Authorization": "OPENAPI_TOKEN" },
  "redirects": "same-origin"
}
```

这是 source 中 spec 对象片段，环境变量只供文档下载；完整字段见[配置 §3.3.1](./request-api-ae-config-schema-v1.md)。省略 redirects 就拒绝，显式 same-origin 也只允许已授权同源链的最多 3 跳，跨源或换端口应配置最终 URL/受控代理。不要填 follow，也不要给运行期 http 增加同名选项。修改 JSON 后在宿主根目录主动重跑 check/pull，预期得到完整读取/分析结果；仍失败则按安全诊断修正，不自动覆盖旧候选、基线或代码。

代理内部转发及显式外部下载由宿主授权；AE 不检查 Service Worker/代理内部任意请求。完整算法/服务端契约见[重定向契约](./request-api-ae-redirect-policy-contract.md)，[协议探针](../verification/redirect-policy-20261105.md)不代表目标 API 已可在旧候选运行；RD01–RD28/AC-143–AC-154/E26 待真实新 SDK/新包/templ 验收。

## 错误、响应和取消

SDK 请求以 Promise reject 返回错误；catch 从 unknown 开始，使用 ApiError.is，不依赖跨 bundle 的 instanceof：

```ts
import { ApiError } from 'quasar-app-extension-nds-request-api';
try {
  await api.orders.order.getOrder('order-123');
} catch (error) {
  if (ApiError.is(error) && error.errorCode === 'API_ABORTED') return; // 只忽略普通取消
  // 容量/重定向策略也可能是 abort，不能全部吞掉。
  if (ApiError.is(error, 'business')) {
    showMessage(error.message); // 示例 UI 函数由宿主实现
  } else if (ApiError.is(error)) {
    console.warn(error.kind, error.errorCode); // AE 机器码
    // error.code 是业务/显式认证协议码；不要与 errorCode 混用。
    // 可用 error.response 的原始体只在内存消费，不默认整份写日志。
  }
}
```

有 HTTP 响应时保留 bodyState/status/headers/url；生成 operation.isError(error,status) 可在对应已声明且已解码的错误体上恢复类型关联，但不是完整 schema 验证。缺失/截断保持 unknown。取消用自己调用的 AbortSignal；销毁实例会取消它的工作，不保证服务端写操作回滚。

## SSE 和 WebSocket

以下是 A6 已确认的目标形状，当前候选未按此完成验收；消息没有可靠 schema/decoder 时是 unknown，不靠 HTTP schema 猜推送结构。

```ts
import { createSseClient } from 'quasar-app-extension-nds-request-api/sse';
import { createWsClient } from 'quasar-app-extension-nds-request-api/ws';
const events = createSseClient(instance, { origin: 'backend', path: '/events' });
for await (const event of events) {
  consumeUnknown(event.data); // 宿主校验或提供 decoder
}
events.close();
const socket = createWsClient(instance, {
  origin: 'backend', path: '/socket',
  ticket: { origin: 'backend', path: '/auth/ws-ticket', audience: 'notifications' }
});
const off = socket.onMessage(message => consumeUnknown(message));
await socket.connect();
await socket.send('hello'); // 仅表明客户端发送，不代表服务器 ack
// 由拥有这些资源的页面/模块释放：off(); socket.close();
```

创建句柄不自动开连接；SSE 显式 connect 或首次迭代连接，WS 显式 connect。生成 SSE operation 使用 api.source.group.operation.stream(...)；普通 HTTP 的 withResponse 不用于推送帧。监听器返回 unsubscribe，句柄和单次 signal 只管理自己的工作，整个实例只由所有者 destroy。标准 ticket/4401/4403 与握手错误保持既定协议。

当前alpha.8已具备`/ws`并完成独立JS/TS同包Node协议调用；templ浏览器WS和完整平台仍未验。alpha.6不包含此能力。先按[WS源码验证](../verification/rebuild-ws-20261108.md)核对候选；运行期origin同时配置HTTP的baseURL与可选wsBaseURL（均可为宿主代理地址），ticket.origin指定取票服务，普通OpenAPI不会自动生成WS通道/消息协议。以下是直接入口的完整形状；普通HTTP仍优先调用生成API。

```ts
import { createWsClient } from 'quasar-app-extension-nds-request-api/ws';
// instance由当前应用拥有；普通Quasar宿主可在客户端boot ready后通过getNdsRequest()取得。
const channel = createWsClient(instance, {
  origin: 'backend', path: '/notifications',
  ticket: { origin: 'backend', path: '/auth/ws-ticket', audience: 'notifications' },
  decoder(raw) {
    if (typeof raw !== 'string') throw new Error('Expected a text message');
    return raw; // 此函数的返回类型就是onMessage/messages中的类型。
  },
  limits: { maxMessages: 32, maxBufferedBytes: 65536, maxMessageBytes: 16384 },
  reconnect: { limit: 2, baseDelayMs: 1000, maxDelayMs: 5000 }
});
const offError = channel.onError(error => reportStructuredError(error.toJSON()));
const offMessage = channel.onMessage(text => consumeText(text));
try {
  await channel.connect();
  await channel.send('hello'); // 没有encoder时仅接收原生文本/二进制输入，不自动JSON.stringify对象。
} catch (error) {
  showConnectionFailure(error); // connect/send/迭代是控制出口；onError用于观察，避免重复弹窗。
}
// 页面/模块结束：offMessage(); offError(); channel.close();
```

WS缺省不做网络重连；显式reconnect也是有限的，每次重新取票、不重发历史send。messages()创建的迭代器在首次next激活，仍须显式connect；每个迭代器最多一个未完成next。onMessage是即时观察，async回调不会被SDK等待形成任务池；需要顺序异步处理时用for await。最后数据消费者退出将关闭该句柄，单独error监听不能维持连接。发送超限只拒绝本次Promise，不缓存待发、不关健康连接；接收慢消费者局部终止，其余继续，资源失败不走网络重连。

取票请求没有生成operation的认证元数据，因此只配置provider还不够：统一Bearer时在运行期auth中设置 `fallback: { type: 'http', scheme: 'bearer' }`，或在对应origin设置同一fallback。需要单次明确要求时可给 `ticket.auth: { requirement: { type: 'http', scheme: 'bearer' } }`，仍继承统一provider；匿名服务须显式关闭认证。未明确要求会在发网前得到 `AUTH_REQUIREMENT_UNRESOLVED`，不自动猜接口是否匿名。

服务端实施和精确票据响应见[WS服务端契约](request-api-ae-websocket-server-contract.md)。SDK错误/toJSON不携带ticket，但失败握手的浏览器原生控制台可能显示query ticket；不要把原生控制台明文持久化为应用日志，代理和服务端也须脱敏。

### WebSocket 服务端需要提供什么

浏览器 `WebSocket` 不能附加 Bearer header，所以服务端要提供一个普通 HTTP ticket endpoint。AE 先用正常认证请求它，拿到短期 ticket 后再升级 WebSocket：

以下以 Bearer 认证为例；实际认证方式沿用该 origin 的 HTTP security scheme：

```http
POST /auth/ws-ticket
Authorization: Bearer <宿主当前 access token>
Content-Type: application/json

{"audience":"chat-ws","resource":"room-123","connectionId":"<AE生成的关联ID>"}
```

认证和权限通过时返回 `200`：

```http
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: no-store

{"ticket":"<一次性短期票据>","expiresAt":"2026-10-25T12:00:30Z"}
```

服务端应在签发 ticket 前检查用户身份和 `audience` 权限；按频道/房间等资源授权时也要检查 `resource`。认证失败返回 HTTP `401`，无权访问返回 HTTP `403`。ticket 绑定用户与目标服务/资源、只能使用一次、有效期不超过 60 秒，并对日志关闭/脱敏 query ticket。WebSocket 握手 URL 可带 ticket 与 `connectionId`，**不能放 access token 或 refresh token**。

认证失败响应还要返回稳定机器码：`401` 使用 `AUTH_EXPIRED` 或 `AUTH_INVALID`，`403` 使用 `FORBIDDEN`。AE 只对明确的 `AUTH_EXPIRED` 调用宿主 refresh policy；未知或无机器码的 `401` 作为认证拒绝处理，不自动刷新。

AE 的提示和恢复行为取决于失败发生在哪个阶段：

| 服务端/网络结果 | AE 能确定什么 | AE 行为 |
| --- | --- | --- |
| ticket HTTP 返回 `401/AUTH_EXPIRED` | 可准确识别凭据过期 | 若宿主配置 refresh policy，最多刷新一次并重取 ticket 一次；否则提示认证过期 |
| ticket HTTP 返回 `401/AUTH_INVALID` 或未知错误码 | 可识别认证失败，不能断言为过期 | 提示认证拒绝，不自动刷新、不重试 |
| ticket HTTP 返回 `403/FORBIDDEN` | 可准确识别无访问权限 | 提示权限错误，不刷新、不重试 |
| 握手在 `open` 前失败 | 浏览器不提供握手的 HTTP 状态码，无法区分 401/403 与网络、TLS、代理错误 | 报告“WebSocket 连接失败”，不冒充认证错误，也不自动刷新；默认不重试 |
| `open` 后收到关闭码 `4401` | 服务端明确表示认证过期/撤销 | 若配置 refresh policy，最多刷新一次、重取 ticket 并重连一次；再次失败停止 |
| `open` 后收到关闭码 `4403` | 服务端明确表示无访问权限 | 报告权限错误，不刷新、不重连 |

服务端应在连接建立后认证失效时发送关闭码 `4401`，权限拒绝时发送 `4403`；握手没有成功时不能靠 WebSocket close code 传递错误。AE 支持有限的网络重试配置，每次尝试都重新取 ticket。`connectionId` 用于关联 ticket 请求与服务端握手日志，不能当成凭据。完整细则见[目标架构方案 §8.3](./request-api-ae-target-architecture-proposal.md)。

## 常见问题与检查清单

- **每次生成与宿主 fmt 来回改变引号/分号**：检查实际选择的工具/version 和正式目标路径规则；不要在 preview 路径套错 override，必要时明确 formatting.engine。
- **格式器缺失却希望先拉规范**：格式失败只阻止生成/代码预演，纯规范 check/pull/diff 仍应可用；不要通过静默换工具掩盖配置问题。
- **只升级工具，报告却有代码变化**：展开 CODE_REVIEW，不能当作纯格式直接忽略；生成来源在 manifest，采用历史在 baseline/meta，两者版本不同不自动表示基线损坏。
- **老浏览器报能力缺失**：按上节固定目标及具体协议检查，保留版本/缺失能力诊断；不要只修改 target 或随意补全局 polyfill 后声称已支持。
- **SSR 页面报默认实例不存在**：确认请求初始化只在客户端运行，服务器渲染期间没有调用 AE；首期不支持服务端预取，不能用进程共享默认实例兜底。
- **卸载一个子应用后其他应用断开**：检查是否销毁了借用的共享实例，或关闭了其他调用方仍使用的连接；按方式三重新明确所有权与自身工作清理。
- **提示请求实例未 ready**：确认 default 模式的 AE 客户端 boot 已完成初始化，或 manual 模式已 await initNdsRequest，再调用 `http` 或生成 API。
- **路径多出 `/api/api` 或请求 404**：核对原始 operation path、运行期 baseURL 及真实代理映射；不能由 servers 自动删前缀。
- **远端 `pull` 提示缺少环境变量**：设置 `headersEnv` 映射的环境变量后，在宿主根目录重试；不要将 token 放入配置文件。
- **生成 API 返回“unknown origin”**：source 的逻辑 origin 必须匹配所选实例 origins[].tag；没有 name/aliases 或默认实例兜底。
- **浏览器返回 401**：先检查服务端真实认证约定、provider 是否被该 origin 继承，以及请求头格式；OpenAPI 没写 `securitySchemes` 不能说明接口匿名。
- **修改了生成文件却被覆盖**：应修改 OpenAPI 或生成配置，再重新执行 `pull` + `apply`（只想按当前基线重生成时用 `generate`）。
- **POST 重试产生重复数据**：写请求默认不重试；只有后端支持幂等键或接口明确可重复时才配置重试。
- **分页只看到 `rows`**：AE 会保留分页对象；按生成响应类型读取 `rows`、`total` 等字段。

## 相关文档

- [AE API 详细说明](../../ae/README.md)：runtime、OpenAPI CLI、SSE/WS 和发布入口。
- [当前实施状态](../tasks/current.md)：已验证内容、候选包摘要和未完成项。
- [请求运行时契约](../knowledge/request-runtime.md)：认证、错误、生命周期的实现约定。
- [分发与发布手册](./distribution-and-release.md)：安装、验证和候选包边界。

## RL27：宿主怎样记录与提示错误

[alpha.9已执行的独立宿主样例](../verification/dev16-alpha9-rl27-20261117.md)分别验证了真实SSE/WS容量错误和构造JSON。生成API依然reject原错误，宿主用生成operation.isError(error,status)取得准确响应体；日志选择JSON.stringify(error)，不要假定直接打印原对象也会自动隐藏body/凭据。下面只给宿主处理函数，不替代已有boot或生成API入口。

```ts
import { ApiError } from 'quasar-app-extension-nds-request-api';

const resourceCodes = new Set([
  'API_QUEUE_FULL', 'API_QUEUE_TIMEOUT', 'API_SHARED_WORK_LIMIT', 'API_AUTH_CONTEXT_LIMIT',
  'API_STREAM_CONNECTION_LIMIT', 'API_STREAM_CONSUMER_LIMIT', 'API_STREAM_BUFFER_OVERFLOW',
  'API_STREAM_CONSUMER_STALLED', 'API_STREAM_MESSAGE_TOO_LARGE', 'API_WS_SEND_BUFFER_FULL'
]);
function hostDecision(error: unknown): 'check-outcome' | 'capacity' | 'ignore' | 'error' {
  if (!ApiError.is(error)) throw error;
  if (error.context.resource?.requestState === 'may-have-executed') return 'check-outcome';
  if (resourceCodes.has(error.errorCode)) return 'capacity';
  if (error.kind === 'abort' && error.errorCode === 'API_ABORTED') return 'ignore';
  return 'error';
}
// onError: logger.warn(JSON.stringify(error))，只观察和记录。
// 调用/迭代catch: check-outcome先核实结果；capacity/error提示，ignore不弹窗。
// 收到gapPossible先按检查点/快照同步；may-have-executed先核实业务结果。
```

10个机器码都已在样例分类器验证；真实触发的是SSE/WS溢出和HTTP接纳失败，不等于10类运行期均验收。该样例仅更新独立宿主DOM文字，templ双UI/第三方logger展开规则未在本轮验证。toJSON按字段输出安全诊断，不是任意字符串脱敏器；宿主自行塞进合法标签的敏感内容没有通用清洗保证。

## RL26：重试失败后先核实是否已经执行

[同alpha.9三轮实测](../verification/dev16-alpha9-rl26-20261117.md)中，生成GET首次已到达服务端并收到503，第二次尝试排队超时：终端错误是API_QUEUE_TIMEOUT，context.resource.requestState仍为may-have-executed。没有首发的排队超时也是同一码，但状态为not-sent；初始留存拒绝API_QUEUE_FULL同样为not-sent。前一节hostDecision已将check-outcome放在一般容量分支前面，不能只看“这次重试没有发送”。

- may-have-executed：先展示“请求可能已执行，请核实结果”，通过业务查询/幂等契约判断；不直接重新提交写操作。
- not-sent：本调用没有发送记录，可以让用户稍后重试；是否适合重试仍由业务决定，AE不会因此自动补发。
- 消费者溢出：按scope和gapPossible同步检查点/快照，不把HTTP发送状态套到每条推送消息上。

排队容量错误不附带伪造的HTTP429、业务code或首次503体；isError(error,503)只对真正HTTP503错误成立。样例中503已由OpenAPI声明，因此生成守卫可准确提示REJECTED响应模型，完整响应模式也不会把错误改成成功。POST即使配置retry2，三轮各只到达一次；服务端先记合成效果再回503，说明错误响应本身不能证明业务未执行。样例内存计数不等于真实服务事务/持久化；断网、多个重试的累计时钟、真实RuoYi写入与templ UI本轮未验。

## RL24/25：本地心跳压力和资源终止如何处理

[同alpha.9已执行样例](../verification/dev16-alpha9-rl24-25-20261117.md)中，4字节ping超过1字节发送预算，AE报告API_WS_SEND_BUFFER_FULL但保持open，没有启动等待pong超时或刷新认证。宿主按本地发送压力更新状态、记录JSON，调整发送速率/预算；不能因此调用登出、刷新或把提示写成服务端心跳超时。这是小预算验证，内核发送缓冲饱和仍未验。

正常网络断开仍按显式reconnect有限重连、每次新取ticket；资源导致的SSE/WS终止则closed，不能再次connect旧句柄。宿主先处理gapPossible、按快照/检查点同步，再显式创建新句柄；不要重放未知结果的历史send。样例在资源终止前已收到canary，不能把close理解为撤回已发送数据或业务ACK。

三轮原生close均无参数；服务端close事件的1005/4000与客户端传入参数分开看，不为本地资源失败传1009或认证码4401/4403。WS测试使用公开工厂和宿主显式心跳协议，生成SSE/HTTP仍具准确类型；7个共享HTTP负例不代表WS消息schema。混合二进制/字符串发送可选择包内WsData发送类型，刷新回调返回公开结果标记。templ UI/真实后端/跨平台及长期窗口本轮未验。

## RL22/23/34：发送被拒绝后宿主怎样继续

[同alpha.9实测](../verification/dev16-alpha9-rl22-23-34-20261117.md)：文本按UTF-8、二进制按视图byteLength、Blob按size计量。4096字节底层的32字节view按32字节发送；Uint16Array的元素数不能当字节数。超过单条限制时send()以API_STREAM_MESSAGE_TOO_LARGE拒绝；实际bufferedAmount加新消息超过发送预算时以API_WS_SEND_BUFFER_FULL拒绝，都在原生send前结束本次调用。

宿主在await socket.send(data)的catch中识别上述机器码，读取context.resource的limit/current/attempted和not-sent，按既有hostDecision显示本地发送提示；不要只订阅onError。三轮本次发送拒绝没有通知连接onError，主句柄仍open，同句柄回调/迭代器、同伴WS和生成SSE继续；不能把所有connection作用域错误都理解为句柄关闭。

恢复读取/排空后，150ms观察窗内没有SDK自动补发，只有宿主明确重试才发送原先7字节。SDK不替宿主离线排队；重试决定须结合业务幂等/ACK，not-sent只描述本次被拒绝消息，不代表此前成功send的消息已撤回或业务未执行。send成功也不是业务ACK。该样例测真实浏览器队列达到AE预算，不是OS内核容量、任意数据或长期/平台/templ UI验收。

## RL05–08：重试、取消与同key共享的用法边界

[同alpha.9实测](../verification/dev16-alpha9-rl05-08-20261118.md)中，maxQueueWaitMs按同一次调用累计，第二次排队不会重新得到完整15秒；timeoutMs覆盖认证、排队、退避和发送。退避期间释放在途槽位但继续占留存，宿主不要因正在退避而再包装一层自动重试。may-have-executed仍先核实业务结果。

生成调用可在选项传signal和dedupe:{key,mode:'join'}；仅对相同输入/认证/策略等一致调用共享底层请求。每个等待者仍占额度，取消其中一个不会撤销其他等待者的共享工作；不能用join绕过maxOutstanding。不要直接复制压测的sharedWork128到生产，本轮为隔离origin128而显式调大摘要工作预算，全默认1000并发仍未验。

取消/超时不等于任意外部Promise已物理停止。本轮迟到读体是门闩故障注入，门闩放开后一次拒绝、不发布成功数据；SDK内部Symbol计数仅用于测试，宿主不应读取或依赖这些私有字段。浏览器原生传输调度与SDK在途计数也分开，不能把SDK在途8当作服务端已经收到8次。真实后端、templ UI、自然网络迟到和完整平台仍未验。
