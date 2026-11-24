# request-api-ae architecture-proposal：新实现架构基线

alpha.11 资源矩阵按完整样例计为 43 项已达标、0 项未达标、1 项未验证。RL30 的 templ 双 UI 本机压力已达标，完整平台仍待验。 [RL01–RL44 逐项证据](../verification/dev16-alpha11-rl-matrix-20261124.md)。

alpha.11 的 templ 双 UI 在本机 Chrome 各通过 RL30 联合压力样例，32 MiB 实例接收上限、共享存储计量和带 16 B 缓冲卸载归零均已实测。 [RL30 实测](../verification/dev16-alpha11-templ-rl30-20261124.md)。

alpha.11 在本机 Chrome 通过 RL44。13 次 401 各自保留原响应体，宿主释放引用后，失败记录仍存活，89 个跟踪 ID 全部消失。 [RL44 堆快照与 RL26 对照](../verification/dev16-alpha11-rl44-20261124.md)。

资源校准依据逐项固定样例，DEV-16/17 的完整验收仍在进行。 [同包资源验收矩阵](../verification/dev16-alpha10-rl-matrix-20261123.md)。

alpha.10 三种生产入口共 360 次导航、732 次请求。静态和 source 达标，实验 lazy 的绝对节省量差 197 B，full 首载超 2960 B，继续延期。 [生产入口冷暖复验](../verification/dev16-alpha10-entry-20261122.md)。

2026-11-22 同 alpha.10 完成两组 180 秒暖场、720 秒观察。按原 600/720 秒窗口，开启 Network组双窗口达标，从未开启 Network组双窗口达标。原生 Network 记录分别为 21812 → 56483 → 102183 与 0 → 0 → 0。完整平台及自然 GC/RSS 未验证。 [长时对照报告](../verification/dev16-alpha10-long-comparison-20261122.md)。

2026-11-22：[alpha.10资源与清理后堆](../verification/dev16-alpha10-resources-20261122.md)：同alpha.10两组各三轮512/8/64及32MiB/默认30秒通过，316HTTP/12WS、各7类型负例与8堆快照留证；所跟踪对象清理而有限窗堆仍增，长时平台期未验证。

2026-11-19：[alpha.10共享刷新与物理流所有权](../verification/dev17-alpha10-ownership-20261119.md)：同alpha.10三个新安装/生成应用及四bundle严格类型/生产通过；Chrome11HTTP/1WS，三种single-flight卸载、共享物理SSE/WS与六次无效绑定隔离通过。原证据保留，完整资源/平台未验。

2026-11-19：[alpha.10 SSR与独立应用](../verification/dev17-alpha10-platform-20261118.md)：同alpha.10四处独立安装/生成/严格类型与构建通过；SSR双模式12HTTP/2WS、独立三应用9HTTP/四实例隔离通过。原证据保留，共享刷新/物理流及完整资源/平台未验。

2026-11-18：[alpha.10宿主接续](../verification/dev16-alpha10-hosts-20261118.md)：同alpha.10 templ双UI类型/生产/各8项及各4HTTP、6生成器通过，6基线/9API不变；独立JS/TS生命周期16GET/各21文件保护，templ依赖迟到响应10快照/7类型负例通过；完整平台/资源未验。

2026-11-18：[alpha.10控制额度修复](../verification/dev16-alpha10-control-20261118.md)：alpha.10修复满额ticket重复占额，WS31/完整659通过；同新tarball JS/TS安装/boot和RL09/10各三轮通过（867HTTP/39WS，另4boot HTTP）。同Chrome旧alpha.9仍三轮未达标；完整平台/templ等待验。

2026-11-18：[alpha.9 RL09/10满载与移交](../verification/dev16-alpha9-rl09-10-20261118.md)：同alpha.9两组各三轮，864HTTP/33WS/14类型负例；128业务单刷新与RL10固定移交通过，8个ticket满额结算重复记账三轮未达标。原失败保留，SDK/归档/templ不改，完整平台未验。

2026-11-18：[alpha.9 RL05–08队列与取消](../verification/dev16-alpha9-rl05-08-20261118.md)：同alpha.9 RL05–08两组各三轮：15秒累计队列不重置、1.7秒总期限、退避留存、9个迟到读体竞态及3000join通过；46HTTP/14类型负例。私有只读计数/读体注入/sharedWork128隔离边界明确，完整资源/平台未验。

2026-11-17：[alpha.9 RL22/23/34发送边界](../verification/dev16-alpha9-rl22-23-34-20261117.md)：同alpha.9 RL22/23/34三轮6种发送计量与真实bufferedAmount精确边界通过；18超大/75缓冲拒绝、3显式重试，健康消费者/生成SSE继续。15HTTP/9握手、7类型负例；完整资源/平台未验。

2026-11-17：[alpha.9 RL24/25心跳与终止](../verification/dev16-alpha9-rl24-25-20261117.md)：同alpha.9 RL24/25三轮心跳容量拒绝不伪报超时/刷新，正常网络重连对照通过；SSE/WS资源终止200ms无重连，9次原生close均无参。18HTTP/12握手与7类型负例，首轮类型失败保留；完整资源/平台未验。

2026-11-17：[alpha.9 RL26已发重试](../verification/dev16-alpha9-rl26-20261117.md)：同alpha.9 RL26三轮已发503后重试排队超时保留may-have-executed，未发接纳/排队为not-sent；POST不自动重放、SSE作用域与真实503模型通过。16HTTP/7+3类型负例，完整资源/平台不升级；下一项RL24/25。

2026-11-17：[alpha.9 RL27错误与提示](../verification/dev16-alpha9-rl27-20261117.md)：同alpha.9 RL27真实SSE/WS容量错误同对象、HTTP接纳/取消/422与JSON白名单通过；8类构造样本/10码宿主分支分列，4提示/1普通取消。保留Chrome目录复用启动失败，完整资源/平台未验；下一项RL26。

2026-11-17：[alpha.9 RL11预检](../verification/dev16-alpha9-rl11-20261117.md)：同alpha.9 RL11固定矩阵364反例均在凭据/I/O前拒绝；最小/相等限额、retry0及真实生成HTTP正向对照通过。完整资源/平台状态不升级，下一项RL27。

2026-11-17：[alpha.9 WS next/async监听](../verification/dev16-alpha9-ws-next-20261117.md)：同alpha.9 WS补RL19/RL21：100额外next拒绝、原等待者/登记复用/关闭正常；订阅前3帧未解码无隐式历史，2个宿主async回调未完成时仍可继续交付和关闭。2ticket/2WS通过；保留首轮匿名配置拒绝，完整RL/平台及堆保证仍未验。

2026-11-17：[alpha.9 SSE并发next](../verification/dev16-alpha9-rl19-20261117.md)：同alpha.9真实生成SSE补RL19：1个待决next加100额外调用均明确拒绝，原等待者只结算一次；小限额登记满额/归还复用、重复return及关闭后登记通过。1HTTP/2次发送、未捕获异常0；SSE固定样例不外推WS/任意竞态，完整E/AC未完成。

2026-11-17：[alpha.9 SSE显式checkpoint恢复](../verification/dev16-alpha9-rl29-20261117.md)：同alpha.9真实生成SSE补RL29：已交付ID100不推进宿主checkpoint90；资源终止后句柄closed，120ms无自动请求，宿主显式resumeFrom90，服务端收到Last-Event-ID90并回放91/100。2HTTP/4发送通过；内存样例不保证持久化或零丢失，完整E/AC未完成。

2026-11-17：[alpha.9 SSE慢消费者隔离](../verification/dev16-alpha9-rl35-20261117.md)：同alpha.9真实生成SSE补RL35：慢消费者局部溢出一次，健康及同伴句柄继续，消费者/连接额度可复用；3HTTP/8事件、峰值2连接和最终归零通过。小容量固定样例不等于默认生产profile；保留并发到达顺序汇总失败，完整E/AC未完成。

2026-11-17：[alpha.9 RL台账/双source](../verification/dev16-alpha9-rl-ledger-20261117.md)：按RL01–RL44登记同包证据/精确剩余边界；新补RL04双source共origin共享128留存（各100调用，拒72/取消128/复用2，3HTTP），另对安装包解析器/消费者执行8项Node组件测试。组件与浏览器证据分开，完整RL/E/AC不升级完成。

2026-11-17：[alpha.9四入口HTTP/留存](../verification/dev16-alpha9-parity-20261117.md)：同alpha.9四生成HTTP入口各12项行为及160突发接纳/取消/复用通过；69HTTP/2WS、无未捕获异常，7个共享类型负例通过。动态模块已静态引用，不算冷lazy；共享流缩小限额单列，完整跨协议组合/平台仍未验。

2026-11-17：[alpha.9本机矩阵/HTTP默认](../verification/dev16-alpha9-local-matrix-20261117.md)：补同alpha.9 HTTP默认8/128/15000ms三轮：24超额拒绝、360排队超时、24在途取消，27HTTP2请求/额度复用及7类型负例通过；汇总八份同包记录，仅做候选身份核对，不冒充重跑。lazy未达、Network原生增长及平台/完整profile缺项分列。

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

- 文档版本：**v3.90**；日期：2026-11-24。这里的版本是文档修订号，不是 npm 包版本。
- 用途：指导全新分支的实现、分阶段交付和 AE/templ 本地联调。先读本文，再按领域进入精确契约。
- 核对结论：Q1–Q13、C1–C39、U14/U15 已确认；原 A/U14/U15 已成文；红队第一项已采纳为 **C36（生成物完整性强制阻断、宿主调用影响仅报告）**。R3-2 已采纳为 C37（有界留存/缓冲与明确失败），数值待 E24 校准；本轮三项收敛已采纳为 C38（计量、终止与共享工作生命周期），R3-3 已采纳为 C39（浏览器阻断与文档受控读取），见 §7.7/§14.4；当前已登记 Q/A/U/R3 待决策为 0，不以此冒充实现或验收完成。工具版本、生成物物理装配和 lazy 首期排期等按已授权实验确定，见 §14.3。
- 状态：**设计基线已整理，HTTP/CLI/生成器、DEV-11装配及DEV-12的SSE/WS已有本机部分实现证据（alpha.7生命周期历史证据及alpha.8同包安装/Chrome迟到响应/templ双UI已补）；完整SDK、E/AC、完整平台与templ后续协议矩阵未验收**。[alpha.6安装记录](../verification/rebuild-install-20261107.md)及[templ本机接入](../verification/rebuild-templ-20261107.md)、[真实RuoYi补验](../verification/rebuild-ruoyi-live-20261107.md)区分已验证与后续任务；旧候选、文档或声明检查不替代产品证据。
- 维护：本文为唯一架构入口；精确签名/配置/算法由下表领域契约维护，不在主稿重复完整规则。v2.28 全文已[归档](../archive/request-api-ae-target-architecture-proposal-v2.28.md)，历史修订保留在 §15。

DEV-14当前范围见[嵌套投影与协议验证](../verification/rebuild-nested-projection-20261108.md)：共享嵌套联合/可选/null中间节点已保持字段关联，128候选分支实际生成编译通过，超预算提前失败。range/default、HEAD/空响应、SSE、自定义JSON和无元数据http已有局部交叉证据；[alpha.7同包JS/TS准备及Node协议](../verification/rebuild-alpha7-install-20261108.md)已补；[同包Chrome生命周期/卸载与templ双UI](../verification/rebuild-alpha7-browser-templ-20261109.md)已补；完整E21、协议/资源与平台仍待验。

此前DEV-13的[源码验证](../verification/rebuild-helpers-20261108.md)保留批量/去重/幂等局部证据。既定主路径及A6签名保持；完整新候选/templ及平台验收继续待补。

此前[持续压力/Network owner对照](../verification/dev16-long-20261109.md)补同alpha.7原产物三组各至少10分钟，开启组本窗未稳定、同页关闭组本窗JS/backing达标、从未开启组本窗未稳定；实际owner关闭后调试记录归零，异会话disable无效。原生记录、JS平台和整个进程RSS分开；整夜/完整平台继续未验，不改SDK/default profile或暂缓lazy决定。

## 0. 阅读地图与实施约束

DEV-16已完成[完整313接口生产/冷暖实验](../verification/dev16-full-20261109.md)：source方案满足本轮预算；lazy独立loader修正后仍未达到绝对收益与首次加载预算，首期暂缓正式lazy，保留默认静态/source。完整入口行为及资源校准仍待验，E10/DEV-16不标完成。

接续[同alpha.7四入口/容量](../verification/dev16-runtime-20261109.md)已补实际Chrome原体/完整响应、认证、错误、取消及工厂隔离；HTTP默认128留存/取消复用和SSE/WS缩小容量通过。完整P0/共享工作/长期堆和平台仍待验，不改SDK默认值。

后续[实例512/共享8/上下文64](../verification/dev16-total-20261109.md)已补真实同包默认值/生命周期证据；62次采样堆结束仍正增837788字节，原因未确认。完整流P0、跨协议、重复堆/平台继续待验，不将局部默认值验证等同完整生产校准。

### 0.1 文档角色

