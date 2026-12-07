# nds-api 新实现任务总表

已推送AE e92385b与templ cb7e147a，两仓远端跟踪SHA一致。本轮ps未发现旧486/492，也未找到当前Safari/Networking；转交全局/WebKit/Network只读查询，管理员输出待返回。不能将当前或新进程配置回填给历史492，RL30未达标，Windows最后。 [查询交接](../verification/dev16-alpha13-admin-log-query-20261207.md)

同alpha.13普通进程10UI为8过2败（288HTTP/200WS）；模块图无静态环，捕获Ant托管期Naive入口404，七依赖可导入。五组无SDK最小复现显示入口/依赖404恢复边界不同，根因未闭合；RL30未达标，Windows最后。13d7f4b/9cec55dc已在连接恢复后补推送。 [本轮依赖图与对照](../verification/dev16-alpha13-safari-graph-20261206.md)

6102ace/babe37bc已推送；同alpha.13确认普通Safari因非自动化启动模式拒绝会话。经授权退出后由驱动启动，共享/每UI新建/保留旧标签反序12UI全过（432HTTP/300WS、6会话各DELETE一次）。退出前固定origin7次Naive模块导入失败保留，原生控制9过7败（324HTTP/225WS）；RL30仍未达标，Windows最后。 [本轮对照](../verification/dev16-alpha13-safari-modules-20261205.md)

同alpha.13实际连接用户Terminal驱动：8次创建均HTTP500，45秒观测窗口确认驱动自身约30秒创建超时，真实会话行为未验证。原生控制固定origin为1通过/1失败，独立origin两UI通过，合计108HTTP/75WS；失败首次有Naive正确入口DOM和静态200证据。RL30仍未达标，Windows最后。 [Terminal对照实测](../verification/dev16-alpha13-safari-terminal-20261205.md)

f4c5945/ef7fc12c已推送；同alpha.13原生打开双UI两轮4次通过（144HTTP/100WS）。共享/新建驱动仍在POST /session超时；已定位AppIsReady之后的阻塞阶段，GUI bootstrap仅线索，严格会话对照未验证。旧反例及RL30未达标保留，Windows最后。 [驱动诊断与待验步骤](../verification/dev16-alpha13-safari-driver-20261205.md)

5f40b99/18463d1b已推送；同alpha.13固定origin重复41次UI，40通过/1失败（反转后Naive入口未挂载），1440HTTP/1000WS；WebDriver开关/认证已确认，重启前后POST会话均超时，严格会话对照未验证。旧失败保留，RL30仍未达标，Windows最后。 [固定origin与原生会话记录](../verification/dev16-alpha13-safari-sessions-20261205.md)

e6181d7/01c0e1f9已推送；同alpha.13的Safari隔离11组/21次UI均通过（756HTTP/525WS），12次独立origin；修正夹具缺资源仍200的问题。原Safari根因未确认、反例保留，RL30整项仍未达标，Windows未验。 [Safari隔离与复验](../verification/dev16-alpha13-safari-isolation-20261204.md)

071d4be/8aba5b04已推送；同alpha.13的RL01–RL44为43达标/1未达标/0未验证，24组1234HTTP/101WS、55项安装包Node通过；RL30本机4版双UI通过，Safari Ant原模式启动失败仍open，诊断轮不覆盖；完整平台及Windows未验。 [逐项矩阵](../verification/dev16-alpha13-rl-matrix-20261204.md) DEV-16/17/18继续开发中；alpha.13长期堆、入口预算另验，不继承旧候选。

431c59c已推送；同alpha.13通过SSR的Chrome/Safari开发生产与templ双UI安装/生成/类型/生产/浏览器，共32HTTP/4WS；六基线九TS不变，失败与CLI partial保留，Windows仍未验证。 [本轮同包实测](../verification/dev17-alpha13-client-hosts-20261204.md) DEV-11/15/16/17/18继续开发中；下一步先定位Safari Ant启动失败，再补alpha.13本机资源/平台，不继承旧候选验收。

f7dbac0已推送；alpha.13补齐公开枚举值空间比较，20/667回归、同包TS/JS安装、8组变更及实际alpha.12 G对照通过，共36HTTP。旧失败保留，Windows及新候选完整平台矩阵未验证。 [修复与新候选证据](../verification/dev17-alpha13-enum-values-20261204.md)。

ae619a6已推送；同alpha.12补E3八组生成、32类型反例和16次HTTP，确认命名扩展被消费；公开枚举常量值空间比较已测未达标，首轮夹具失败保留，Windows仍未验证。 [E3实测与缺口](../verification/dev17-alpha12-enum-extensions-20261204.md)。

56090f0/d6ffa38已推送；同alpha.12受控声明配置完成SSR的Chrome/Safari开发及生产复验，最终显式pnpm10.29.2为24HTTP/4WS、服务端零I/O与结束归零；保留缓存失败和工具版本偏差，Windows仍未验证。 [SSR本轮证据](../verification/dev17-quasar-strict-ssr-20261204.md)。

已提交审计夹具空安装往返通过；撤回Build/Core/两补丁分别以52/15/67条Quasar错误被拒绝，恢复后0正例/11反例；补丁变化冻结拒绝和旧输出不覆盖均通过。Windows仍未验证。 [本轮证据](../verification/dev17-quasar-profile-guards-20261204.md)。

c61b082已推送；完整Quasar声明在版本锁定与两份定向补丁的独立配置下通过0正例/11反例，新空安装、Vue检查、构建及Chrome生成调用通过。原11/69/75失败、Windows未验及未补丁边界保留。 [处理方案](../verification/dev17-quasar-strict-solution-20261204.md)。

已推送3399ee8/fd5c4d0；同alpha.12七项Quasar类型依赖补齐实验仍未达标（11→69条上游诊断），独立生成模型严格编译0错误；Safari三轮通过，原失败和Windows未验边界保留。 [本轮证据](../verification/dev17-alpha12-quasar-completion-safari-20261203.md)。

同alpha.12在最新执行器下通过SSR开发/生产、隔离templ双UI及Firefox124/161与Safari27.2共15组回归；工具失败与Windows未验证边界保留。 [本轮证据](../verification/dev17-alpha12-host-browser-recheck-20261203.md)。

补齐Windows浏览器验收入口的路径、IPC清理与BOM配置，冻结alpha.12本机真实生成调用复验；Windows原生执行仍未验证。 [本轮记录](../verification/dev18-alpha12-browser-entry-adapter-20261203.md)。

完成external免JAR联调、审计只读与RL30启动失败留证修复；macOS同包真实API8HTTP、双UI各5HTTP及RL30各36HTTP/25WS通过，Windows仍未验证。 [本轮证据](../verification/dev18-alpha12-windows-readiness-20261203.md)。DEV-11/16/17/18继续开发中。

已制作不入Git的RuoYi Windows私密包（JAR/35表逻辑备份/匹配配置/恢复启动工具），隔离恢复、拒绝覆盖、3组Node回归及同alpha.12真实生成API8HTTP、templ双UI各5HTTP通过。跨平台入口实现，Windows仍未验证。 [迁移操作](../verification/ruoyi-windows-migration.md) · [同包复验](../verification/ruoyi-windows-migration-20261201.md)。

已完成`3.0.0-alpha.12` DEV-18一致性审计（25导出/8公开声明与归档一致、台账全部证据路径0缺失）并输出macOS未验清单与[Windows最终验收手册](../verification/dev18-alpha12-windows-handoff.md)，见[DEV-18总交接](../verification/dev18-alpha12-handoff-20261201.md)；DEV-18转`开发中`，Windows留到最后。

同alpha.12构建`../nds-web-templ` Naive UI/Ant Design Vue双生产SPA（零改动）对接真实`RuoYi-Vue-Plus`(:8080)，完成Chrome 158真实有效JWT读取`admin`与登出失效全闭环（JWT不落盘），[templ双UI联调证据](../verification/dev15-alpha12-templ-ruoyi-live-20261201.md)。Windows留到最后。

同alpha.12在macOS对接真实`RuoYi-Vue-Plus`(:8080)与`ruoyi-plus-soybean`参数完成Chrome 158公开接口、缺凭据零发网、加密登录真实有效token访问`getInfo`/`getRouters`、错误`Clientid`拒绝与真实`logout`失效闭环（8HTTP、JWT脱敏不落盘），[真实RuoYi有效token证据](../verification/dev17-alpha12-ruoyi-live-auth-20261201.md)。DEV-17开发中，Windows留到最后。

同alpha.12完成71模块审计、strict全声明编译与Chrome 158公共生命周期、ApiError脱敏、认证双链全scheme、helpers与unwrap/多媒体/urlencoded/multipart/SSE/WS闭环（40HTTP/1SSE/1WS、结束active 0）及`pnpm test:rebuild`，[公共行为证据](../verification/dev17-alpha12-runtime-behavior-20261201.md)。DEV-17开发中，有效token与Windows保持未验证。

同alpha.12在Chrome119/158、Firefox124/161、Safari27.2完成同源iframe四组套件复验（95HTTP/53SSE GET/55ticket POST/45WS升级、结束归零）并卸载Firefox镜像；Safari 1/1通过并保留alpha.11仅DOM移除间歇边界，[同源iframe证据](../verification/dev17-alpha12-iframe-realms-20261201.md)。DEV-17开发中，有效token与Windows保持未验证。

同alpha.12复用含空格SSR宿主并真实生成5个HTTP接口，通过strict全声明检查与Chrome119/158、Firefox124/161、Safari27.2共55次真实响应/Blob/204/多状态/错误守卫验证，结束active 0，[五版响应证据](../verification/dev17-alpha12-browser-responses-20261201.md)。DEV-17开发中，有效token与Windows保持未验证。

