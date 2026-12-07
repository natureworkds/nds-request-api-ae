# NDS Request API AE

同alpha.13补100秒暖场/交付对照及35秒单PID控制，15普通响应均在归档绑定Page/Frame/Task、PID492实时仍0。精确确认宽读取器丢2387/879688条；准入获允且去掉宽订阅仍未恢复，底层原因未确认。纠正辅助进程标签，19自然404身份仍未验，RL30未达标，Windows最后。 [延时/准入/丢消息对照](docs/verification/dev16-alpha13-safari-log-delivery-20261207.md)

同alpha.13普通进程10UI为8过2败（288HTTP/200WS）；模块图无静态环，捕获Ant托管期Naive入口404，七依赖可导入。五组无SDK最小复现显示入口/依赖404恢复边界不同，根因未闭合；RL30未达标，Windows最后。13d7f4b/9cec55dc已在连接恢复后补推送。 [本轮依赖图与对照](docs/verification/dev16-alpha13-safari-graph-20261206.md)

6102ace/babe37bc已推送；同alpha.13确认普通Safari因非自动化启动模式拒绝会话。经授权退出后由驱动启动，共享/每UI新建/保留旧标签反序12UI全过（432HTTP/300WS、6会话各DELETE一次）。退出前固定origin7次Naive模块导入失败保留，原生控制9过7败（324HTTP/225WS）；RL30仍未达标，Windows最后。 [本轮对照](docs/verification/dev16-alpha13-safari-modules-20261205.md)

同alpha.13实际连接用户Terminal驱动：8次创建均HTTP500，45秒观测窗口确认驱动自身约30秒创建超时，真实会话行为未验证。原生控制固定origin为1通过/1失败，独立origin两UI通过，合计108HTTP/75WS；失败首次有Naive正确入口DOM和静态200证据。RL30仍未达标，Windows最后。 [Terminal对照实测](docs/verification/dev16-alpha13-safari-terminal-20261205.md)

f4c5945/ef7fc12c已推送；同alpha.13原生打开双UI两轮4次通过（144HTTP/100WS）。共享/新建驱动仍在POST /session超时；已定位AppIsReady之后的阻塞阶段，GUI bootstrap仅线索，严格会话对照未验证。旧反例及RL30未达标保留，Windows最后。 [驱动诊断与待验步骤](docs/verification/dev16-alpha13-safari-driver-20261205.md)

5f40b99/18463d1b已推送；同alpha.13固定origin重复41次UI，40通过/1失败（反转后Naive入口未挂载），1440HTTP/1000WS；WebDriver开关/认证已确认，重启前后POST会话均超时，严格会话对照未验证。旧失败保留，RL30仍未达标，Windows最后。 [固定origin与原生会话记录](docs/verification/dev16-alpha13-safari-sessions-20261205.md)

e6181d7/01c0e1f9已推送；同alpha.13的Safari隔离11组/21次UI均通过（756HTTP/525WS），12次独立origin；修正夹具缺资源仍200的问题。原Safari根因未确认、反例保留，RL30整项仍未达标，Windows未验。 [Safari隔离与复验](docs/verification/dev16-alpha13-safari-isolation-20261204.md)

071d4be/8aba5b04已推送；同alpha.13的RL01–RL44为43达标/1未达标/0未验证，24组1234HTTP/101WS、55项安装包Node通过；RL30本机4版双UI通过，Safari Ant原模式启动失败仍open，诊断轮不覆盖；完整平台及Windows未验。 [逐项矩阵](docs/verification/dev16-alpha13-rl-matrix-20261204.md) DEV-16/17/18继续开发中；alpha.13长期堆、入口预算另验，不继承旧候选。

431c59c已推送；同alpha.13通过SSR的Chrome/Safari开发生产与templ双UI安装/生成/类型/生产/浏览器，共32HTTP/4WS；六基线九TS不变，失败与CLI partial保留，Windows仍未验证。 [本轮同包实测](docs/verification/dev17-alpha13-client-hosts-20261204.md) DEV-11/15/16/17/18继续开发中；下一步先定位Safari Ant启动失败，再补alpha.13本机资源/平台，不继承旧候选验收。

f7dbac0已推送；alpha.13补齐公开枚举值空间比较，20/667回归、同包TS/JS安装、8组变更及实际alpha.12 G对照通过，共36HTTP。旧失败保留，Windows及新候选完整平台矩阵未验证。 [修复与新候选证据](docs/verification/dev17-alpha13-enum-values-20261204.md)。

ae619a6已推送；同alpha.12补E3八组生成、32类型反例和16次HTTP，确认命名扩展被消费；公开枚举常量值空间比较已测未达标，首轮夹具失败保留，Windows仍未验证。 [E3实测与缺口](docs/verification/dev17-alpha12-enum-extensions-20261204.md)。

56090f0/d6ffa38已推送；同alpha.12受控声明配置完成SSR的Chrome/Safari开发及生产复验，最终显式pnpm10.29.2为24HTTP/4WS、服务端零I/O与结束归零；保留缓存失败和工具版本偏差，Windows仍未验证。 [SSR本轮证据](docs/verification/dev17-quasar-strict-ssr-20261204.md)。

已提交审计夹具空安装往返通过；撤回Build/Core/两补丁分别以52/15/67条Quasar错误被拒绝，恢复后0正例/11反例；补丁变化冻结拒绝和旧输出不覆盖均通过。Windows仍未验证。 [本轮证据](docs/verification/dev17-quasar-profile-guards-20261204.md)。

c61b082已推送；完整Quasar声明在版本锁定与两份定向补丁的独立配置下通过0正例/11反例，新空安装、Vue检查、构建及Chrome生成调用通过。原11/69/75失败、Windows未验及未补丁边界保留。 [处理方案](docs/verification/dev17-quasar-strict-solution-20261204.md)。

已推送3399ee8/fd5c4d0；同alpha.12七项Quasar类型依赖补齐实验仍未达标（11→69条上游诊断），独立生成模型严格编译0错误；Safari三轮通过，原失败和Windows未验边界保留。 [本轮证据](docs/verification/dev17-alpha12-quasar-completion-safari-20261203.md)。

同alpha.12在最新执行器下通过SSR开发/生产、隔离templ双UI及Firefox124/161与Safari27.2共15组回归；工具失败与Windows未验证边界保留。 [本轮证据](docs/verification/dev17-alpha12-host-browser-recheck-20261203.md)。

补齐Windows浏览器验收入口的路径、IPC清理与BOM配置，冻结alpha.12本机真实生成调用复验；Windows原生执行仍未验证。 [本轮记录](docs/verification/dev18-alpha12-browser-entry-adapter-20261203.md)。

2026-12-03 已补Windows执行前置复核和同alpha.12本机复验，external模式无需客户端JDK/JAR，RL30需显式指定alpha.12。 [本轮记录](docs/verification/dev18-alpha12-windows-readiness-20261203.md) · [Windows执行手册](docs/verification/dev18-alpha12-windows-handoff.md)。

2026-12-01：[Windows私密迁移操作说明](docs/verification/ruoyi-windows-migration.md) · [本机制包/恢复/真实联调证据](docs/verification/ruoyi-windows-migration-20261201.md)。提供RuoYi JAR、数据库和配置的本地私密包，改造真实联调为可配置跨平台入口；敏感内容不入Git，Windows实际验收未完成。

2026-12-01：[DEV-18 alpha.12一致性审计与Windows交接清单](docs/verification/dev18-alpha12-handoff-20261201.md) · [Windows手册](docs/verification/dev18-alpha12-windows-handoff.md)。已完成25项导出/8份公开声明与冻结归档一致性核对及台账零断链审计，macOS端同包与真实RuoYi有效token验证收口，Windows留到最后。

2026-12-01：[alpha.12 templ双UI真实RuoYi有效token联调](docs/verification/dev15-alpha12-templ-ruoyi-live-20261201.md)。同一冻结alpha.12构建`../nds-web-templ` Naive UI与Ant Design Vue双生产SPA（同级仓库零改动），在Chrome 158对接真实`RuoYi-Vue-Plus`(:8080)完成公开/缺凭据/原始401/策略拦截/有效JWT读取`admin`与真实`logout`失效联调（JWT不落盘）；Windows最后。

2026-12-01：[alpha.12真实RuoYi有效token鉴权与登出失效](docs/verification/dev17-alpha12-ruoyi-live-auth-20261201.md)。同一冻结alpha.12在macOS启动本地`RuoYi-Vue-Plus`(:8080)并结合`ruoyi-plus-soybean`参数完成Chrome 158公开/缺凭据零发网/加密登录真实JWT访问`getInfo`/`getRouters`/错误`Clientid`拒绝与`logout`失效闭环（8HTTP、JWT脱敏不落盘）；Windows最后。

2026-12-01：[alpha.12公共运行行为、认证双链与复杂生成模型](docs/verification/dev17-alpha12-runtime-behavior-20261201.md)。同一冻结alpha.12完成71模块审计与Chrome 158公共生命周期、ApiError脱敏、认证双链全scheme、helpers及unwrap/多媒体/urlencoded/multipart/SSE/WS闭环（40HTTP/1SSE/1WS、活动连接归零）；有效token未验证，Windows最后。

2026-12-01：[alpha.12五版同源iframe与重连销毁](docs/verification/dev17-alpha12-iframe-realms-20261201.md)。同一冻结alpha.12在Chrome119/158、Firefox124/161、Safari27.2完成同源iframe隔离、共享SSE/WS与重连/ticket在途销毁四组套件（95HTTP/53SSE/55ticket/45WS、活动连接归零，已卸载Firefox镜像）；Safari 1/1通过并保留alpha.11 DOM-only间歇边界，有效token未验证，Windows最后。