| 文档 | 唯一维护的内容 | 当前版本 |
| --- | --- | --- |
| 本文 | 产品定位、整体架构、协作边界、模块依赖和实施/验收路线 | v3.90 |
| [公共 API 面契约](./request-api-ae-api-surface-contract.md) | 公开函数/类型、认证、恢复、实例、平台、生成门面、CLI 入口及 AC | v2.82 |
| [配置参考](./request-api-ae-config-schema-v1.md) | 根 JSON 字段/默认/校验、可选投影精确语法与建议来源 | v0.29 |
| [spec 管线](./request-api-ae-spec-pipeline.md) | 输入处理、视图、变化规则/报告、命名接入、批次/事务/恢复 | v0.39 |
| [自定义定义契约](./request-api-ae-custom-definition-contract.md) | ndsApi:1 JSON 的精确 schema、子集/转换/诊断与样本 | v1.0 |
| [运行期资源限制契约](./request-api-ae-resource-limits-contract.md) | 留存计量/分层终止、共享工作与上下文记录、候选 profile 与证据边界 | v1.66 |
| [WS服务端实施契约](request-api-ae-websocket-server-contract.md) | ticket签发/消费、握手/关闭码、代理和日志实施细节；既定协议的落地说明 | v1.2 |
| [重定向契约](./request-api-ae-redirect-policy-contract.md) | 浏览器阻断、Node 逐跳授权/凭据/引用、诊断和服务端边界 | v1.0 |
| [决策与验收台账](./request-api-ae-open-decisions.md) | Q/C 决策追溯，A/U 状态，E 本地实验及实际完成证据 | v0.94 |
| [宿主使用指南](./host-usage-guide.md) | 新手接入步骤和目标调用示例，不另定义 SDK 签名 | v1.97 |

机器附件与所属领域放在同目录：八份 public .d.ts 和类型正反例属于公共契约；report、custom definition、response 的 schema/样本及命名/CLI 固定场景属于各契约。它们不是已发布包导出或已运行新生成器的证明。

### 0.2 阅读路径

- 接入者：§1–§5 → 宿主指南 → 对应认证/流协议。
- 实现者：§2–§12 → 精确契约 → §13 实施路线 → E/AC 固定样本。
- 评审者：§14 核对结论与决策覆盖 → 域契约 → 新实现证据。
- 旧候选复验：根 README/ae README 的旧候选说明及带日期 verification，不将其 API 搬进新架构。

### 0.3 首期范围

必须交付：浏览器 HTTP、规范到准确类型 API、七命令、source/origin、实例工厂、认证接入、可选响应策略/投影、SSE/WS、限并发/取消/显式去重/幂等接入、自动客户端 boot、受管输出/恢复和 templ 验证。Swagger2/OAS3.0/3.1 与已定自定义输入范围必须有样本；“支持格式”不等于任意方言结构无条件可生成，声明但无法处理的结构须定位失败，不能静默丢失或 any。

不交付：zy-api 迁移/codemod/旧 API 兼容；Pont 后端；规范治理 CI；watch/周期监控/自动采用；服务端 SSR 请求；特定微前端框架完整适配；通用 OAuth 登录平台；跨接口事务或事件 exactly-once。lazy 首期是否交付只由 E10 决定，静态与 source 独立入口必需。

### 0.4 唯一语义来源和修订规则

产品边界按用户已确认决定；公共 API 及 CLI 行为见公共契约 §0/§15，配置字段见配置参考，输入/报告/提交算法见管线，自定义输入见独立契约，状态见台账。发生冲突先追确认依据；能按既定决定修正的残留直接清理，改变公开行为/范围的真实新取舍须单列，不由旧代码或较新版本号决定。

AR-03 职责评估：C39 再次涉及主稿、认证/错误、配置/管线和宿主三处以上联动，共同不变量是“不因重定向扩大目的地或凭据授权”。算法集中新增领域契约，配置只维护语法、公共面只维护 ABI，指南只给操作与提示；独立原生探针保留为证据而非产品实现，避免多份安全算法。原有 U15-1/U15-2/U15-3 已三次跨主稿、契约、指南和台账联动，共同不变量为“单一规则来源、宿主操作与实现状态分开”。C38 再次联动计量、终止和认证协调，算法留在资源契约，公共认证只定义宿主协作，验证目录持久化可复现实验而不引入产品依赖。本轮把主稿改为架构/实施地图，精确语法和协议不再多处复制；保留面向使用者、实现者和验收的必要视角。各活跃文档记录自己的版本/日期，归档只用于追溯。 C36 再次涉及管线、契约及指南的类型检查表述：共同不变量是“工具产物合法性与宿主调用兼容性分离”，算法集中管线 §2.15，其他文档仅保留公开边界、使用步骤和验收引用，不再复制归因算法。

### 0.5 完成状态

| 层次 | 本次结论 | 完成依据 |
| --- | --- | --- |
| 产品决策 | 原 Q/U 与 C36–C39 已定；当前已登记待决策为 0 | 台账与 §14 分开追踪已定和待评估 |
| 架构资料 | 本文和域契约可指导实施 | 文档、声明/schema、固定样本的一致性检查 |
| 工程探针 | 协议/模型已有部分独立证据，真实产品仍待实验 | E1–E26 真实版本/命令/结果，不降低既定要求 |
| 产品交付 | 未通过新实现验收 | 实际 CLI/Orval/runtime/新 tarball/templ/平台证据 |

2026-11-06 实施进展：[方向性规则与变化报告](../verification/rebuild-direction-report-20261106.md)已在真实新CLI/Orval/类型/HTTP闭环验证受控范围。报告1不变，规则1.1.0带源码摘要；完整F01–F38/client、E17、Windows/离线分发和新包/templ未验收，DEV-07保持开发中。

2026-11-07 当前进展：[完整客户端分面比较](../verification/rebuild-client-types-20261107.md)在已知HTTP模板ABI范围本机验证，真实正式G与拟提交字节同环境比较，覆盖签名/参数/各类返回/错误/公开类型及消费者。完整E17、D–F、新候选/templ/Windows仍未验收；前一日的client partial记录保留历史语境。

2026-11-07 E17接续：[本地验收样例](../verification/rebuild-e17-local-20261107.md)将F01–F38映射到真实证据；缺环境和未实现分列，E17/DEV-07继续开发中，不将源码结果扩大为新包/跨平台验收。

2026-11-07 DEV-10接续：[HTTP恢复与安全重放证据](../verification/rebuild-recovery-20261107.md)覆盖single-flight、会话/版本、取消/超时与实际工作记账、失败记录和显式写权限；真实生成/严格宿主/两origin留证。HTTP源码已实现待验收；跨流、安装/新包与templ/平台仍待完成。

2026-11-07 DEV-09接续：[认证接入证据](../verification/rebuild-auth-20261107.md)覆盖要求/材料分链、scheme/adapter、真实生成调用和原始scheme来源。31项专项及386项回归通过；恢复/安装/流/templ与平台仍未验收，不改既定架构或新增自动行为。

### 0.6 术语

source 是接口定义来源和生成命名空间；origin 是运行时逻辑服务标签，baseURL 才是当前部署地址。配置 schema 是根 JSON 的结构约束；响应 schema 描述服务端数据；canonical 是保留原始契约的规范化表示。candidate 尚未采用，baseline 已采用；N 是采用命名锁，G 是当前实际生成名字，D 是推导建议。它们不得互相冒充。

## 1. 定位：让宿主少写接口接入代码

AE 的主价值是让宿主声明来源后直接调用有类型的接口函数，省去重复维护 method/path、参数位置、响应 DTO、生成命令和通用请求接线。nds-api 是唯一宿主开发工具；Orval 是内部类型/函数生成支撑；Ky 是浏览器 HTTP 底层。SDK 运行时统一执行认证、地址拼接、队列、取消、错误和受控重放。

默认宿主只维护两份配置：根 nds-api.config.json 声明 source/逻辑 origin/生成策略，src/nds-request.config.ts/js 提供运行时地址及凭据来源。安装/boot 与生成命令把它们装配到同一条链。普通业务 import 生成 api，无需手写 Orval 配置、逐 operation 绑定或自行 createNdsAPI。

已有 OpenAPI/Swagger 直接登记 source；没有定义可用 AE http，也可自愿补简洁 JSON。fetch/axios 或独立 Orval 是宿主自主旁路，未接入 AE 的部分不自动获得 AE 运行时/变化治理保障。AE 不把自己定位成比所有通用 HTTP 库更完整的替代品。

## 2. 整体架构和责任

```mermaid
flowchart LR
    H[宿主根 JSON] --> CLI[nds-api 七命令]
    S[本地或远端规范] --> IN[校验与输入适配]
    CLI --> IN
    IN --> IR[完整契约和来源映射]
    IR --> GOV[候选 基线 报告 命名]
    GOV --> GEN[Orval 与 AE 类型绑定模板]
    GEN --> OUT[src/api 受管代码及 manifest]
    CFG[宿主运行期模块] --> BOOT[AE 客户端 boot]
    BOOT --> RT[NdsAPI 实例]
    OUT --> CALL[默认 api 或显式实例工厂]
    CALL --> RT
    RT --> AUTH[provider 与 scheme 注入]
    AUTH --> HTTP[Ky HTTP]
    AUTH --> STREAM[SSE fetch 与原生 WS]
    HTTP --> SERVER[宿主配置的服务或代理]
    STREAM --> SERVER
```

| 主体 | 必须负责 | 不能代替谁 |
| --- | --- | --- |
| 宿主 | 来源/逻辑绑定、部署地址/代理、凭据/刷新、业务策略和 UI 状态 | 不逐接口手写生成绑定或为生成调用补 DTO |
| AE CLI | 拉取/检查/比较/建议/显式采用、类型化生成、所有权/事务 | 不执行运行期 provider，不决定业务认证意图或自动采用 |
| AE runtime | 所选实例上的认证/请求/错误/队列/流/销毁 | 不猜业务码、服务端副作用、ACK 或幂等完成 |
| Orval / Ky | 分别提供生成支撑 / HTTP 基础传输 | 不决定 AE 的 source、实例、采用和业务策略 |
| 服务端/代理 | 准确规范、真实认证/CORS、ticket、事件恢复、幂等结果 | SDK 不能靠客户端状态替代这些保证 |

## 3. 开发期配置、输入与规范视图

### 3.1 单一声明入口与地址分离

根 JSON version=1，sources[] 必填；每项 id/spec/origin/output 必填，output 按约定显式填写 `src/api/<sourceId>/`；不以固定目录约定代替必填字段。来源可 file/url、format=auto/openapi/nds-api；grouping/include/operationAliases/operationPolicy/response.unwrap 可选，formatting 根级可选。精确字段/默认/拒绝条件只见[配置参考](./request-api-ae-config-schema-v1.md)，CLI 不写回手工配置。

一个 source 绑定一个逻辑 origin，多 source 可以共用 origin；需要不同运行时路由时由宿主按范围明确拆 source，不按 servers 数量自动拆。规范下载地址、OpenAPI servers、实际 baseURL 三者独立。多 servers 只提供分层事实和条件提示，保留变量/来源/不确定性，不探测、重写路径或推导执行地址。直连检查挂载前缀，代理核对真实转发映射。

operationPolicy 按稳定 METHOD/path 定位，仅 auth/responseType/reason；不匹配报错，覆盖须可追溯。它弥补真实声明缺口，不放凭据、重试或业务函数。没有 security 不等于匿名，没有响应 content 不等于可以凭路径证明文件类型。

### 3.2 输入适配与完整契约

```mermaid
flowchart TD
    S2[Swagger 2.0] --> C2[保语义转换到 OAS3.0]
    OA[OAS3.0或3.1] --> V[按版本校验和受限引用解析]
    JD[ndsApi 自定义 JSON v1] --> CJ[严格结构和语义检查 转 OAS3.1]
    C2 --> V
    CJ --> V
    V --> FULL[完整 canonical 契约及原文位置]
    FULL --> COMP[兼容性比较视图]
    FULL --> MEDIA[媒体与解析适配视图]
    MEDIA --> PROJ[可选投影 类型关联 计划]
    FULL --> ORIGINAL[原始模型生成]
    PROJ --> TYPES[准确调用类型]
    ORIGINAL --> TYPES
```

完整契约保留 response/status/media/security/server/描述及必要扩展；比较视图独立去噪，不全树删 x-* 或排序有语义数组。策略/媒体/投影只派生消费视图，不覆盖后丢原始模型。来源映射回指原始 Swagger/外部 ref/自定义 JSON，失败能定位 source/operation/Pointer。

自定义定义只作已定 JSON 子集输入适配，不是第二个运行时或 codegen。定义文件和 root 配置都由宿主维护；CLI 不扫描执行宿主 TS。必要引用无法解析、转换不保语义、已声明结构不支持或预算超限须诊断失败，不能降级 any 或发布部分合法候选。细则见[管线 §1](./request-api-ae-spec-pipeline.md)及[自定义契约](./request-api-ae-custom-definition-contract.md)。

## 4. 生成 API：唯一命名、完整类型和实例绑定

默认调用恒为 `api.<source>.<group>.<operation>`。稳定身份为 sourceId+METHOD/path；operationId 用作推导/展示，锁定后上游编号变化不自动改导出。分组按已定 tag/path/single；多 tag 仅首个参与分组，其他进入元信息，名称合法性和全局冲突检查不能静默覆盖接口。

每个 source 的 Orval client/model 由内部工具生成；AE 维护 bind/mutator/门面/类型关联与选项重载。source→origin 常量和 operation 身份编译进模块，不做 URL 反查或另建 registry.ts。$meta 只提供已定定位说明，不含凭据、运行实例或路由注册信息。

2026-11-06 用户确认规范化R3的内部ID与公开短名分离：缺省内部ID按完整路径派生并校验唯一，公开API继续按分组、alias和命名锁；精确规则见[公共§3.3.1](./request-api-ae-api-surface-contract.md)，[本机证据](../verification/rebuild-operation-ids-20261106.md)不计整轮交付完成。