同alpha.12在Chrome119/158、Firefox124/161、Safari27.2各通过23项能力诊断（共115场景/归零），[五版能力证据](../verification/dev17-alpha12-capabilities-20261201.md)。DEV-17开发中，有效token与Windows保持未验证。

同alpha.12在全新JS/TS宿主定位Quasar完整声明11条TS2307归属（保留11/27失败证据，不重打归档）：11条错误与仅导入`@quasar/app-vite@3.10.2`逐条1:1相同，AE自有全部8个公共声明0错误，6个非Quasar入口`skipLibCheck:false`下0错误，宿主`vue-tsc`与卸载保护通过。 [归属定位证据](../verification/dev17-alpha12-quasar-deps-20261201.md)。DEV-11/17开发中，有效token与Windows保持未验证。

同alpha.12全新JS/TS宿主各通过30核心契约、9真实生成与3Quasar消费反例；核心/生成完整声明检查通过，Quasar完整声明各11条TS2307未达标。保留环境/卸载失败及恢复，各20文件保护通过。 [详细证据](../verification/dev17-alpha12-signatures-20261127.md)。本轮纯编译，不新增真实请求或浏览器证据；完整E18/平台不关闭。

同一alpha.12在全新含空格JS/TS宿主核对11个值入口和7个类型入口，名称无缺失/额外；18项安装包钩子、4次真实CLI双后缀拒绝及恢复构建通过。首轮夹具8/1失败保留，各20文件卸载保护通过。 [公共入口与配置冲突](../verification/dev17-alpha12-public-20261127.md)。完整E18及平台未关闭，DEV-11/17仍开发中；以下记录按采集时点保留。

同一alpha.12在全新含空格JS/TS宿主完成安装/prepare/invoke/生成/构建；Chrome自动boot4GET，HMR/manual/销毁16GET及真实卸载通过，各21文件保留，旧alpha.10会话未改。 [安装生命周期证据](../verification/dev17-alpha12-lifecycle-20261127.md)。完整E18/其他平台未验，卸包后保留源码的全工程类型检查未执行。

同一alpha.12两组180秒暖场/720秒观察，600/720窗口均达标；360次入口冷暖导航通过静态/source预算，lazy节省8111B差81B、full首载35817B超3049B，继续延期。 [长期窗口](../verification/dev16-alpha12-long-comparison-20261127.md)与[生产入口](../verification/dev16-alpha12-entry-20261127.md)分开计证。自然GC、RSS和完整平台不验收。

alpha.12在Chrome119/158、Safari27.2、Firefox124/161双UI联合压力10组通过（360HTTP/250WS）；32MiB、共享64B/16B及显式卸载资源归零。RL30本机达标，完整平台未验证。 [本机五版双UI](../verification/dev16-alpha12-templ-rl30-20261127.md)。RL30其余平台、长期堆及入口预算待验，Windows最后。

同一alpha.12重跑24组生成API浏览器资源场景（1233HTTP/101WS）、解析器及55项安装包Node用例。RL01–RL44为43达标、0未达标、1未验证（RL30）；32MiB/默认30秒及89个堆阳性ID释放通过。 [alpha.12逐项矩阵](../verification/dev16-alpha12-rl-matrix-20261127.md)。RL30仍缺本候选templ联合压力及完整平台，普通UI通过不代替资源验收。DEV-16/DEV-17保持开发中。

同一 alpha.12 完成含空格路径 SSR 新安装/生成/生产与五版浏览器双模式，共60HTTP/10WS；templ 双UI冻结安装/生成/类型/生产、各8项UI与共8HTTP通过，六基线和九TS文件不变。 [同包 SSR 与双 UI](../verification/dev17-alpha12-client-hosts-20261126.md)。完整资源/长期堆/入口预算仍待 alpha.12 复验，DEV-17保持开发中。

alpha.12 修复同址并行 SSE 缓存停滞；六处独立安装/真实生成，五版浏览器基础与共享所有权共11轮109HTTP/5WS、74项源码回归通过。alpha.11失败保留，完整新候选矩阵待验。 [专项实测](../verification/dev17-alpha12-sse-cache-20261126.md)。后续使用冻结 alpha.12，旧 alpha.11 验收保持原版本。DEV-17 开发中。

同一 alpha.11 在 macOS Chrome 119 和 158 的同源 iframe 中通过显式实例双向绑定、生成 HTTP 请求和卸载隔离。每版 8 次调用均命中对应实例路径，卸载 A 后只剩 B 的在途请求。DEV-17 开发中。 [同源 iframe 逐项实测](../verification/dev17-alpha11-iframe-realm-20261125.md)。

alpha.11 在 macOS Chrome 119.0.6045.105 和 158.0.8127.88 各通过 23 个浏览器能力场景。 [双版本能力诊断](../verification/dev17-alpha11-capabilities-20261125.md)。DEV-17 开发中，Windows 留到最后。

alpha.11 在本机七处独立安装通过 SSR 仅客户端 boot、同页生成 API、共享刷新及 SSE/WS 多消费者卸载隔离。DEV-17 开发中，Windows 留到最后。 [本轮实测](../verification/dev17-alpha11-platform-20261125.md)。

静态总入口和 source 独立入口通过本机体积及首次调用 P95 预算。实验 lazy 首屏比 source 节省 8104 B（26.84%），距 8192 B 门槛差 88 B；优先调用 full 新增 35821 B，超出上限 3053 B。首期暂缓公开 lazy。 [alpha.11 生产入口复验](../verification/dev16-alpha11-entry-20261125.md)。Windows 留到最终验收，DEV-16 开发中。

alpha.11 使用两个独立 Chrome 进程串行复验。开启与从未开启 Network 的两组均通过原 600 秒和 720 秒窗口。 [同包长期堆实测](../verification/dev16-alpha11-long-comparison-20261125.md)。DEV-16 开发中。

macOS Chrome 119.0.6045.105 和 157.0.8103.80 已在重新构建的 templ 双 UI 上通过同包压力。Windows 排在最终验收，RL30 整项仍为未验证。 [Windows 最终验收交接](../verification/dev16-alpha11-windows-handoff.md)。