2026-12-01：[alpha.12五版生成响应与错误模型](docs/verification/dev17-alpha12-browser-responses-20261201.md)。同一冻结alpha.12在Chrome119/158、Firefox124/161、Safari27.2完成55次真实生成HTTP调用（分页/Blob/204/多状态窄化/404守卫/手写http匿名与拦截，活动连接归零）；有效token未验证，Windows最后。

2026-12-01：[alpha.12五版能力诊断](docs/verification/dev17-alpha12-capabilities-20261201.md)。同一冻结alpha.12在Chrome119/158、Firefox124/161、Safari27.2各通过23项能力诊断（115场景/活动连接归零）；有效token未验证，Windows最后。

2026-12-01：[Quasar 11条声明错误归属定位](docs/verification/dev17-alpha12-quasar-deps-20261201.md)。同一冻结alpha.12实测证明11条TS2307与仅导入`@quasar/app-vite@3.10.2`逐条1:1一致，AE全部自有声明0错误、6个非Quasar入口完整声明通过，保留原11/27失败证据；有效token未验证，Windows最后。

2026-11-27：[同包公共类型消费](docs/verification/dev17-alpha12-signatures-20261127.md)。alpha.12在新JS/TS宿主各通过42个反例；核心/生成API完整声明检查通过，Quasar完整依赖声明各11条错误未达标，完整E18仍未关闭。

2026-11-27：同alpha.12在新JS/TS宿主完成11个值入口、7个类型入口名称核对，真实CLI双后缀冲突4次拒绝且文件不变，18项钩子通过。[证据与首次夹具失败](docs/verification/dev17-alpha12-public-20261127.md)。完整类型语义/函数行为和平台未关闭，Windows最后。

2026-11-27：[alpha.12安装生命周期](docs/verification/dev17-alpha12-lifecycle-20261127.md)。新JS/TS含空格宿主安装/生成/构建及Chrome自动boot、HMR/manual/销毁和真实卸载通过，保护各21文件。其他平台/完整E18仍待验。

2026-11-27：[alpha.12长期窗口](docs/verification/dev16-alpha12-long-comparison-20261127.md)两组均达标；[生产入口](docs/verification/dev16-alpha12-entry-20261127.md)静态/source通过，lazy节省差81B且full首载超3049B，继续延期。原始失败保留，完整平台和自然GC/RSS仍未验。

2026-11-27：[alpha.12 RL30五版双UI](docs/verification/dev16-alpha12-templ-rl30-20261127.md)。10组360HTTP/250WS通过，32MiB、共享缓冲与显式卸载归零已验。RL30完整平台仍未验证，矩阵保持43/0/1，长期/性能继续待验。

2026-11-27：[alpha.12资源矩阵](docs/verification/dev16-alpha12-rl-matrix-20261127.md)。同包重跑24组浏览器/1233HTTP/101WS与55项Node：43项达标，RL30未验证。32MiB、默认30秒及失败响应堆释放通过；RL30的templ联合压力、完整平台/长期/性能仍待验。

2026-11-26：[alpha.12 SSR 与 templ](docs/verification/dev17-alpha12-client-hosts-20261126.md)。同包SSR五版开发/生产60HTTP/10WS，templ双UI类型/构建、各8项UI和共8HTTP通过。有效token与Windows未验，完整资源/长期/入口预算待同包复验。

2026-11-26：[alpha.12 SSE 同址并发修复](docs/verification/dev17-alpha12-sse-cache-20261126.md)。六处独立安装、真实生成与生产构建通过；Firefox124/161、Chrome119/158、Safari27.2基础与共享所有权十一轮109HTTP/5WS通过，74项源码回归通过。alpha.11反例保留，alpha.12完整资源/宿主矩阵仍待复验。

alpha.11 资源矩阵按完整样例计为 43 项已达标、0 项未达标、1 项未验证。RL30 的 templ 双 UI 本机压力已达标，完整平台仍待验。 [RL01–RL44 逐项证据](docs/verification/dev16-alpha11-rl-matrix-20261124.md)。

宿主默认使用静态总入口。页面只依赖一个数据源时，可按 source 独立导入。两种入口均通过同一 alpha.10 的本机生产预算，实验 lazy 继续延期。 [生产入口冷暖复验](docs/verification/dev16-alpha10-entry-20261122.md)。

2026-11-22 同 alpha.10 完成两组 180 秒暖场、720 秒观察。按原 600/720 秒窗口，开启 Network组双窗口达标，从未开启 Network组双窗口达标。原生 Network 记录分别为 21812 → 56483 → 102183 与 0 → 0 → 0。完整平台及自然 GC/RSS 未验证。 [长时对照报告](docs/verification/dev16-alpha10-long-comparison-20261122.md)。

2026-11-22：[alpha.10资源与清理后堆](docs/verification/dev16-alpha10-resources-20261122.md)：同alpha.10两组各三轮512/8/64及32MiB/默认30秒通过，316HTTP/12WS、各7类型负例与8堆快照留证；所跟踪对象清理而有限窗堆仍增，长时平台期未验证。

2026-11-19：[alpha.10共享刷新与物理流所有权](docs/verification/dev17-alpha10-ownership-20261119.md)：同alpha.10三个新安装/生成应用及四bundle严格类型/生产通过；Chrome11HTTP/1WS，三种single-flight卸载、共享物理SSE/WS与六次无效绑定隔离通过。原证据保留，完整资源/平台未验。

2026-11-19：[alpha.10 SSR与独立应用](docs/verification/dev17-alpha10-platform-20261118.md)：同alpha.10四处独立安装/生成/严格类型与构建通过；SSR双模式12HTTP/2WS、独立三应用9HTTP/四实例隔离通过。原证据保留，共享刷新/物理流及完整资源/平台未验。

2026-11-18：[alpha.10宿主接续](docs/verification/dev16-alpha10-hosts-20261118.md)：同alpha.10 templ双UI类型/生产/各8项及各4HTTP、6生成器通过，6基线/9API不变；独立JS/TS生命周期16GET/各21文件保护，templ依赖迟到响应10快照/7类型负例通过；完整平台/资源未验。

2026-11-18：[alpha.10控制额度修复](docs/verification/dev16-alpha10-control-20261118.md)：alpha.10修复满额ticket重复占额，WS31/完整659通过；同新tarball JS/TS安装/boot和RL09/10各三轮通过（867HTTP/39WS，另4boot HTTP）。同Chrome旧alpha.9仍三轮未达标；完整平台/templ等待验。

2026-11-18：[alpha.9 RL09/10满载与移交](docs/verification/dev16-alpha9-rl09-10-20261118.md)：同alpha.9两组各三轮，864HTTP/33WS/14类型负例；128业务单刷新与RL10固定移交通过，8个ticket满额结算重复记账三轮未达标。原失败保留，SDK/归档/templ不改，完整平台未验。

2026-11-18：[alpha.9 RL05–08队列与取消](docs/verification/dev16-alpha9-rl05-08-20261118.md)：同alpha.9 RL05–08两组各三轮：15秒累计队列不重置、1.7秒总期限、退避留存、9个迟到读体竞态及3000join通过；46HTTP/14类型负例。私有只读计数/读体注入/sharedWork128隔离边界明确，完整资源/平台未验。

2026-11-17：[alpha.9 RL22/23/34发送边界](docs/verification/dev16-alpha9-rl22-23-34-20261117.md)：同alpha.9 RL22/23/34三轮6种发送计量与真实bufferedAmount精确边界通过；18超大/75缓冲拒绝、3显式重试，健康消费者/生成SSE继续。15HTTP/9握手、7类型负例；完整资源/平台未验。

2026-11-17：[alpha.9 RL24/25心跳与终止](docs/verification/dev16-alpha9-rl24-25-20261117.md)：同alpha.9 RL24/25三轮心跳容量拒绝不伪报超时/刷新，正常网络重连对照通过；SSE/WS资源终止200ms无重连，9次原生close均无参。18HTTP/12握手与7类型负例，首轮类型失败保留；完整资源/平台未验。

2026-11-17：[alpha.9 RL26已发重试](docs/verification/dev16-alpha9-rl26-20261117.md)：同alpha.9 RL26三轮已发503后重试排队超时保留may-have-executed，未发接纳/排队为not-sent；POST不自动重放、SSE作用域与真实503模型通过。16HTTP/7+3类型负例，完整资源/平台不升级；下一项RL24/25。

2026-11-17：[alpha.9 RL27错误与提示](docs/verification/dev16-alpha9-rl27-20261117.md)：同alpha.9 RL27真实SSE/WS容量错误同对象、HTTP接纳/取消/422与JSON白名单通过；8类构造样本/10码宿主分支分列，4提示/1普通取消。保留Chrome目录复用启动失败，完整资源/平台未验；下一项RL26。

2026-11-17：[alpha.9 RL11预检](docs/verification/dev16-alpha9-rl11-20261117.md)：同alpha.9 RL11固定矩阵364反例均在凭据/I/O前拒绝；最小/相等限额、retry0及真实生成HTTP正向对照通过。完整资源/平台状态不升级，下一项RL27。

2026-11-17：[alpha.9 WS next/async监听](docs/verification/dev16-alpha9-ws-next-20261117.md)：同alpha.9 WS补RL19/RL21：100额外next拒绝、原等待者/登记复用/关闭正常；订阅前3帧未解码无隐式历史，2个宿主async回调未完成时仍可继续交付和关闭。2ticket/2WS通过；保留首轮匿名配置拒绝，完整RL/平台及堆保证仍未验。

2026-11-17：[alpha.9 SSE并发next](docs/verification/dev16-alpha9-rl19-20261117.md)：同alpha.9真实生成SSE补RL19：1个待决next加100额外调用均明确拒绝，原等待者只结算一次；小限额登记满额/归还复用、重复return及关闭后登记通过。1HTTP/2次发送、未捕获异常0；SSE固定样例不外推WS/任意竞态，完整E/AC未完成。