### 4.1 默认入口与高级工厂

- src/api/index.ts 导出默认静态 api/$sources；导入无初始化/网络副作用，调用时使用已 ready 默认实例。
- source/index.ts 提供该 source 独立入口与 createSourceApi(instance)；不反向导入全部 source。
- factory.ts 正式提供 createGeneratedApi(instance)，完整复用生成 API，不为多实例复制 DTO 或退回手写 URL。
- 显式工厂绑定健康实例后不回退默认实例；实例销毁后旧门面永久失效。
- lazy 预留显式 loadSource，模块缓存与实例绑定缓存分离；只有 E10 实测决定首期实现后才输出真实入口，不生成假 loader、不引入 Proxy。

### 4.2 命名和生成边界

G 按显式 alias→N→首次推导形成；D 是建议。只有 apply 将最终名字写入 N。generate/preview 可按当前显式 alias 生成 G，但不锁定；采用前删除 alias 回 N，采用后删除仍沿已采用新 N。apply 的 --accept-renames/--accept-moves 只接受非 alias 的对应建议，不能覆盖显式 alias；默认不生成旧名兼容入口。

纯命名声明也可形成候选；采用历史 N 的变化与当前实际代码 G 的变化分开报告。manifest 记录实际 G，不当作下次命名兜底。完整规则唯一见[公共契约 §5](./request-api-ae-api-surface-contract.md)、[管线 §2.13](./request-api-ae-spec-pipeline.md)及 NM01–NM24。

## 5. 宿主运行期与 HTTP 链路

普通 Quasar 宿主的 install/invoke 仅创建缺失运行期模板，保留已有文件；AE 自动登记 server:false 客户端 boot，resolve configure 并 await initNdsRequest。高级 manual 场景自行初始化或接收已绑定门面。准备失败/取消不能迟到发布；HMR 只销毁自己创建的实例，不替换他人的默认实例。

### 5.1 origin 与请求地址

默认一个 NdsAPI 配多个 origin；每个 origin 提供当前环境 baseURL，可为宿主代理前缀。执行路径为去尾斜杠的 baseURL 加原始 operation.path，不用 new URL 的相对解析替换挂载前缀；不按重复段猜测删除。跨域/CORS、Cookie 暴露与代理转发由服务端/宿主部署配置落实，AE 不自动搭建代理。

生成调用传业务参数和 RequestOptions，不允许另填 origin/method/path/body/responseType 来覆盖已生成契约。自由 http.request(path,{origin,...}) 使用同一运行时，默认 GET；json/body 互斥，快捷方法固定 method，无规范默认 unknown。自由请求不自动套 source policy/unwrap，显式类型不等于运行时验证。

### 5.2 同一执行器

调用固定实例/operation→检查状态与路由→认证要求/材料→受控队列→Ky HTTP→一次解码/保留 body→核心失败检查/可选宿主业务分类→可选投影→数据或完整结果。取消贯穿排队/在途/等待，原始 Ky 错误在出口统一归一；网络策略不改变生成类型。

### 5.3 实例和平台

createNdsAPI 异步返回 ready 的独立实例，createGeneratedApi 同步绑定；默认 init/get/destroy 与独立实例职责分开。实例独立持有队列、凭据恢复协调、连接/订阅/计时器，destroy 同步拒绝新工作并幂等清理；不清共享 store，也不撤回已发服务端写操作。

首期现代桌面目标为 Chrome/Edge 119+、Firefox 124+、Safari 17.4+，最低版本及验收时稳定版真实验证。SSR 宿主只客户端接入；同页多应用通过已绑定 API 或显式工厂协作，借用者只释放自身工作，所有者销毁实例。Node CLI 能运行不代表服务端 SSR 请求受支持。细则见[公共契约 §0.11/§0.12/§15](./request-api-ae-api-surface-contract.md)。

## 6. 认证：要求、凭据与注入分开

### 6.1 两条优先级链

认证要求：单次明确要求→operationPolicy→operation.security→root security→origin fallback→实例显式 fallback；无法确定不猜匿名。凭据来源：单次 provider→operationPolicy 命名 provider→origin 专用 provider→允许继承的全局 provider。匿名关闭 AE 注入/恢复，不承诺浏览器不会发送 Cookie。

provider.resolve 提供类型化凭据及一致上下文快照；scheme adapter 根据规范位置输出 header/query/credentials。同对象 AND 全满足、列表 OR 在发送前选完整可满足分支，失败响应后不轮换分支猜认证。凭据名称相同不意味着可跨 source/服务泄露，继承须授权到 origin。

### 6.2 首期范围

内置 Bearer、header API key、受 origin 显式允许的 query API key、明确字符集 Basic、浏览器管理的 Cookie；OAuth2/OIDC 使用宿主已有适用 access token 及明确 scopes，不代办登录/discovery/PKCE。任意签名等通过受限 adapter，不能改 origin/path/body/实例或隐藏刷新。mutualTLS 只识别/诊断环境条件，不承诺 JS 配证书。

缺 provider/凭据/scope、无法满足完整分支或不支持 scheme 在 I/O 前安全失败；手工认证 header 覆盖不再借旧 provider 上下文刷新。精确类型/矩阵/冲突规则唯一见[公共契约 §15.5/§15.6](./request-api-ae-api-surface-contract.md)。

### 6.3 受控刷新（默认关闭）

宿主负责实际 refresh、凭据发布与会话版本核对；AE 按实例/认证上下文/epoch/credentialVersion single-flight，旧 401 不重复刷新，取消单个等待者不误伤共享刷新，退出/超时后迟到结果失效。只有明确映射的可恢复认证失败才触发；未知 401/403 不自动刷新。

每调用最多一次认证重放；写请求默认不重放，显式依据还须满足服务端幂等/未执行事实及输入可重建。网络重试不得与认证重放叠乘。跨标签页/独立实例协调由宿主 auth 模块负责，内存 Promise 不提供跨页面保证。完整算法见[公共契约 §0.8](./request-api-ae-api-surface-contract.md)，E8 待新链验证。

## 7. 返回体、HTTP 元信息与异常

### 7.1 默认完整响应和准确提示

不配 response/unwrap，依据规范自动生成完整响应体的类型；code/msg/data/rows/total 都是服务端业务字段，HTTP status/headers/url 是通信元信息。必填/可选/null、嵌套/数组、枚举/ref/组合、多个成功 status/media 和已声明错误模型必须贯穿真实调用签名，不能以 JSDoc/手填泛型/断言替代。

```ts
// 目标示例：规范声明 { code: number; msg: string; data: User }
const body = await api.orders.order.getUser(1);
body.data.name; // 自动提示，无须解包配置
const full = await api.orders.order.getUser(1, { withResponse: true });
full.status;
full.body.code;
full.body.data.name;
```

默认/false 返回 TData；true 返回 HttpResult<TBody,TData,TStatus>，含 body/data/status/headers/url；动态 boolean 返回联合。未解包 TData=TBody，完整模式的顶层 data 也是完整体；body 是解码值，不是原生 Response 或原始字节流。同次只请求/解码一次，多状态保持 status/body/data 关联，headers 只反映浏览器可读取的值。

### 7.1.1 宿主可选业务分类

默认不猜成功码，HTTP200+业务失败字段仍完整返回。宿主可注入 ResponsePolicy 或 createBusinessResponsePolicy，在实例/source/operation/单次按已定替换/关闭链选择；分类决定 resolve/reject，不改变 body、TData 或生成指纹，不吞核心失败。流消息不套此策略。细则见[公共契约 §0.13](./request-api-ae-api-surface-contract.md)。

### 7.2 可选高级投影

只有主动改变默认返回形状才配置 unwrap；生成期按精确规则编译 TData 类型关联和运行时计划，原始 TBody 始终保留。默认/未命中是合法 identity，不要求配置；optional/null/map/组合及不支持路径均有准确类型或定位错误。运行时不带全规范/glob 去猜 data 字段，不对整个 DTO 宣称自动验证。字段语法见[配置 §3.9](./request-api-ae-config-schema-v1.md)，算法见[管线 §1.3.1](./request-api-ae-spec-pipeline.md)。

### 7.3 统一错误

八类保持 config/auth/http/business/network/timeout/abort/parse；C37 用 abort 细化 AE 资源策略拒绝/终止、timeout 表达排队超时，以 errorCode 区别普通取消，具体见资源契约 §6。公开 ApiError.is/from 幂等归一，保留 cause 内存但不外泄 Ky 类。errorCode 是 AE 机器码，code 保留业务/明确认证协议码；error.response 保留可用原始体及状态/头/URL，catch 从 unknown 开始。生成 operation.isError 按稳定身份/status/可解码体收窄，不声称完整 schema 校验。

### 7.4 原始内容和日志

宿主内存中的 body 不被日志截断策略破坏。toJSON/日志/报告走脱敏白名单，不默认输出 header/body/cause、票据或下载凭据；实际注入 query API key 必须按真实键脱敏，不能只依赖 token 等名字正则。请求上下文可关联 source/operation/requestId，但不能记录秘密。

### 7.5 重试归属

网络/超时/可重试 HTTP 状态的自动重试同样受语义安全、请求体可重建、取消/实例状态和次数上限约束；不能因 network error 就重发写请求。业务/解析/主动取消不自动重试；认证只按 §6.3，一次重放不叠加 Ky 隐式重试。等待退避释放 origin 槽位，再排队；helper 本身不重试。具体运行参数在受测策略中锁定，不改变 Q3/Q4 的安全资格。

### 7.6 验收

原始 body、投影和 HttpResult 都须由**真实生成代码**得到提示；支持声明缺口的 unknown，不容忍已知字段静默 any。E11/E15/E21 联合类型正反例和协议服务验证默认/full 同错误、一次解码及失败保护，不能只检查手写声明。

### 7.7 重定向边界（R3-3/C39）

浏览器生成 API/http/SSE/ticket HTTP/下载统一在最终 Fetch 适配强制 manual，先于 Ky HTTPError 识别 API_REDIRECT_BLOCKED；匿名请求也不例外。已识别阻断不自动重试/刷新/重连，不伪造状态或首跳未执行；不可识别的 CORS/网络异常保持原分类。Node 规范及 ref 默认拒绝，仅 source 显式 same-origin 时逐跳检查，跨源不跟随；来源凭据、最终引用基址与冻结资源规则唯一见[重定向契约](./request-api-ae-redirect-policy-contract.md)。配置/公开错误分别见配置 §3.3.1/公共 §15.11；协议探针不等于 E26 新实现验收。

## 8. SSE、WebSocket 与服务端协议

### 8.1 公共连接面

SSE 使用 fetch+ReadableStream 解析，WS 使用原生 WebSocket；共用实例/认证/错误/取消/销毁，分别管理握手与消息。createSseClient 和生成 .stream 返回同一 SseClient，createWsClient 返回 WsClient；句柄创建不发请求，connect/首次 SSE 迭代才连接。关闭后不自动复活，新建句柄才可重新使用。精确符号以[公共契约 §15.4/streams 声明](./request-api-ae-api-surface-contract.md)为准。

### 8.2 SSE 契约

实施状态（2026-11-08）：[生成流验证](../verification/rebuild-stream-generated-20261108.md)已接通Orval/三入口/宿主和CLI；消息unknown；[SSE客户端比较](../verification/rebuild-stream-types-20261108.md)已补已识别ABI，未知仍partial。此前[SSE源码验证](../verification/rebuild-sse-20261107.md)已覆盖增量解析、独立有界消费者、直接入口及部分认证/恢复边界；[WS/ticket源码及Chrome](../verification/rebuild-ws-20261108.md)保留其源码范围。现已补[alpha.7同归档JS/TS准备和安装包Node流调用](../verification/rebuild-alpha7-install-20261108.md)，完整流恢复/同包浏览器/templ和平台仍未验收，不改变本节目标。