Firefox 124.0 与稳定版 161.0 在 SSE 首字节立即发出时通过 alpha.11 的 templ 双 UI 压力、共享缓冲与卸载验证。仅响应头对照四组均超时。 [Firefox 实测](../verification/dev16-alpha11-rl-matrix-20261124.md#firefox-124-与稳定版2026-11-25)。

Safari 27.2 已用同一 alpha.11 通过 RL30 的 templ 双 UI 联合压力。两套页面各完成 36 次 HTTP、25 次 WS 握手，共享计量和带 16 B 缓冲的卸载断言均通过。 [Safari 验证记录](../verification/dev16-alpha11-rl-matrix-20261124.md#safari-272-接续验收)。

alpha.11 资源矩阵按完整样例计为 43 项已达标、0 项未达标、1 项未验证。RL30 的 templ 双 UI 本机压力已达标，完整平台仍待验。 [RL01–RL44 逐项证据](../verification/dev16-alpha11-rl-matrix-20261124.md)。

alpha.11 的 templ 双 UI 在本机 Chrome 各通过 RL30 联合压力样例，32 MiB 实例接收上限、共享存储计量和带 16 B 缓冲卸载归零均已实测。 [RL30 实测](../verification/dev16-alpha11-templ-rl30-20261124.md)。

alpha.11 在本机 Chrome 通过 RL44。13 次 401 各自保留原响应体，宿主释放引用后，失败记录仍存活，89 个跟踪 ID 全部消失。 [RL44 堆快照与 RL26 对照](../verification/dev16-alpha11-rl44-20261124.md)。

alpha.11 在共享认证存储的双实例样例中通过 RL28。销毁 A 后迟到建连与消息均未恢复交付，B 保持连接并完成认证重放。 [RL28 实测](../verification/dev16-alpha11-rl28-20261124.md)。

alpha.11 默认容量下通过 RL37。两等待者取消后调用额度归零，迟到请求沿用原 2 秒刷新期限，原回调实际结束才归还工作额度。 [RL37 实测](../verification/dev16-alpha11-rl37-20261124.md)。

alpha.11 已在 templ 双 UI 完成冻结安装、生成、类型、生产构建与浏览器验证。每套 8 项 UI 和 4 次实际协议请求通过。 [同包宿主记录](../verification/dev16-alpha11-templ-20261124.md)。

alpha.11 修复 RL33。同一实例共享 64 B 底层存储的三个浏览器对照均计 64 B，最后释放归零。RL13/14 同包定向复验通过。 [候选复验](../verification/dev16-alpha11-rl33-20261124.md)。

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

用途：执行用户已确认的全新分支计划。先读[实施架构](../development/request-api-ae-target-architecture-proposal.md)和[验收台账](../development/request-api-ae-open-decisions.md)，本表只记录任务依赖、交付和证据，不另定义 SDK 协议。状态为待开发／开发中／已实现待验收／已验收／阻塞；不得把旧候选、类型声明或协议探针当作新 SDK 验收。

## 文档修订记录

| 版本 | 日期 | 修订内容 |
| --- | --- | --- |
| v1.167 | 2026-12-07 | 指定提交已推送；旧PID当前未见，交接管理员只读查询，输出待返回，不增加运行验收或回填历史。 |
| v1.166 | 2026-12-07 | 补延时与单PID对照、准入及丢消息证据；纠正辅助Networking标签，根因和自然404身份未验，不改验收结论。 |
| v1.165 | 2026-12-07 | 分层校准实时日志；12控制归档关联、19自然404延后复查仍缺直接身份；稳定同包双UI通过，保留失败与排除证据。 |
| v1.164 | 2026-12-06 | 捕获19条MIME自然404及7条文档归属；记录原生缺口、实时流失效和端口冲突，新增协作租约；排除项不删。 |
| v1.163 | 2026-12-06 | 验证六个响应直接关联原生Page/Frame/Task；十UI未复现，预置显式404标记，历史归属不回填。 |
| v1.162 | 2026-12-06 | 更正历史CSS未覆盖；新JS/CSS404关联失败Ant根iframe，补父页URL佐证和上层未验；10UI九过一败留证。 |
| v1.161 | 2026-12-06 | 补齐0/15/40秒时间对照和历史传输候选佐证；六UI通过但两个静态404保留，上层对象及精确过期未验证。 |
| v1.160 | 2026-12-06 | 补齐推测加载阳性校准与17UI未复现证据，保留历史检查器404首次发网对象未验证及RL30未达标。 |
| v1.159 | 2026-12-06 | 精确关联三个失败文档，完成12次未注入稳定托管重复，保留首次发网对象及检查器404未验证边界。 |
| v1.158 | 2026-12-06 | 补齐跨阶段请求上下文、预加载发起链及64文件稳定托管反向对照，保留原失败和具体页面归属边界。 |
| v1.157 | 2026-12-06 | 补齐模块依赖图、真实双UI及无SDK最小复现，保留两次新失败和不同恢复边界；记录推送待办。 |
| v1.156 | 2026-12-05 | 确认Safari进程启动模式与6会话真实释放；模块加载七次失败、校准及负对照保留。 |
| v1.155 | 2026-12-05 | 登记Terminal两种会话前置失败、驱动HTTP500和原生Naive失败DOM，保留未验证边界。 |
| v1.154 | 2026-12-05 | 追加驱动阶段/共享新建预检及原生同包对照，保留失败和未验证边界。 |
| v1.153 | 2026-12-05 | 5f40b99/18463d1b已推送；同alpha.13固定origin重复41次UI，40通过/1失败（反转后Naive入口未挂载），1440HTTP/1000WS；WebDriver开关/认证已确认，重启前后POST会话均超时，严格会话对照未验证。旧失败保留，RL30仍未达标，Windows最后。 |
| v1.152 | 2026-12-04 | e6181d7/01c0e1f9已推送；同alpha.13的Safari隔离11组/21次UI均通过（756HTTP/525WS），12次独立origin；修正夹具缺资源仍200的问题。原Safari根因未确认、反例保留，RL30整项仍未达标，Windows未验。 |
| v1.151 | 2026-12-04 | 071d4be/8aba5b04已推送；同alpha.13的RL01–RL44为43达标/1未达标/0未验证，24组1234HTTP/101WS、55项安装包Node通过；RL30本机4版双UI通过，Safari Ant原模式启动失败仍open，诊断轮不覆盖；完整平台及Windows未验。 |
| v1.150 | 2026-12-04 | 431c59c已推送；同alpha.13通过SSR的Chrome/Safari开发生产与templ双UI安装/生成/类型/生产/浏览器，共32HTTP/4WS；六基线九TS不变，失败与CLI partial保留，Windows仍未验证。 |
| v1.149 | 2026-12-04 | f7dbac0已推送；alpha.13补齐公开枚举值空间比较，20/667回归、同包TS/JS安装、8组变更及实际alpha.12 G对照通过，共36HTTP。旧失败保留，Windows及新候选完整平台矩阵未验证。 |
| v1.148 | 2026-12-04 | ae619a6已推送；同alpha.12补E3八组生成、32类型反例和16次HTTP，确认命名扩展被消费；公开枚举常量值空间比较已测未达标，首轮夹具失败保留，Windows仍未验证。 |
| v1.147 | 2026-12-04 | 56090f0/d6ffa38已推送；同alpha.12受控声明配置完成SSR的Chrome/Safari开发及生产复验，最终显式pnpm10.29.2为24HTTP/4WS、服务端零I/O与结束归零；保留缓存失败和工具版本偏差，Windows仍未验证。 |
| v1.146 | 2026-12-04 | 已提交审计夹具空安装往返通过；撤回Build/Core/两补丁分别以52/15/67条Quasar错误被拒绝，恢复后0正例/11反例；补丁变化冻结拒绝和旧输出不覆盖均通过。Windows仍未验证。 |
| v1.145 | 2026-12-04 | c61b082已推送；完整Quasar声明在版本锁定与两份定向补丁的独立配置下通过0正例/11反例，新空安装、Vue检查、构建及Chrome生成调用通过。原11/69/75失败、Windows未验及未补丁边界保留。 |
| v1.144 | 2026-12-03 | 已推送3399ee8/fd5c4d0；同alpha.12七项Quasar类型依赖补齐实验仍未达标（11→69条上游诊断），独立生成模型严格编译0错误；Safari三轮通过，原失败和Windows未验边界保留。 |
| v1.143 | 2026-12-03 | 同alpha.12在最新执行器下通过SSR开发/生产、隔离templ双UI及Firefox124/161与Safari27.2共15组回归；工具失败与Windows未验证边界保留。 |
| v1.142 | 2026-12-03 | 补齐Windows浏览器验收入口的路径、IPC清理与BOM配置，冻结alpha.12本机真实生成调用复验；Windows原生执行仍未验证。 |
| v1.141 | 2026-12-03 | 完成external免JAR联调、审计只读与RL30启动失败留证修复；macOS同包真实API8HTTP、双UI各5HTTP及RL30各36HTTP/25WS通过，Windows仍未验证。 |
| v1.140 | 2026-12-01 | 已制作不入Git的RuoYi Windows私密包（JAR/35表逻辑备份/匹配配置/恢复启动工具），隔离恢复、拒绝覆盖、3组Node回归及同alpha.12真实生成API8HTTP、templ双UI各5HTTP通过。跨平台入口实现，Windows仍未验证。 私密包未加密，分离交付与Git证据。 |
| v1.139 | 2026-12-01 | 完成`3.0.0-alpha.12` DEV-18导出/声明/台账一致性审计与Windows最终验收交接手册，DEV-18转`开发中`，Windows/Edge/Safari 17.4保持未验证。 |
| v1.138 | 2026-12-01 | 同alpha.12在../nds-web-templ Naive/Ant Design Vue双生产SPA（零改动）完成Chrome 158对接真实RuoYi有效token及登出失效联调（JWT不落盘），Windows留到最后。 |
| v1.137 | 2026-12-01 | 同alpha.12对接真实RuoYi-Vue-Plus(:8080)完成Chrome 158有效token鉴权、错误Clientid拒绝与真实logout后失效复查（8HTTP、JWT脱敏不落盘），Windows留到最后。 |
| v1.136 | 2026-12-01 | 同alpha.12完成公共生命周期、ApiError脱敏、认证双链全scheme、helpers与unwrap/多状态/多媒体/表单/SSE/WS实测（40HTTP/1SSE/1WS、active 0）及`pnpm test:rebuild`，有效token与Windows保持未验证。 |
| v1.135 | 2026-12-01 | 同alpha.12完成五版浏览器同源iframe四组套件复验（95HTTP/53SSE/55ticket/45WS、结束归零）并卸载Firefox镜像；Safari 1/1通过并保留alpha.11 DOM-only边界，有效token与Windows仍未验证。 |
| v1.134 | 2026-12-01 | 同alpha.12补齐五版浏览器（Chrome119/158、Firefox124/161、Safari27.2）共55次生成响应、Blob、204、状态窄化与404守卫复验，有效token与Windows仍未验证。 |
| v1.133 | 2026-12-01 | 同alpha.12补齐五版浏览器（Chrome119/158、Firefox124/161、Safari27.2）共115项能力诊断复验，有效token与Windows仍未验证。 |
| v1.132 | 2026-12-01 | 同alpha.12定位Quasar完整声明11条TS2307全部归属`@quasar/app-vite@3.10.2`，AE自有8个公共声明0错、6个非Quasar入口完整检查通过，保留原11/27未达标证据。 |
| v1.131 | 2026-11-27 | 同alpha.12全新JS/TS宿主各通过30核心契约、9真实生成与3Quasar消费反例；核心/生成完整声明检查通过，Quasar完整声明各11条TS2307未达标。保留环境/卸载失败及恢复，各20文件保护通过。 名称、消费语义及依赖声明检查分开计证。 |
| v1.130 | 2026-11-27 | 同一alpha.12在全新含空格JS/TS宿主核对11个值入口和7个类型入口，名称无缺失/额外；18项安装包钩子、4次真实CLI双后缀拒绝及恢复构建通过。首轮夹具8/1失败保留，各20文件卸载保护通过。 DEV-11汇总状态与当前台账统一为开发中，完整E18不提前关闭。 |
| v1.129 | 2026-11-27 | 同一alpha.12在全新含空格JS/TS宿主完成安装/prepare/invoke/生成/构建；Chrome自动boot4GET，HMR/manual/销毁16GET及真实卸载通过，各21文件保留，旧alpha.10会话未改。 固定用例与完整公共接口/平台边界分列。 |
| v1.128 | 2026-11-27 | 同一alpha.12两组180秒暖场/720秒观察，600/720窗口均达标；360次入口冷暖导航通过静态/source预算，lazy节省8111B差81B、full首载35817B超3049B，继续延期。 保留原始未达标数据，窗口通过不作无限期无泄漏保证。 |
| v1.127 | 2026-11-27 | alpha.12在Chrome119/158、Safari27.2、Firefox124/161双UI联合压力10组通过（360HTTP/250WS）；32MiB、共享64B/16B及显式卸载资源归零。RL30本机达标，完整平台未验证。 原24组资源计数独立保留，矩阵43/0/1。 |
| v1.126 | 2026-11-27 | 同一alpha.12重跑24组生成API浏览器资源场景（1233HTTP/101WS）、解析器及55项安装包Node用例。RL01–RL44为43达标、0未达标、1未验证（RL30）；32MiB/默认30秒及89个堆阳性ID释放通过。 RL30、长期/性能与平台仍待验，不升级旧证据。 |
| v1.125 | 2026-11-26 | 同一 alpha.12 完成含空格路径 SSR 新安装/生成/生产与五版浏览器双模式，共60HTTP/10WS；templ 双UI冻结安装/生成/类型/生产、各8项UI与共8HTTP通过，六基线和九TS文件不变。 原反例/有效token/Windows边界保留，整项不关闭。 |
| v1.124 | 2026-11-26 | alpha.12 修复同址并行 SSE 缓存停滞；六处独立安装/真实生成，五版浏览器基础与共享所有权共11轮109HTTP/5WS、74项源码回归通过。alpha.11失败保留，完整新候选矩阵待验。 |
| v1.123 | 2026-11-26 | 登记同页五组通过与 Firefox124 基础 SSE 建连未达标。 |
| v1.122 | 2026-11-26 | 登记五版分页/文件/完整响应与实际生成类型检查。 |
| v1.121 | 2026-11-26 | 登记四版浏览器的能力缺失与可选能力验证，共享样例和屏蔽逻辑。 |
| v1.120 | 2026-11-26 | 登记 Safari/Firefox 双版本/Chrome119 的 SSR 八场景与首轮 CSP 观测失败。 |
| v1.119 | 2026-11-26 | 登记 Safari 同页独立 bundle 正式样例通过及 iframe 诊断边界。 |
| v1.118 | 2026-11-26 | 登记 Safari 局部通过与 DOM 移除 HTTP 清理未达标，保留三轮对照。 |
| v1.117 | 2026-11-26 | 登记两版 Firefox 的同包样例和探针重复清理修正。 |
| v1.116 | 2026-11-26 | 登记两种 ticket 响应在途销毁与原生传输取消边界。 |
| v1.115 | 2026-11-26 | 登记重连等待期间的父实例销毁、消费者拒绝与独立实例调用。 |
| v1.114 | 2026-11-26 | 登记共享 SSE/WS 重连等待期间的两组卸载对照。 |
| v1.113 | 2026-11-26 | 登记两版浏览器的在途 HTTP DOM 移除负例与销毁清理。 |
| v1.112 | 2026-11-25 | 补录仅移除 iframe 的自动退订负例、兄弟收发及父实例销毁计数。 |
| v1.111 | 2026-11-25 | 登记 iframe 的 SSE/WS 多消费者卸载和最终关闭。 |
| v1.110 | 2026-11-25 | 登记双版本同源 iframe 的双向实例绑定、卸载和不支持场景的诊断。 |
| v1.109 | 2026-11-25 | 登记双版本 Chrome 同包能力验证。 |
| v1.108 | 2026-11-25 | 增补本机 Apache 双生产站点的上游与宿主观测。 |
| v1.107 | 2026-11-25 | 登记同包真实文档变化检测、双 UI 代理与鉴权边界。 |
| v1.106 | 2026-11-25 | 登记同包独立宿主、共享刷新与同页卸载边界。 |
| v1.105 | 2026-11-25 | 登记本机生产入口预算及 lazy 未达标样本。 |
| v1.104 | 2026-11-25 | 记录 alpha.11 双组长时观测与两个固定窗口。 |
| v1.103 | 2026-11-25 | 补记 Chrome 119 与稳定版实测，Windows 交接排在最后。 |
| v1.102 | 2026-11-25 | 登记双 Firefox 版本的首字节条件及原始超时，完整平台继续待验。 |
| v1.101 | 2026-11-24 | 补记 Safari 27.2 的 RL30 双 UI 实测和平台缺口。 |
| v1.100 | 2026-11-24 | alpha.11 资源矩阵按完整样例计为 43 项已达标、0 项未达标、1 项未验证。RL30 的 templ 双 UI 本机压力已达标，完整平台仍待验。 |
| v1.99 | 2026-11-24 | alpha.11 的 templ 双 UI 在本机 Chrome 各通过 RL30 联合压力样例，32 MiB 实例接收上限、共享存储计量和带 16 B 缓冲卸载归零均已实测。 |
| v1.98 | 2026-11-24 | alpha.11 在本机 Chrome 通过 RL44。13 次 401 各自保留原响应体，宿主释放引用后，失败记录仍存活，89 个跟踪 ID 全部消失。 |
| v1.97 | 2026-11-24 | alpha.11 在共享认证存储的双实例样例中通过 RL28。销毁 A 后迟到建连与消息均未恢复交付，B 保持连接并完成认证重放。 |
| v1.96 | 2026-11-24 | alpha.11 默认容量下通过 RL37。两等待者取消后调用额度归零，迟到请求沿用原 2 秒刷新期限，原回调实际结束才归还工作额度。 |
| v1.95 | 2026-11-24 | alpha.11 已在 templ 双 UI 完成冻结安装、生成、类型、生产构建与浏览器验证。每套 8 项 UI 和 4 次实际协议请求通过。 |
| v1.94 | 2026-11-24 | alpha.11 修复 RL33。同一实例共享 64 B 底层存储的三个浏览器对照均计 64 B，最后释放归零。RL13/14 同包定向复验通过。 |
| v1.93 | 2026-11-23 | 同包 RL13/14 达标，RL33 在两条连接共享 64 B 底层存储时重复计为 128 B。44 个本机样例中 39 项达标、1 项未达标、4 项未验证。 优先修复 RL33，再用新候选复验。 |
| v1.92 | 2026-11-23 | 同一 alpha.10 已补测 RL36 流句柄关闭与 RL42 会话刷新交错。44 项本机样例中，37 项达标、0 项未达标、7 项未验证。 下一批优先验证 RL13/14/33 的分块与存储。 |
| v1.91 | 2026-11-23 | alpha.10 逐项核对 RL01–RL44：35 个样例在表内层级达标，9 个仍缺完整证据，已确认的资源预算未达标为 0。 14 组生产浏览器共 193 HTTP、50 WS，54 项安装包 Node 回归通过。 |
| v1.90 | 2026-11-22 | alpha.10 三种生产入口共 360 次导航、732 次请求。静态和 source 达标，实验 lazy 的绝对节省量差 197 B，full 首载超 2960 B，继续延期。 |
| v1.89 | 2026-11-22 | 同 alpha.10 完成两组 180 秒暖场、720 秒观察。按原 600/720 秒窗口，开启 Network组双窗口达标，从未开启 Network组双窗口达标。原生 Network 记录分别为 21812 → 56483 → 102183 与 0 → 0 → 0。完整平台及自然 GC/RSS 未验证。 |
| v1.88 | 2026-11-22 | 同alpha.10两组各三轮512/8/64及32MiB/默认30秒通过，316HTTP/12WS、各7类型负例与8堆快照留证；所跟踪对象清理而有限窗堆仍增，长时平台期未验证。 |
| v1.87 | 2026-11-19 | 同alpha.10三个新安装/生成应用及四bundle严格类型/生产通过；Chrome11HTTP/1WS，三种single-flight卸载、共享物理SSE/WS与六次无效绑定隔离通过。原证据保留，完整资源/平台未验。 |
| v1.86 | 2026-11-19 | 同alpha.10四处独立安装/生成/严格类型与构建通过；SSR双模式12HTTP/2WS、独立三应用9HTTP/四实例隔离通过。原证据保留，共享刷新/物理流及完整资源/平台未验。 |
| v1.85 | 2026-11-18 | 同alpha.10 templ双UI类型/生产/各8项及各4HTTP、6生成器通过，6基线/9API不变；独立JS/TS生命周期16GET/各21文件保护，templ依赖迟到响应10快照/7类型负例通过；完整平台/资源未验。 |
| v1.84 | 2026-11-18 | alpha.10修复满额ticket重复占额，WS31/完整659通过；同新tarball JS/TS安装/boot和RL09/10各三轮通过（867HTTP/39WS，另4boot HTTP）。同Chrome旧alpha.9仍三轮未达标；完整平台/templ等待验。 |
| v1.83 | 2026-11-18 | 同alpha.9两组各三轮，864HTTP/33WS/14类型负例；128业务单刷新与RL10固定移交通过，8个ticket满额结算重复记账三轮未达标。原失败保留，SDK/归档/templ不改，完整平台未验。 |
| v1.82 | 2026-11-18 | 同alpha.9 RL05–08两组各三轮：15秒累计队列不重置、1.7秒总期限、退避留存、9个迟到读体竞态及3000join通过；46HTTP/14类型负例。私有只读计数/读体注入/sharedWork128隔离边界明确，完整资源/平台未验。 |
| v1.81 | 2026-11-17 | 同alpha.9 RL22/23/34三轮6种发送计量与真实bufferedAmount精确边界通过；18超大/75缓冲拒绝、3显式重试，健康消费者/生成SSE继续。15HTTP/9握手、7类型负例；完整资源/平台未验。 |
| v1.80 | 2026-11-17 | 同alpha.9 RL24/25三轮心跳容量拒绝不伪报超时/刷新，正常网络重连对照通过；SSE/WS资源终止200ms无重连，9次原生close均无参。18HTTP/12握手与7类型负例，首轮类型失败保留；完整资源/平台未验。 |
| v1.79 | 2026-11-17 | 同alpha.9 RL26三轮已发503后重试排队超时保留may-have-executed，未发接纳/排队为not-sent；POST不自动重放、SSE作用域与真实503模型通过。16HTTP/7+3类型负例，完整资源/平台不升级；下一项RL24/25。 |
| v1.78 | 2026-11-17 | 同alpha.9 RL27真实SSE/WS容量错误同对象、HTTP接纳/取消/422与JSON白名单通过；8类构造样本/10码宿主分支分列，4提示/1普通取消。保留Chrome目录复用启动失败，完整资源/平台未验；下一项RL26。 |
| v1.77 | 2026-11-17 | 同alpha.9 RL11固定矩阵364反例均在凭据/I/O前拒绝；最小/相等限额、retry0及真实生成HTTP正向对照通过。完整资源/平台状态不升级，下一项RL27。 |
| v1.76 | 2026-11-17 | 同alpha.9 WS补RL19/RL21：100额外next拒绝、原等待者/登记复用/关闭正常；订阅前3帧未解码无隐式历史，2个宿主async回调未完成时仍可继续交付和关闭。2ticket/2WS通过；保留首轮匿名配置拒绝，完整RL/平台及堆保证仍未验。 |
| v1.75 | 2026-11-17 | 同alpha.9真实生成SSE补RL19：1个待决next加100额外调用均明确拒绝，原等待者只结算一次；小限额登记满额/归还复用、重复return及关闭后登记通过。1HTTP/2次发送、未捕获异常0；SSE固定样例不外推WS/任意竞态，完整E/AC未完成。 |
| v1.74 | 2026-11-17 | 同alpha.9真实生成SSE补RL29：已交付ID100不推进宿主checkpoint90；资源终止后句柄closed，120ms无自动请求，宿主显式resumeFrom90，服务端收到Last-Event-ID90并回放91/100。2HTTP/4发送通过；内存样例不保证持久化或零丢失，完整E/AC未完成。 |
| v1.73 | 2026-11-17 | 同alpha.9真实生成SSE补RL35：慢消费者局部溢出一次，健康及同伴句柄继续，消费者/连接额度可复用；3HTTP/8事件、峰值2连接和最终归零通过。小容量固定样例不等于默认生产profile；保留并发到达顺序汇总失败，完整E/AC未完成。 |
| v1.72 | 2026-11-17 | 按RL01–RL44登记同包证据/精确剩余边界；新补RL04双source共origin共享128留存（各100调用，拒72/取消128/复用2，3HTTP），另对安装包解析器/消费者执行8项Node组件测试。组件与浏览器证据分开，完整RL/E/AC不升级完成。 |
| v1.71 | 2026-11-17 | 同alpha.9四生成HTTP入口各12项行为及160突发接纳/取消/复用通过；69HTTP/2WS、无未捕获异常，7个共享类型负例通过。动态模块已静态引用，不算冷lazy；共享流缩小限额单列，完整跨协议组合/平台仍未验。 |
| v1.70 | 2026-11-17 | 补同alpha.9 HTTP默认8/128/15000ms三轮：24超额拒绝、360排队超时、24在途取消，27HTTP2请求/额度复用及7类型负例通过；汇总八份同包记录，仅做候选身份核对，不冒充重跑。lazy未达、Network原生增长及平台/完整profile缺项分列。 |
| v1.69 | 2026-11-17 | 同alpha.9重新生成313+3接口、四生产构建/360冷暖样本和732夹具请求通过；最终磁盘字节复核后静态/source达预算，lazy节省7999字节、full首载35724字节，两项未达，继续延期。保留首轮钩子计量失败，完整行为/平台仍未验。 |
| v1.68 | 2026-11-16 | 同alpha.9两独立Chrome进程完成180秒暖场/720秒观察，原600/720秒固定窗口：开启：本次JS/backing双窗口达标；从未开启：本次JS/backing双窗口达标；原生记录开启 21749→56400→104272；从未开启 0→0→0。保留沙箱首轮失败；完整长时/平台未验，SDK/归档/templ不改。 |
| v1.67 | 2026-11-16 | 同alpha.9重新生成四组探针、30快照与28类型负例通过；SSE/WS关闭后清队列、helper原ID/Map/Set释放、五轮混合190HTTP/130WS留证。堆仍增长，完整长时/平台未验，保留工具失败，不改SDK/归档/templ。 |
| v1.66 | 2026-11-16 | 补齐六个alpha.9探针各自的参数/原体/full/状态/错误模型类型正反例：每组7个负例严格通过，产物SHA不变；类型覆盖不再从刷新组外推，保留原始快照与门槛。 |
| v1.65 | 2026-11-16 | 同alpha.9六组真实生成/严格生产与Chrome调用、34快照及14图测试通过；旧体策略/交付0，原ID与Map保留链释放；512/8/64及32MiB/默认30秒各三轮通过。堆仍增长，资源窗口主要可见code浅大小增量，长期未验。 |
| v1.64 | 2026-11-16 | 同alpha.9三应用独立安装/生成、四bundle类型/生产与Chrome11HTTP/1WS通过；三种刷新卸载各single-flight，物理SSE/WS借用者释放与六次无效绑定零发网留证。完整平台/资源未验。 |
| v1.63 | 2026-11-16 | 同alpha.9新SSR dev/production服务端零凭据/I/O、客户端12HTTP/2WS通过；三个应用各自冻结安装/CLI生成/严格生产及浏览器9HTTP通过。保留404/缺LF失败及无锁恢复，完整平台和资源未验。 |
| v1.62 | 2026-11-16 | 同alpha.9新JS/TS安装、自动HMR/manual/销毁与卸载通过16GET/各21文件保护；templ双UI类型/生产/各8UI及各4请求、6生成器通过，6基线不变。完整资源/平台及同包SSR/多应用待验。 |
| v1.61 | 2026-11-16 | 保留alpha.8能力缺口，修复源码17项单测/656项回归通过；新alpha.9同包独立TS安装/类型/生产及Chrome23场景通过，Safari自动化阻塞，完整平台及新候选templ/生命周期未验。 |
| v1.60 | 2026-11-16 | 同alpha.8独立bundle补齐三种刷新卸载、共享SSE/WS消费者及真实2.0.0实例拒绝：四strict/生产构建、11HTTP/1WS通过，六次无效绑定零发网，最终连接归零。归档/SDK不改，完整平台仍未完成。 |
| v1.59 | 2026-11-16 | 同alpha.8新SSR宿主dev/production服务端零初始化/零协议调用，客户端12HTTP/2WS通过；独立三bundle借用取消/订阅、私有实例销毁/重新挂载通过9HTTP。保留安装/CSP/认证夹具失败，完整平台与E/AC未完成。 |
| v1.58 | 2026-11-16 | 同alpha.8开启Network组完成295轮暖场/1085轮720秒观察，52440HTTP/35880握手；双JS/backing窗口达标，但原生记录21691→101448持续增加，不宣称浏览器整体稳定。两组同输入/生成/dist/浏览器已核对，完整E/AC仍未完成。 |
| v1.57 | 2026-11-16 | 同alpha.8重新生成313+3接口并完成四生产构建、360冷暖样本/732协议请求；静态/source达本轮预算，实验lazy仅省8009字节且full首载35687字节，继续延期。SDK/归档不变，完整平台/资源验收未完成。 |
| v1.56 | 2026-11-16 | 同alpha.8不开Network单组完成287轮暖场/1119轮720秒观察，53428HTTP/36556WS握手；600/720秒原门槛均达标。汇总本机矩阵，开启组/整夜/RSS及alpha.8入口冷暖仍未验。 |
| v1.55 | 2026-11-16 | 同alpha.8全新JS/TS宿主均通过HMR/慢配置替换/manual所有权/默认销毁及真实卸载，16GET、各21个文件保护和迁移后构建留证；原资源宿主保留，完整平台/长期仍未验。 |
| v1.54 | 2026-11-16 | 同alpha.8三轮32MiB/默认30秒通过：精确预算接纳、追加256KiB局部终止并复用，停滞约30002–30003ms且空闲不误判；18HTTP/12WS握手。消费者显式放宽，堆正增量/完整平台仍未验。 |
| v1.53 | 2026-11-16 | 同alpha.8五轮流资源关联通过：190HTTP/130WS握手，16连接、16/64消费者、接收/发送边界与跨协议single-flight留证。堆仍正增长，32MiB/默认30秒及完整平台继续未验。 |
| v1.52 | 2026-11-16 | 同alpha.8五source真实生成调用三轮512/8/64关联验证通过，293次HTTP；取消/逻辑超时不提前归还共享工作，认证失败记录满额不淘汰、失效后复用。完整流profile/长期/平台仍未验。 |
| v1.51 | 2026-11-16 | 同alpha.8 HTTP2不同query三轮默认8/128/15000ms边界通过：24个超额拒绝、360个排队超时、24个在途取消，27次实际HTTP2请求；保留相同URL未达标及检查器失败，完整profile/平台仍未完成。 |
| v1.50 | 2026-11-16 | 同alpha.8真实生成调用及16阶段堆阳性已分析：去重单个/全部取消、上下文释放和unknown显式同key重试通过原ID/Map/Set/网络对照；首轮失败12快照保留，完整资源/平台仍未验。 |
| v1.49 | 2026-11-15 | alpha.8同SHA完成独立JS/TS安装/生成/Chrome自动boot、20份迟到响应快照和templ双UI类型/生产/UI/请求；旧体进入策略与最终交付均为0。alpha.7冻结，DEV-16/完整平台及资源矩阵仍未完成。 |
| v1.48 | 2026-11-15 | 同alpha.7/Chrome十阶段迟到响应拒绝最终交付，但半响应旧体曾进入宿主策略；源码已补解码后会话/取消校验，45项恢复及639项完整回归通过。旧归档不变，修复后新候选/Chrome/templ仍待验。 |
| v1.47 | 2026-11-15 | 同alpha.7/Chrome157.0.8103.52完成成功刷新与同实例上下文失效十阶段堆对照：成功Task释放，有效Record保留至失效；迟到回调阻断后Task/失效Record释放，同实例新会话调用成功。13项单测及旧HTTP/WS/SSE只读回归通过；幂等/去重、长期和平台仍未验。 |
| v1.46 | 2026-11-15 | 同alpha.7/Chrome157.0.8103.52完成HTTP与刷新八阶段阳性：排队取消不发网，销毁调用终止与宿主回调实际结束分开，Task/Record原ID按阶段释放；10项单测及WS/SSE只读回归通过。成功刷新/上下文/整夜/平台仍未验。 |
| v1.45 | 2026-11-15 | 整理11月12日SSE四阶段快照：state/hub/直接队列帧为0/0/0→1/1/3→1/1/0→0/0/0；原始弱候选0/10/1/1独立保留，模板不冒充消息，实际ID释放已核对。9项单测和WS只读复核通过；其他对象/平台仍未验。 |
| v1.44 | 2026-11-12 | Chrome157同alpha.7完成WS堆指纹阳性/关闭/宿主释放四阶段：state/hub/frame为0/0/0→1/1/3→1/1/0→0/0/0，按实际ID验证；其他协议/平台仍未验。 |
| v1.43 | 2026-11-12 | 延长暖场至至少180秒、观察至720秒，原门槛分别复核两个固定窗口；enabled：两个固定窗均达标（600秒=observed-window-plateau，720秒=observed-window-plateau）；never-enabled：两个固定窗均达标（600秒=observed-window-plateau，720秒=observed-window-plateau）。整夜/平台矩阵及完整验收仍未验证。 |
| v1.42 | 2026-11-09 | 同alpha.7直接CDP三组各10分钟持续压力，开启组本窗未稳定、同页关闭组本窗JS/backing达标、从未开启组本窗未稳定；owner关闭Network回收记录、异会话关闭无效，整夜/平台/完整验收仍未验证。 |
| v1.41 | 2026-11-09 | 同alpha.7实际三快照及非weak路径定位本批主要增长为浏览器Network记录和V8代码/分配元数据；六轮228HTTP/156握手归零，长期/平台与无泄漏证明继续未验。 |
| v1.40 | 2026-11-09 | 同alpha.7实际Chrome补32MiB精确边界和默认30秒停滞/空闲对照；堆快照因自动审批额度限制未执行，保留链与完整校准待验。 |
| v1.39 | 2026-11-09 | 同包真实Chrome两批各5轮流默认边界/原生发送/跨协议刷新及重复堆，Timing清理未消除增长；保留链/完整校准待验。 |
| v1.38 | 2026-11-09 | DEV-16默认512/8/64同包浏览器及采样堆补证，实际结束/失败保留有据；完整流/重复堆/平台仍待验。 |
| v1.37 | 2026-11-09 | DEV-16同包真实Chrome四入口和128接纳/取消释放，SSE/WS缩小容量通过；完整P0/堆/共享工作及平台待验。 |
| v1.36 | 2026-11-09 | DEV-16完整规范生产/360次双顺序复验、首传闭包和严格类型；修正预加载反例，首期暂缓lazy，行为与资源继续待验。 |
| v1.35 | 2026-11-09 | DEV-16补180次Chrome冷暖采样、本地协议366请求及313接口真实生成前提；限流失败排除，资源/大样本性能仍待验。 |
| v1.34 | 2026-11-09 | RuoYi恢复并验证公开接口；DEV-16首轮A/B/C生产import图/体积，预算预登记，冷暖/大样本/资源校准仍待执行。 |
| v1.33 | 2026-11-09 | alpha.7同包Chrome生命周期/卸载与templ双UI生产接入通过；DEV-15保持已实现待验收，E/AC继续局部证据，优先DEV-16。 |
| v1.32 | 2026-11-08 | 同一alpha.7归档完成JS/TS准备、包内CLI/类型构建和18次HTTP/2次WS；接续同包浏览器/HMR卸载及templ，不提前整项验收。 |
| v1.31 | 2026-11-08 | DEV-14嵌套相关性和协议交叉补验，89专项及严格宿主类型留证；同候选/templ/资源/平台仍待验，不将E/AC整项完成。 |
| v1.30 | 2026-11-08 | DEV-14投影源码/真实生成与宿主/CLI局部证据；E21与相关AC进入开发中，后续同候选/templ及资源/平台继续待验。 |
| v1.29 | 2026-11-08 | DEV-13批量/去重/操作上下文进入源码与真实生成宿主验证，E9转开发中；完整新包/templ、持久化后端与平台仍待验。 |
| v1.28 | 2026-11-08 | DEV-12补WS/ticket、控制通道、缓冲/关闭/认证及真实生成宿主与Chrome部分证据；28专项/515回归，完整新包/templ/平台仍未验收。 |
| v1.27 | 2026-11-08 | 核对18项任务及180项E/AC，DEV-17/AC-62/63修正开发中，补齐机器修订历史；严格检查和playground恢复通过，当前优先级与历史证据分开。 |
| v1.26 | 2026-11-08 | 已知HTTP/SSE生成ABI比较接通，实际旧调用防漏报和未知消息/协议转换验证；完整开发/包/平台仍未验收。 |
| v1.25 | 2026-11-08 | DEV-12补实际生成.stream/三入口/宿主和CLI；6专项、478回归通过，SSE比较partial/协议缺口及平台仍未验收。 |
| v1.24 | 2026-11-07 | DEV-12进入SSE/有界消费者源码实现；24专项和472回归留证，完整流/新包/平台仍未验，扩大严格检查的36项基线诊断单列待处理。 |
| v1.23 | 2026-11-07 | 真实RuoYi恢复后补DEV-15两接口/双UI类型构建与原体/策略验证，追加E4/E11/E15/E18部分证据；有效token和平台等仍待验。 |
| v1.22 | 2026-11-07 | DEV-15从56442df建立templ重构分支，同alpha.6归档完成本机双UI类型/构建/16次HTTP与UI各8项，已实现待验收；后续候选和平台仍待验。 |
| v1.21 | 2026-11-07 | DEV-11本机实现及alpha.6同包JS/TS/Chrome、20专项/448回归留证，转已实现待验收；完整平台/SSR客户端/templ和后续E阶段待推进。 |
| v1.20 | 2026-11-07 | DEV-10 HTTP实现及42项专项/428项回归/真实生成宿主留证，状态转已实现待验收；接续DEV-11，跨流/新包/平台仍待验。 |
| v1.19 | 2026-11-07 | DEV-09认证链/adapter推进，31项专项与386项回归、两source/两origin/24次HTTP留证；DEV-10/11及平台/templ仍待完成。 |
| v1.18 | 2026-11-07 | E17本地样例补齐，355项回归/118对规范/29次HTTP与本机禁网证据；DEV-07/E17仍开发中。 |
| v1.17 | 2026-11-07 | DEV-07补齐已知HTTP生成ABI的完整类型分面与消费者比较，223项本机回归/真实宿主调用留证；完整E17、平台、投影生成与安装/templ仍开发中。 |
| v1.16 | 2026-11-06 | DEV-07方向性规则、原文映射和报告语义校验进入真实CLI/生成/类型/HTTP验证；205项回归留证，完整client/E17/F矩阵与安装/templ仍未完成。 |
| v1.15 | 2026-11-06 | DEV-05补请求编码/参数/错误定位、真实宿主类型与HTTP/CLI用例，162项回归；明确浏览器/复杂结构限制，完整E/AC/安装/templ未完成。 |
| v1.14 | 2026-11-06 | DEV-05补全部响应媒体类型与实际解码/错误守卫、无体和SSE阻断；正式CLI/真实Orval/HTTP局部验证，不计完整E11/平台/新包验收。 |
| v1.13 | 2026-11-06 | Git文本双检查进入真实代码/基线/报告及事务，验证checkout、元信息分类和无Git恢复；补FIFO读取保护，完整E6/E14/平台与安装仍未完成。 |
| v1.12 | 2026-11-06 | 按用户确认实现缺省内部ID/公开短名分离、共享引用上下文与来源报告，真实CLI/Orval类型/协议/锁定名验证；完整媒体/规则、Git LF和安装/templ仍待完成。 |
| v1.11 | 2026-11-06 | 补无序集合、外部引用稳定标识与原文坐标联动，真实CLI/Orval及原始/规范摘要留证；R3/完整规则、媒体、安装与templ仍未完成。 |
| v1.10 | 2026-11-06 | C36的TS/JS宿主双视图诊断进入实际生成链，原有/相关/未归因和不可用分开且不阻断采用；100项回归，Vue/完整E23及其余范围未验。 |
| v1.9 | 2026-11-06 | 修正核心响应/宿主策略顺序、取消结果、真实异步控制工作及凭据形状，85项回归；DEV-09/14进入部分实现，完整范围继续待验。 |
| v1.8 | 2026-11-06 | 正式七命令、双视角命名、建议和真实两源采用/中断恢复接通，78项回归通过；CLI旧实现删除，完整方向规则/宿主影响及后续阶段仍待完成。 |
| v1.7 | 2026-11-06 | 远端已推送 51d29c7；宿主静态格式/忽略/边界与逐文件 profile 接入实际生成事务，60 项回归通过。正式 CLI/宿主影响及后续阶段仍待完成。 |
| v1.6 | 2026-11-05 | 实际生成准备/manifest/事务部分更新集成通过；48 项组合回归，根配置冻结及共享文件角色统一；正式命令/宿主格式与其后阶段仍待完成。 |
| v1.5 | 2026-11-05 | 候选快照/准备、固定格式与 manifest/静态事实进入集成验证；45 项回归通过，正式七命令和宿主格式适配仍待实现。 |
| v1.4 | 2026-11-05 | DEV-07 报告/servers 内部模块进入实现，补生成物自身硬检查；真实比较引擎与 5 项新用例通过，完整方向覆盖与正式命令仍待集成。 |
| v1.3 | 2026-11-05 | DEV-06 参数/选择/init 和 DEV-08 锁/恢复底座进入实现；15 项模块/文件/进程测试通过，完整命令、报告、manifest/类型硬检查尚待串联。 |
| v1.2 | 2026-11-05 | DEV-04/05 开始实现并留证；source 的 7 项测试及真实 Orval/调用类型/协议闭环通过，完整 E/AC、CLI 与安装验收保持未完成。               |
| v1.1 | 2026-11-05 | DEV-03 进入实现；新 HTTP 核心编译/10 项本地协议及源码类型检查留证，不计完整运行时/生成/templ 通过。 |
| v1.0 | 2026-11-05 | 用户授权执行 DEV-01–DEV-18；建立重构分支、三批设计基线及机器验收矩阵；开始实际依赖/生成链验证，未提前标记 SDK、templ 或跨平台通过。 |

当前接续：[DEV-14嵌套投影/协议补验](../verification/rebuild-nested-projection-20261108.md)已填补共享中间节点的相关类型，128分支实际编译/256分支拒绝，range/default及HEAD/空响应/SSE/custom/http真实调用通过。DEV-14/E21仍开发中；alpha.7已完成[同包独立JS/TS准备与Node协议](../verification/rebuild-alpha7-install-20261108.md)；[同包Chrome生命周期/卸载及templ双UI](../verification/rebuild-alpha7-browser-templ-20261109.md)现已补验；下一步DEV-16资源/入口对照，再补平台/协议与交接。历史证据中的“下一步”仅反映当时状态。

## 1. 分支和保留边界

- AE：feat/nds-api-rebuild，原 dev 起点 c61964882ca86bc032d30482be4cf334c1686045。归档 bd854c0、契约 66c679d、协议证据 9603ffa；完整设计基线为 9603ffa，不在 dev 重写、不自动 push。
- templ：已从干净dev@56442df0678e713e9ddd77ad85c36f0c483f945d创建同名分支，首个本机接入提交3bef4948，用同一 tarball/SHA 验收，不用源码 link。
- 保留许可证、工程治理、工具链补丁、有效协议夹具、历史证据。旧运行时/旧 CLI 可替换，不做旧 API 兼容或失败回退，不引入 CI/watch/自动采用、服务端 SSR 或框架特定微前端适配。
- 首个候选 3.0.0-alpha.1，后续递增并记录内容摘要。Node22.22.2/pnpm10.29.2；公开 API 以八份声明及领域契约为准。

## 2. 任务与依赖

| 任务 | 依赖 | 交付／完成条件 | 状态 |
| --- | --- | --- | --- |
| DEV-01 | — | 新分支、保留清单、分批设计基线及完整任务矩阵可追溯 | 已验收 |
| DEV-02 | 01 | E3八组观测及alpha.13值空间修复专项已补，完整候选矩阵待验；锁定并真实验证 Orval/Ky/转换器/比较引擎和模板组合；E1–E5/E17/E18 前置证据，不要求宿主安装 Go/Docker | 开发中 |
| DEV-03 | 02 | 重建实例、HTTP、错误、取消、队列/资源和最终 Fetch 阻断；未知响应 unknown、原始响应保留、实例归属正确 | 开发中 |
| DEV-04 | 02 | 严格配置、file/url、Swagger2/OAS3/自定义 JSON、受限引用与来源映射；文档逐跳检查、凭据隔离和最终 ref 基址 | 开发中 |
| DEV-05 | 03/04 | 实际 Orval 生成、mutator/bind、静态/source/工厂；临时验收宿主获得准确参数/返回/错误类型并发出真实请求 | 开发中 |
| DEV-06 | 04/05 | 七命令、source planner、读取隔离、明确状态/单源 JSON/退出；只有 check/pull 读当前源 | 开发中 |
| DEV-07 | 06 | alpha.13已补公开枚举值空间改名/删除/无消费及旧G对照，完整平台与候选矩阵待验；方向性报告、多 servers 诊断、命名锁/alias/RENAME/MOVE 与双视角影响；不自动改路由或采用 | 开发中 |
| DEV-08 | 06/07 | 最终路径格式、LF/manifest/文件所有权、项目锁/批次与恢复；生成物强校验和宿主影响分层；generate 只读基线 | 开发中 |
| DEV-09 | 03/05 | 双层认证链、首期 scheme/adapter；全局共享、origin/单次覆盖，无要求或凭据时发网前准确失败 | 开发中 |
| DEV-10 | 09 | 默认关闭刷新、single-flight、会话/版本 fencing、安全重放、共享工作与失败记录有界 | 已实现待验收 |
| DEV-11 | 08/09 | 同包Quasar 11条TS2307归属已定位，[证据](../verification/dev17-alpha12-quasar-deps-20261201.md)。 同包42项消费反例/宿主已补，[证据](../verification/dev17-alpha12-signatures-20261127.md)，完整Quasar声明11错未达标。 同包公共符号/双后缀诊断已补，[证据](../verification/dev17-alpha12-public-20261127.md)。 alpha.12新JS/TS安装及Chrome生命周期已补，[证据](../verification/dev17-alpha12-lifecycle-20261127.md)。 安装/invoke、自动客户端 boot/manual、实例隔离/HMR/销毁/卸载；真实包在首次 prepare 和调用可用 | 开发中 |
| DEV-12 | 10/11 | SSE/WS/ticket/关闭码、消费者/缓冲、解析恢复与服务端夹具；alpha.9原满额反例保留；[alpha.10控制/移交](../verification/dev16-alpha10-control-20261118.md)固定样例已修，完整协议矩阵待验 | 开发中 |
| DEV-13 | 10/11 | 保序批量、显式去重、操作上下文/幂等协作；不承诺跨接口事务或客户端持久化替代后端 | 开发中 |
| DEV-14 | 05/09 | 宿主可选业务策略/局部覆盖与高级 unwrap；默认原样，原始/投影类型同源、不猜 code | 开发中 |
| DEV-15 | 08/11 | alpha.12在../nds-web-templ双UI生产包完成真实RuoYi有效token及登出失效联调，[证据](../verification/dev15-alpha12-templ-ruoyi-live-20261201.md)。 alpha.12 同包SSR与templ局部验收已补，[证据](../verification/dev17-alpha12-client-hosts-20261126.md)。 alpha.11 已在 templ 双 UI 完成冻结安装、生成、类型、生产构建与浏览器验证。每套 8 项 UI 和 4 次实际协议请求通过。 [同包宿主记录](../verification/dev16-alpha11-templ-20261124.md)。 已实测双 UI 的真实匿名与拒绝路径。[同包真实联调](../verification/dev15-alpha11-ruoyi-live-20261125.md)。[本机生产代理复验](../verification/dev15-alpha11-production-proxy-20261125.md)已完成。有效 token 和完整平台待验 | 已实现待验收 |
| DEV-16 | 12/14/15 | alpha.13矩阵43达标/1未达标（RL30）；[矩阵](../verification/dev16-alpha13-rl-matrix-20261204.md)。授权退出普通Safari后驱动启动，共享/新建/保留标签反序12UI通过，6会话DELETE各一次；[本轮](../verification/dev16-alpha13-safari-modules-20261205.md)。普通进程固定origin模块错误仍未闭合；长期堆、入口预算与完整平台待验，lazy延期，Windows最后。 | 开发中 |
| DEV-17 | 全部功能 | 同包对接真实RuoYi(:8080)有效token鉴权/Clientid失配/登出失效闭环（8HTTP、JWT不落盘），[证据](../verification/dev17-alpha12-ruoyi-live-auth-20261201.md)。 同包公共生命周期/认证双链/helpers/unwrap与复杂模型闭环（40HTTP/1SSE/1WS、归零），[证据](../verification/dev17-alpha12-runtime-behavior-20261201.md)。 同包五版同源iframe四组套件复验（95HTTP/45WS/归零）并卸载Firefox镜像，[证据](../verification/dev17-alpha12-iframe-realms-20261201.md)。 同包五版生成响应与错误模型（55HTTP/strict全声明）已补，[证据](../verification/dev17-alpha12-browser-responses-20261201.md)。 同包五版23项能力诊断已补，[证据](../verification/dev17-alpha12-capabilities-20261201.md)。 同包Quasar 11条TS2307归属已定位，[证据](../verification/dev17-alpha12-quasar-deps-20261201.md)。 同包42项消费反例/宿主已补，[证据](../verification/dev17-alpha12-signatures-20261127.md)，完整Quasar声明11错未达标。 同包公共符号/双后缀诊断已补，[证据](../verification/dev17-alpha12-public-20261127.md)。 alpha.12新JS/TS安装及Chrome生命周期已补，[证据](../verification/dev17-alpha12-lifecycle-20261127.md)。 alpha.12 同包SSR与templ局部验收已补，[证据](../verification/dev17-alpha12-client-hosts-20261126.md)。 alpha.11 在本机七处独立安装通过 SSR 仅客户端 boot、同页生成 API、共享刷新及 SSE/WS 多消费者卸载隔离。DEV-17 开发中，Windows 留到最后。 [本轮实测](../verification/dev17-alpha11-platform-20261125.md) [双版本能力诊断](../verification/dev17-alpha11-capabilities-20261125.md)已完成。 [同源 iframe 逐项实测](../verification/dev17-alpha11-iframe-realm-20261125.md)。 同源显式绑定 HTTP 与共享 SSE/WS 样例已通过。[同源 iframe 长连接实测](../verification/dev17-alpha11-iframe-streams-20261125.md)。[仅移除 DOM 的对照](../verification/dev17-alpha11-iframe-dom-20261125.md)已登记。[HTTP DOM 移除对照](../verification/dev17-alpha11-iframe-http-dom-20261126.md)已登记。[共享重连实测](../verification/dev17-alpha11-shared-reconnect-20261126.md)已登记。[重连期间父实例销毁](../verification/dev17-alpha11-reconnect-owner-destroy-20261126.md)已登记。[ticket 在途销毁](../verification/dev17-alpha11-ticket-inflight-destroy-20261126.md)已登记。[Firefox 双版本实测](../verification/dev17-alpha11-firefox-realm-20261126.md)已登记。[Safari 局部验证与反例](../verification/dev17-alpha11-safari-realm-20261126.md)已登记，Safari DOM 移除 HTTP 清理未达标。[Safari 正式路径与诊断](../verification/dev17-alpha11-safari-supported-20261126.md)已登记。[四浏览器 SSR 实测](../verification/dev17-alpha11-native-ssr-20261126.md)已登记。[四版能力诊断](../verification/dev17-alpha11-native-capabilities-20261126.md)已登记。[五版浏览器响应验证](../verification/dev17-alpha11-browser-responses-20261126.md)已登记。[同页多浏览器验证与反例](../verification/dev17-alpha11-native-bundles-20261126.md)已登记，alpha.11 的 Firefox124同址第二条SSE建连未达标；[alpha.12修复与专项验证](../verification/dev17-alpha12-sse-cache-20261126.md)已通过，完整新候选矩阵待验。其他 realm、完整平台及 E/AC 待验 | 开发中 |
| DEV-18 | 17 | 已补[RuoYi私密迁移包/跨平台入口](../verification/ruoyi-windows-migration-20261201.md)，Windows仍未验。 已完成25导出/8声明/台账零断链审计并输出[总交接清单](../verification/dev18-alpha12-handoff-20261201.md)与[Windows交接手册](../verification/dev18-alpha12-windows-handoff.md)；缺Windows/Edge/Safari 17.4不得宣布整轮完成 | 开发中 |

## 3. 证据与状态

机器状态见[重构验收矩阵](./nds-api-rebuild-acceptance.json)。每项只有新实现的真实输入、命令、版本、产物/网络/类型/资源/文件证据才可转已验收；阶段性实现不自动完成 E/AC。B 阶段使用受控临时生成目录验证内核，正式输出及基线写入由 C 阶段事务统一接管。

用户成功标准：宿主只维护开发期 JSON 和运行期模块，业务直接 import 生成 API；不手写 URL/method/参数搬运/Orval 配置/逐接口绑定或默认初始化。RuoYi 仅用于真实可达服务验证；缺有效 token、ticket/幂等/推送协议时保留真实接入缺口，使用独立协议夹具验证客户端契约。

最低浏览器与 Windows 无实际环境时保持未验证；浏览器引擎/UA 模拟不冒充目标版本。任务完成须相关实现、测试、证据、文档/修订及可审阅提交齐备，不自动推送或发布。

## 4. 历史阶段证据

以下按阶段保留原有验证范围；旧记录不代表当前整项完成，也不用于决定当前优先级。当前源代码alpha.7与已安装alpha.6分开计证，最终仍需同一新候选重验。DEV-17已有alpha.6部分独立宿主/安装/卸载证据，因此转开发中；不跳过全部功能完成后的统一复验。

- [RuoYi恢复后真实补验](../verification/rebuild-ruoyi-live-20261107.md)：templ@4849d70a同alpha.6；公开/缺凭据/原始业务401/宿主策略在真实服务上验证，双UI生产与Naive开发代理通过。旧8080不可达限制已解除，后端文档差异及有效token/完整平台等待验。

- [DEV-15 templ接入](../verification/rebuild-templ-20261107.md)：templ@3bef4948使用alpha.6同包，双UI类型正反例/生产构建，开发及生产16次HTTP与现有UI各8项通过。生成器5/治理10；真实RuoYi/平台/SSR与后续E候选仍待验。

- [DEV-11安装与自动boot验证](../verification/rebuild-install-20261107.md)：alpha.6同包JS/TS独立宿主、Chrome 9次请求及HMR/迟到/隔离、真实卸载；20专项/448回归。完整E18/平台/SSR客户端/templ与流仍待验。

- [DEV-10 HTTP恢复](../verification/rebuild-recovery-20261107.md)：42专项、两source/两origin真实CLI/Orval/严格宿主与18次HTTP（5次独立刷新），仅执行1次授权写操作。HTTP源码已实现待验收；DEV-12跨流协作、新包/平台/templ仍待验证。接续DEV-11安装/自动boot，不以源码link替代候选安装。

- [DEV-09认证接入](../verification/rebuild-auth-20261107.md)：要求/材料链、标准scheme、显式adapter及原始scheme身份进入真实两源/两origin/24次HTTP验证；31专项/386回归。完整DEV-09仍开发中；DEV-10接续成果见上项，下一步DEV-11安装/自动boot，候选可用后再接templ。

- [E17本地样例](../verification/rebuild-e17-local-20261107.md)：F01–F38映射到118对规范及真实工作流，29次HTTP/本机禁网/引擎故障/历史缺失验证；355项回归。Windows/新包离线安装、真实升级组合未验证，DEV-07/E17仍开发中。

- [客户端类型比较](../verification/rebuild-client-types-20261107.md)：真实G/候选、参数元组/字面量、数据/原体/完整状态关联、错误和公开DTO消费已完成本机验证，未知类型与技术失败明确，配置变化仍generate只读。下一步推进投影与D–F，完整E17/Windows/离线/新候选及templ未验收；DEV-07保持开发中。

- [方向性规则与报告](../verification/rebuild-direction-report-20261106.md)：DEV-07补请求/响应方向、共享事实聚合、对象/认证/状态覆盖及具体REVIEW；真实规范变更、生成类型、宿主不兼容提示和8次请求闭环。这是2026-11-06的阶段记录；完整HTTP客户端签名/模型比较已由上条2026-11-07证据补齐，F38/策略/投影/工具历史及平台分发继续待验，DEV-07/E17仍开发中。

- [请求编码](../verification/rebuild-request-input-20261106.md)：按管线§1.3.3实现urlencoded/multipart encoding、path/query/header/content、保留认证query与输入错误位置，真实Orval类型及OAS3.0/3.1/Swagger2/CLI验证；复杂结构和浏览器不可表达能力明确失败。后续接续完整变化规则、投影与D–F，不把受控范围冒充任意OpenAPI/新包/templ已通过。

- [多媒体响应](../verification/rebuild-response-media-20261106.md)已补逐状态全部媒体的真实类型联合、XML/Blob解码、错误守卫和HEAD/204/205；OAS3.0/3.1/Swagger2与正式CLI留局部证据。请求媒体/encoding/参数错误上下文、参数化响应媒体、投影及完整方向性规则仍待补齐，完整E11/安装/templ未完成。

- 正式 bin 已切换新[七命令与真实采用事务](../verification/rebuild-command-adoption-20261106.md)：候选/基线、双视角名字、建议、生成计划和可恢复文件事务已组合，78项本机回归通过；旧 CLI 删除且无回退。`check` 仅轻量事实，只有 check/pull 读当前源，generate 不写基线；完整 E22/平台/新包仍待验收。
- B 阶段已补[集合与外部引用稳定性](../verification/rebuild-source-stability-20261106.md)：仅识别的无序集合排序，URI编码及引用/原文对象坐标联动；真实CLI/Orval验证重排不制造候选或模型改名。缺省HTTP path operationId已按[本轮确认/验证](../verification/rebuild-operation-ids-20261106.md)补齐，保留公开短名和命名锁；请求编码/参数和错误来源已按本节最新记录实现受控矩阵，复杂媒体/结构仍未全部支持；完整方向规则保留 REVIEW/partial，不能靠原生引擎无结果认定兼容。
- C36已接[TS/JS宿主双视图检查](../verification/rebuild-host-impact-20261106.md)，与独立生成树硬检查分开：原有/新增相关/未确定/不可用均有真实CLI用例，宿主错误不阻断合法采用。100项本机回归通过；Vue/插件/references仍不可用，当前类型比较状态以上条2026-11-07为准；未知/预算/历史或宿主不足时仍保留partial。[Git LF属性](../verification/rebuild-git-text-20261106.md)已接入本机代码/状态双检查与事务，真实checkout/漂移/无Git恢复有证据；完整方向规则/报告定位继续补齐，E6/E14/E23/新包/templ仍待验。
- [响应与凭据边界](../verification/rebuild-response-auth-20261106.md)已修正核心错误优先级、策略异常/取消与非法异步工作占额，Bearer helper/scopes/Basic形状有本机证据，85项回归。D/E完整范围仍待完成：provider/scheme/adapter全矩阵、认证恢复、helper/策略映射校验、流与缓冲、幂等/去重/批量/投影。未实现选项在候选交付前必须实现或明确技术失败，不得静默忽略后宣称支持。
- DEV-11已形成alpha.6部分功能安装候选；alpha.1–alpha.5撤回/试验原因及各SHA见本轮验证记录。DEV-15已在templ同名分支复用该归档完成初次本机接入，后续继续随E阶段迭代。当前已完成templ初次接入，SSE/WS等目标公开入口待实际实现后加入，不用空壳冒充完整候选。

2026-11-08 DEV-13：根导出helpers保持A6签名；实际Orval生成和严格宿主类型、真实HTTP已留[局部证据](../verification/rebuild-helpers-20261108.md)。仍开发中；E9要求的持久化/崩溃、多服务实例并发、完整新包/templ与平台不由本轮内存夹具代替。