2026-11-17：[alpha.9 SSE显式checkpoint恢复](docs/verification/dev16-alpha9-rl29-20261117.md)：同alpha.9真实生成SSE补RL29：已交付ID100不推进宿主checkpoint90；资源终止后句柄closed，120ms无自动请求，宿主显式resumeFrom90，服务端收到Last-Event-ID90并回放91/100。2HTTP/4发送通过；内存样例不保证持久化或零丢失，完整E/AC未完成。

2026-11-17：[alpha.9 SSE慢消费者隔离](docs/verification/dev16-alpha9-rl35-20261117.md)：同alpha.9真实生成SSE补RL35：慢消费者局部溢出一次，健康及同伴句柄继续，消费者/连接额度可复用；3HTTP/8事件、峰值2连接和最终归零通过。小容量固定样例不等于默认生产profile；保留并发到达顺序汇总失败，完整E/AC未完成。

2026-11-17：[alpha.9 RL台账/双source](docs/verification/dev16-alpha9-rl-ledger-20261117.md)：按RL01–RL44登记同包证据/精确剩余边界；新补RL04双source共origin共享128留存（各100调用，拒72/取消128/复用2，3HTTP），另对安装包解析器/消费者执行8项Node组件测试。组件与浏览器证据分开，完整RL/E/AC不升级完成。

2026-11-17：[alpha.9四入口HTTP/留存](docs/verification/dev16-alpha9-parity-20261117.md)：同alpha.9四生成HTTP入口各12项行为及160突发接纳/取消/复用通过；69HTTP/2WS、无未捕获异常，7个共享类型负例通过。动态模块已静态引用，不算冷lazy；共享流缩小限额单列，完整跨协议组合/平台仍未验。

2026-11-17：[alpha.9本机矩阵/HTTP默认](docs/verification/dev16-alpha9-local-matrix-20261117.md)：补同alpha.9 HTTP默认8/128/15000ms三轮：24超额拒绝、360排队超时、24在途取消，27HTTP2请求/额度复用及7类型负例通过；汇总八份同包记录，仅做候选身份核对，不冒充重跑。lazy未达、Network原生增长及平台/完整profile缺项分列。

2026-11-17：[alpha.9生产入口/冷暖](docs/verification/dev16-alpha9-entry-20261117.md)：同alpha.9重新生成313+3接口、四生产构建/360冷暖样本和732夹具请求通过；最终磁盘字节复核后静态/source达预算，lazy节省7999字节、full首载35724字节，两项未达，继续延期。保留首轮钩子计量失败，完整行为/平台仍未验。

2026-11-16：[alpha.9双组有限长时](docs/verification/dev16-alpha9-long-comparison-20261116.md)：同alpha.9两独立Chrome进程完成180秒暖场/720秒观察，原600/720秒固定窗口：开启：本次JS/backing双窗口达标；从未开启：本次JS/backing双窗口达标；原生记录开启 21749→56400→104272；从未开启 0→0→0。保留沙箱首轮失败；完整长时/平台未验，SDK/归档/templ不改。

2026-11-16：[alpha.9流/helper保留链](docs/verification/dev16-alpha9-flow-20261116.md)：同alpha.9重新生成四组探针、30快照与28类型负例通过；SSE/WS关闭后清队列、helper原ID/Map/Set释放、五轮混合190HTTP/130WS留证。堆仍增长，完整长时/平台未验，保留工具失败，不改SDK/归档/templ。

2026-11-16：[alpha.9逐组类型补验](docs/verification/dev16-alpha9-retention-20261116.md)：补齐六个alpha.9探针各自的参数/原体/full/状态/错误模型类型正反例：每组7个负例严格通过，产物SHA不变；类型覆盖不再从刷新组外推，保留原始快照与门槛。

2026-11-16：[alpha.9迟到响应/资源/堆](docs/verification/dev16-alpha9-retention-20261116.md)：同alpha.9六组真实生成/严格生产与Chrome调用、34快照及14图测试通过；旧体策略/交付0，原ID与Map保留链释放；512/8/64及32MiB/默认30秒各三轮通过。堆仍增长，资源窗口主要可见code浅大小增量，长期未验。

2026-11-16：[alpha.9共享所有权](docs/verification/dev17-alpha9-ownership-20261116.md)：同alpha.9三应用独立安装/生成、四bundle类型/生产与Chrome11HTTP/1WS通过；三种刷新卸载各single-flight，物理SSE/WS借用者释放与六次无效绑定零发网留证。完整平台/资源未验。

2026-11-16：[alpha.9 SSR与独立应用](docs/verification/dev17-alpha9-platform-20261116.md)：同alpha.9新SSR dev/production服务端零凭据/I/O、客户端12HTTP/2WS通过；三个应用各自冻结安装/CLI生成/严格生产及浏览器9HTTP通过。保留404/缺LF失败及无锁恢复，完整平台和资源未验。

2026-11-16：[alpha.9生命周期与templ复验](docs/verification/dev16-alpha9-hosts-20261116.md)：同alpha.9新JS/TS安装、自动HMR/manual/销毁与卸载通过16GET/各21文件保护；templ双UI类型/生产/各8UI及各4请求、6生成器通过，6基线不变。完整资源/平台及同包SSR/多应用待验。

2026-11-16：[能力诊断与alpha.9安装验证](docs/verification/dev17-capabilities-20261116.md)：保留alpha.8能力缺口，修复源码17项单测/656项回归通过；新alpha.9同包独立TS安装/类型/生产及Chrome23场景通过，Safari自动化阻塞，完整平台及新候选templ/生命周期未验。

2026-11-16：[alpha.8共享所有权/不兼容实例](docs/verification/dev17-alpha8-ownership-20261116.md)：同alpha.8独立bundle补齐三种刷新卸载、共享SSE/WS消费者及真实2.0.0实例拒绝：四strict/生产构建、11HTTP/1WS通过，六次无效绑定零发网，最终连接归零。归档/SDK不改，完整平台仍未完成。

2026-11-16：[alpha.8 SSR客户端/独立bundle](docs/verification/dev17-alpha8-platform-20261116.md)：同alpha.8新SSR宿主dev/production服务端零初始化/零协议调用，客户端12HTTP/2WS通过；独立三bundle借用取消/订阅、私有实例销毁/重新挂载通过9HTTP。保留安装/CSP/认证夹具失败，完整平台与E/AC未完成。

2026-11-16：[alpha.8开启Network对照](docs/verification/dev16-alpha8-network-20261116.md)：同alpha.8开启Network组完成295轮暖场/1085轮720秒观察，52440HTTP/35880握手；双JS/backing窗口达标，但原生记录21691→101448持续增加，不宣称浏览器整体稳定。两组同输入/生成/dist/浏览器已核对，完整E/AC仍未完成。

2026-11-16：[alpha.8生产入口/冷暖](docs/verification/dev16-alpha8-entry-20261116.md)：同alpha.8重新生成313+3接口并完成四生产构建、360冷暖样本/732协议请求；静态/source达本轮预算，实验lazy仅省8009字节且full首载35687字节，继续延期。SDK/归档不变，完整平台/资源验收未完成。

2026-11-16：[alpha.8有限长时/本机矩阵](docs/verification/dev16-alpha8-long-20261116.md)：同alpha.8不开Network单组完成287轮暖场/1119轮720秒观察，53428HTTP/36556WS握手；600/720秒原门槛均达标。汇总本机矩阵，开启组/整夜/RSS及alpha.8入口冷暖仍未验。

2026-11-16：[alpha.8生命周期](docs/verification/dev16-alpha8-lifecycle-20261116.md)：同alpha.8全新JS/TS宿主均通过HMR/慢配置替换/manual所有权/默认销毁及真实卸载，16GET、各21个文件保护和迁移后构建留证；原资源宿主保留，完整平台/长期仍未验。

2026-11-16：[alpha.8总接收预算/默认停滞](docs/verification/dev16-alpha8-retention-20261116.md)：同alpha.8三轮32MiB/默认30秒通过：精确预算接纳、追加256KiB局部终止并复用，停滞约30002–30003ms且空闲不误判；18HTTP/12WS握手。消费者显式放宽，堆正增量/完整平台仍未验。

2026-11-16：[alpha.8流资源](docs/verification/dev16-alpha8-stream-20261116.md)：同alpha.8五轮流资源关联通过：190HTTP/130WS握手，16连接、16/64消费者、接收/发送边界与跨协议single-flight留证。堆仍正增长，32MiB/默认30秒及完整平台继续未验。

2026-11-16：[alpha.8总额/恢复记录](docs/verification/dev16-alpha8-total-20261116.md)：同alpha.8五source真实生成调用三轮512/8/64关联验证通过，293次HTTP；取消/逻辑超时不提前归还共享工作，认证失败记录满额不淘汰、失效后复用。完整流profile/长期/平台仍未验。

2026-11-16：[HTTP默认边界](docs/verification/dev16-http-defaults-20261116.md)：同alpha.8 HTTP2不同query三轮默认8/128/15000ms边界通过：24个超额拒绝、360个排队超时、24个在途取消，27次实际HTTP2请求；保留相同URL未达标及检查器失败，完整profile/平台仍未完成。

2026-11-16：[幂等/去重堆阳性](docs/verification/dev16-helper-positive-20261116.md)：同alpha.8真实生成调用及16阶段堆阳性已分析：去重单个/全部取消、上下文释放和unknown显式同key重试通过原ID/Map/Set/网络对照；首轮失败12快照保留，完整资源/平台仍未验。