UTF-8 增量解析处理分块、换行、BOM/注释、多行 data、event/id/retry；rawData 保留原始事件文本，data 在可靠 schema/显式 decoder 下类型化，否则 unknown。遵守 SSE 标准：空 id 重置恢复位置、含 NUL 的 id 忽略，retry 只接受有效数字；旧稿“只记非空 id”不能保留。默认指数退避+jitter，原约定 1/2/4/8/16/30 秒封顶，合法服务端 retry 按受测策略处理；取消/关闭和协议终止不重连，认证重连还须符合 §6.3，POST 不豁免写重放条件。[SSE 解析规范](https://html.spec.whatwg.org/multipage/server-sent-events.html#parsing-an-event-stream)

AE 维护 Last-Event-ID，resumeFrom 仅覆盖首次位置；服务端若没有 replay/持久化不能保证断线期间不丢事件。服务端约定事件类型/data/ID 的意义、保留窗口和补发边界，宿主决定消费后的业务状态，不把 HTTP 响应 schema 当作推送消息 schema。

### 8.3 WebSocket ticket、认证与服务端接入

1. 普通 AE HTTP 请求获取 ticket，沿用认证/错误/超时/取消；目标路径按宿主配置，不硬编码为唯一 URL。
2. 建议 ticket 请求 POST /auth/ws-ticket，JSON 为 audience、可选 resource、非敏感 connectionId。成功 200 JSON 返回 ticket/expiresAt，Cache-Control:no-store。
3. 服务端鉴权并核对目标权限后签发一次性 ticket，TTL 不超过 60 秒，绑定用户/audience（及资源范围）；不得把 access token 当票据。
4. ticket HTTP 401 仅 AUTH_EXPIRED 可按已启用策略刷新一次再取票；AUTH_INVALID/未知码不刷新，403/FORBIDDEN 停止。失败响应不含秘密/内部细节。
5. 每次新建 WS/重连独立取票，不复用。WS URL 不带 access/refresh token，只允许短票据和非敏感关联数据；客户端、代理和服务日志均屏蔽 ticket。
6. open 前握手失败只报告可观察的 network/handshake，不猜 HTTP401/403 或自动刷新；服务端按 connectionId 关联排障，权限提示尽量在 ticket endpoint 给出。
7. open 后 4401 表示认证过期/撤销，可在同一连接生命周期最多一次 refresh→新票→重连；再次出现停止。4403 表示权限不足，不刷新/重连。服务端不能用这些关闭码表示尚未成功的握手。

具体后端落地见[WS服务端实施契约](request-api-ae-websocket-server-contract.md)。SDK/应用日志脱敏不包含改写浏览器原生DevTools；失败握手原生日志可能显示短ticket URL，本轮实测记录该边界，不持久化明文。

普通 send(message) 只保证客户端发送步骤完成，不等于业务 ACK。原生数据或明确 encoder/decoder 处理消息；应用 envelope 可约定 version/type/id/data/error/ts，但不强制所有 WS 用同一业务壳。心跳通过显式 heartbeat 配置给出 ping/isPong/时间，原 30 秒示例不作为所有协议的硬编码默认。ACK、offset、重复处理及未确认消息是否允许重放归服务端/宿主协议；A6 首期不提供 sendRaw、send(type,data) 或自动未 ACK 队列的新公共入口。当前精确 ABI 不得被旧主稿示例覆盖。

### 8.4 生成关联

已声明 event-stream operation 的 .stream 参数来自规范，返回 SseClient，不能冒充 Promise<JSON>。不能退回不存在的 http.stream、静默排除已声明接口或伪造消息类型；无法正确支持的结构须定位诊断并在阶段探针修复/记录限制，不把旧生成器当回退。WebSocket 通道/消息使用独立协议配置，不从普通 OpenAPI HTTP operation 猜出完整 WS 协议。

### 8.5 生命周期

实例销毁立即结束自有活动请求、流、连接和计时器/监听并失效发布权限；未结束的外部回调按 C38 继续记 draining，不声称已被物理终止，不影响其他实例。手工 close/abort 不重连；订阅释放只管理自身资源，不产生未消费的额外拒绝 Promise。跨实例/跨页认证协调归宿主，票据不共享；SSE/WS 不占用 HTTP body 的 Q13 分类/unwrap 链。

### 8.6 有界资源与平台验收

C37/C38 在实例/origin/句柄层配置有限容量；首期每句柄独立连接、句柄内保留多消费者，按所有权区分局部与句柄级失败。SSE 优先暂停读取，持续停滞终止，WS 慢消费者局部结束、发送超限拒绝本次，不自动重连或重放。解析/原始缓冲、消费者及连接总预算和缺口提示唯一见[资源契约](./request-api-ae-resource-limits-contract.md)，完整注释处理后释放而不累计到事件 data；共享回调实际结束才归还工作额度，失败版本记录有界且不 LRU 淘汰。参数起点待 E24/E25 实测，平台内部缓冲不承诺精确堆上限。

按 §5.3 浏览器/SSR 客户端/同页多应用范围执行；E7/E8/E12/E13/E18 记录客户端、服务端和代理的实际消息/错误/连接次数。RuoYi 能提供 HTTP 文档不证明其已实现 ticket/幂等服务端协议，缺失时使用明确的本地协议服务验收并记录真实服务缺口。

## 9. 多接口调用、队列和取消

allSettledLimited 编排宿主提供的任务函数；默认按输入顺序返回 BatchSettled 元组，failFast:true 返回值元组、首失败拒绝并中止其他任务，动态 boolean 保持联合。任务接收 signal，helper 不替忽略 signal 的任意函数保证撤销；不减少 HTTP 往返，不提供跨接口事务。服务端 batch 端点仍作为一个普通 operation 生成。

origin 队列默认每实例/逻辑 origin 在途上限 8；helper 的 concurrency 是额外任务上限，默认不额外收紧，各 origin 仍独立限流。单 origin 场景在途上限是两者取小；跨 origin 不把一个 origin 的上限当成整个 batch 的总额度。等待重试释放原槽位，重排不保证严格公平；取消区分 queued/inflight，取消不能证明服务端未执行。签名见[helpers 声明及公共契约 §15.4](./request-api-ae-api-surface-contract.md)。

HTTP 在途与调用留存分开：C37 按 origin/实例限制尚未结束调用，包含认证、join、退避与恢复等待；容量不足拒绝新调用，排队累计计时、终止一次释放。控制工作有限接纳且不突破原在途额度，完整算法唯一见[资源契约 §3](./request-api-ae-resource-limits-contract.md)。

## 10. 开发者 CLI、变化报告与受管输出

### 10.1 唯一默认流程

在宿主根目录执行 init（只建缺失模板）→填两份配置→pull→apply→业务调用。check 是手动一次性检查，diff 展开候选细节，discard 丢候选，generate 只读 adopted/N 加当前生成配置；generate --preview 不写正式输出/manifest。只有 apply 推进基线，BREAKING/REVIEW 不新增采用审批；生成物完整性等硬失败不放行，宿主调用影响只报告，由使用者决定是否先修复。检查/归因唯一见[管线 §2.15](./request-api-ae-spec-pipeline.md)。精确参数/状态/0–2 退出码见[公共契约 §15.9](./request-api-ae-api-surface-contract.md)。

六个 source 命令共用可重复 `--source <id>`；默认 check/pull 全配置，diff/apply/discard 全待审候选，generate 全配置且须 synced。显式目标状态不符不缩减成部分成功；JSON diff 要求恰好一个有效目标，仍用单 source report v1，多 source 用文本/Markdown 汇总。选择器不记忆上次操作，不以 origin/tag 代替 source。

### 10.2 发现、报告和建议

check/pull 可读取选定当前 file/url 及必要受限引用；其他命令只读候选/基线/必要已生成上下文，不为缺输入临时联网。下载凭据按选定来源隔离，不执行 runtime/provider/boot。仅 pull 生产 suggested/sourceId；摘要绑定实际分析的候选或基线，首次无基线也可用，过期重新分析，不自动改根配置。

报告分别评估 API request/response/security 风险及真实生成客户端影响，servers 旁路诊断；无法证明明确 REVIEW/partial，分析失败明确 failed。summary/operation/行级/代码预演各司其职，原始 envelope 或非默认媒体变化不能因 TData 不变而漏报。规则版本、工具版本、reportVersion=1 分开，成熟本地比较引擎优先验证 oasdiff；具体版本/分发由 E17 锁定，不能偷换为旧有限规则。细则见[管线 §2.7–§2.11](./request-api-ae-spec-pipeline.md)。

### 10.3 事务、格式和所有权

多 source 写命令先全批准备，再用项目锁/有序 source 锁复核输入，统一提交所有涉及路径；任一准备失败不发布半批。跨路径不宣称原子性，日志/备份/旧新 hash 支持整旧/整新恢复；未知现场/版本/备份不足保留并停止。所有合法状态命令先恢复项目遗留事务，局部选择不能绕过共享文件恢复。

部分更新保留未选 source 的源码、实际 G、profile/配置/字节摘要，不采用它的候选或新 alias；共享入口按实际已生成上下文组合，无法兼容就停止并提示显式扩大范围，不暗中重生成。根 factory/bind/index、manifest 与必要删除均纳入同一计划；未知文件/手改 hash 不覆盖。

宿主格式优先、AE 固定 Oxfmt 兜底，按最终路径在隔离预览格式化，LF/稳定文件头，来源元信息集中 manifest v1；仅允许受控格式化，禁止语义修补。代码/格式/元信息保守区分，未证明纯格式不折叠。generate 的输出事务不改 baseline/names/meta，历史恢复单独记录。细则见公共契约 §7.3/§7.4、管线 §2.2/§2.14。

Git LF约束的本机实现已接入代码与状态路径，宿主按[公共§7.3.2](./request-api-ae-api-surface-contract.md)维护项目属性，Git检查不修改配置/索引，不进入恢复重放；[真实checkout及事务验证](../verification/rebuild-git-text-20261106.md)只作局部E6/E14证据，不代表平台/新包已交付。

Q6/R1的[多媒体响应验证](../verification/rebuild-response-media-20261106.md)已补真实逐状态媒体联合、解析/错误守卫及HEAD/204/205一致性；参数化声明、完整请求编码/投影和完整E11仍未完成。

请求输入的[本机验证](../verification/rebuild-request-input-20261106.md)已覆盖编码计划、真实Orval类型及表单/文件/path/query/header；范围以管线§1.3.3为准，不能因源码回归通过计完整包/平台已验收。

### 10.4 宿主 Git 中的内容

根 JSON/运行期模块、宿主自愿维护的定义、src/api 生成物与 baseline 入 Git；安全报告按既有约定保留。candidates/normalized/preview/suggested/transactions 精确忽略，不整目录忽略 .nds-api；秘密只动态提供。manifest 是所有权/来源记录，不进浏览器路由注册。

## 11. 防抖、显式去重和服务端幂等

输入防抖、按钮 loading/禁用由宿主 UI 决定，SDK 不默认延迟请求。dedupe={key,mode:join/reject} 默认关闭；共享要求实例/origin/operation/认证会话、确定输入和响应模式/策略一致，同 key 不同内容明确冲突。join 的单个等待者取消不应中止其他等待者，不按 body 或点击间隔猜同一业务意图。

### 11.1 操作上下文与服务端契约

宿主确定意图开始/复用/结束，可用 createOperationContext 将生成函数身份、输入快照、主体/目标和 key 绑定到实例；自由请求显式给 operation 身份。默认不自动注入幂等键，手动 header 或 helper 接入都可；冲突发送前失败。同意图的允许重试/认证重放/手动再次请求保持 key，新操作新建；超时/取消/release 不代表服务端未执行，也不自动换 key。

服务端必须按已鉴权租户/主体/operation/key 隔离，原子防并发、检查内容冲突、持久化结果/重放，并对崩溃/未知结果先查询恢复。保证窗口、过期/清理、400/409 机器码及异步查询语义见[公共契约 §0.9](./request-api-ae-api-surface-contract.md)。单个 key 不授权写请求重试；客户端去重不等于服务端幂等，更不保证跨系统 exactly-once。E9 必须有真实/本地服务端故障与结果证据。

## 12. 工程边界与实现模块

旧请求/生成实现可忽略，不要求兼容、迁移或实验失败回退。与新契约无关的工程设施先核对再复用；新源码依赖只能在本仓/发布包，不反向依赖 templ/playground 或旧生成物。公开发布仍需真实 tarball 验证，不用 link 代替。

### 12.1 保留、重写、忽略与目录责任

| 范围 | 动作 | 实施约束 |
| --- | --- | --- |
| 治理/提交检查、打包/分发脚本、许可证/notice | 核对后保留 | 不因规范治理无 CI 而删除无关既有设施，也不为 API 新增 CI |
| Quasar patch、锁定工具链、TS/LF/格式基线 | 核对后复用 | 实际升级须重新测，不宣称依赖永不调整 |
| 去敏规范/认证/差异夹具与既有行为经验 | 作为输入/回归素材 | 旧断言重写到新 AC，旧通过结果不继承 |
| CLI/自研 codegen、旧四参数请求/inter、旧 source schema | 按新契约重写或忽略 | 不兼容旧 API，不迁移旧 snapshots，不回退自研生成器 |
| runtime/HTTP/auth/stream 与 boot/install | 用现有职责边界重新实现 | 公开签名唯一为 A6，不照旧实现推 API |
| playground、独立验收宿主及 templ | 保留验证角色，接入新包 | 宿主业务代码不放 SDK；不写入源码依赖捷径 |

按领域拆模块，而非一次做大文件：CLI 参数/配置与 planner；source loader/adapter/ref；规范视图/比较与报告；Orval/AE 类型生成；受管输出/事务；runtime 实例/路由/错误；auth/恢复；HTTP 队列；SSE/WS；Quasar 装配。优先现有 ae/src/cli、client/core、client/streams 等职责；这里是模块设计，不提前创建一批空目录或承诺新的包 exports。

实际实施时按[目录规则](./directory-guide.md)登记需要的新目录；生成目录属于宿主，按各宿主治理登记，不把宿主 src/api 填成 AE 源目录。更新相应 TS include/exclude 覆盖真实新生成物，本地检查不能在旧目录验证新产物；源码目标 200–300 行，超限按既有治理处理。

## 13. 下一步实施路线和完成证据

所有阶段均是后续工作，本轮只交付架构资料。开始实现前先保存/核对当前未提交设计和目标起点，在**全新实现分支**推进；不清理丢弃现有工作、不在 dev 直接重写，不因分支重做删除与请求无关设施。具体分支名属于工程选择，记录起点提交及保留清单后执行，不重复征求已确认功能决策。

| 阶段 | 交付与依赖 | 主要 E | 完成证据 |
| --- | --- | --- | --- |
| A 工程准备与风险探针 | 新分支/保留设施/Node22；锁转换器、Orval/Ky/模板与比较引擎试验组合；验证视图/实例参数/消息边界 | E1–E5/E17/E18 的前置探针 | 版本/锁文件、来源/命令/实际产物；无法满足目标须报告技术缺口，不降级公共契约 |
| B 生成到最小 HTTP 纵向闭环 | 单 source file/url→Swagger/OAS/自定义→完整模型/静态和 source 入口→mutator/bind→ready 实例→Ky→准确返回与错误；含默认无 unwrap | E4/E11/E12/E19/E21 | 真实 Orval 产物、正反宿主类型调用与协议请求/响应一致，不手写 DTO 填洞 |
| C 开发工具和输出治理 | 严格 CLI/planner、check/pull/建议/报告/命名、diff/apply/discard/generate、格式/manifest、局部/多 source/恢复 | E6/E14/E16/E17/E20/E22/E23，联合 B | 内容/字节摘要、输入过期、未知文件及中断故障注入；用户自主采用、基线只读成立 |
| D 认证、实例和宿主装配 | 完整 scheme/resolver/上下文恢复、显式工厂、自动 boot/manual、SSR 客户端与多应用/HMR/卸载 | E8/E12/E13/E18/E26，联合 E11/E15 | 真新 tarball 的首次 prepare/invoke/销毁，凭据去向/并发/取消及错误类型证据 |
| E 协议与业务协作 | SSE/WS ticket/4401/4403、batch/去重、操作上下文/服务端幂等、Q13 策略与可选投影 | E7/E8/E9/E15/E21/E24/E26，联合 D | 服务端/代理协议、连接/消息/副作用/恢复/日志证据，不以发送成功作业务成功 |
| F 生产构建和 templ 收尾 | 静态/source/lazy 比较、跨系统/最低浏览器、真实服务与本地契约服务、文档/发布候选一致性 | E10 及 E1–E26 全部剩余 | 新包实际来源、构建/网络/类型/文件/生命周期结果；缺环境列未验证，未过项不标完成 |

每阶段先覆盖当前变化的风险与 AC，再做依赖它的后续阶段；不为赶时间把设计字段宣称已实现。具体代码实现方式由实验记录支撑，若必须改变已定范围/签名/安全保证，先列产品取舍，不在实现里偷偷变更。

### 13.1 templ 与真实服务的本地验收

后续启动/验证宿主和后端时重新核对分支/实际可达性；用户提供的 RuoYi /v3/api-docs 是验证来源，不把历史 313 等数量当当前服务事实。真实服务若无 securitySchemes，明确登记宿主 auth fallback/匿名操作来源；无有效 token 不宣称鉴权通过。ticket/幂等等后端若未实现，用最小协议服务验证客户端契约并把真实接入缺口列出。

验收用同一新 tarball：独立含空格 JS/TS 宿主首次安装/prepare/invoke、重复 invoke/文件保护、生成/API调用、prod build、HMR/manual/SSR客户端、销毁/卸载；templ 验证不使用源码 link 代替。Node22.22.2 为当前工程验证基线，macOS/Windows 与最低浏览器按实际环境留下证据，缺环境保持未验证。CLI 模块导入/声明编译不是完整服务器 SSR 支持。

## 14. 决策复核、风险和验收追踪

### 14.1 四项宿主边界的明确结论

| 问题 | 已定答案 | 细则 |
| --- | --- | --- |
| 多个服务/servers 是否自动拆 source | 不自动拆/路由；source 绑定逻辑 origin，地址在运行期，真实代理由宿主配置 | 配置 §3.4/§3.10；公共契约 §0.4 |
| 谁决定采用变化 | 使用者显式 apply，check/pull/report 提供事实与建议；generate 只读基线，无 CI/watch | 公共契约 §15.9；管线 §2 |
| 流/批量/幂等如何协作 | AE 通用执行，宿主业务意图，服务端协议/持久化；无自动 ACK/跨接口事务保证 | 本文 §8/§9/§11，公共契约 §0.8/§0.9/§15 |
| 没有接口定义怎么办 | http 从 unknown 开始；也可自愿补定义或直接用原生工具，生成类型不凭空推导 | 公共契约 §0.10.3/§16；自定义契约 |

### 14.2 U14 回填结果

U14-1 多 servers 已进 C29/E16，U14-2 报告已进 C30/E17，U14-3 公共面/认证/boot 已进 C31/E18，U14-4 自定义输入已进 C32/E19。分别由公共契约/管线/配置/自定义契约维护，当前均为设计完成；实际验收不因本文重写归零或自动通过。

### 14.3 已授权的技术实验项

| 项目 | 由实现实验确定什么 | 不能改变的约束 |
| --- | --- | --- |
| Orval/Swagger 转换器/Ky/比较引擎版本与本地分发 | 兼容固定版本、资源/离线/平台交付，优先 oasdiff 的可交付性 | Orval/Ky 主线、支持输入、真实报告能力；不让普通宿主另装 Go/Docker 平台 |
| 原始/投影模型的物理输出 | 类型关联/视图的真实装配方式 | 同源计划、完整准确类型、不语义修改 Orval 输出、不靠 any |
| 格式环境和预算/重连数值等运行参数 | 按既有策略资格实测并记录有效参数/版本/资源预算 | 默认关闭/有界、安全重放、原始体保留和不新增 CI |
| lazy 首期排期 | E10 对静态/source/lazy 的真实生产构建和首次调用收益 | 静态/source 必需、无 Proxy、实例/错误/类型一致；未交付不输出假 loader |
| 包版本与发布时点、具体分支名 | 实施记录及候选验收后确定 | 文档 v3.1 不等于包已发版，不自动 push/发布 |

若实验无法在既定边界内完成，提交具体证据与候选取舍再决策；当前不把这类已授权技术探针当作开工前必须再次提问的事项。

### 14.4 本次一致性核对与 U15 状态

检查范围为活跃主稿、Q/C/E/AC 台账、公共签名/八份声明、配置/管线/自定义契约及机器样本；旧归档和旧实现不作为追加需求。v3.0 当时“未发现新增产品边界”的结论经红队修正：用户已采纳类型检查分层为 C36；R3-2 资源边界随后由用户采纳为 C37、详见独立资源契约；R3-3 已于 2026-11-05 采纳为 C39，精确算法见独立重定向契约。下列旧稿残留有现行依据，可直接纠正：

| 核对项 | 已有依据 / 本次处理 |
| --- | --- |
| SSE 返回形态、http.stream 和“未实现就排除” | C31/公共契约 §15.4、streams/generated 声明：同一 SseClient、显式 .stream、不可用定位诊断，不设不存在的降级入口 |
| WS sendRaw/send(type,data)/自动 ACK 队列 | C31 的 send(message)/codec 为公共面，宿主/服务端承接消息协议，send 不表示 ACK；保留 C17 ticket/关闭码契约 |
| 网络异常自动重试写请求 | Q3/Q4/C18/C19 已限定安全依据和输入可重建，不按异常类别绕过 |
| SSE 非空 id 才保存、固定浏览器 HTTP 并发理由 | SSE 标准允许空 id 重置；8 保留为 SDK 默认而非浏览器极限结论，不以无证据性能说法指导实现 |
| output 缺省示例与精确配置不一致 | 配置 §3.5 已要求必填；主稿/宿主和 source 例子显式填 src/api/<sourceId>/，不凭示例引入新默认值 |
| 保留旧代码/README、三处增补却只有两项 | C1/C25 及最新 C31：保留设施与经验，旧 API 不兼容，目标宿主指南不退回旧 schema；明确目录登记由对应仓库负责 |

U15-1/C33→命名/只读生成，U15-2/C34→默认完整响应/可选投影，U15-3/C35→CLI/批次分别按 E20/E21/E22 实测；**原 A/U14/U15 已成文，不等于没有新边界待明确**。后续发现真实新取舍另登记，不能回填成“本来就已同意”。Fetch 禁止 TRACE 等方法的浏览器限制也须在能力/输入验证中明确诊断，声明枚举或 OpenAPI 能表达不等于平台能发送，不新增伪支持。[Fetch 方法约束](https://fetch.spec.whatwg.org/#forbidden-method)

本轮红队追踪：

| 项目 | 状态 | 处理入口 |
| --- | --- | --- |
| 第一项：两类类型检查混淆 | 用户已采纳；C36，目标成文、未实现 | 管线 §2.15；公共契约 §15.9/AC-113–AC-118；E23 |
| R3-2：队列与 SSE/WS 缓冲及三项收敛 | 用户已采纳 C37/C38；目标已成文、有限模型留证，真实实现待验 | 资源契约 v1.3；AC-119–AC-142/E24/E25；RL01–RL44 |
| R3-3：带凭据请求的重定向边界 | 用户已采纳 C39；协议探针已留证，新 SDK/templ 未验收 | 重定向契约；公共 §15.11、AC-143–AC-154/E26、RD01–RD28 |

### 14.5 C1–C39 覆盖地图

下表只作追踪，不复制精确算法；决策原文/来源唯一见台账 §4。每项已映射到本文模块和对应域契约；C36/C37 保留其已定边界，C38 为资源收敛规则，C39 为已采纳的重定向边界。

| 决策 | 实施主题 | 本文 / 精确契约 |
| --- | --- | --- |
| C1 | 从头实现，旧代码非兼容目标 | §1/§12；公共契约 §1.1 |
| C2 | Orval 唯一生成内核 | §2/§3；管线 §1 |
| C3 | 固定三层调用 | §4；公共契约 §2 |
| C4 | bind/元数据门面 | §4；公共契约 §7/§15 |
| C5 | 稳定 operation 身份 | §4.2；公共契约 §5 |
| C6 | 分组及兜底 | §4；公共契约 §3 |
| C7 | 多 tag 首项 | §4；公共契约 §3 |
| C8 | source→origin 无重复 origins 配置 | §3.1；配置 §3.4 |
| C9 | 普通 initNdsRequest 入口 | §5；公共契约 §15.7 |
| C10 | 无运行时 registry | §4/§10.4；公共契约 §7 |
| C11 | 完整响应不再限于 http | §7.1；公共契约 §0.10 |
| C12 | baseURL/代理与路径拼接 | §5.1；公共契约 §0.4.1 |
| C13 | nds-api 命令命名 | §10；公共契约 §15.9 |
| C14 | pull→apply / 只读 generate | §10；公共契约 §15.9 |
| C15 | operationPolicy v1 | §3.1/§6；配置 §3.8 |
| C16 | 输出/基线可恢复提交 | §10.3；管线 §2.2a/§2.14 |
| C17 | WS ticket/关闭码/服务端 | §8.3；公共契约 §15.4 |
| C18 | 受控认证恢复 | §6.3；公共契约 §0.8 |
| C19 | 幂等上下文及服务端 | §11.1；公共契约 §0.9 |
| C20 | 静态/source 必需，lazy 看 E10 | §4.1/§13；公共契约 §7.2 |
| C21 | 准确类型/完整结果 | §7；公共契约 §0.10 |
| C22 | 多 origin 与显式实例工厂 | §5.3；公共契约 §0.11 |
| C23 | 浏览器/SSR客户端/多应用 | §5.3/§8.6；公共契约 §0.12 |
| C24 | 受控格式与 manifest | §10.3；公共契约 §7.3/§7.4 |
| C25 | zy-api 仅产品参考 | §1/§12；公共契约 §1.1 |
| C26 | suggested 固定位置 | §10.2；公共契约 §9.3 |
| C27 | 默认原始/宿主策略 | §7.1.1；公共契约 §0.13 |
| C28 | 一次性 check，无 watch/CI | §10；公共契约 §0.2/§15.9 |
| C29 | 多 servers 非路由诊断 | §3.1；公共契约 §0.4.2/管线 §1.9 |
| C30 | 方向性规则/报告v1 | §10.2；管线 §2.7–§2.11 |
| C31 | A6/认证/boot 精确公共面 | §5/§6/§8；公共契约 §15/声明 |
| C32 | 自定义 JSON 输入 | §3.2；自定义契约/管线 §1.10 |
| C33 | N/G/D 与命名采用 | §4.2；公共契约 §5/管线 §2.13 |
| C34 | 完整默认与可选 unwrap | §7.1/§7.2；配置 §3.9/管线 §1.3.1 |
| C35 | CLI选择/读取/批次 | §10；公共契约 §15.9/管线 §2.14 |
| C36 | 生成物强校验、宿主影响自主采用 | §10.1；公共契约 §15.9/管线 §2.15 |
| C37 | 有界调用/消息留存及错误提示 | §7.3/§8.6/§9；资源契约/公共契约 §15.10 |
| C38 | 实际留存/分层终止/共享工作与失败记录收敛 | §6.3/§8.5/§8.6；资源契约 §3.5/§6.1/§7.1，公共契约 §0.8/§15.10 |
| C39 | 浏览器阻断与文档受控重定向 | §3/§7.7/§10；重定向契约、配置 §3.3.1、公共 §15.11/管线 §2.16 |

### 14.6 本地完成条件

E1–E26 与 AC-1–AC-154 保持原编号和未完成事实：必须有新实现的输入/产物版本、真实命令、类型正反例、请求/响应及文件 hash、故障/恢复和缺环境说明。E26 对照协议探针验证真实新包的阻断、来源凭据、引用、服务端和 templ，仍待执行。E24/E25 联合 HTTP/流/实例、共享任务与宿主资源压力验证；有限模型不能替代真实异步/浏览器/新包证据。领域覆盖为 E1–E5 输入/生成探针，E6/E14/E16/E17/E20/E22/E23 开发治理、检查分层与恢复，E7–E9/E12/E13/E15/E18 协议/实例/认证/平台与装配，E11/E19/E21 类型/自定义/投影，E10 性能取舍。不能因本文重写重新解释编号、重复计通过或省略失败范围。

新手主路径、准确类型、凭据不泄露、错误可消费、用户自主采用、基线/正式产物保护、销毁/重建及服务端协议均满足后，才可进入候选交付；旧候选通过、静态 schema 合法、声明编译和 Markdown 检查只证明各自范围。

## 15. 文档修订记录

历史行完整保留；v2.28 全文见归档。下表历史章节号描述当时文档，不作为 v3.1 的现行 API。

| 版本 | 日期 | 修订内容 |
| --- | --- | --- |
| v3.90 | 2026-11-24 | alpha.11 资源矩阵按完整样例计为 43 项已达标、0 项未达标、1 项未验证。RL30 的 templ 双 UI 本机压力已达标，完整平台仍待验。 |
| v3.89 | 2026-11-24 | alpha.11 的 templ 双 UI 在本机 Chrome 各通过 RL30 联合压力样例，32 MiB 实例接收上限、共享存储计量和带 16 B 缓冲卸载归零均已实测。 |
| v3.88 | 2026-11-24 | alpha.11 在本机 Chrome 通过 RL44。13 次 401 各自保留原响应体，宿主释放引用后，失败记录仍存活，89 个跟踪 ID 全部消失。 |
| v3.87 | 2026-11-24 | 同步 RL28 双实例销毁与共享存储的验证边界。 |
| v3.86 | 2026-11-24 | 同步 RL37 默认容量、真实刷新期限与工作释放验证。 |
| v3.85 | 2026-11-24 | 同步 alpha.11 共享存储复验与资源契约版本。 |
| v3.84 | 2026-11-23 | 同步 RL13/14 本机证据和 RL33 共享计量未达标记录。 |
| v3.83 | 2026-11-23 | 登记 RL36、RL42 的本机交错验证，同步资源契约与验收台账版本。 |
| v3.82 | 2026-11-23 | 资源校准依据逐项固定样例，DEV-16/17 的完整验收仍在进行。 |
| v3.81 | 2026-11-22 | alpha.10 三种生产入口共 360 次导航、732 次请求。静态和 source 达标，实验 lazy 的绝对节省量差 197 B，full 首载超 2960 B，继续延期。 |
| v3.80 | 2026-11-22 | 同 alpha.10 完成两组 180 秒暖场、720 秒观察。按原 600/720 秒窗口，开启 Network组双窗口达标，从未开启 Network组双窗口达标。原生 Network 记录分别为 21812 → 56483 → 102183 与 0 → 0 → 0。完整平台及自然 GC/RSS 未验证。 |
| v3.79 | 2026-11-22 | 同alpha.10两组各三轮512/8/64及32MiB/默认30秒通过，316HTTP/12WS、各7类型负例与8堆快照留证；所跟踪对象清理而有限窗堆仍增，长时平台期未验证。 |
| v3.78 | 2026-11-19 | 同alpha.10三个新安装/生成应用及四bundle严格类型/生产通过；Chrome11HTTP/1WS，三种single-flight卸载、共享物理SSE/WS与六次无效绑定隔离通过。原证据保留，完整资源/平台未验。 |
| v3.77 | 2026-11-19 | 同alpha.10四处独立安装/生成/严格类型与构建通过；SSR双模式12HTTP/2WS、独立三应用9HTTP/四实例隔离通过。原证据保留，共享刷新/物理流及完整资源/平台未验。 |
| v3.76 | 2026-11-18 | 同alpha.10 templ双UI类型/生产/各8项及各4HTTP、6生成器通过，6基线/9API不变；独立JS/TS生命周期16GET/各21文件保护，templ依赖迟到响应10快照/7类型负例通过；完整平台/资源未验。 |
| v3.75 | 2026-11-18 | alpha.10修复满额ticket重复占额，WS31/完整659通过；同新tarball JS/TS安装/boot和RL09/10各三轮通过（867HTTP/39WS，另4boot HTTP）。同Chrome旧alpha.9仍三轮未达标；完整平台/templ等待验。 |
| v3.74 | 2026-11-18 | 同alpha.9两组各三轮，864HTTP/33WS/14类型负例；128业务单刷新与RL10固定移交通过，8个ticket满额结算重复记账三轮未达标。原失败保留，SDK/归档/templ不改，完整平台未验。 |
| v3.73 | 2026-11-18 | 同alpha.9 RL05–08两组各三轮：15秒累计队列不重置、1.7秒总期限、退避留存、9个迟到读体竞态及3000join通过；46HTTP/14类型负例。私有只读计数/读体注入/sharedWork128隔离边界明确，完整资源/平台未验。 |
| v3.72 | 2026-11-17 | 同alpha.9 RL22/23/34三轮6种发送计量与真实bufferedAmount精确边界通过；18超大/75缓冲拒绝、3显式重试，健康消费者/生成SSE继续。15HTTP/9握手、7类型负例；完整资源/平台未验。 |
| v3.71 | 2026-11-17 | 同alpha.9 RL24/25三轮心跳容量拒绝不伪报超时/刷新，正常网络重连对照通过；SSE/WS资源终止200ms无重连，9次原生close均无参。18HTTP/12握手与7类型负例，首轮类型失败保留；完整资源/平台未验。 |
| v3.70 | 2026-11-17 | 同alpha.9 RL26三轮已发503后重试排队超时保留may-have-executed，未发接纳/排队为not-sent；POST不自动重放、SSE作用域与真实503模型通过。16HTTP/7+3类型负例，完整资源/平台不升级；下一项RL24/25。 |
| v3.69 | 2026-11-17 | 同alpha.9 RL27真实SSE/WS容量错误同对象、HTTP接纳/取消/422与JSON白名单通过；8类构造样本/10码宿主分支分列，4提示/1普通取消。保留Chrome目录复用启动失败，完整资源/平台未验；下一项RL26。 |
| v3.68 | 2026-11-17 | 同alpha.9 RL11固定矩阵364反例均在凭据/I/O前拒绝；最小/相等限额、retry0及真实生成HTTP正向对照通过。完整资源/平台状态不升级，下一项RL27。 |
| v3.67 | 2026-11-17 | 同alpha.9 WS补RL19/RL21：100额外next拒绝、原等待者/登记复用/关闭正常；订阅前3帧未解码无隐式历史，2个宿主async回调未完成时仍可继续交付和关闭。2ticket/2WS通过；保留首轮匿名配置拒绝，完整RL/平台及堆保证仍未验。 |
| v3.66 | 2026-11-17 | 同alpha.9真实生成SSE补RL19：1个待决next加100额外调用均明确拒绝，原等待者只结算一次；小限额登记满额/归还复用、重复return及关闭后登记通过。1HTTP/2次发送、未捕获异常0；SSE固定样例不外推WS/任意竞态，完整E/AC未完成。 |
| v3.65 | 2026-11-17 | 同alpha.9真实生成SSE补RL29：已交付ID100不推进宿主checkpoint90；资源终止后句柄closed，120ms无自动请求，宿主显式resumeFrom90，服务端收到Last-Event-ID90并回放91/100。2HTTP/4发送通过；内存样例不保证持久化或零丢失，完整E/AC未完成。 |
| v3.64 | 2026-11-17 | 同alpha.9真实生成SSE补RL35：慢消费者局部溢出一次，健康及同伴句柄继续，消费者/连接额度可复用；3HTTP/8事件、峰值2连接和最终归零通过。小容量固定样例不等于默认生产profile；保留并发到达顺序汇总失败，完整E/AC未完成。 |
| v3.63 | 2026-11-17 | 按RL01–RL44登记同包证据/精确剩余边界；新补RL04双source共origin共享128留存（各100调用，拒72/取消128/复用2，3HTTP），另对安装包解析器/消费者执行8项Node组件测试。组件与浏览器证据分开，完整RL/E/AC不升级完成。 |
| v3.62 | 2026-11-17 | 同alpha.9四生成HTTP入口各12项行为及160突发接纳/取消/复用通过；69HTTP/2WS、无未捕获异常，7个共享类型负例通过。动态模块已静态引用，不算冷lazy；共享流缩小限额单列，完整跨协议组合/平台仍未验。 |
| v3.61 | 2026-11-17 | 补同alpha.9 HTTP默认8/128/15000ms三轮：24超额拒绝、360排队超时、24在途取消，27HTTP2请求/额度复用及7类型负例通过；汇总八份同包记录，仅做候选身份核对，不冒充重跑。lazy未达、Network原生增长及平台/完整profile缺项分列。 |
| v3.60 | 2026-11-17 | 同alpha.9重新生成313+3接口、四生产构建/360冷暖样本和732夹具请求通过；最终磁盘字节复核后静态/source达预算，lazy节省7999字节、full首载35724字节，两项未达，继续延期。保留首轮钩子计量失败，完整行为/平台仍未验。 |
| v3.59 | 2026-11-16 | 同alpha.9两独立Chrome进程完成180秒暖场/720秒观察，原600/720秒固定窗口：开启：本次JS/backing双窗口达标；从未开启：本次JS/backing双窗口达标；原生记录开启 21749→56400→104272；从未开启 0→0→0。保留沙箱首轮失败；完整长时/平台未验，SDK/归档/templ不改。 |
| v3.58 | 2026-11-16 | 同alpha.9重新生成四组探针、30快照与28类型负例通过；SSE/WS关闭后清队列、helper原ID/Map/Set释放、五轮混合190HTTP/130WS留证。堆仍增长，完整长时/平台未验，保留工具失败，不改SDK/归档/templ。 |
| v3.57 | 2026-11-16 | 补齐六个alpha.9探针各自的参数/原体/full/状态/错误模型类型正反例：每组7个负例严格通过，产物SHA不变；类型覆盖不再从刷新组外推，保留原始快照与门槛。 |
| v3.56 | 2026-11-16 | 同alpha.9六组真实生成/严格生产与Chrome调用、34快照及14图测试通过；旧体策略/交付0，原ID与Map保留链释放；512/8/64及32MiB/默认30秒各三轮通过。堆仍增长，资源窗口主要可见code浅大小增量，长期未验。 |
| v3.55 | 2026-11-16 | 同alpha.9三应用独立安装/生成、四bundle类型/生产与Chrome11HTTP/1WS通过；三种刷新卸载各single-flight，物理SSE/WS借用者释放与六次无效绑定零发网留证。完整平台/资源未验。 |
| v3.54 | 2026-11-16 | 同alpha.9新SSR dev/production服务端零凭据/I/O、客户端12HTTP/2WS通过；三个应用各自冻结安装/CLI生成/严格生产及浏览器9HTTP通过。保留404/缺LF失败及无锁恢复，完整平台和资源未验。 |
| v3.53 | 2026-11-16 | 同alpha.9新JS/TS安装、自动HMR/manual/销毁与卸载通过16GET/各21文件保护；templ双UI类型/生产/各8UI及各4请求、6生成器通过，6基线不变。完整资源/平台及同包SSR/多应用待验。 |
| v3.52 | 2026-11-16 | 保留alpha.8能力缺口，修复源码17项单测/656项回归通过；新alpha.9同包独立TS安装/类型/生产及Chrome23场景通过，Safari自动化阻塞，完整平台及新候选templ/生命周期未验。 |
| v3.51 | 2026-11-16 | 同alpha.8独立bundle补齐三种刷新卸载、共享SSE/WS消费者及真实2.0.0实例拒绝：四strict/生产构建、11HTTP/1WS通过，六次无效绑定零发网，最终连接归零。归档/SDK不改，完整平台仍未完成。 |
| v3.50 | 2026-11-16 | 同alpha.8新SSR宿主dev/production服务端零初始化/零协议调用，客户端12HTTP/2WS通过；独立三bundle借用取消/订阅、私有实例销毁/重新挂载通过9HTTP。保留安装/CSP/认证夹具失败，完整平台与E/AC未完成。 |
| v3.49 | 2026-11-16 | 同alpha.8开启Network组完成295轮暖场/1085轮720秒观察，52440HTTP/35880握手；双JS/backing窗口达标，但原生记录21691→101448持续增加，不宣称浏览器整体稳定。两组同输入/生成/dist/浏览器已核对，完整E/AC仍未完成。 |
| v3.48 | 2026-11-16 | 同alpha.8重新生成313+3接口并完成四生产构建、360冷暖样本/732协议请求；静态/source达本轮预算，实验lazy仅省8009字节且full首载35687字节，继续延期。SDK/归档不变，完整平台/资源验收未完成。 |
| v3.47 | 2026-11-16 | 同alpha.8不开Network单组完成287轮暖场/1119轮720秒观察，53428HTTP/36556WS握手；600/720秒原门槛均达标。汇总本机矩阵，开启组/整夜/RSS及alpha.8入口冷暖仍未验。 |
| v3.47 | 2026-11-16 | 同alpha.8全新JS/TS宿主均通过HMR/慢配置替换/manual所有权/默认销毁及真实卸载，16GET、各21个文件保护和迁移后构建留证；原资源宿主保留，完整平台/长期仍未验。 |
| v3.47 | 2026-11-16 | 同alpha.8三轮32MiB/默认30秒通过：精确预算接纳、追加256KiB局部终止并复用，停滞约30002–30003ms且空闲不误判；18HTTP/12WS握手。消费者显式放宽，堆正增量/完整平台仍未验。 |
| v3.47 | 2026-11-16 | 同alpha.8五轮流资源关联通过：190HTTP/130WS握手，16连接、16/64消费者、接收/发送边界与跨协议single-flight留证。堆仍正增长，32MiB/默认30秒及完整平台继续未验。 |
| v3.47 | 2026-11-16 | 同alpha.8五source真实生成调用三轮512/8/64关联验证通过，293次HTTP；取消/逻辑超时不提前归还共享工作，认证失败记录满额不淘汰、失效后复用。完整流profile/长期/平台仍未验。 |
| v3.47 | 2026-11-16 | 同alpha.8 HTTP2不同query三轮默认8/128/15000ms边界通过：24个超额拒绝、360个排队超时、24个在途取消，27次实际HTTP2请求；保留相同URL未达标及检查器失败，完整profile/平台仍未完成。 |
| v3.47 | 2026-11-16 | 同alpha.8真实生成调用及16阶段堆阳性已分析：去重单个/全部取消、上下文释放和unknown显式同key重试通过原ID/Map/Set/网络对照；首轮失败12快照保留，完整资源/平台仍未验。 |
| v3.40 | 2026-11-15 | alpha.8同SHA完成独立JS/TS安装/生成/Chrome自动boot、20份迟到响应快照和templ双UI类型/生产/UI/请求；旧体进入策略与最终交付均为0。alpha.7冻结，DEV-16/完整平台及资源矩阵仍未完成。 |
| v3.39 | 2026-11-15 | 同alpha.7/Chrome十阶段迟到响应拒绝最终交付，但半响应旧体曾进入宿主策略；源码已补解码后会话/取消校验，45项恢复及639项完整回归通过。旧归档不变，修复后新候选/Chrome/templ仍待验。 |
| v3.38 | 2026-11-15 | 同alpha.7/Chrome157.0.8103.52完成成功刷新与同实例上下文失效十阶段堆对照：成功Task释放，有效Record保留至失效；迟到回调阻断后Task/失效Record释放，同实例新会话调用成功。13项单测及旧HTTP/WS/SSE只读回归通过；幂等/去重、长期和平台仍未验。 |
| v3.37 | 2026-11-15 | 同alpha.7/Chrome157.0.8103.52完成HTTP与刷新八阶段阳性：排队取消不发网，销毁调用终止与宿主回调实际结束分开，Task/Record原ID按阶段释放；10项单测及WS/SSE只读回归通过。成功刷新/上下文/整夜/平台仍未验。 |
| v3.36 | 2026-11-15 | 整理11月12日SSE四阶段快照：state/hub/直接队列帧为0/0/0→1/1/3→1/1/0→0/0/0；原始弱候选0/10/1/1独立保留，模板不冒充消息，实际ID释放已核对。9项单测和WS只读复核通过；其他对象/平台仍未验。 |
| v3.35 | 2026-11-12 | Chrome157同alpha.7完成WS堆指纹阳性/关闭/宿主释放四阶段：state/hub/frame为0/0/0→1/1/3→1/1/0→0/0/0，按实际ID验证；其他协议/平台仍未验。 |
| v3.34 | 2026-11-12 | 延长暖场至至少180秒、观察至720秒，原门槛分别复核两个固定窗口；enabled：两个固定窗均达标（600秒=observed-window-plateau，720秒=observed-window-plateau）；never-enabled：两个固定窗均达标（600秒=observed-window-plateau，720秒=observed-window-plateau）。整夜/平台矩阵及完整验收仍未验证。 |
| v3.33 | 2026-11-09 | 同alpha.7直接CDP三组各10分钟持续压力，开启组本窗未稳定、同页关闭组本窗JS/backing达标、从未开启组本窗未稳定；owner关闭Network回收记录、异会话关闭无效，整夜/平台/完整验收仍未验证。 |
| v3.32 | 2026-11-09 | 同alpha.7实际三快照及非weak路径定位本批主要增长为浏览器Network记录和V8代码/分配元数据；六轮228HTTP/156握手归零，长期/平台与无泄漏证明继续未验。 |
| v3.31 | 2026-11-09 | 同alpha.7实际Chrome补32MiB精确边界和默认30秒停滞/空闲对照；堆快照因自动审批额度限制未执行，保留链与完整校准待验。 |
| v3.30 | 2026-11-09 | 同包真实Chrome两批各5轮流默认边界/原生发送/跨协议刷新及重复堆，Timing清理未消除增长；保留链/完整校准待验。 |
| v3.29 | 2026-11-09 | 同包默认512/8/64、物理任务寿命与失败记录补验；正堆增量持久化，完整流/长期/平台仍待验。 |
| v3.28 | 2026-11-09 | 四入口同包Chrome/认证/错误及HTTP/SSE/WS有限容量补验；不把逻辑接纳写成在途或生产内存保证，完整校准待验。 |
| v3.27 | 2026-11-09 | 完整规范生产与双顺序冷暖补验，修正原型预加载；B满足样本预算、C首期暂缓，行为等价性/资源仍待验。 |
| v3.26 | 2026-11-09 | E10/DEV-16开始预预算生产入口实验；五接口样本不决定lazy交付，冷暖/大规范/资源继续待验。 |
| v3.25 | 2026-11-09 | alpha.7真实Chrome生命周期/卸载及templ同包双UI补验；完整平台/协议/资源仍未验收，DEV-16接续。 |
| v3.24 | 2026-11-08 | alpha.7同一tarball独立JS/TS准备及安装包Node协议验证；浏览器/templ仍alpha.6历史范围，完整E/AC继续未完成。 |
| v3.23 | 2026-11-08 | DEV-14嵌套相关map、128分支有界生成与严格可选/协议矩阵补验；保持默认原体及新包/templ/平台未验边界。 |
| v3.22 | 2026-11-08 | DEV-14可选投影、同源类型/执行计划与报告/只读基线形成源码证据；记录嵌套相关性技术限制，不冒充整项验收。 |
| v3.21 | 2026-11-08 | DEV-13批量/显式去重/幂等上下文、生成header注入槽与真实宿主类型/HTTP局部验证，完整新包/服务端持久化/平台仍待验。 |
| v3.20 | 2026-11-08 | WS/ticket、跨协议刷新与有界消息新增源码/Chrome证据；服务端实施契约明确票据/代理及原生日志边界，完整新包/平台仍待验。 |
| v3.19 | 2026-11-08 | 已识别HTTP/SSE客户端比较补齐，方法双变/旧调用反例固化；修复v3.17/v3.18误入地图并补回修订，更新当前版本。 |
| v3.18 | 2026-11-08 | 生成.stream/三入口/正式CLI与宿主部分验证，SSE客户端比较及协议技术缺口单列，不新增架构排除决定。 |
| v3.17 | 2026-11-07 | DEV-12新增SSE源码及有界消费者的部分证据；生成流/WS/ticket/新包/平台/templ仍待完成，无新架构决策。 |
| v3.16 | 2026-11-07 | RuoYi服务恢复后的真实规范/选定生成接口/双UI原体与策略补验归档，8080不可达限制解除；无新SDK决策或完整验收声明。 |
| v3.15 | 2026-11-07 | DEV-15同包templ双UI/真实生成/类型/生产浏览器验证留证；SDK包保持alpha.6原摘要，台账同步且整轮未验收。 |
| v3.14 | 2026-11-07 | DEV-11安装/自动boot与同包JS/TS/Chrome局部验证落地，同步契约/台账版本；完整E/AC、SSR客户端、平台/templ及流仍待验，不新增决策。 |
| v3.13 | 2026-11-07 | DEV-10 HTTP受控刷新/安全重放本机验证落地，更新契约版本及来源；跨流/新包/浏览器/templ仍待验，不新增决策。 |
| v3.12 | 2026-11-07 | DEV-09认证要求/材料分链、scheme/adapter和外部来源标识落地；31项专项、两source/两origin真实生成宿主调用留证，完整恢复/安装/平台仍未验收。 |
| v3.11 | 2026-11-07 | E17本地F01–F38逐项证据、多方言/读写上下文与真实生成宿主调用；补历史快照读取和方言上下文诊断，禁网与引擎失败留证；跨平台/新包仍未验收。 |
| v3.10 | 2026-11-07 | 已知HTTP生成ABI的客户端类型比较接入实际G/新G、四入口及真实消费者，更新领域地图和任务证据；223项本机回归，E17平台/投影/安装/templ仍未验收。 |
| v3.9 | 2026-11-06 | DEV-07补方向性规则/报告、Swagger原文映射及真实规范变更/生成类型/HTTP闭环，更新领域地图和阶段证据；完整client/E17/新包/templ仍未验收。 |
| v3.8 | 2026-11-06 | 请求encoding/参数编码进入真实生成、类型、HTTP和CLI验证；更新领域地图与受控支持/平台失败边界，无新公共字段，安装/templ未验收。 |
| v3.7 | 2026-11-06 | 同步Q6/R1多媒体响应的局部实现、实际类型/CLI/协议证据及领域版本；不新增决策/API，完整媒体/安装/templ仍未验收。 |
| v3.6 | 2026-11-06 | 关联Q9 Git文本持久化/实际规则与事务的本机实现证据，同步领域版本地图；不新增产品决策/命令/配置字段，跨平台/安装/templ仍未验收。 |
| v3.5 | 2026-11-06 | 用户确认规范化R3的内部全路径ID与公开分组短名边界，细则归域契约；同步地图与本机实现证据，C/E/AC编号及自主采用保持，不计安装/templ/平台已验收。 |
| v3.4 | 2026-11-05 | 用户采纳 R3-3/C39：浏览器统一阻断、Node 默认拒绝及显式同源逐跳读取；同步错误/宿主/服务端与 RD01–RD28、AC-143–AC-154/E26，持久化协议探针并区分待验收，不开始 SDK 实现或 CI。 |
| v3.3 | 2026-11-04 | 用户采纳 C38 三项收敛：SSE 按实际留存计量、消费者/句柄分层终止、共享任务实际结束归还与有界失败记录；首期不跨句柄池化。新增 RL31–RL44/AC-131–AC-142/E25 和有限模型记录，保留 R3-3 待定、无实现/CI。 |
| v3.2 | 2026-11-04 | 用户采纳 R3-2/C37：资源算法独立契约、现有声明增量扩展、宿主配置及错误提示，新增 RL01–RL30/AC-119–AC-130/E24；容量仅为待测 profile，仅余 R3-3 待确认，未实现或进入 CI。 |
| v1.0 | 2026-10-21 | 汇总本轮已确认的产品诉求与建议架构，区分现状、目标和待验证项，补充流程图及分阶段规划。 |
| v1.1 | 2026-10-22 | 澄清“无 AE 定义”和“完全没有接口规范”的区别；补充当前 ky/fetch 传输关系及原生 Fetch 方案建议。 |
| v1.2 | 2026-10-22 | 补充同一 origin 内登录接口的 operation 级匿名认证和 token 获取流程。 |
| v1.3 | 2026-10-22 | 明确公开 operation 的规范标注不等于宿主逐次调用配置；增加规范不可修改时的 operationId 覆盖方向。 |
| v1.4 | 2026-10-22 | 根据用户意见调整 HTTP transport 方向：保留 Ky 作为 AE 内部传输依赖，由 AE 负责稳定的 SDK 策略契约；明确不追求完整复制 Ky API。 |
| v1.5 | 2026-10-22 | 澄清已有 OpenAPI/Swagger 时优先可纳入 AE `nds-api` source 工作流；宿主独立维护 Orval 仅是选择绕开 AE 流程时的可选路径。 |
| v1.6 | 2026-10-22 | 冻结 `nds-api` 为宿主主入口、Orval 为 AE 内部 API 生成支撑工具、Ky 为 HTTP 底层依赖；修正遗留 Fetch/独立 Orval 决策，并补充变更门禁及 source/origin、安全方案边界。 |
| v1.7 | 2026-10-22 | 按用户确认将目标改为从头重做 AE；旧代码可完全忽略，不作为需求来源、迁移/兼容目标或失败回退。仅保留已确认的产品诉求与架构决策。 |
| v1.8 | 2026-10-22 | 将变化治理限定为开发环境：支持发现远端变化和提示；拉取到候选版本后生成变化报告；是否采用并覆盖由使用者决定。固定宿主生成 API 目录为 `src/api/<sourceId>/` 并纳入 Git 管理。 |
| v1.9 | 2026-10-22 | 明确生成 `sourceId` 绑定逻辑 `originTag`，运行时再从部署配置解析浏览器可访问的 `baseURL`；OpenAPI `servers` 不直接决定运行时请求目标。 |
| v2.0 | 2026-10-22 | 固定宿主根目录声明式 JSON 配置作为 source/tag/origin 的单一输入；`nds-api` 据此校验并生成/更新 AE 管理的 API 文件与运行时注册清单，宿主手工配置不被静默改写；实际环境 `baseURL` 仍由部署运行时配置提供。 |
| v2.1 | 2026-10-23 | 将认证目标固定为“宿主提供凭据、AE 按 OpenAPI security scheme 注入”的分层契约；补充 security requirement 解析、浏览器限制、未支持 scheme 的失败行为和阶段验收要求。 |
| v2.2（部分） | 2026-10-24 | ① §3.1 变化治理默认路径改为 **`pull → apply`**：`apply` 是唯一"采用 + 推进基线"入口，`diff` 为独立命令（不作 `apply` 的 flag），`generate` 只读基线、永不读候选，`discard` 为反向操作；② §10/§12 相应表述同步；③ 阶段 A 冻结项补命令集（七条命令），阶段 B 验证补 `tsc --noEmit` 失败不推进基线；④ §14 已固定项补 CLI 默认路径；⑤ §6.1 认证的"规范改不动"逃生口定为 **`operationPolicy` 进 schema v1**（键 `"<METHOD> <path>"`，值 `auth`/`responseType`/`reason`），详见[《`operationPolicy` 设计阐述》](../archive/request-api-ae-operation-policy.md)；⑥ **新增 §0 文档地图，本文正式成为全部设计文档的唯一入口**：§0.1 本文与七份配套文档的分工表 + 六份背景参考文档、§0.2 按角色的阅读路径、§0.3 回填状态表（哪些已进正文、哪些还在外部）、§0.4 "结论进正文、论证留外部"的纪律、§0.5 按依赖排序的回填计划（B1 可立即做 / B2 待 Q1–Q3 / B3 待 Q5–Q9 / B4 待 Q10）、§0.6 术语消歧表（`schema` 三义、`schema v1`、`origin`、`group`、基线/候选/锁定名）；头部状态由"确认稿"改为"架构基线 · 唯一入口"；其余六份文档头部统一加"所属体系：入口是本文"的返回指引。⑦ **A1 草案完成**：[配置 schema v1 详解](./request-api-ae-config-schema-v1.md)，10 个字段逐项说明 + RuoYi/Petstore 两个完整实例 + 13 条校验清单；纠正一处依赖判断——**A1 不受 Q3/Q4 阻塞**（构建期配置不含运行期认证细节），故从 B3 前移到 B2。其余 v2.2 内容（A1/A4/A6/A8/A11）待 Q 落定后补。 |
| v2.3 | 2026-10-24 | **B1 批次回填完成：四项与 Q 无关的草案全部并入正文**，本文从"索引页"变为真正的基线。① **A5 → §7 重写**：新增 7.1 默认返回业务数据 / 7.2 一个基类 + 八个 `kind` / 7.3 用 `kind` 判定不用 `instanceof`（跨 realm 会失效）/ 7.4 错误上下文与四条脱敏硬规则 / 7.5 重试归属表 / 7.6 完整响应模式（当时仅在 http 提供，已由 v2.12/Q6 修订）；② **A9 → §8 重写**：新增 8.1 分工 / 8.2 SSE 契约（不用 `EventSource` 的唯一原因是不能设 `Authorization`、`Last-Event-ID` 由 AE 维护、退避 `1s/2s/4s/8s/16s/30s`、**不保证不丢事件**必须写进文档）/ 8.3 WS ticket 五步流程 + "只重试一次" / 8.4 `.stream()` 而非普通函数 / 8.5 生命周期与 SSR；③ **A7 → §1 + §12.1**：§1 收敛"旧代码可完全忽略"这句过宽表述（忽略的是 `ae/src/**` 的 API 实现，不是整个仓库），§12.1 当时列出三处增补，其中 `quality.yml` API 门禁已由 v2.5 明确撤销；④ **A10 → §9 + §11.1**：§9 拆为 9.1 两个并发是两回事 / 9.2 取小规则（`min(helper, origin)`，helper 只能收紧不能放宽，含"设了 10 还是 4"的解释义务）/ 9.3 重试重新排队不占槽位 / 9.4 取消与结果形态；§11.1 新增幂等键归属表（谁生成、怎么传、重试沿用同 key、key 属于请求不属于槽位、后端责任）；⑤ §0.3 状态表四项由 ⏳ 改 ✅，§0.5 回填计划 B1 四行标记完成。 |
| v2.4 | 2026-10-24 | **文档收敛：架构文档从 11 份压到 6 份**，本文仍是唯一入口。① 新增 [`docs/archive/`](../archive/README.md)：评审（874 行）、`operationPolicy` 论证（430 行）、六项草案增补稿（582 行）、zy-api 调研、v1/v2 状态、handoff 六份移入，加"已归档、不再维护"横幅与去向表——**信息零丢失，只是退出必读范围**；② **`operationPolicy` 的契约级内容正式并入契约 §0.4**（七层优先级链、`auth:'none'` 的表面矛盾、生成期固化），字段定义留在配置参考 §3.8；③ **A2/A3 抽出为独立文档** [`spec 管线`](./request-api-ae-spec-pipeline.md)（269 行），不再"待并入 §3.1"——细节量超出基线粒度，硬塞会让基线变成手册；④ §0.1 文档地图改为"五份活跃文档 + 三份治理文档 + 归档区"，§0.2 阅读路径同步，§0.5 由"回填计划"改为"剩余工作"（B1/B2 已清空，只剩 Q 阻塞项）；⑤ 待决策清单从 222 行压到 202 行：Q1/Q2 的论证压成结论 + 一句理由，A 类已完成项一行带过；⑥ 顺手修掉 `.gitignore` 整目录忽略 `.nds-api/` 的 bug（会让基线丢失、`diff` 失效），`host-usage-guide` 同步。 |
| v2.5 | 2026-10-25 | 按用户确认将 `nds-api` 变化发现、报告、采用与生成流程限定为开发者本地工作流。删除 §12.1 的 `.github/workflows/quality.yml` API 检查门禁；生成目录纳入本地 TypeScript 检查范围，不增加 CI 自动检查、批准或门禁。同步配置 schema、API 契约、spec 管线与待决策清单中的相关表述。 |
| v2.6 | 2026-10-25 | 明确首期规范输入支持 Swagger 2.0、OpenAPI 3.0.x 和既有的 OpenAPI 3.1.x；Swagger 2.0 必须先转换为规范化管线使用的 OpenAPI 3.0 形态，转换错误需给出可定位的提示。同步配置说明、spec 管线和宿主指南。 |
| v2.7 | 2026-10-25 | 将 `apply` 的“原子替换”更正为可恢复事务：记录提交阶段与前后 hash，保留旧输出/baseline 备份，命令启动时自动恢复；状态不明时停止写入并保留现场。同步 spec 管线、API 契约和宿主指南。 |
| v2.8 | 2026-10-25 | 重写 WebSocket 认证契约：定义 ticket endpoint 及 `AUTH_EXPIRED`/`AUTH_INVALID`/`FORBIDDEN` 机器码，区分握手期不可判定错误和连接建立后的 4401/4403，明确重试上限、脱敏和宿主错误提示。 |
| v2.9 | 2026-10-25 | 采纳 Q3 受控认证恢复：新增 §6.3，上下文隔离、会话/凭据版本、安全重放及失败处理以契约 §0.8 为唯一细则；同步重试表、SSE/WS、C18/E8 及宿主手册，明确语义已定但尚未实现。 |
| v2.10 | 2026-10-25 | 采纳 Q4：默认不注入、业务确定操作边界、AE 可选 helper，细则集中契约 §0.9；明确服务端并发原子防重、内容冲突、保存结果、故障恢复及过期协议，登记 C19/E9 并同步宿主示例。 |
| v2.11 | 2026-10-25 | 采纳 Q5 默认静态/source 独立入口与无 Proxy 的显式 lazy 预留，细则集中契约 §7.2；E10 用实际生产构建决定首期 lazy，撤销 100 KB 推断；同步依赖/元数据边界、剩余决策及修正 SSE stream 误挂 Q5 的表述。 |
| v2.12 | 2026-10-25 | 按 Q6 撤销“完整响应只在 http”限制，统一默认 TData 与可选 HttpResult（body/data/status/headers/url）；保留原始响应/投影双视图，字段类型提示列 AC-16–AC-20/E11 硬验收，同步 C11/C21 及相关文档。 |
| v2.13 | 2026-10-25 | 按 Q7 正式提供 createGeneratedApi(instance)，默认单实例多 origin；明确执行上下文贯穿/禁止回退、实例资源与销毁/重建、Q5/Q6 兼容，登记 C22/AC-21–AC-25/E12，共享工厂产物纳入项目锁/恢复；Q8 平台范围仍待定，A6 可汇总。 |
| v2.14 | 2026-10-25 | 按 Q8 方案 B 固定现代浏览器目标、SSR 宿主仅客户端接入和显式工厂的同页多应用；明确借用/专属实例所有权，排除首期服务端 SSR 请求与特定框架完整适配，登记 C23/AC-26–AC-30/E13，剩余 Q9–Q13。平台细则集中于契约 §0.12，其余文档分别保留范围摘要、接入步骤和本地验收职责。 |
| v2.15 | 2026-10-25 | Q9 采纳宿主优先/AE 固定 Oxfmt 兜底、最终路径预览格式化、LF/稳定头及保守差异；A4 清单/manifest v1 已进契约 §7.4，generate/preview 不改基线，受管产物同事务；同步 formatting 可选字段及 C24/AC-31–AC-36/E14，剩余 Q10–Q13，不增加 CI。 |
| v2.16 | 2026-10-25 | Q10 明确 zy-api 仅作产品参考、不考虑迁移，撤销 A8 映射表/指南/codemod/旧调用兼容与迁移验收，登记 C25；更新文档地图、边界及剩余工作为 Q11–Q13、A6/A11，不修改新架构既定生成与运行时能力。 |
| v2.17 | 2026-10-25 | Q11 按用户纠正关闭重复决策，候选建议统一沿用 .nds-api/suggested/sourceId；同步契约 §9.3、入库/生效边界及修订地图，登记 C26，剩余 Q12–Q13；A6/A11 和既有验收继续待执行。 |
| v2.18 | 2026-10-26 | Q13 按原始响应优先/宿主可选策略定案，统一运行期配置及局部替换/关闭，分类与解包独立且保持准确类型；修正 HTTP 优先级及原始错误体/日志边界，登记 C27/AC-37–AC-44/E15，仅 Q12 待决策，无 CI；实现未验收。 |
| v2.19 | 2026-10-26 | Q12 采纳首期不做周期检查，保留手动一次性 check；清理可选周期检查/频率待定及待确认表述，同步契约 §0.2、宿主入口和 C28。Q1–Q13 全部已定、待决策项归零，A6/A11、实现与本地验收仍未完成，不进入 CI。 |
| v2.20 | 2026-10-26 | 完成 A11：§14 四项历史问题按最新决策回填结论/契约链接，单列 U14-1–U14-4 未明确细节及归属；清理重复待确认、运行时注册表、过期 source 示例与 discard 图，A 待补文档仅 A6，既有 Q/C/E/AC 和实现验收状态不变。 |
| v2.21 | 2026-11-01 | U14-1 按已确认方案补齐：分层/集合诊断不改变路由，条件前缀提示和 Orval 隔离集中契约 §0.4.2/管线 §1.9；登记 C29/AC-45–AC-52/E16，未明确项剩 U14-2–U14-4，更新地图/状态与配置/宿主入口，仅文档设计完成，无 CI。 |
| v2.22 | 2026-11-02 | U14-2 用户确认：方向性规则/证据、独立生成影响、报告 v1/schema/样本及非敏感复现输入集中 spec 管线 §2.7–§2.11；登记 C30/AC-53–AC-60/E17，剩余 U14-3/U14-4，更新文档地图及状态，无 CI，未启动实现。 |
| v2.23 | 2026-11-02 | U14-3 用户确认：A6/契约 §15 与声明附件确定符号、认证/provider 双链及首期范围、自动客户端 boot 与 manual/所有权；同步地图和指南，清理旧待定/认证键/元数据计数，登记 C31/AC-61–AC-70/E18，A 待补为 0、U 仅余 U14-4，无 CI，未启动实现。 |
| v2.24 | 2026-11-02 | 用户确认 U14-4：自定义 JSON v1/schema/转换与子集/诊断/样本独立为唯一契约；新增 spec.format，复用 OAS3.1/Orval/采用与类型主线；同步地图/宿主指南，登记 C32/AC-71–AC-80/E19，A/U 待补为 0，未开始实现，无 CI。 |
| v2.25 | 2026-11-02 | 完整梳理重构文档：统一阅读入口/语义归属/状态和端到端图，修正两层示例、数据默认值与实施阶段混用；历史调研移归档，补齐 E1–E19 依赖规划；发现 U15 三项口径缺口单列，未新增已确认决策或开始实现，无 CI。 |
| v2.26 | 2026-11-02 | 用户确认 U15-1：显式 alias/命名锁/接受参数与 generate/preview 分工、纯命名候选和双视角报告集中契约 §5/管线 §2.13；同步地图/宿主步骤和状态，登记 C33/AC-81–AC-90/E20，U 仅余 U15-2/U15-3，未实现，无 CI。 |
| v2.27 | 2026-11-03 | 用户确认 U15-2/C34：默认完整响应体及自动类型为主路径，可选高级 unwrap 的精确语法/同源编译/诊断与机器附件已补；登记 AC-91–AC-100/E21，同步文档地图/宿主与状态，仅 U15-3 未明确，无 CI，未实现。 |
| v2.28 | 2026-11-03 | 用户确认 U15-3/C35：CLI 读取/选择默认与状态、模板 init/pull 建议、单 source JSON/退出与批次恢复由唯一契约维护；新增 CL01–CL40/AC-101–AC-112/E22，地图/宿主/状态同步，当前 A/U 为 0，未实现，无 CI。 |
| v3.0 | 2026-11-03 | 用户要求再次核对后形成全新实施架构稿：无新增必需产品决策，归档 v2.28 全文；从定位/协作/模块/数据流到 A–F/templ/E–AC 重写，纠正可由 C31/Q3/Q4/标准消解的旧残留，增加 C1–C35 覆盖及实验边界；不新增 C/E/AC，不开始实现或 CI。 |
| v3.1 | 2026-11-03 | 用户采纳红队第一项，新增 C36/AC-113–AC-118/E23；生成物自身合法性强制阻断，宿主调用影响仅报告、自主采用；精确行为归管线 §2.15/公共 CLI，修正“无新增产品边界”结论，另两项评审问题仅登记未确认。未实现或进入 CI。 |