2026-11-15：[alpha.8同归档复验](docs/verification/dev16-alpha8-20261115.md)：alpha.8同SHA完成独立JS/TS安装/生成/Chrome自动boot、20份迟到响应快照和templ双UI类型/生产/UI/请求；旧体进入策略与最终交付均为0。alpha.7冻结，DEV-16/完整平台及资源矩阵仍未完成。

以下进展按历史时点保留；其中“新候选/Chrome/templ待验”已由上方alpha.8记录收敛，其他未验范围不变。

2026-11-15：[迟到响应/解码隔离修复](docs/verification/dev16-late-positive-20261115.md)：同alpha.7/Chrome十阶段迟到响应拒绝最终交付，但半响应旧体曾进入宿主策略；源码已补解码后会话/取消校验，45项恢复及639项完整回归通过。旧归档不变，修复后新候选/Chrome/templ仍待验。

2026-11-15：[成功刷新/上下文失效堆对照](docs/verification/dev16-auth-positive-20261115.md)：同alpha.7/Chrome157.0.8103.52完成成功刷新与同实例上下文失效十阶段堆对照：成功Task释放，有效Record保留至失效；迟到回调阻断后Task/失效Record释放，同实例新会话调用成功。13项单测及旧HTTP/WS/SSE只读回归通过；幂等/去重、长期和平台仍未验。

2026-11-15：[HTTP/刷新生命周期阳性](docs/verification/dev16-http-positive-20261115.md)：同alpha.7/Chrome157.0.8103.52完成HTTP与刷新八阶段阳性：排队取消不发网，销毁调用终止与宿主回调实际结束分开，Task/Record原ID按阶段释放；10项单测及WS/SSE只读回归通过。成功刷新/上下文/整夜/平台仍未验。

2026-11-15：[SSE指纹阳性校准](docs/verification/dev16-sse-positive-20261112.md)：整理11月12日SSE四阶段快照：state/hub/直接队列帧为0/0/0→1/1/3→1/1/0→0/0/0；原始弱候选0/10/1/1独立保留，模板不冒充消息，实际ID释放已核对。9项单测和WS只读复核通过；其他对象/平台仍未验。

2026-11-12：[WS指纹阳性校准](docs/verification/dev16-positive-20261112.md)：Chrome157同alpha.7完成WS堆指纹阳性/关闭/宿主释放四阶段：state/hub/frame为0/0/0→1/1/3→1/1/0→0/0/0，按实际ID验证；其他协议/平台仍未验。

2026-11-12：[延长暖场复测](docs/verification/dev16-extended-20261112.md)：enabled：两个固定窗均达标（600秒=observed-window-plateau，720秒=observed-window-plateau）；never-enabled：两个固定窗均达标（600秒=observed-window-plateau，720秒=observed-window-plateau）。实测Chrome157，上轮为156，不能把差异单独归因于暖场；156同条件复测未验证。已测未达标与缺环境未验证分开，DEV-16仍开发中。

此前见[持续压力/Network对照](docs/verification/dev16-long-20261109.md)：同alpha.7每组至少10分钟，开启组本窗未稳定、同页关闭组本窗JS/backing达标、从未开启组本窗未稳定；实际owner关闭Network后调试记录归零，开启组原生记录另报。整夜/平台与完整验收未完成，不宣称全场景无泄漏。

前序[四入口/单origin128](docs/verification/dev16-runtime-20261109.md)和[313接口生产对照](docs/verification/dev16-full-20261109.md)保持其当时证据范围；首期暂缓lazy的结论不变。

较早的[小样本冷暖缓存](docs/verification/dev16-browser-20261109.md)记录180次导航；当时待验的大样本现见上述记录，不用旧进度替代当前状态。

历史[首轮生产测量](docs/verification/dev16-production-20261109.md)只证明其体积/import图范围，不替代完整性能或资源验收。

## 文档修订记录

| 版本 | 日期       | 修订内容                                                                       |
| ---- | ---------- | ------------------------------------------------------------------------------ |
| v2.127 | 2026-12-07 | 补延时与单PID对照、准入及丢消息证据；纠正辅助Networking标签，根因和自然404身份未验，不改验收结论。 |
| v2.126 | 2026-12-07 | 分层校准实时日志；12控制归档关联、19自然404延后复查仍缺直接身份；稳定同包双UI通过，保留失败与排除证据。 |
| v2.125 | 2026-12-06 | 捕获19条MIME自然404及7条文档归属；记录原生缺口、实时流失效和端口冲突，新增协作租约；排除项不删。 |
| v2.124 | 2026-12-06 | 验证六个响应直接关联原生Page/Frame/Task；十UI未复现，预置显式404标记，历史归属不回填。 |
| v2.123 | 2026-12-06 | 更正历史CSS未覆盖；新JS/CSS404关联失败Ant根iframe，补父页URL佐证和上层未验；10UI九过一败留证。 |
| v2.122 | 2026-12-06 | 补齐0/15/40秒时间对照和历史传输候选佐证；六UI通过但两个静态404保留，上层对象及精确过期未验证。 |
| v2.121 | 2026-12-06 | 补齐推测加载阳性校准与17UI未复现证据，保留历史检查器404首次发网对象未验证及RL30未达标。 |
| v2.120 | 2026-12-06 | 精确关联三个失败文档，完成12次未注入稳定托管重复，保留首次发网对象及检查器404未验证边界。 |
| v2.119 | 2026-12-06 | 补齐跨阶段请求上下文、预加载发起链及64文件稳定托管反向对照，保留原失败和具体页面归属边界。 |
| v2.118 | 2026-12-06 | 补齐模块依赖图、真实双UI及无SDK最小复现，保留两次新失败和不同恢复边界；记录首次推送失败及最终补推送。 |
| v2.117 | 2026-12-05 | 确认Safari进程启动模式与6会话真实释放；模块加载七次失败、校准及负对照保留。 |
| v2.116 | 2026-12-05 | 登记Terminal两种会话前置失败、驱动HTTP500和原生Naive失败DOM，保留未验证边界。 |
| v2.115 | 2026-12-05 | 追加驱动阶段/共享新建预检及原生同包对照，保留失败和未验证边界。 |
| v2.114 | 2026-12-05 | 5f40b99/18463d1b已推送；同alpha.13固定origin重复41次UI，40通过/1失败（反转后Naive入口未挂载），1440HTTP/1000WS；WebDriver开关/认证已确认，重启前后POST会话均超时，严格会话对照未验证。旧失败保留，RL30仍未达标，Windows最后。 |
| v2.113 | 2026-12-04 | e6181d7/01c0e1f9已推送；同alpha.13的Safari隔离11组/21次UI均通过（756HTTP/525WS），12次独立origin；修正夹具缺资源仍200的问题。原Safari根因未确认、反例保留，RL30整项仍未达标，Windows未验。 |
| v2.112 | 2026-12-04 | 071d4be/8aba5b04已推送；同alpha.13的RL01–RL44为43达标/1未达标/0未验证，24组1234HTTP/101WS、55项安装包Node通过；RL30本机4版双UI通过，Safari Ant原模式启动失败仍open，诊断轮不覆盖；完整平台及Windows未验。 |
| v2.111 | 2026-12-04 | 431c59c已推送；同alpha.13通过SSR的Chrome/Safari开发生产与templ双UI安装/生成/类型/生产/浏览器，共32HTTP/4WS；六基线九TS不变，失败与CLI partial保留，Windows仍未验证。 |
| v2.110 | 2026-12-04 | f7dbac0已推送；alpha.13补齐公开枚举值空间比较，20/667回归、同包TS/JS安装、8组变更及实际alpha.12 G对照通过，共36HTTP。旧失败保留，Windows及新候选完整平台矩阵未验证。 |
| v2.109 | 2026-12-04 | ae619a6已推送；同alpha.12补E3八组生成、32类型反例和16次HTTP，确认命名扩展被消费；公开枚举常量值空间比较已测未达标，首轮夹具失败保留，Windows仍未验证。 |
| v2.108 | 2026-12-04 | 56090f0/d6ffa38已推送；同alpha.12受控声明配置完成SSR的Chrome/Safari开发及生产复验，最终显式pnpm10.29.2为24HTTP/4WS、服务端零I/O与结束归零；保留缓存失败和工具版本偏差，Windows仍未验证。 |
| v2.107 | 2026-12-04 | 已提交审计夹具空安装往返通过；撤回Build/Core/两补丁分别以52/15/67条Quasar错误被拒绝，恢复后0正例/11反例；补丁变化冻结拒绝和旧输出不覆盖均通过。Windows仍未验证。 |
| v2.106 | 2026-12-04 | c61b082已推送；完整Quasar声明在版本锁定与两份定向补丁的独立配置下通过0正例/11反例，新空安装、Vue检查、构建及Chrome生成调用通过。原11/69/75失败、Windows未验及未补丁边界保留。 |
| v2.105 | 2026-12-03 | 已推送3399ee8/fd5c4d0；同alpha.12七项Quasar类型依赖补齐实验仍未达标（11→69条上游诊断），独立生成模型严格编译0错误；Safari三轮通过，原失败和Windows未验边界保留。 |
| v2.104 | 2026-12-03 | 同alpha.12在最新执行器下通过SSR开发/生产、隔离templ双UI及Firefox124/161与Safari27.2共15组回归；工具失败与Windows未验证边界保留。 |
| v2.103 | 2026-12-03 | 补齐Windows浏览器验收入口的路径、IPC清理与BOM配置，冻结alpha.12本机真实生成调用复验；Windows原生执行仍未验证。 |
| v2.102 | 2026-12-03 | 增加Windows执行前置修正与实际验证入口。 |
| v2.101 | 2026-12-01 | 增加Windows私密包和跨平台真实联调入口说明；区分Mac恢复验证与Windows待验。 |
| v2.100 | 2026-12-01 | 完成3.0.0-alpha.12 DEV-18导出/声明/台账一致性审计与Windows最终验收交接手册整理（Windows最后）。 |
| v2.99 | 2026-12-01 | 补齐同一alpha.12在../nds-web-templ双UI生产包与真实RuoYi有效token及登出失效联调（JWT不落盘），Windows最后。 |
| v2.98 | 2026-12-01 | 补齐同一alpha.12对接真实RuoYi-Vue-Plus(:8080)有效token鉴权、错误Clientid与logout失效闭环（JWT脱敏不落盘），Windows最后。 |
| v2.97 | 2026-12-01 | 补齐同一alpha.12公共运行行为、认证双链全scheme、helpers与unwrap/复杂生成模型实测及test:rebuild，保持有效token与Windows未验证。 |
| v2.96 | 2026-12-01 | 补齐同一alpha.12五版浏览器同源iframe与重连销毁四组复验并卸载Firefox镜像，保留Safari DOM-only历史边界及有效token/Windows未验证。 |
| v2.95 | 2026-12-01 | 补齐同一alpha.12五版浏览器55次生成响应、状态窄化与404错误守卫复验，保持有效token与Windows未验证。 |
| v2.94 | 2026-12-01 | 补齐同一alpha.12五版浏览器115项能力诊断复验，保持有效token与Windows未验证。 |
| v2.93 | 2026-12-01 | 定位Quasar完整声明11条TS2307全部归属`@quasar/app-vite@3.10.2`，AE自有声明0错且非Quasar入口完整声明通过。 |
| v2.92 | 2026-11-27 | 同包公共消费类型补验，明确Quasar完整依赖声明未达标与已通过样例边界。 |
| v2.91 | 2026-11-27 | 补齐同包公共名称与配置诊断，区分名称清单、行为及完整平台验收。 |
| v2.90 | 2026-11-27 | alpha.12安装生命周期补证，卸载前显式迁移消费者与保留文件边界明确。 |
| v2.89 | 2026-11-27 | alpha.12长期两组四窗口达标，入口静态/source达标、lazy两项体积未达；各自范围分列。 |
| v2.88 | 2026-11-27 | alpha.12 RL30本机五版双UI通过；整项受平台缺口约束，不计自然GC/长期稳定。 |
| v2.87 | 2026-11-27 | alpha.12重跑RL矩阵43/0/1；固定样例与RL30/长期/性能/真实鉴权待验分列。 |
| v2.86 | 2026-11-26 | 同alpha.12补齐SSR五版双模式与templ双UI安装、生成和浏览器；基线/九TS不变，CLI限制与完整平台待验分列。 |
| v2.85 | 2026-11-26 | alpha.12 SSE 握手/重连固定 no-store，普通 HTTP 保持原策略；新包专项十一轮通过，旧失败与未验范围分列。 |
| v2.84 | 2026-11-24 | alpha.11 资源矩阵按完整样例计为 43 项已达标、0 项未达标、1 项未验证。RL30 的 templ 双 UI 本机压力已达标，完整平台仍待验。 |
| v2.83 | 2026-11-23 | 同一 alpha.10 安装包已完成本机资源样例核对。跨平台联合验收仍在进行。 |
| v2.82 | 2026-11-22 | alpha.10 三种生产入口共 360 次导航、732 次请求。静态和 source 达标，实验 lazy 的绝对节省量差 197 B，full 首载超 2960 B，继续延期。 |
| v2.81 | 2026-11-22 | 同 alpha.10 完成两组 180 秒暖场、720 秒观察。按原 600/720 秒窗口，开启 Network组双窗口达标，从未开启 Network组双窗口达标。原生 Network 记录分别为 21812 → 56483 → 102183 与 0 → 0 → 0。完整平台及自然 GC/RSS 未验证。 |
| v2.80 | 2026-11-22 | 同alpha.10两组各三轮512/8/64及32MiB/默认30秒通过，316HTTP/12WS、各7类型负例与8堆快照留证；所跟踪对象清理而有限窗堆仍增，长时平台期未验证。 |
| v2.79 | 2026-11-19 | 同alpha.10三个新安装/生成应用及四bundle严格类型/生产通过；Chrome11HTTP/1WS，三种single-flight卸载、共享物理SSE/WS与六次无效绑定隔离通过。原证据保留，完整资源/平台未验。 |
| v2.78 | 2026-11-19 | 同alpha.10四处独立安装/生成/严格类型与构建通过；SSR双模式12HTTP/2WS、独立三应用9HTTP/四实例隔离通过。原证据保留，共享刷新/物理流及完整资源/平台未验。 |
| v2.77 | 2026-11-18 | 同alpha.10 templ双UI类型/生产/各8项及各4HTTP、6生成器通过，6基线/9API不变；独立JS/TS生命周期16GET/各21文件保护，templ依赖迟到响应10快照/7类型负例通过；完整平台/资源未验。 |
| v2.76 | 2026-11-18 | alpha.10修复满额ticket重复占额，WS31/完整659通过；同新tarball JS/TS安装/boot和RL09/10各三轮通过（867HTTP/39WS，另4boot HTTP）。同Chrome旧alpha.9仍三轮未达标；完整平台/templ等待验。 |
| v2.75 | 2026-11-18 | 同alpha.9两组各三轮，864HTTP/33WS/14类型负例；128业务单刷新与RL10固定移交通过，8个ticket满额结算重复记账三轮未达标。原失败保留，SDK/归档/templ不改，完整平台未验。 |
| v2.74 | 2026-11-18 | 同alpha.9 RL05–08两组各三轮：15秒累计队列不重置、1.7秒总期限、退避留存、9个迟到读体竞态及3000join通过；46HTTP/14类型负例。私有只读计数/读体注入/sharedWork128隔离边界明确，完整资源/平台未验。 |
| v2.73 | 2026-11-17 | 同alpha.9 RL22/23/34三轮6种发送计量与真实bufferedAmount精确边界通过；18超大/75缓冲拒绝、3显式重试，健康消费者/生成SSE继续。15HTTP/9握手、7类型负例；完整资源/平台未验。 |
| v2.72 | 2026-11-17 | 同alpha.9 RL24/25三轮心跳容量拒绝不伪报超时/刷新，正常网络重连对照通过；SSE/WS资源终止200ms无重连，9次原生close均无参。18HTTP/12握手与7类型负例，首轮类型失败保留；完整资源/平台未验。 |
| v2.71 | 2026-11-17 | 同alpha.9 RL26三轮已发503后重试排队超时保留may-have-executed，未发接纳/排队为not-sent；POST不自动重放、SSE作用域与真实503模型通过。16HTTP/7+3类型负例，完整资源/平台不升级；下一项RL24/25。 |
| v2.70 | 2026-11-17 | 同alpha.9 RL27真实SSE/WS容量错误同对象、HTTP接纳/取消/422与JSON白名单通过；8类构造样本/10码宿主分支分列，4提示/1普通取消。保留Chrome目录复用启动失败，完整资源/平台未验；下一项RL26。 |
| v2.69 | 2026-11-17 | 同alpha.9 RL11固定矩阵364反例均在凭据/I/O前拒绝；最小/相等限额、retry0及真实生成HTTP正向对照通过。完整资源/平台状态不升级，下一项RL27。 |
| v2.68 | 2026-11-17 | 同alpha.9 WS补RL19/RL21：100额外next拒绝、原等待者/登记复用/关闭正常；订阅前3帧未解码无隐式历史，2个宿主async回调未完成时仍可继续交付和关闭。2ticket/2WS通过；保留首轮匿名配置拒绝，完整RL/平台及堆保证仍未验。 |
| v2.67 | 2026-11-17 | 同alpha.9真实生成SSE补RL19：1个待决next加100额外调用均明确拒绝，原等待者只结算一次；小限额登记满额/归还复用、重复return及关闭后登记通过。1HTTP/2次发送、未捕获异常0；SSE固定样例不外推WS/任意竞态，完整E/AC未完成。 |
| v2.66 | 2026-11-17 | 同alpha.9真实生成SSE补RL29：已交付ID100不推进宿主checkpoint90；资源终止后句柄closed，120ms无自动请求，宿主显式resumeFrom90，服务端收到Last-Event-ID90并回放91/100。2HTTP/4发送通过；内存样例不保证持久化或零丢失，完整E/AC未完成。 |
| v2.65 | 2026-11-17 | 同alpha.9真实生成SSE补RL35：慢消费者局部溢出一次，健康及同伴句柄继续，消费者/连接额度可复用；3HTTP/8事件、峰值2连接和最终归零通过。小容量固定样例不等于默认生产profile；保留并发到达顺序汇总失败，完整E/AC未完成。 |
| v2.64 | 2026-11-17 | 按RL01–RL44登记同包证据/精确剩余边界；新补RL04双source共origin共享128留存（各100调用，拒72/取消128/复用2，3HTTP），另对安装包解析器/消费者执行8项Node组件测试。组件与浏览器证据分开，完整RL/E/AC不升级完成。 |
| v2.63 | 2026-11-17 | 同alpha.9四生成HTTP入口各12项行为及160突发接纳/取消/复用通过；69HTTP/2WS、无未捕获异常，7个共享类型负例通过。动态模块已静态引用，不算冷lazy；共享流缩小限额单列，完整跨协议组合/平台仍未验。 |
| v2.62 | 2026-11-17 | 补同alpha.9 HTTP默认8/128/15000ms三轮：24超额拒绝、360排队超时、24在途取消，27HTTP2请求/额度复用及7类型负例通过；汇总八份同包记录，仅做候选身份核对，不冒充重跑。lazy未达、Network原生增长及平台/完整profile缺项分列。 |
| v2.61 | 2026-11-17 | 同alpha.9重新生成313+3接口、四生产构建/360冷暖样本和732夹具请求通过；最终磁盘字节复核后静态/source达预算，lazy节省7999字节、full首载35724字节，两项未达，继续延期。保留首轮钩子计量失败，完整行为/平台仍未验。 |
| v2.60 | 2026-11-16 | 同alpha.9两独立Chrome进程完成180秒暖场/720秒观察，原600/720秒固定窗口：开启：本次JS/backing双窗口达标；从未开启：本次JS/backing双窗口达标；原生记录开启 21749→56400→104272；从未开启 0→0→0。保留沙箱首轮失败；完整长时/平台未验，SDK/归档/templ不改。 |
| v2.59 | 2026-11-16 | 同alpha.9重新生成四组探针、30快照与28类型负例通过；SSE/WS关闭后清队列、helper原ID/Map/Set释放、五轮混合190HTTP/130WS留证。堆仍增长，完整长时/平台未验，保留工具失败，不改SDK/归档/templ。 |
| v2.58 | 2026-11-16 | 补齐六个alpha.9探针各自的参数/原体/full/状态/错误模型类型正反例：每组7个负例严格通过，产物SHA不变；类型覆盖不再从刷新组外推，保留原始快照与门槛。 |
| v2.57 | 2026-11-16 | 同alpha.9六组真实生成/严格生产与Chrome调用、34快照及14图测试通过；旧体策略/交付0，原ID与Map保留链释放；512/8/64及32MiB/默认30秒各三轮通过。堆仍增长，资源窗口主要可见code浅大小增量，长期未验。 |
| v2.56 | 2026-11-16 | 同alpha.9三应用独立安装/生成、四bundle类型/生产与Chrome11HTTP/1WS通过；三种刷新卸载各single-flight，物理SSE/WS借用者释放与六次无效绑定零发网留证。完整平台/资源未验。 |
| v2.55 | 2026-11-16 | 同alpha.9新SSR dev/production服务端零凭据/I/O、客户端12HTTP/2WS通过；三个应用各自冻结安装/CLI生成/严格生产及浏览器9HTTP通过。保留404/缺LF失败及无锁恢复，完整平台和资源未验。 |
| v2.54 | 2026-11-16 | 同alpha.9新JS/TS安装、自动HMR/manual/销毁与卸载通过16GET/各21文件保护；templ双UI类型/生产/各8UI及各4请求、6生成器通过，6基线不变。完整资源/平台及同包SSR/多应用待验。 |
| v2.53 | 2026-11-16 | 保留alpha.8能力缺口，修复源码17项单测/656项回归通过；新alpha.9同包独立TS安装/类型/生产及Chrome23场景通过，Safari自动化阻塞，完整平台及新候选templ/生命周期未验。 |
| v2.52 | 2026-11-16 | 同alpha.8独立bundle补齐三种刷新卸载、共享SSE/WS消费者及真实2.0.0实例拒绝：四strict/生产构建、11HTTP/1WS通过，六次无效绑定零发网，最终连接归零。归档/SDK不改，完整平台仍未完成。 |
| v2.51 | 2026-11-16 | 同alpha.8新SSR宿主dev/production服务端零初始化/零协议调用，客户端12HTTP/2WS通过；独立三bundle借用取消/订阅、私有实例销毁/重新挂载通过9HTTP。保留安装/CSP/认证夹具失败，完整平台与E/AC未完成。 |
| v2.50 | 2026-11-16 | 同alpha.8开启Network组完成295轮暖场/1085轮720秒观察，52440HTTP/35880握手；双JS/backing窗口达标，但原生记录21691→101448持续增加，不宣称浏览器整体稳定。两组同输入/生成/dist/浏览器已核对，完整E/AC仍未完成。 |
| v2.49 | 2026-11-16 | 同alpha.8重新生成313+3接口并完成四生产构建、360冷暖样本/732协议请求；静态/source达本轮预算，实验lazy仅省8009字节且full首载35687字节，继续延期。SDK/归档不变，完整平台/资源验收未完成。 |
| v2.48 | 2026-11-16 | 同alpha.8不开Network单组完成287轮暖场/1119轮720秒观察，53428HTTP/36556WS握手；600/720秒原门槛均达标。汇总本机矩阵，开启组/整夜/RSS及alpha.8入口冷暖仍未验。 |
| v2.47 | 2026-11-16 | 同alpha.8全新JS/TS宿主均通过HMR/慢配置替换/manual所有权/默认销毁及真实卸载，16GET、各21个文件保护和迁移后构建留证；原资源宿主保留，完整平台/长期仍未验。 |
| v2.46 | 2026-11-16 | 同alpha.8三轮32MiB/默认30秒通过：精确预算接纳、追加256KiB局部终止并复用，停滞约30002–30003ms且空闲不误判；18HTTP/12WS握手。消费者显式放宽，堆正增量/完整平台仍未验。 |
| v2.45 | 2026-11-16 | 同alpha.8五轮流资源关联通过：190HTTP/130WS握手，16连接、16/64消费者、接收/发送边界与跨协议single-flight留证。堆仍正增长，32MiB/默认30秒及完整平台继续未验。 |
| v2.44 | 2026-11-16 | 同alpha.8五source真实生成调用三轮512/8/64关联验证通过，293次HTTP；取消/逻辑超时不提前归还共享工作，认证失败记录满额不淘汰、失效后复用。完整流profile/长期/平台仍未验。 |
| v2.43 | 2026-11-16 | 同alpha.8 HTTP2不同query三轮默认8/128/15000ms边界通过：24个超额拒绝、360个排队超时、24个在途取消，27次实际HTTP2请求；保留相同URL未达标及检查器失败，完整profile/平台仍未完成。 |
| v2.42 | 2026-11-16 | 同alpha.8真实生成调用及16阶段堆阳性已分析：去重单个/全部取消、上下文释放和unknown显式同key重试通过原ID/Map/Set/网络对照；首轮失败12快照保留，完整资源/平台仍未验。 |
| v2.41 | 2026-11-15 | alpha.8同SHA完成独立JS/TS安装/生成/Chrome自动boot、20份迟到响应快照和templ双UI类型/生产/UI/请求；旧体进入策略与最终交付均为0。alpha.7冻结，DEV-16/完整平台及资源矩阵仍未完成。 |
| v2.40 | 2026-11-15 | 同alpha.7/Chrome十阶段迟到响应拒绝最终交付，但半响应旧体曾进入宿主策略；源码已补解码后会话/取消校验，45项恢复及639项完整回归通过。旧归档不变，修复后新候选/Chrome/templ仍待验。 |
| v2.39 | 2026-11-15 | 同alpha.7/Chrome157.0.8103.52完成成功刷新与同实例上下文失效十阶段堆对照：成功Task释放，有效Record保留至失效；迟到回调阻断后Task/失效Record释放，同实例新会话调用成功。13项单测及旧HTTP/WS/SSE只读回归通过；幂等/去重、长期和平台仍未验。 |
| v2.38 | 2026-11-15 | 同alpha.7/Chrome157.0.8103.52完成HTTP与刷新八阶段阳性：排队取消不发网，销毁调用终止与宿主回调实际结束分开，Task/Record原ID按阶段释放；10项单测及WS/SSE只读回归通过。成功刷新/上下文/整夜/平台仍未验。 |
| v2.37 | 2026-11-15 | 整理11月12日SSE四阶段快照：state/hub/直接队列帧为0/0/0→1/1/3→1/1/0→0/0/0；原始弱候选0/10/1/1独立保留，模板不冒充消息，实际ID释放已核对。9项单测和WS只读复核通过；其他对象/平台仍未验。 |
| v2.36 | 2026-11-12 | Chrome157同alpha.7完成WS堆指纹阳性/关闭/宿主释放四阶段：state/hub/frame为0/0/0→1/1/3→1/1/0→0/0/0，按实际ID验证；其他协议/平台仍未验。 |
| v2.35 | 2026-11-12 | 延长暖场至至少180秒、观察至720秒，原门槛分别复核两个固定窗口；enabled：两个固定窗均达标（600秒=observed-window-plateau，720秒=observed-window-plateau）；never-enabled：两个固定窗均达标（600秒=observed-window-plateau，720秒=observed-window-plateau）。整夜/平台矩阵及完整验收仍未验证。 |
| v2.34 | 2026-11-09 | 同alpha.7直接CDP三组各10分钟持续压力，开启组本窗未稳定、同页关闭组本窗JS/backing达标、从未开启组本窗未稳定；owner关闭Network回收记录、异会话关闭无效，整夜/平台/完整验收仍未验证。 |
| v2.33 | 2026-11-09 | 同alpha.7实际三快照及非weak路径定位本批主要增长为浏览器Network记录和V8代码/分配元数据；六轮228HTTP/156握手归零，长期/平台与无泄漏证明继续未验。 |
| v2.32 | 2026-11-09 | 同alpha.7实际Chrome补32MiB精确边界和默认30秒停滞/空闲对照；堆快照因自动审批额度限制未执行，保留链与完整校准待验。 |
| v2.31 | 2026-11-09 | 同包真实Chrome两批各5轮流默认边界/原生发送/跨协议刷新及重复堆，Timing清理未消除增长；保留链/完整校准待验。 |
| v2.30 | 2026-11-09 | 补默认512/8/64同包证据及62次堆采样，保留正增量/长期待验；清理过期最新进度。 |
| v2.29 | 2026-11-09 | 同alpha.7四入口生成/认证/错误与HTTP/SSE/WS浏览器资源边界实测；逻辑接纳与实际在途分开，完整校准仍待验。 |
| v2.28 | 2026-11-09 | DEV-16完整313接口生产/双顺序冷暖及严格宿主调用；修正条件import预加载污染，首期暂缓lazy，资源默认不变。 |
| v2.27 | 2026-11-09 | DEV-16新增180次实际生产冷暖采样及313接口生成前提，仍不决定lazy/资源默认值；高频真实限流单独记录。 |
| v2.26 | 2026-11-09 | RuoYi恢复，DEV-16开始预预算生产入口对照；五接口结果不决定lazy交付，冷暖/大样本/资源仍待测。 |
| v2.25 | 2026-11-09 | 同alpha.7完成Chrome HMR/manual/销毁及卸载保护，templ升级同包并通过双UI类型/生产/UI与HTTP；接续资源/入口对照，完整平台仍待验。 |
| v2.24 | 2026-11-08 | alpha.7同一归档完成独立JS/TS准备、包内CLI/类型构建和HTTP/SSE/WS/helpers调用；浏览器/HMR卸载复验与templ仍待做。 |
| v2.23 | 2026-11-08 | 补齐嵌套map相关性、严格可选类型与128分支实际编译；range/default/HEAD/SSE/自定义输入边界实测，完整新包/平台待验。 |
| v2.22 | 2026-11-08 | DEV-14可选投影源码/同源类型与计划、真实生成/CLI/宿主局部验证；嵌套相关性未证时明确拒绝，alpha.7未打包。 |
| v2.21 | 2026-11-08 | DEV-13新增根导出helper批量、显式去重及幂等上下文源码，真实Orval/严格宿主/HTTP验证；alpha.7未打包，服务端持久化与平台待验。 |
| v2.20 | 2026-11-08 | WS/ticket、控制请求和有界消息进入源码验证，28专项/515回归及Chrome留证；新增服务端契约，明确DevTools原生日志边界及新包/平台待验。 |
| v2.19 | 2026-11-08 | 核对任务/验收与优先级，严格源码检查和playground类型/生产构建恢复，487回归通过；新包/templ与平台分开计证。 |
| v2.18 | 2026-11-08 | 已识别HTTP/SSE客户端类型比较补齐，真实旧调用防方法双变漏报；消息仍unknown，新包/WS/平台待验。 |
| v2.17 | 2026-11-08 | 生成SSE三入口、真实Orval/宿主/CLI验证落地；SSE客户端比较仍partial，alpha.7未打包，WS与平台联调待做。 |
| v2.16 | 2026-11-07 | DEV-12开始SSE源码及有界消费者，24专项/472回归通过；alpha.7未打包，生成流/WS/ticket及宿主流验收待做，严格整项目检查保留36项既有诊断。 |
| v2.15 | 2026-11-07 | 解除8080不可达限制，同alpha.6真实Swagger/选定API/双UI类型构建与调用补验；明确后端文档差异和仍未验证范围。 |
| v2.14 | 2026-11-07 | DEV-15同alpha.6归档接入templ，双UI类型/构建、开发和生产16次HTTP及UI各8项通过；SDK包内容不变，完整平台/流等仍待验。 |
| v2.13 | 2026-11-07 | DEV-11自动/manual装配与所有权落地；alpha.6同包JS/TS安装、Chrome HMR/HTTP/卸载及20专项/448回归留证；完整平台/templ/流仍待验。 |
| v2.12 | 2026-11-07 | DEV-10 HTTP刷新协调与安全重放落地；42项专项及真实生成宿主调用留证，安装/流/平台/templ仍待验。 |
| v2.11 | 2026-11-07 | DEV-09认证要求/材料分链、scheme/adapter和外部来源标识落地；31项专项、两source/两origin真实生成宿主调用留证，完整恢复/安装/平台仍未验收。 |
| v2.10 | 2026-11-07 | E17本地F01–F38逐项证据、多方言/读写上下文与真实生成宿主调用；补历史快照读取和方言上下文诊断，禁网与引擎失败留证；跨平台/新包仍未验收。 |
| v2.9 | 2026-11-07 | 完整HTTP生成客户端类型分面比较、真实消费/宿主与8次HTTP留证；223项回归，保持历史/平台/安装未验边界，不进入CI或自动采用。 |
| v2.8 | 2026-11-06 | 方向规则/报告改为有依据的包含证明/反例及具体REVIEW，真实规范更新/生成类型/HTTP与205项回归留证；完整E17/新包/templ未完成。 |
| v2.7 | 2026-11-06 | 请求字段encoding、path/query/header序列化及认证query保真进入真实生成/调用；162项回归，支持矩阵/新手示例与平台限制留证，整轮交付未完成。 |
| v2.6 | 2026-11-06 | 多响应媒体类型联合、状态/无体与实际解码/错误守卫对齐；新增9项真实生成/CLI/协议回归，完整交付仍未完成。 |
| v2.5 | 2026-11-06 | Git LF双检查覆盖代码/基线/报告，真实checkout、元信息及无Git恢复留证；补FIFO读取保护，137项回归，完整交付仍未完成。 |
| v2.4 | 2026-11-06 | 缺省内部ID与分组短名分离、共享Path Item和隔离生成视图适配；121项回归，实际类型/请求/错误及命名锁留证，未完成整轮交付。 |
| v2.3 | 2026-11-06 | 无序集合与外部引用身份稳定化，真实CLI/Orval及原文坐标留证；111项回归通过，R3/安装/templ和完整验收仍未完成。 |
| v2.2 | 2026-11-06 | TS/JS宿主调用影响接入真实生成计划，未知/不可用与原有错误分开；100项回归和真实报告留证，完整交付仍未完成。 |
| v2.1 | 2026-11-06 | 请求内核错误优先级/非法异步策略占额和凭据校验修复，85项回归；完整认证恢复/策略/安装/templ仍待完成。 |
| v2.0 | 2026-11-06 | 正式入口替换为新七命令，78项回归与真实采用/中断恢复留证；旧 CLI 删除，新增 check:cli/test:openapi 新链命令，安装与 templ 仍待完成。 |
| v1.9 | 2026-11-06 | 增加重构分支的实际开发入口及60项验证边界；旧候选运行说明保留为历史，不冒充当前分支可安装SDK。 |
| v1.8 | 2026-11-05 | 用户采纳 R3-3/C39：浏览器统一阻断、Node 默认拒绝及显式同源逐跳读取；同步错误/宿主/服务端与 RD01–RD28、AC-143–AC-154/E26，持久化协议探针并区分待验收，不开始 SDK 实现或 CI。 |
| v1.7 | 2026-11-04 | 入口更新为 v3.3/C38 收敛方案，计量/所有权/共享工作与失败记录精确化，并保留独立模型证据；仅设计/模型检查，不代表新实现或零缺陷，无 CI。 |
| v1.6 | 2026-11-04 | 入口更新为 v3.2/C37，资源契约维护 HTTP/SSE/WS 容量与超限提示，待测 profile 与已定语义分开；仅余 R3-3 待确认，未实现/验收。 |
| v1.1 | 2026-10-21 | 补充 AE 的 OpenAPI CLI/typed client 定位、支持边界、候选包差异和最新验收状态。 |
| v1.2 | 2026-10-21 | 增加面向宿主初次接入者的使用指南入口。                                         |
| v1.3 | 2026-11-02 | 梳理新旧文档入口：重构基线/目标宿主指南与旧候选运行说明分开，清理 Pont 后续适配误读；本轮仅文档，未重写或验收新包。 |
| v1.4 | 2026-11-03 | 新架构入口重写为实施 architecture-proposal v3.0；全决策复核/阶段路线和 v2.28 历史归档可追溯，旧候选说明继续隔离；无新实现或发布声明。 |
| v1.5 | 2026-11-03 | 架构入口更新为 v3.1/C36：生成物合法性强校验、宿主调用影响仅报告并自主采用；另两项红队发现尚待确认。仅设计文档同步，新实现/templ 未验收。 |

当前接续以[DEV-14嵌套投影与协议验证](docs/verification/rebuild-nested-projection-20261108.md)和[任务总表](docs/tasks/nds-api-rebuild-plan.md)为准：共享嵌套联合、optional和null的map已保持字段关联，并经真实Orval/严格宿主/HTTP验证；相关组合超预算仍定位失败。默认完整返回保持，range/default成功响应投影与HEAD/空响应/SSE/错误/http边界已补验。alpha.7已首次打包并通过[独立JS/TS安装准备与Node协议调用](docs/verification/rebuild-alpha7-install-20261108.md)，归档SHA已固定；templ已接入同一alpha.7。现已补[同包Chrome生命周期/卸载及templ双UI](docs/verification/rebuild-alpha7-browser-templ-20261109.md)；下一步资源/静态与source入口对照及平台补验。以下“此前”段落保留当时范围。

最新类型比较进展：[SSE客户端比较](docs/verification/rebuild-stream-types-20261108.md)已识别真实.stream参数/签名/协议变化；显式TEvent声明探针与真实生成证据分开。unknown不猜消息类型，未知ABI/any/预算不足仍partial；SDK/平台未全部交付。

此前生成流进展：[SSE生成与宿主调用](docs/verification/rebuild-stream-generated-20261108.md)：三入口的`.stream`、OAS3.0/3.1/Swagger2及正式CLI采用/只读基线有证据。SSE客户端类型比较保留partial；新包/WS/templ流未验。

此前源码进展：[DEV-12 SSE](docs/verification/rebuild-sse-20261107.md)：SSE增量解析、多消费者/背压、恢复游标与关闭已有Node22源码证据。alpha.7尚未打包，templ仍使用原alpha.6；生成`.stream`、WS/ticket、浏览器及宿主流联调未完成。

最新真实后端进展：[RuoYi补验](docs/verification/rebuild-ruoyi-live-20261107.md)：8080已恢复，真实规范生成所选两项API，双UI类型/构建/生产调用及UI各8项通过。缺凭据零发网、原体保留和宿主业务策略均有证据；有效token/完整平台仍待验；同alpha.8 SSR客户端本机证据见[平台记录](docs/verification/dev17-alpha8-platform-20261116.md)。

此前宿主进展：[DEV-15 templ验证](docs/verification/rebuild-templ-20261107.md)：同一alpha.6归档接入templ新分支，双UI类型/生产构建及开发/生产真实调用通过；现有UI套件各8项。RuoYi8080不可达，完整平台/SSR客户端/流与后续候选迭代仍待验。

此前安装进展：[DEV-11安装与自动boot](docs/verification/rebuild-install-20261107.md)：`3.0.0-alpha.6`同一tarball在JS/TS含空格独立宿主完成首次prepare、invoke、类型与生产构建、Chrome HMR/隔离/迟到准备和真实卸载。20项专项、448项回归通过。完整平台矩阵、SSR客户端宿主、templ及流仍待验。

此前恢复进展：[DEV-10认证恢复与安全重放](docs/verification/rebuild-recovery-20261107.md)完成HTTP源码及真实生成宿主验证；新包/浏览器/templ和SSE/WS协作仍未验收。

此前认证进展：[要求链/材料链及adapter验证](docs/verification/rebuild-auth-20261107.md)完成源码阶段真实生成/宿主调用；恢复进展见上方DEV-10，安装与templ仍未完成。

上轮E17进展：[本地样例与证据](docs/verification/rebuild-e17-local-20261107.md)覆盖F01–F38的已声明案例、三方言生成/宿主请求及本机禁网；Windows/新包分发仍未验证。

上一轮进展：[客户端类型比较](docs/verification/rebuild-client-types-20261107.md)直接比较正式与候选产物，提示签名、参数、返回/错误和DTO消费影响；完整E17与新安装候选仍未完成。

本轮开发进展：[方向性变化规则与真实规范更新验证](docs/verification/rebuild-direction-report-20261106.md)。报告说明具体影响/建议/原文位置；是否采用仍由开发者决定，不进入CI。

## 先区分重构目标与旧候选

当前 `feat/nds-api-rebuild` 已实现请求核心、生成管线、七命令及安装/自动boot，仍在开发；当前使用alpha.10本地候选；templ双UI、SSR仅客户端与独立多应用已有该同包固定样例证据，完整SDK、资源与平台仍未验收。下方旧 2.0.0 运行说明用于历史候选，不能当作重构分支已支持的能力。两套文档不可混用：

| 你要做什么 | 阅读入口 |
| --- | --- |
| 理解/继续新架构 | [实施架构与文档地图](docs/development/request-api-ae-target-architecture-proposal.md)，再按领域进入契约 |
| 学习新架构的宿主接入目标 | [宿主指南](docs/development/host-usage-guide.md)；示例不是旧 2.0.0 候选已支持的 API |
| 复验旧候选 | 其对应历史提交/包内README与带日期的 verification；不在重构分支套用旧API |
| 查实际任务/验收状态 | [当前任务时间线](docs/tasks/current.md)；设计成文不表示新 runtime/生成器/templ 已通过 |

新主线为 nds-api（宿主开发工具）→ Orval（内部生成支撑）→ AE runtime/Ky（运行期请求）；Swagger2/OAS3/自定义输入、认证与流协议等目标以活跃契约为准，不要求迁移旧 API，不进入规范治理 CI。

## 当前重构分支的开发验证

在本仓库根目录使用 Node22.22.2/pnpm10.29.2：

```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm test:rebuild
pnpm test:ws
pnpm typecheck
pnpm build
pnpm check:cli
pnpm check:governance
```

最近一次完整重构回归为2026-11-18的659项通过（0失败/0跳过），WS专项31项通过。本轮SDK未改，未重跑659；同alpha.10 templ双UI和新JS/TS生命周期/迟到响应已按顶部记录复验。playground的pnpm typecheck/build本轮未重跑，独立宿主构建不能替代该工程检查。playground为manual工程烟测，首次跳过安装脚本时先执行pnpm build:client和pnpm --filter playground quasar:prepare。

本轮WS/命令证据见[WS验证](docs/verification/rebuild-ws-20261108.md)；此前P0修复见[完成情况核对](docs/verification/rebuild-progress-audit-20261108.md)。历史alpha.7候选见[浏览器/卸载/templ记录](docs/verification/rebuild-alpha7-browser-templ-20261109.md)；alpha.6安装与templ记录保持历史范围。源码回归、playground构建不替代新tarball安装、templ更新或完整平台/业务验收。`test:openapi` 已验证新实现；旧 `test:runtime` 保留历史用途，不作为新SDK兼容要求。

## 旧候选的定位与运行说明（历史）

`nds-request-api-ae` 是独立 Quasar App Extension，同时提供浏览器请求运行时与 Node 开发工具：运行时处理 HTTP、SSE、WebSocket、认证注入及生命周期；`nds-api` CLI 从宿主声明的 OpenAPI/Swagger 数据源读取接口定义，检查变化并生成类型化 client，减少业务代码手写路径、method 和参数搬运。

数据源可为本地文件或远端 URL。当前 CLI 支持 OpenAPI 3.0/3.1 与 Swagger 2.0 转换，并对外部 `$ref` 施加目录和 origin 限制。开发期默认工作流是 `pull`（拉候选 + 打印摘要）→ `apply`（采用、生成、推进基线），需要逐字段核对时插入 `diff`，只需按基线重生成时用 `generate`；应用运行时不在线下载或改变 TypeScript 接口。当前差异分类是有限规则，不等价于完整兼容性证明。

当前为 2.0.0 本地候选，未发布 npm。原 Windows/Linux 验收包与当前 dev 候选虽版本号相同，但 SHA/API 不同；复验与候选状态见 [当前任务](docs/tasks/current.md) 和 [交接验收记录](docs/verification/macos-20261020.md)。托管 CI、最终发行及公开门禁尚未完成。

阶段边界和完成清单见 [V1 / V2 范围与实施状态](docs/archive/v1-v2-scope-and-status.md)：区分请求核心、OpenAPI 开发工具、宿主集成、业务联调与公开发行。AE 自有 CLI 是当前默认生成工具；其中 Pont custom template 是旧规划背景；新架构不实现 Pont 后端或迁移兼容。

新架构接入目标见[宿主应用接入与使用指南](docs/development/host-usage-guide.md)；当前旧候选按其历史包内 README 操作，不能直接运行新指南中的目标 API。

迁往 Mac 后按 [接续实施与验收清单](docs/tasks/mac-handoff.md) 恢复固定工具链、复验候选包并推进剩余交付；清单区分原包复验、新候选、托管 CI 与公开发行。

2026-10-18 更新：Linux 固定工具链、运行时与同一 tarball 完整生命周期已利用现有 Docker Desktop/WSL2 实测通过。OpenCode 子目录只读新会话已测试，三工具全矩阵、真实托管 CI 和公开发行仍待完成。下文旧 Linux 状态以 [本轮记录](docs/verification/environment-20261018.md) 为准。

## 开发

先看 [本仓库目录与功能编码要求](docs/development/directory-guide.md)，区分 ae 发布源码、playground 调试宿主和工程工具，并按公开接口、错误与生命周期契约扩展能力。

固定 Node 22.22.2、pnpm 10.29.2、create-quasar 5.0.32、app-vite 3.10.2 + 补丁、Quasar 2.35.0、Vue 3.5.34。pnpm 11 是待验证升级目标。

补丁解决的问题、在本仓库的安装链以及外部宿主的显式接入要求见 [patches 说明](patches/README.md)。发布 ae 包不会自动把根 workspace 的补丁配置写进调用方项目。

```sh
pnpm install --frozen-lockfile
pnpm test:runtime
pnpm typecheck
pnpm test:governance
pnpm check:governance
pnpm build
pnpm dev
```

根 prepare 先编译客户端，再准备 playground，避免干净工作树先访问不存在的 dist。playground 单独准备命令为 pnpm --filter playground quasar:prepare。此顺序已在新 workspace frozen 安装及独立含空格宿主安装验证。

## 使用与分发

参见 [包使用说明](ae/README.md)、[设计决策](docs/decisions/ADR-0001-request-runtime.md) 和 [当前状态](docs/tasks/current.md)。ae/ 是发布目录；playground 不发布。main 是 JavaScript CLI，包根/core/sse/ws 是编译后浏览器 ESM 与类型；boot 只注册版本/能力，不创建请求实例。

```sh
pnpm build:client
pnpm --dir ae pack --pack-destination ../artifacts
```

候选物须在 workspace 外干净宿主实际安装验证，不用 link 或源码依赖替代。完整候选已通过 Windows 与本机 Linux 容器含空格独立宿主的实际 HTTP/SSE/WS、销毁/HMR、重复 invoke、uninvoke、remove 后文件/依赖摘要与构建验收。首次公网发布由维护者 npm login + 2FA，从 ae/ 发布；后续 OIDC 单独配置和真实发版验证。

目标远端 natureworkds/nds-request-api-ae 已于 2026-10-20 上传 main/dev 并核对 SHA；最新成果在 dev，Mac 克隆使用 --branch dev。公开节奏为 AE 先公开。权属、许可证、公开内容与用户最终确认仍为发布门，不将 Git 上传或本地 tarball 视为 npm 发布。项目规则见 AGENTS.md。

具体流程见 [分发/发布手册](docs/development/distribution-and-release.md)；quality CI 配置为一次 pack 后由双平台下载并核验同一 SHA256。最新记录的 Quality run `39379836513` 在 `check:commits` 处失败，尚未取得完整成功的托管 CI 结果。OIDC 仅为未启用模板；本地 2.0.0 不代表已发布版本。
