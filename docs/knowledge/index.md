# 项目知识

2026-12-16 [标准运行时检查](../tasks/current.md)验证 v3，原 rc.2 目录报告中两条旧版失败命令的复现方式见[目录指南](../development/directory-guide.md)。

2026-12-15 [按功能域整理目录的走查报告](../development/functional-directory-review.md)记录了 122 个 CLI 文件的拟议归属。评估目录迁移时要一起检查动态资源、指纹输入、Worker 和安装包断言。本轮已按方案 C 迁移，见[实施验证](../verification/rc2-domain-layout.md)。历史证据中的旧相对链接请查[路径索引](../development/archived-source-links.md)。

2026-12-07 Phase 1：完成 [E1/E5 真实 RuoYi 隔离实测](../verification/dev02-alpha13-e1-e5-ruoyi-20261207.md)（Springdoc 3.1.1 下新增 `add()` 确实后移 `add_17`/`add_18`，AE 命名锁保持公开导出不变且冲突拒载；`ResponseEntity<Resource>` + `produces` 可令 AE 自动推导出 `Blob`）、[52 AC 只读缺口审计](../verification/rc1-phase1-gap-audit-20261207.md)（47 转 `开发中`、5 保留 `待开发`、0 源码阻塞）及 [E9 双进程持久化幂等夹具](../verification/dev13-e9-durable-idempotency-20261207.md)（`O_EXCL` 租约锁 + 原子持久化 + `effects.jsonl`，`test:rebuild` 670/670 通过）。

2026-12-07 Phase 0（D1）：[Safari RL30 D1 止损与独立源复验](../verification/dev16-alpha13-safari-rl30-d1-20261207.md)。停止非 SDK 的 OS 日志与热切同端口追查（`MEM-0189`/`MEM-0215` 转 `mitigated` 保留历史计数）；Safari `RL30` 正式采用 `--webdriver-shared --fresh-origin` 拓扑在 `alpha.13` 通过双 UI（`36HTTP/25WS` 各归零），macOS 本机 `RL01–RL44` 达 `44/44`。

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

外部后端联调仅依赖客户端资料，JAR摘要记null；受控启动模式才计算启动JAR摘要。审计默认只读，显式输出使用新文件；RL30命令显式传alpha.12，启动失败逐UI留证。 [本轮实测](../verification/dev18-alpha12-windows-readiness-20261203.md)。

Windows迁移要分开交付可入Git脚本/模板与不可入Git的JAR内嵌配置、SQL、RSA和账户配置。恢复前检查目标库不存在，Node字节流避免PowerShell文本重编码；Redis不迁移旧JWT。两个真实联调复用私密profile、登录和Java所有权，pnpm不用shell；templ在受控源码隔离副本构建，防止组件声明生成改写宿主。 [本轮证据](../verification/ruoyi-windows-migration-20261201.md)。

2026-12-01：[alpha.12一致性审计与未验清单](../verification/dev18-alpha12-handoff-20261201.md) · [Windows交接手册](../verification/dev18-alpha12-windows-handoff.md)。完成`3.0.0-alpha.12`导出表25项与8份公开`.d.ts`与冻结归档一致性核对及台账零断链审计；汇总macOS全量同包证据及明确留待Windows（含Edge 119/稳定版、Safari 17.4、Quasar 11条上游TS2307、Safari DOM-only边界、lazy体积延期）之交付门禁，无推送/发布/CI。

2026-12-01：[alpha.12 templ双UI真实RuoYi有效token联调](../verification/dev15-alpha12-templ-ruoyi-live-20261201.md)。同冻结alpha.12构建`../nds-web-templ` Naive UI与Ant Design Vue双生产SPA（工作区零改动），通过同源`/ruoyi/`代理对接真实`RuoYi-Vue-Plus`(:8080)：完成公开`getCaptcha`、缺凭据`AUTH_CREDENTIAL_MISSING`零发网、匿名原始`code:401`/策略`AUTH_REJECTED`、注入加密登录JWT后读取`admin`用户及真实`logout`后再次请求触发`AUTH_REJECTED`全闭环（JWT脱敏不落盘）；Windows留到最后。

2026-12-01：[alpha.12真实RuoYi有效token鉴权与登出失效](../verification/dev17-alpha12-ruoyi-live-auth-20261201.md)。同冻结alpha.12启动本地`RuoYi-Vue-Plus`(:8080)并结合`ruoyi-plus-soybean` RSA/AES+`Clientid`参数完成真实`nds-api pull/apply`与Chrome 158全链路验证（8HTTP、JWT脱敏不落盘）：`getCode`公开免Token、缺凭据`AUTH_CREDENTIAL_MISSING`零发网、有效JWT读取`getInfo`/`getRouters`、错误`Clientid`返回业务401触发`AUTH_REJECTED`，以及`logout`后原JWT在raw（`code:401`）/策略（`AUTH_REJECTED`）双模式均正确失效；Windows留到最后。

2026-12-01：[alpha.12公共运行行为、认证双链与复杂生成模型](../verification/dev17-alpha12-runtime-behavior-20261201.md)。同冻结alpha.12审计71个客户端/CLI模块、真实pull/apply与`tsc --strict`（`skipLibCheck:false`）并在Chrome 158完成40HTTP/1SSE/1WS闭环：默认生命周期（`uninitialized -> ready -> destroyed`）、`ApiError`脱敏白名单、认证双链（Bearer/header+query key/Basic/cookie/oauth2 scopes/adapter/mutualTLS/OR/AND/origin开关/单次覆盖）、helpers（`allSettledLimited`/`dedupe`/`createOperationContext`快照+unknown重放）及`unwrap`+多状态+多媒体+urlencoded/multipart/SSE/WS；`pnpm test:rebuild`全过，有效token与Windows保持未验证。

2026-12-01：[alpha.12跨浏览器同源iframe与重连销毁](../verification/dev17-alpha12-iframe-realms-20261201.md)。同冻结alpha.12在Chrome119/158、Firefox124/161、Safari27.2（直接模式）全部单次通过同源iframe隔离、共享SSE/WS消费者卸载、DOM移除HTTP对照及重连/ticket在途销毁（95HTTP/53SSE GET/55ticket POST/45WS升级、结束活动连接与待结算ticket均为0）；Firefox只读镜像已卸载。Safari 1/1通过但未重测多轮或推断修复，仍保留alpha.11仅DOM移除间歇性反例作为边界（正式同页支持须显式卸载/取消）；有效token与Windows保持未验证。

2026-12-01：[alpha.12五版生成响应与错误模型](../verification/dev17-alpha12-browser-responses-20261201.md)。同冻结alpha.12在Chrome119/158、Firefox124/161、Safari27.2共用同一ES2022严格全声明（`skipLibCheck:false`）生产bundle，共完成55次生成HTTP请求（每版11次、结束active 0）：覆盖分页原始envelope、Blob/ObjectURL字节、204、200/201状态窄化、404 Problem守卫及手写http前置策略拦截；有效token与Windows保持未验证。

2026-12-01：[alpha.12五版能力诊断](../verification/dev17-alpha12-capabilities-20261201.md)。同冻结alpha.12在Chrome119/158、Firefox124/161、Safari27.2各完成23项能力屏蔽（共115场景、85HTTP/20WS握手归零）；旧alpha.11证据保留，不外推完整平台或真实鉴权。

`quasar-app-extension-nds-request-api/quasar`按A6契约仅从`@quasar/app-vite`导入`BootCallback`；`@quasar/app-vite@3.10.2`主入口桶无条件`export *`且无独立子路径，导致在干净SPA宿主`skipLibCheck:false`下触发11条上游`TS2307`。验证时须用“纯`@quasar/app-vite`对照+包所有权拆分+6个非Quasar入口`skipLibCheck:false`+宿主`vue-tsc`”分责证明，不以`skipLibCheck:true`掩盖，也不伪造声明或补装无关依赖。[归属定位证据](../verification/dev17-alpha12-quasar-deps-20261201.md)。

公共类型反例应先以@ts-expect-error编译，再去掉标记逐行核对错误。抽象GeneratedOperation样例与真实生成消费要分列；skipLibCheck:false的核心/生成检查可独立于Quasar依赖，后者缺模块的11条诊断仍未达标。安装与卸载须保持pnpm store及执行上下文一致，不能改全局配置或伪造声明来消除验收失败。[alpha.12实测](../verification/dev17-alpha12-signatures-20261127.md)。

公共接口验收分三层：实际值符号、类型名称可见性、签名和行为。前两层一致不能替代第三层。双后缀配置在真实Quasar build/invoke时均须拒绝且不执行宿主模块；钩子模拟另列。含空格安装地址转成本地路径应使用fileURLToPath，不能把带%20的pathname当文件路径。 [alpha.12实测](../verification/dev17-alpha12-public-20261127.md)。

已卸载的旧会话应核对受保护宿主文件，不要求其SDK仍安装；当前新会话则在卸载前全量审计候选模块。SDK卸载保留源码不代表可直接通过所有引用检查，演示消费者迁移必须显式记录。[alpha.12证据](../verification/dev17-alpha12-lifecycle-20261127.md)。

长时与性能采样应串行，避免互相干扰；日志终态后再固定摘要。本轮两组有限窗达标但原生Network记录开启组仍增长，不能合成无泄漏结论。lazy延迟达标也不能覆盖体积失败。[长期](../verification/dev16-alpha12-long-comparison-20261127.md) · [入口](../verification/dev16-alpha12-entry-20261127.md)。

联合压力需检查卸载前仍持有真实资源。本轮先保持在途HTTP、SSE/WS及16B共享帧，再由Vue卸载触发所有者destroy，核对两端归零。观测页iframe显式组件卸载与仅移除iframe DOM有不同边界。[alpha.12五版证据](../verification/dev16-alpha12-templ-rl30-20261127.md)。

更换候选必须重新执行资源样例，复用旧映射时不得继承旧状态。本轮alpha.12按24组checked与原始摘要计算矩阵，组件/Node与真实生成浏览器分别计数；RL30缺新包templ压力和平台仍列未验证。[同包证据](../verification/dev16-alpha12-rl-matrix-20261127.md)。

候选升级后应同时审计实际安装模块和生产文件。alpha.12在SSR服务端保持零初始化/凭据/I/O，浏览器配置各执行一次；templ九个TS文件未改，manifest的版本profile可更新。Vue独立类型检查通过不覆盖CLI的HOST_VUE_CHECKER_PENDING或CLIENT_TYPE_PROBE_LIMIT。[本轮证据](../verification/dev17-alpha12-client-hosts-20261126.md)。

同址长流应核对每个实际握手。Firefox124 的首条 SSE 已返回200，第二条使用默认缓存时停滞；原生 no-store 和唯一URL对照均成功。alpha.12 仅将 SSE 握手/重连固定 no-store，普通HTTP保持原策略。五版浏览器基础同页样例通过，旧失败与完整候选待验范围分别保留。[诊断与新候选证据](../verification/dev17-alpha12-sse-cache-20261126.md)。

验证下载时应同时检查真实字节、Blob URL 读回与 JSON 错误模型。生成调用可从 security 取得匿名要求，手写 http 则需显式给出认证策略。[五版浏览器响应验证](../verification/dev17-alpha11-browser-responses-20261126.md)。

跨浏览器能力诊断应共享样例、屏蔽逻辑和判定，分别核对初始化或流创建的失败阶段。先证明普通 HTTP 可用，再对流创建计数归零，验证缺流能力的局部阻断。[四版能力诊断](../verification/dev17-alpha11-native-capabilities-20261126.md)。

给生产 SSR 加观测时，应先核对 CSP。此次内联脚本被 script-src self 阻止，改为同源外部脚本后完成四浏览器双模式；生产策略保持生效。[四浏览器 SSR 实测](../verification/dev17-alpha11-native-ssr-20261126.md)。

同页多应用的显式装配与 iframe 透明卸载有不同的契约范围。Safari 正式同页样例通过后，仍保留范围外 DOM 移除反例，并检查源 signal、SDK 计数和传输状态，避免仅凭信号已 aborted 就宣称资源释放。[Safari 正式路径与诊断](../verification/dev17-alpha11-safari-supported-20261126.md)。

Safari 27.2 的 DOM 移除 HTTP 验证出现清理结果不一致。记录每轮实例资源、请求结果与服务端在途计数，局部组通过时也要保留失败实例的活动请求。[Safari 局部验证与反例](../verification/dev17-alpha11-safari-realm-20261126.md)。

跨页面探针应记录消费者所有权，已释放后从收尾集合移除。Firefox 124 中，本次探针重复等待已移除 iframe 的异步释放函数发生超时；修正后两版 Firefox 完成复验。[Firefox 双版本实测](../verification/dev17-alpha11-firefox-realm-20261126.md)。

验证 ticket 的迟到行为时，记录服务端是否已因浏览器取消而关闭连接。关闭后尝试补完响应只能证明原生取消路径；若要验证 SDK 接受完整迟到响应后的处理，需要另有受控传输样例。[ticket 在途销毁](../verification/dev17-alpha11-ticket-inflight-destroy-20261126.md)。

重连等待时，SDK 可仍为句柄保留连接额度，而服务端物理连接已关闭。核对销毁效果时，要同时观察两端状态、资源计数和待接收操作的结果。[重连期间父实例销毁](../verification/dev17-alpha11-reconnect-owner-destroy-20261126.md)。

验证共享流恢复时，在两个句柄实际进入 reconnecting 后卸载消费者，并同时核对新连接数、ticket 请求数和兄弟消息。[共享重连实测](../verification/dev17-alpha11-shared-reconnect-20261126.md)。

子 iframe 借用父实例发出的生成 HTTP 请求，在 DOM 移除后仍可能收到响应。卸载时应主动取消自身请求，父实例所有者在结束整个实例生命周期时调用 destroy。[HTTP DOM 移除对照](../verification/dev17-alpha11-iframe-http-dom-20261126.md)。

卸载只移除 iframe 时，已登记的 WS 回调可在 DOM 脱离后继续执行。宿主在子应用卸载时应释放其迭代器和回调，在父实例生命周期结束时调用 destroy。[仅移除 DOM 的对照](../verification/dev17-alpha11-iframe-dom-20261125.md)。

同源 iframe 借用父页面的 SSE/WS 时，检查最后一个实际订阅的释放顺序。父页面只持有句柄和父页面另有订阅，会产生不同的连接状态。[同源 iframe 长连接实测](../verification/dev17-alpha11-iframe-streams-20261125.md)。

验证共享存储时，要让两个独立读取器同时持有同一底层对象的不同视图，并观察第一次和最后一次释放。alpha.10 在单 frame 多引用样例通过，跨读取器样例出现重复计量。 [同包逐项验收及失败记录](../verification/dev16-alpha10-rl-matrix-20261123.md)。

复验迟到建连时，先观察真实握手，再控制通知到达已关闭句柄的顺序。复验刷新交错时，同时核对服务端重放记录、剩余任务身份及额度。 [同包资源验收矩阵](../verification/dev16-alpha10-rl-matrix-20261123.md)。

核对资源矩阵时，按同一归档分别记录真实生成调用、安装包回环和解析器组件。SDK 在途槽位数与服务端已收到的请求数可在取消时不同；本次单 origin 实测分别为 8 和 7。 [同包资源验收矩阵](../verification/dev16-alpha10-rl-matrix-20261123.md)。

复验入口性能时，同时核对浏览器传输量与最终文件的 gzip 字节。暖缓存命中时传输可为零，首次调用仍可能新增模块依赖。每个候选的 CLI 诊断应从本次报告读取。 [生产入口冷暖复验](../verification/dev16-alpha10-entry-20261122.md)。

长时复核需分别观察 JS/backing 窗口和浏览器原生调试记录。记录两组相同的生产字节、实际 Chrome 构建号、采样时长及 GC 条件。固定窗口内的判定仅覆盖该环境与负载。升级归档、浏览器或负载时，应重测并保留旧证据。

2026-11-22 同 alpha.10 完成两组 180 秒暖场、720 秒观察。按原 600/720 秒窗口，开启 Network组双窗口达标，从未开启 Network组双窗口达标。原生 Network 记录分别为 21812 → 56483 → 102183 与 0 → 0 → 0。完整平台及自然 GC/RSS 未验证。 [长时对照报告](../verification/dev16-alpha10-long-comparison-20261122.md)。

复用要点：资源样例须分开记录逻辑接纳、真实协议调用、回调真实settle与清理后堆。短窗GC读数持续增长且已跟踪候选为零时，先按节点自身浅大小/代表根链分析，不用0候选证明无泄漏，不将浅大小与usedSize/RSS混算；长时平台期仍须按原预算另验。遇到生成器Git环境拒绝先确认覆盖来源；本次仅对子进程中已核对作用域的远端凭据配置作隔离，不移除未知Git设置。

2026-11-22：[alpha.10资源与清理后堆](../verification/dev16-alpha10-resources-20261122.md)：同alpha.10两组各三轮512/8/64及32MiB/默认30秒通过，316HTTP/12WS、各7类型负例与8堆快照留证；所跟踪对象清理而有限窗堆仍增，长时平台期未验证。

复用要点：以同一所有者实例和认证上下文合并refresh；借用者全部取消仍不能擅自取消所有者持有的恢复工作，所有者销毁后则应撤销有效上下文。流隔离要分别统计物理连接数和每个消费者的交付，避免把各自新建连接误当共享验证。此结论来自受控合作回调和保留所有者消费者的本机样例；换候选、真实刷新服务或消费者拓扑后须重新验收。

2026-11-19：[alpha.10共享刷新与物理流所有权](../verification/dev17-alpha10-ownership-20261119.md)：同alpha.10三个新安装/生成应用及四bundle严格类型/生产通过；Chrome11HTTP/1WS，三种single-flight卸载、共享物理SSE/WS与六次无效绑定隔离通过。原证据保留，完整资源/平台未验。

2026-11-19：[alpha.10 SSR与独立应用](../verification/dev17-alpha10-platform-20261118.md)：同alpha.10四处独立安装/生成/严格类型与构建通过；SSR双模式12HTTP/2WS、独立三应用9HTTP/四实例隔离通过。原证据保留，共享刷新/物理流及完整资源/平台未验。

复用要点：平台复验须先固定同包SHA及真实安装锁，再分别核对每个宿主自己的安装、生成与构建；服务端安全导入和客户端调用分别计数，前者不等于支持服务端业务请求。多应用借用生成API后认证继续可用，只能证明该调用路径；共享刷新和同一物理流多消费者必须另做所有权样例。锁/候选/浏览器或调用拓扑改变后，不沿用本轮通过结论；精确范围见上述记录和公共契约§0.12。

2026-11-18：[alpha.10宿主接续](../verification/dev16-alpha10-hosts-20261118.md)：同alpha.10 templ双UI类型/生产/各8项及各4HTTP、6生成器通过，6基线/9API不变；独立JS/TS生命周期16GET/各21文件保护，templ依赖迟到响应10快照/7类型负例通过；完整平台/资源未验。

2026-11-18：[alpha.10控制额度修复](../verification/dev16-alpha10-control-20261118.md)：alpha.10修复满额ticket重复占额，WS31/完整659通过；同新tarball JS/TS安装/boot和RL09/10各三轮通过（867HTTP/39WS，另4boot HTTP）。同Chrome旧alpha.9仍三轮未达标；完整平台/templ等待验。

2026-11-18：[ticket许可边界](../verification/dev16-alpha10-control-20261118.md)：内部固定协议分类属于已有ticket工作，不能再次申请宿主回调许可；宿主非法异步策略真实结算前继续占额，不能用统一skipAccounting绕过。源码659通过，新候选待验证。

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

该证据的复用边界：弱属性指纹须结合队列直接元素、原ID与非weak路径；Map/Set移除、物理工作结束和宿主丢弃包装对象是不同检查点。对象释放不推出全堆稳定；浅大小净变化、仅新增ID的总量、Runtime.usedSize和RSS必须分开。旧profile分析从其原实际安装宿主取归档，不能依赖最新安装session；按候选完整文件集合审计，不能拿固定数量阈值替代集合相等。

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

新增[持续压力与session对照](../verification/dev16-long-20261109.md)：关闭Network须操作实际启用的session；另一session的disable成功不等于owner停止。JS窗口平台、原生Network记录及整个进程RSS分开；测试历史逐轮清理、保留累计计数，避免控制日志反过来制造压力增长。

新增[实际快照/保留路径](../verification/dev16-heap-20261109.md)：ResourceData有DevToolsSession→InspectorNetworkAgent路径，清Resource Timing不清该记录；普通Object/Array须区分AllocationSite模板与活动实例。快照浅大小、Runtime usedSize和原始文件字节不能拼账，最短非weak路径不等于dominator/唯一所有者。

前轮[32MiB与默认30秒证据](../verification/dev16-retention-20261109.md)：隔离实例总预算时显式放宽消费者限制；32MiB原始留存额度不等于JS堆上限。默认30秒用真实前台时钟和空闲流对照，后台/休眠未验；当轮快照启动受审批额度限制，后续已见上方实际快照记录。

新增[流默认边界与堆对照](../verification/dev16-stream-20261109.md)：原生bufferedAmount要与服务实际收帧对账；错误监听也计消费者。清Resource Timing后暖场堆仍增长，不能把性能历史当唯一原因或宣称无泄漏。

新增[512/8/64同包证据](../verification/dev16-total-20261109.md)：多origin各110隔离实例总额，控制端口与挂起请求隔离；宿主回调计数不同于SDK公开计数，靠拒绝/再接纳验证物理工作寿命。单次GC后仍有837788字节增量，不能仅凭连接归零判断堆无泄漏。

新增[同包浏览器行为/容量证据](../verification/dev16-runtime-20261109.md)：origin匿名默认不清除规范security，隔离容量用例应明确请求策略；逻辑接纳不等于实际在途，控制日志和关闭后复用共同证明释放。混合静态/动态import页只能证明同模块行为，不代表冷分包加载。

新增[完整规范生产对照](../verification/dev16-full-20261109.md)：条件import的实际生产预加载可能合并分支依赖；须用分阶段Resource Timing与import图核对。独立loader复验隔离后，仍需按字节而非四舍五入判预算；gzip也须计入首次HTTP加载的传输依赖。

本轮后续见[生产冷暖缓存实测](../verification/dev16-browser-20261109.md)：180次导航，完整大样本/资源校准仍待验。

最新DEV-16进度见[首轮生产测量](../verification/dev16-production-20261109.md)：仅生产体积/import图，不替代完整性能或资源验收。

- [alpha.7浏览器/卸载与templ](../verification/rebuild-alpha7-browser-templ-20261109.md)：HMR须保存真实实例ID、旧状态和实际配置模块加载；manual只热更新声明不能接管宿主实例。卸载后的构建以显式迁移入口消费者为前提，不等于保留源文件在缺包时仍能typecheck。主动HTTP422可能出现在浏览器资源错误日志，要与已捕获SDK错误分开计数。

- [alpha.7同归档补验](../verification/rebuild-alpha7-install-20261108.md)：准备、安装包调用与浏览器是三个证据层次。客户端子进程实际解析宿主node_modules，服务器可复用仓库夹具；归档冻结后仅修验证工具，不重打同版本。free http依据Content-Type，不替未声明JSON头的服务猜类型；WS messages返回AsyncIterable，要先取得Symbol.asyncIterator。

- [嵌套投影补验](../verification/rebuild-nested-projection-20261108.md)：先展开共享中间节点，再从同一分支读取所有map字段，避免独立索引打散关联。只展开中间节点，候选相关组合保守限制128；真实TS在exactOptionalPropertyTypes开/关都验证。协议状态/媒体决定能否应用投影，SSE消息不从HTTP schema猜DTO，free http仍unknown。

- [DEV-14投影验证](../verification/rebuild-projection-20261108.md)：原始模型和投影不能分开猜类型；selector同源驱动类型关联和运行路径。map须保留联合字段相关性，不能证明的嵌套情形明确拒绝。可选遮蔽诊断不得污染已选计划预算；以修复前反例和真实生成/宿主/CLI验证，不以固定schema样本冒充新包/平台验收。

- [DEV-13 helpers验证](../verification/rebuild-helpers-20261108.md)：并发摘要不保证先调用者拥有物理许可，测试应等实际flight；join每人接纳，首物理许可保留到结算。幂等unknown不能被后续未发送失败改回ready；会话标签相同不代表认证来源相同，须绑定context对象。原生Blob.slice产物的原型也应实测，不靠类名猜兼容；快照用明确原生构造。helper公共符号遵循A6包根导出，真实生成硬检查/宿主编译不可由声明替代。

- [WS/ticket源码闭环](../verification/rebuild-ws-20261108.md)：多连接共享凭据刷新但不共享一次性票；ticket与业务消息分别限额。消息适配器须透传async观察回调的返回值，才能吸收拒绝；解码失败先发布错误再释放迭代器，避免最后消费者正常关闭掩盖错误。重连/队列/请求期限统一按单调时钟分段，不能把安全整数直接交给平台计时器。浏览器原生握手日志可能包含query票据，持久化证据须另行脱敏。未跟踪证据还须暂存后检查行尾空白，不能只依赖工作树diff。

- [完成情况核对与严格检查](../verification/rebuild-progress-audit-20261108.md)：exactOptionalPropertyTypes区分“缺字段”和undefined，noUncheckedIndexedAccess要求证明索引存在。清理可选所有权字段使用delete；循环元组保留固定长度，数组首项先验证。不能以编译成功代替安装/平台验收，check:source放入回归可提前发现整项目缺口。修复说明应补入原始故障事件，不能作为新的独立发生次数。

- [SSE类型比较](../verification/rebuild-stream-types-20261108.md)：方法可赋值不等于旧调用可用；保留实际赋值布尔值，并以旧参数调用及字段消费的TS诊断判定。HTTP整响应schema不推导事件，普通生成消息仍unknown；显式TEvent探针不代表运行期消息生成已完成。文档版本可能同时出现在地图和修订表，插入修订须限定章节并校验列数。

- [生成SSE](../verification/rebuild-stream-generated-20261108.md)：HTTP/SSE共用参数、头、Content-Type保护和操作身份；协议负责不同错误出口。新ABI不被客户端比较器识别时保留partial；生成硬检查与宿主不兼容提示独立验证，不能用规范结果证明客户端完整兼容。

- [SSE有界运行时](../verification/rebuild-sse-20261107.md)：多消费者引用同一原始消息时，实例存储只计一次，每人逻辑条数/字节独立；小切片须继续计整个backing buffer。SSE全员满先暂停读取，部分慢消费者局部终止，最后数据消费者退出才关闭。实例销毁/取消先失效交付，解析存储在实际循环退出后归还；源码类型/协议测试不等于候选或浏览器验收。

- [RuoYi恢复后真实补验](../verification/rebuild-ruoyi-live-20261107.md)：规范没有security不等于匿名；SDK保持原体，宿主决定业务码策略。类型来自规范，不能把未登录错误体当成功模型；8080现已可达但有效token仍未验。

- [DEV-15 templ接入](../verification/rebuild-templ-20261107.md)：同包SHA与templ提交对齐，source生成与部署地址分离；默认boot无需手写初始化，真实HTTP错误与Blob调用及未验范围可追溯。

本轮可复用操作见[分发手册](../development/distribution-and-release.md)和[DEV-11证据](../verification/rebuild-install-20261107.md)：安装准备、浏览器验证、卸载和证据收集分阶段执行，不能把prepare成功当全部通过。

## 文档修订记录

| 版本   | 日期       | 修订内容                                                                                                                                                                                                                                                                                    |
| ------ | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| v2.183 | 2026-12-16 | 登记标准运行时检查及旧接口对照的区别。 |
| v2.182 | 2026-12-15 | 补充目录迁移验收与旧证据路径定位方法。 |
| v2.181 | 2026-12-15 | 增加 CLI 目录评审与两仓同类问题索引，区分静态依赖检查和迁移后验收。 |
| v2.180 | 2026-12-07 | 指定提交已推送；旧PID当前未见，交接管理员只读查询，输出待返回，不增加运行验收或回填历史。                                                                                                                                                                                                   |
| v2.179 | 2026-12-07 | 补延时与单PID对照、准入及丢消息证据；纠正辅助Networking标签，根因和自然404身份未验，不改验收结论。                                                                                                                                                                                          |
| v2.178 | 2026-12-07 | 分层校准实时日志；12控制归档关联、19自然404延后复查仍缺直接身份；稳定同包双UI通过，保留失败与排除证据。                                                                                                                                                                                     |
| v2.177 | 2026-12-06 | 捕获19条MIME自然404及7条文档归属；记录原生缺口、实时流失效和端口冲突，新增协作租约；排除项不删。                                                                                                                                                                                            |
| v2.176 | 2026-12-06 | 验证六个响应直接关联原生Page/Frame/Task；十UI未复现，预置显式404标记，历史归属不回填。                                                                                                                                                                                                      |
| v2.175 | 2026-12-06 | 更正历史CSS未覆盖；新JS/CSS404关联失败Ant根iframe，补父页URL佐证和上层未验；10UI九过一败留证。                                                                                                                                                                                              |
| v2.174 | 2026-12-06 | 补齐0/15/40秒时间对照和历史传输候选佐证；六UI通过但两个静态404保留，上层对象及精确过期未验证。                                                                                                                                                                                              |
| v2.173 | 2026-12-06 | 补齐推测加载阳性校准与17UI未复现证据，保留历史检查器404首次发网对象未验证及RL30未达标。                                                                                                                                                                                                     |
| v2.172 | 2026-12-06 | 精确关联三个失败文档，完成12次未注入稳定托管重复，保留首次发网对象及检查器404未验证边界。                                                                                                                                                                                                   |
| v2.171 | 2026-12-06 | 补齐跨阶段请求上下文、预加载发起链及64文件稳定托管反向对照，保留原失败和具体页面归属边界。                                                                                                                                                                                                  |
| v2.170 | 2026-12-06 | 补齐模块依赖图、真实双UI及无SDK最小复现，保留两次新失败和不同恢复边界；记录首次推送失败及最终补推送。                                                                                                                                                                                       |
| v2.169 | 2026-12-05 | 确认Safari进程启动模式与6会话真实释放；模块加载七次失败、校准及负对照保留。                                                                                                                                                                                                                 |
| v2.168 | 2026-12-05 | 登记Terminal两种会话前置失败、驱动HTTP500和原生Naive失败DOM，保留未验证边界。                                                                                                                                                                                                               |
| v2.167 | 2026-12-05 | 追加驱动阶段/共享新建预检及原生同包对照，保留失败和未验证边界。                                                                                                                                                                                                                             |
| v2.166 | 2026-12-05 | 5f40b99/18463d1b已推送；同alpha.13固定origin重复41次UI，40通过/1失败（反转后Naive入口未挂载），1440HTTP/1000WS；WebDriver开关/认证已确认，重启前后POST会话均超时，严格会话对照未验证。旧失败保留，RL30仍未达标，Windows最后。                                                               |
| v2.165 | 2026-12-04 | e6181d7/01c0e1f9已推送；同alpha.13的Safari隔离11组/21次UI均通过（756HTTP/525WS），12次独立origin；修正夹具缺资源仍200的问题。原Safari根因未确认、反例保留，RL30整项仍未达标，Windows未验。                                                                                                  |
| v2.164 | 2026-12-04 | 071d4be/8aba5b04已推送；同alpha.13的RL01–RL44为43达标/1未达标/0未验证，24组1234HTTP/101WS、55项安装包Node通过；RL30本机4版双UI通过，Safari Ant原模式启动失败仍open，诊断轮不覆盖；完整平台及Windows未验。                                                                                   |
| v2.163 | 2026-12-04 | 431c59c已推送；同alpha.13通过SSR的Chrome/Safari开发生产与templ双UI安装/生成/类型/生产/浏览器，共32HTTP/4WS；六基线九TS不变，失败与CLI partial保留，Windows仍未验证。                                                                                                                        |
| v2.162 | 2026-12-04 | f7dbac0已推送；alpha.13补齐公开枚举值空间比较，20/667回归、同包TS/JS安装、8组变更及实际alpha.12 G对照通过，共36HTTP。旧失败保留，Windows及新候选完整平台矩阵未验证。                                                                                                                        |
| v2.161 | 2026-12-04 | ae619a6已推送；同alpha.12补E3八组生成、32类型反例和16次HTTP，确认命名扩展被消费；公开枚举常量值空间比较已测未达标，首轮夹具失败保留，Windows仍未验证。                                                                                                                                      |
| v2.160 | 2026-12-04 | 56090f0/d6ffa38已推送；同alpha.12受控声明配置完成SSR的Chrome/Safari开发及生产复验，最终显式pnpm10.29.2为24HTTP/4WS、服务端零I/O与结束归零；保留缓存失败和工具版本偏差，Windows仍未验证。                                                                                                    |
| v2.159 | 2026-12-04 | 已提交审计夹具空安装往返通过；撤回Build/Core/两补丁分别以52/15/67条Quasar错误被拒绝，恢复后0正例/11反例；补丁变化冻结拒绝和旧输出不覆盖均通过。Windows仍未验证。                                                                                                                            |
| v2.158 | 2026-12-04 | c61b082已推送；完整Quasar声明在版本锁定与两份定向补丁的独立配置下通过0正例/11反例，新空安装、Vue检查、构建及Chrome生成调用通过。原11/69/75失败、Windows未验及未补丁边界保留。                                                                                                               |
| v2.157 | 2026-12-03 | 已推送3399ee8/fd5c4d0；同alpha.12七项Quasar类型依赖补齐实验仍未达标（11→69条上游诊断），独立生成模型严格编译0错误；Safari三轮通过，原失败和Windows未验边界保留。                                                                                                                            |
| v2.156 | 2026-12-03 | 同alpha.12在最新执行器下通过SSR开发/生产、隔离templ双UI及Firefox124/161与Safari27.2共15组回归；工具失败与Windows未验证边界保留。                                                                                                                                                            |
| v2.155 | 2026-12-03 | 补齐Windows浏览器验收入口的路径、IPC清理与BOM配置，冻结alpha.12本机真实生成调用复验；Windows原生执行仍未验证。                                                                                                                                                                              |
| v2.154 | 2026-12-03 | 记录external归属、只读审计和RL30候选/失败留证规则，Windows仍待验。                                                                                                                                                                                                                          |
| v2.153 | 2026-12-01 | 沉淀私密包隔离恢复、配置/进程所有权与隔离templ构建；Windows不得用Mac结果代验。                                                                                                                                                                                                              |
| v2.152 | 2026-12-01 | 完成`3.0.0-alpha.12` DEV-18导出/声明/台账一致性审计与Windows最终验收交接手册整理。                                                                                                                                                                                                          |
| v2.151 | 2026-12-01 | 补齐同一冻结alpha.12在../nds-web-templ双UI生产包与真实RuoYi有效token及登出失效联调记录。                                                                                                                                                                                                    |
| v2.150 | 2026-12-01 | 补齐同一冻结alpha.12对接真实RuoYi-Vue-Plus有效token鉴权、错误Clientid拒绝与真实logout失效实测（8HTTP、JWT不落盘）。                                                                                                                                                                         |
| v2.149 | 2026-12-01 | 补齐同一冻结alpha.12公共生命周期、ApiError脱敏、认证双链全scheme、helpers与unwrap/多状态/多媒体/表单/SSE/WS实测记录。                                                                                                                                                                       |
| v2.148 | 2026-12-01 | 补齐同一冻结alpha.12五版浏览器同源iframe、共享流、DOM对照与重连/ticket销毁复验并卸载Firefox镜像。                                                                                                                                                                                           |
| v2.147 | 2026-12-01 | 补齐同一冻结alpha.12五版浏览器55次生成响应、Blob、204、状态窄化与404错误守卫复验记录。                                                                                                                                                                                                      |
| v2.146 | 2026-12-01 | 补齐同一冻结alpha.12五版浏览器115项能力诊断复验记录。                                                                                                                                                                                                                                       |
| v2.145 | 2026-12-01 | 补充Quasar 11条TS2307上游桶导出归属对照与非Quasar入口独立完整检查边界。                                                                                                                                                                                                                     |
| v2.144 | 2026-11-27 | 沉淀逐行反例、真实生成与抽象声明分层，以及Quasar依赖/store边界。                                                                                                                                                                                                                            |
| v2.143 | 2026-11-27 | 分开记录公共值/类型名称、完整语义与真实CLI配置诊断；保留路径夹具首败。                                                                                                                                                                                                                      |
| v2.142 | 2026-11-27 | 安装生命周期区分旧会话文件保护、当前模块审计及卸包消费者迁移，固定场景不外推完整E18。                                                                                                                                                                                                       |
| v2.141 | 2026-11-27 | 记录同包四窗口、原生记录与性能门槛分列；终态日志固定后收集，避免中间摘要过期。                                                                                                                                                                                                              |
| v2.140 | 2026-11-27 | RL30卸载前阳性计数与卸载后双端归零分别核对；平台完整性和自然GC不混同。                                                                                                                                                                                                                      |
| v2.139 | 2026-11-27 | alpha.12资源验收按同包原始产物推导状态，区别固定P0、长期稳定及平台完整性。                                                                                                                                                                                                                  |
| v2.138 | 2026-11-26 | alpha.12同包SSR/templ分层审计：冻结安装、客户端boot、TS与manifest变化分开计证，保留CLI限制。                                                                                                                                                                                                |
| v2.137 | 2026-11-26 | 纠正首条 SSE 误判，记录同址默认缓存/no-store 对照、alpha.12 独立安装与真实生产浏览器边界。                                                                                                                                                                                                  |
| v2.136 | 2026-11-26 | 登记同页实例组与所有权组的浏览器结果差异。                                                                                                                                                                                                                                                  |
| v2.135 | 2026-11-26 | 登记分页与文件真实生成类型和浏览器字节验证。                                                                                                                                                                                                                                                |
| v2.134 | 2026-11-26 | 登记共享能力诊断及分阶段凭据/发网边界。                                                                                                                                                                                                                                                     |
| v2.133 | 2026-11-26 | 登记 SSR 生产 CSP 对观测脚本的约束及实际通过证据。                                                                                                                                                                                                                                          |
| v2.132 | 2026-11-26 | 记录 Safari 同页路径证据与 iframe 取消断点。                                                                                                                                                                                                                                                |
| v2.131 | 2026-11-26 | 登记 Safari 三轮清理结果差异及证据边界。                                                                                                                                                                                                                                                    |
| v2.130 | 2026-11-26 | 登记 Firefox 验收中重复跨页面异步清理的探针超时。                                                                                                                                                                                                                                           |
| v2.129 | 2026-11-26 | 补记原生取消与完整迟到响应交付的证据边界。                                                                                                                                                                                                                                                  |
| v2.128 | 2026-11-26 | 登记重连等待时 SDK 额度和物理连接状态的区别。                                                                                                                                                                                                                                               |
| v2.127 | 2026-11-26 | 记录重连期间卸载的观测方法和本机证据。                                                                                                                                                                                                                                                      |
| v2.126 | 2026-11-26 | 补充在途 HTTP 的 DOM 移除和父实例销毁观测。                                                                                                                                                                                                                                                 |
| v2.125 | 2026-11-25 | 登记仅移除 DOM 的回调和资源观测。                                                                                                                                                                                                                                                           |
| v2.124 | 2026-11-25 | 补充最后一个 iframe 卸载和最后一个订阅释放的区别。                                                                                                                                                                                                                                          |
| v2.123 | 2026-11-23 | 验证共享存储时，要让两个独立读取器同时持有同一底层对象的不同视图，并观察第一次和最后一次释放。alpha.10 在单 frame 多引用样例通过，跨读取器样例出现重复计量。                                                                                                                                |
| v2.122 | 2026-11-23 | 复验迟到建连时，先观察真实握手，再控制通知到达已关闭句柄的顺序。复验刷新交错时，同时核对服务端重放记录、剩余任务身份及额度。                                                                                                                                                                |
| v2.121 | 2026-11-23 | 核对资源矩阵时，按同一归档分别记录真实生成调用、安装包回环和解析器组件。SDK 在途槽位数与服务端已收到的请求数可在取消时不同；本次单 origin 实测分别为 8 和 7。                                                                                                                               |
| v2.120 | 2026-11-22 | 复验入口性能时，同时核对浏览器传输量与最终文件的 gzip 字节。暖缓存命中时传输可为零，首次调用仍可能新增模块依赖。每个候选的 CLI 诊断应从本次报告读取。                                                                                                                                       |
| v2.119 | 2026-11-22 | 同 alpha.10 完成两组 180 秒暖场、720 秒观察。按原 600/720 秒窗口，开启 Network组双窗口达标，从未开启 Network组双窗口达标。原生 Network 记录分别为 21812 → 56483 → 102183 与 0 → 0 → 0。完整平台及自然 GC/RSS 未验证。                                                                       |
| v2.118 | 2026-11-22 | 同alpha.10两组各三轮512/8/64及32MiB/默认30秒通过，316HTTP/12WS、各7类型负例与8堆快照留证；所跟踪对象清理而有限窗堆仍增，长时平台期未验证。                                                                                                                                                  |
| v2.117 | 2026-11-19 | 同alpha.10三个新安装/生成应用及四bundle严格类型/生产通过；Chrome11HTTP/1WS，三种single-flight卸载、共享物理SSE/WS与六次无效绑定隔离通过。原证据保留，完整资源/平台未验。                                                                                                                    |
| v2.116 | 2026-11-19 | 同alpha.10四处独立安装/生成/严格类型与构建通过；SSR双模式12HTTP/2WS、独立三应用9HTTP/四实例隔离通过。原证据保留，共享刷新/物理流及完整资源/平台未验。                                                                                                                                       |
| v2.115 | 2026-11-18 | 同alpha.10 templ双UI类型/生产/各8项及各4HTTP、6生成器通过，6基线/9API不变；独立JS/TS生命周期16GET/各21文件保护，templ依赖迟到响应10快照/7类型负例通过；完整平台/资源未验。                                                                                                                  |
| v2.114 | 2026-11-18 | alpha.10修复满额ticket重复占额，WS31/完整659通过；同新tarball JS/TS安装/boot和RL09/10各三轮通过（867HTTP/39WS，另4boot HTTP）。同Chrome旧alpha.9仍三轮未达标；完整平台/templ等待验。                                                                                                        |
| v2.113 | 2026-11-18 | 内部固定协议规则无需新的宿主工作许可；非法异步宿主策略仍draining，私有协议不能从公共选项注入。                                                                                                                                                                                              |
| v2.112 | 2026-11-18 | 同alpha.9两组各三轮，864HTTP/33WS/14类型负例；128业务单刷新与RL10固定移交通过，8个ticket满额结算重复记账三轮未达标。原失败保留，SDK/归档/templ不改，完整平台未验。                                                                                                                          |
| v2.111 | 2026-11-18 | 同alpha.9 RL05–08两组各三轮：15秒累计队列不重置、1.7秒总期限、退避留存、9个迟到读体竞态及3000join通过；46HTTP/14类型负例。私有只读计数/读体注入/sharedWork128隔离边界明确，完整资源/平台未验。                                                                                              |
| v2.110 | 2026-11-17 | 同alpha.9 RL22/23/34三轮6种发送计量与真实bufferedAmount精确边界通过；18超大/75缓冲拒绝、3显式重试，健康消费者/生成SSE继续。15HTTP/9握手、7类型负例；完整资源/平台未验。                                                                                                                     |
| v2.109 | 2026-11-17 | 同alpha.9 RL24/25三轮心跳容量拒绝不伪报超时/刷新，正常网络重连对照通过；SSE/WS资源终止200ms无重连，9次原生close均无参。18HTTP/12握手与7类型负例，首轮类型失败保留；完整资源/平台未验。                                                                                                      |
| v2.108 | 2026-11-17 | 同alpha.9 RL26三轮已发503后重试排队超时保留may-have-executed，未发接纳/排队为not-sent；POST不自动重放、SSE作用域与真实503模型通过。16HTTP/7+3类型负例，完整资源/平台不升级；下一项RL24/25。                                                                                                 |
| v2.107 | 2026-11-17 | 同alpha.9 RL27真实SSE/WS容量错误同对象、HTTP接纳/取消/422与JSON白名单通过；8类构造样本/10码宿主分支分列，4提示/1普通取消。保留Chrome目录复用启动失败，完整资源/平台未验；下一项RL26。                                                                                                       |
| v2.106 | 2026-11-17 | 同alpha.9 RL11固定矩阵364反例均在凭据/I/O前拒绝；最小/相等限额、retry0及真实生成HTTP正向对照通过。完整资源/平台状态不升级，下一项RL27。                                                                                                                                                     |
| v2.105 | 2026-11-17 | 同alpha.9 WS补RL19/RL21：100额外next拒绝、原等待者/登记复用/关闭正常；订阅前3帧未解码无隐式历史，2个宿主async回调未完成时仍可继续交付和关闭。2ticket/2WS通过；保留首轮匿名配置拒绝，完整RL/平台及堆保证仍未验。                                                                             |
| v2.104 | 2026-11-17 | 同alpha.9真实生成SSE补RL19：1个待决next加100额外调用均明确拒绝，原等待者只结算一次；小限额登记满额/归还复用、重复return及关闭后登记通过。1HTTP/2次发送、未捕获异常0；SSE固定样例不外推WS/任意竞态，完整E/AC未完成。                                                                         |
| v2.103 | 2026-11-17 | 同alpha.9真实生成SSE补RL29：已交付ID100不推进宿主checkpoint90；资源终止后句柄closed，120ms无自动请求，宿主显式resumeFrom90，服务端收到Last-Event-ID90并回放91/100。2HTTP/4发送通过；内存样例不保证持久化或零丢失，完整E/AC未完成。                                                          |
| v2.102 | 2026-11-17 | 同alpha.9真实生成SSE补RL35：慢消费者局部溢出一次，健康及同伴句柄继续，消费者/连接额度可复用；3HTTP/8事件、峰值2连接和最终归零通过。小容量固定样例不等于默认生产profile；保留并发到达顺序汇总失败，完整E/AC未完成。                                                                          |
| v2.101 | 2026-11-17 | 按RL01–RL44登记同包证据/精确剩余边界；新补RL04双source共origin共享128留存（各100调用，拒72/取消128/复用2，3HTTP），另对安装包解析器/消费者执行8项Node组件测试。组件与浏览器证据分开，完整RL/E/AC不升级完成。                                                                                |
| v2.100 | 2026-11-17 | 同alpha.9四生成HTTP入口各12项行为及160突发接纳/取消/复用通过；69HTTP/2WS、无未捕获异常，7个共享类型负例通过。动态模块已静态引用，不算冷lazy；共享流缩小限额单列，完整跨协议组合/平台仍未验。                                                                                                |
| v2.99  | 2026-11-17 | 补同alpha.9 HTTP默认8/128/15000ms三轮：24超额拒绝、360排队超时、24在途取消，27HTTP2请求/额度复用及7类型负例通过；汇总八份同包记录，仅做候选身份核对，不冒充重跑。lazy未达、Network原生增长及平台/完整profile缺项分列。                                                                      |
| v2.98  | 2026-11-17 | 同alpha.9重新生成313+3接口、四生产构建/360冷暖样本和732夹具请求通过；最终磁盘字节复核后静态/source达预算，lazy节省7999字节、full首载35724字节，两项未达，继续延期。保留首轮钩子计量失败，完整行为/平台仍未验。                                                                              |
| v2.97  | 2026-11-16 | 同alpha.9两独立Chrome进程完成180秒暖场/720秒观察，原600/720秒固定窗口：开启：本次JS/backing双窗口达标；从未开启：本次JS/backing双窗口达标；原生记录开启 21749→56400→104272；从未开启 0→0→0。保留沙箱首轮失败；完整长时/平台未验，SDK/归档/templ不改。                                       |
| v2.96  | 2026-11-16 | 同alpha.9重新生成四组探针、30快照与28类型负例通过；SSE/WS关闭后清队列、helper原ID/Map/Set释放、五轮混合190HTTP/130WS留证。堆仍增长，完整长时/平台未验，保留工具失败，不改SDK/归档/templ。                                                                                                   |
| v2.95  | 2026-11-16 | 补齐六个alpha.9探针各自的参数/原体/full/状态/错误模型类型正反例：每组7个负例严格通过，产物SHA不变；类型覆盖不再从刷新组外推，保留原始快照与门槛。                                                                                                                                           |
| v2.94  | 2026-11-16 | 同alpha.9六组真实生成/严格生产与Chrome调用、34快照及14图测试通过；旧体策略/交付0，原ID与Map保留链释放；512/8/64及32MiB/默认30秒各三轮通过。堆仍增长，资源窗口主要可见code浅大小增量，长期未验。                                                                                             |
| v2.93  | 2026-11-16 | 同alpha.9三应用独立安装/生成、四bundle类型/生产与Chrome11HTTP/1WS通过；三种刷新卸载各single-flight，物理SSE/WS借用者释放与六次无效绑定零发网留证。完整平台/资源未验。                                                                                                                       |
| v2.92  | 2026-11-16 | 同alpha.9新SSR dev/production服务端零凭据/I/O、客户端12HTTP/2WS通过；三个应用各自冻结安装/CLI生成/严格生产及浏览器9HTTP通过。保留404/缺LF失败及无锁恢复，完整平台和资源未验。                                                                                                               |
| v2.91  | 2026-11-16 | 同alpha.9新JS/TS安装、自动HMR/manual/销毁与卸载通过16GET/各21文件保护；templ双UI类型/生产/各8UI及各4请求、6生成器通过，6基线不变。完整资源/平台及同包SSR/多应用待验。                                                                                                                       |
| v2.90  | 2026-11-16 | 保留alpha.8能力缺口，修复源码17项单测/656项回归通过；新alpha.9同包独立TS安装/类型/生产及Chrome23场景通过，Safari自动化阻塞，完整平台及新候选templ/生命周期未验。                                                                                                                            |
| v2.89  | 2026-11-16 | 同alpha.8独立bundle补齐三种刷新卸载、共享SSE/WS消费者及真实2.0.0实例拒绝：四strict/生产构建、11HTTP/1WS通过，六次无效绑定零发网，最终连接归零。归档/SDK不改，完整平台仍未完成。                                                                                                             |
| v2.88  | 2026-11-16 | 同alpha.8新SSR宿主dev/production服务端零初始化/零协议调用，客户端12HTTP/2WS通过；独立三bundle借用取消/订阅、私有实例销毁/重新挂载通过9HTTP。保留安装/CSP/认证夹具失败，完整平台与E/AC未完成。                                                                                               |
| v2.87  | 2026-11-16 | 同alpha.8开启Network组完成295轮暖场/1085轮720秒观察，52440HTTP/35880握手；双JS/backing窗口达标，但原生记录21691→101448持续增加，不宣称浏览器整体稳定。两组同输入/生成/dist/浏览器已核对，完整E/AC仍未完成。                                                                                 |
| v2.86  | 2026-11-16 | 同alpha.8重新生成313+3接口并完成四生产构建、360冷暖样本/732协议请求；静态/source达本轮预算，实验lazy仅省8009字节且full首载35687字节，继续延期。SDK/归档不变，完整平台/资源验收未完成。                                                                                                      |
| v2.85  | 2026-11-16 | 同alpha.8不开Network单组完成287轮暖场/1119轮720秒观察，53428HTTP/36556WS握手；600/720秒原门槛均达标。汇总本机矩阵，开启组/整夜/RSS及alpha.8入口冷暖仍未验。                                                                                                                                 |
| v2.84  | 2026-11-16 | 同alpha.8全新JS/TS宿主均通过HMR/慢配置替换/manual所有权/默认销毁及真实卸载，16GET、各21个文件保护和迁移后构建留证；原资源宿主保留，完整平台/长期仍未验。                                                                                                                                    |
| v2.83  | 2026-11-16 | 同alpha.8三轮32MiB/默认30秒通过：精确预算接纳、追加256KiB局部终止并复用，停滞约30002–30003ms且空闲不误判；18HTTP/12WS握手。消费者显式放宽，堆正增量/完整平台仍未验。                                                                                                                        |
| v2.82  | 2026-11-16 | 同alpha.8五轮流资源关联通过：190HTTP/130WS握手，16连接、16/64消费者、接收/发送边界与跨协议single-flight留证。堆仍正增长，32MiB/默认30秒及完整平台继续未验。                                                                                                                                 |
| v2.81  | 2026-11-16 | 同alpha.8五source真实生成调用三轮512/8/64关联验证通过，293次HTTP；取消/逻辑超时不提前归还共享工作，认证失败记录满额不淘汰、失效后复用。完整流profile/长期/平台仍未验。                                                                                                                      |
| v2.80  | 2026-11-16 | 同alpha.8 HTTP2不同query三轮默认8/128/15000ms边界通过：24个超额拒绝、360个排队超时、24个在途取消，27次实际HTTP2请求；保留相同URL未达标及检查器失败，完整profile/平台仍未完成。                                                                                                              |
| v2.79  | 2026-11-16 | 同alpha.8真实生成调用及16阶段堆阳性已分析：去重单个/全部取消、上下文释放和unknown显式同key重试通过原ID/Map/Set/网络对照；首轮失败12快照保留，完整资源/平台仍未验。                                                                                                                          |
| v2.78  | 2026-11-15 | alpha.8同SHA完成独立JS/TS安装/生成/Chrome自动boot、20份迟到响应快照和templ双UI类型/生产/UI/请求；旧体进入策略与最终交付均为0。alpha.7冻结，DEV-16/完整平台及资源矩阵仍未完成。                                                                                                              |
| v2.77  | 2026-11-15 | 同alpha.7/Chrome十阶段迟到响应拒绝最终交付，但半响应旧体曾进入宿主策略；源码已补解码后会话/取消校验，45项恢复及639项完整回归通过。旧归档不变，修复后新候选/Chrome/templ仍待验。                                                                                                             |
| v2.76  | 2026-11-15 | 同alpha.7/Chrome157.0.8103.52完成成功刷新与同实例上下文失效十阶段堆对照：成功Task释放，有效Record保留至失效；迟到回调阻断后Task/失效Record释放，同实例新会话调用成功。13项单测及旧HTTP/WS/SSE只读回归通过；幂等/去重、长期和平台仍未验。                                                    |
| v2.75  | 2026-11-15 | 同alpha.7/Chrome157.0.8103.52完成HTTP与刷新八阶段阳性：排队取消不发网，销毁调用终止与宿主回调实际结束分开，Task/Record原ID按阶段释放；10项单测及WS/SSE只读回归通过。成功刷新/上下文/整夜/平台仍未验。                                                                                       |
| v2.74  | 2026-11-15 | 整理11月12日SSE四阶段快照：state/hub/直接队列帧为0/0/0→1/1/3→1/1/0→0/0/0；原始弱候选0/10/1/1独立保留，模板不冒充消息，实际ID释放已核对。9项单测和WS只读复核通过；其他对象/平台仍未验。                                                                                                      |
| v2.73  | 2026-11-12 | Chrome157同alpha.7完成WS堆指纹阳性/关闭/宿主释放四阶段：state/hub/frame为0/0/0→1/1/3→1/1/0→0/0/0，按实际ID验证；其他协议/平台仍未验。                                                                                                                                                       |
| v2.72  | 2026-11-12 | 延长暖场至至少180秒、观察至720秒，原门槛分别复核两个固定窗口；enabled：两个固定窗均达标（600秒=observed-window-plateau，720秒=observed-window-plateau）；never-enabled：两个固定窗均达标（600秒=observed-window-plateau，720秒=observed-window-plateau）。整夜/平台矩阵及完整验收仍未验证。 |
| v2.71  | 2026-11-09 | 同alpha.7直接CDP三组各10分钟持续压力，开启组本窗未稳定、同页关闭组本窗JS/backing达标、从未开启组本窗未稳定；owner关闭Network回收记录、异会话关闭无效，整夜/平台/完整验收仍未验证。                                                                                                          |
| v2.70  | 2026-11-09 | 同alpha.7实际三快照及非weak路径定位本批主要增长为浏览器Network记录和V8代码/分配元数据；六轮228HTTP/156握手归零，长期/平台与无泄漏证明继续未验。                                                                                                                                             |
| v2.69  | 2026-11-09 | 同alpha.7实际Chrome补32MiB精确边界和默认30秒停滞/空闲对照；堆快照因自动审批额度限制未执行，保留链与完整校准待验。                                                                                                                                                                           |
| v2.68  | 2026-11-09 | 同包真实Chrome两批各5轮流默认边界/原生发送/跨协议刷新及重复堆，Timing清理未消除增长；保留链/完整校准待验。                                                                                                                                                                                  |
| v2.67  | 2026-11-09 | 多origin总额/独立控制端口、共享回调实际寿命和失败记录保留实测；堆采样与精确峰值/泄漏结论分开。                                                                                                                                                                                              |
| v2.66  | 2026-11-09 | 记录规范认证与origin默认优先级、128接纳/实际6请求分层、关闭/复用观察和混合动态import边界。                                                                                                                                                                                                  |
| v2.65  | 2026-11-09 | 完整source实验区分静态闭包/首次source依赖，实际预加载反例及独立loader复验；准确字节判预算，不外推资源/平台验收。                                                                                                                                                                            |
| v2.64  | 2026-11-09 | 网络冷缓存不等于CPU/JIT冷；暖缓存通过实际transfer=0确认。高频验证码限流样本排除，性能夹具与真实服务分开。                                                                                                                                                                                   |
| v2.63  | 2026-11-09 | 首轮五接口生产图与gzip/Brotli实测；压缩和分包可能使原始体积减少而gzip增加，不能外推大规范或运行时资源。                                                                                                                                                                                     |
| v2.62  | 2026-11-09 | 同归档Chrome与templ生产证据分层；实际HMR模块加载和ID核验、显式消费者迁移后卸载、预期422与应用错误分开。                                                                                                                                                                                     |
| v2.61  | 2026-11-08 | alpha.7归档只生成一次，客户端在宿主子进程实际解析node_modules；服务器夹具JSON头与WS AsyncIterable按真实公共契约检查，Node shim不冒充浏览器。                                                                                                                                                |
| v2.60  | 2026-11-08 | 共享中间节点须先选择完整类型分支；可选属性缺失与undefined分开验证，有限组合实编译与协议交叉证据独立于新包/平台。                                                                                                                                                                            |
| v2.59  | 2026-11-08 | 投影同源类型/计划、预算归属、map相关性及真实生成硬验收；82专项/629回归与未验边界分开记录。                                                                                                                                                                                                  |
| v2.58  | 2026-11-08 | 记录DEV-13物理许可/等待者所有权、unknown/认证来源围栏、原生Blob快照与A6根导出；内存服务不冒充持久化幂等。                                                                                                                                                                                   |
| v2.57  | 2026-11-08 | WS控制/数据通道分责，异步观察返回值须透传，ticket与消息额度独立；终止先发布同一错误，所有长等待共用分段计时；DevTools日志边界实测。                                                                                                                                                         |
| v2.56  | 2026-11-08 | 严格源码检查恢复并纳入回归；可选字段用真实缺省语义，索引/元组在所属模块证明，playground与已安装候选分开计证。                                                                                                                                                                               |
| v2.55  | 2026-11-08 | .stream方法赋值双变可能漏报真实调用失效，增加旧调用证据；TEvent消费与HTTP schema分开，修订记录按章节定位。                                                                                                                                                                                  |
| v2.54  | 2026-11-08 | 生成SSE复用Orval参数/共用请求准备；HTTP schema不推断消息类型，客户端比较未支持部分保留partial。                                                                                                                                                                                             |
| v2.53  | 2026-11-07 | SSE原始存储与逻辑消费者分账、背压和终止边界落地；源码/包验证分开，基线严格诊断用同依赖隔离对照。                                                                                                                                                                                            |
| v2.52  | 2026-11-07 | 真实HTTP200/code401由宿主显式策略处理，认证缺声明需按实际包约定补fallback，规范与实际null/状态不一致不通过改生成类型掩盖。                                                                                                                                                                  |
| v2.51  | 2026-11-07 | DEV-15证明同归档在真实templ双UI开发/生产可调用；Vue影响分析不可用不代替vue-tsc，协议夹具与真实后端分开。                                                                                                                                                                                    |
| v2.50  | 2026-11-07 | 同包安装证明与源码测试分开；记录固定宿主@别名、直接HMR登记、私有初始化租约、串行共享构建和卸包消费者迁移边界。                                                                                                                                                                              |
| v2.49  | 2026-11-07 | 恢复任务/调用/记录分开拥有；当前版本失败/运行态先于迟到401重放；发布由宿主同步CAS，发送前再核会话，原始响应与安全决定分开。                                                                                                                                                                 |
| v2.48  | 2026-11-07 | 认证要求与材料来源独立解析；adapter先验证再注入，实际回调结算才释放资源；scheme来源沿冻结引用，不用Orval私有视图猜原文。                                                                                                                                                                    |
| v2.47  | 2026-11-07 | 方言上下文不可只看字节；历史未知与损坏分开；本机禁网与引擎故障用临时副本验证，不冒充新包安装。                                                                                                                                                                                              |
| v2.46  | 2026-11-07 | 真实G/新G在同一当前TS环境比较；可赋值之外需覆盖字面量/字段读写/readonly与状态关联，合成属性无声明不等于无类型；记录布局/路径和历史边界。                                                                                                                                                    |
| v2.45  | 2026-11-06 | 方向判断与原生ID分开，包含证明和反例有界且不保存样本值；共享引用/原文坐标/具体覆盖与报告语义校验进入真实CLI和生成协议验证，不以partial证明兼容。                                                                                                                                            |
| v2.44  | 2026-11-06 | 请求编码先区分数据与分隔符，认证query追加不重印业务query；输入模型/codec/原规范分开，Blob按文件检查，严格宿主编译共享，真实162项回归留证。                                                                                                                                                  |
| v2.43  | 2026-11-06 | 区分原始媒体模型与解码类型：逐状态全部媒体联合、最具体匹配、无体优先及错误守卫；用真实Orval/类型/协议而非模型存在证明一致性。                                                                                                                                                               |
| v2.42  | 2026-11-06 | Git文本规则用原生查询区分项目持久化与本机效果，原始属性输入入事务、恢复不需Git；明确输出状态歧义和FIFO打开前类型保护。                                                                                                                                                                      |
| v2.41  | 2026-11-06 | 规范内部全路径ID/公开分组名共用派生算法但不同上下文；Path Item来源/引用、标准校验视图与Orval非schema展开分工，真实类型/协议证据留存。                                                                                                                                                       |
| v2.40  | 2026-11-06 | 规范化只重排已识别无序集合，引用和已有原文坐标共同置换；外部身份依赖最终逻辑位置/目标而非遍历次序，原始与规范摘要各守其义，真实Orval/CLI留证。                                                                                                                                              |
| v2.39  | 2026-11-06 | C36的宿主双视图与有界Worker实测：使用真实拟提交字节、相同源码缓存及保守符号/类型归因；不可用/未知不伪兼容，宿主错误不进事务门禁。                                                                                                                                                           |
| v2.38  | 2026-11-06 | 核心响应状态优先、401只细化原因、策略取消/销毁及非法异步工作实际占额；Bearer仅适配相应scheme，scope证明须数组且复制；85项回归范围留证。                                                                                                                                                     |
| v2.37  | 2026-11-06 | 正式七命令与真实批次采用接通，78项回归；命名历史/实际导出分开、建议只供审阅、中断按整批真实字节恢复，未查宿主类型保持partial。                                                                                                                                                              |
| v2.36  | 2026-11-06 | 宿主静态格式与逐文件 profile 接入；ignore 退出0/原样返回须额外识别，最终路径配置冻结与实际打印 LF 均核对；原生限制和动态/插件边界留证。                                                                                                                                                     |
| v2.35  | 2026-11-05 | 实际生成批次/部分更新与事务通过；未选 source 保留真实 G/config/profile/字节，生成仍只读基线；共享文件角色统一，正式命令和宿主格式仍待完成。                                                                                                                                                 |
| v2.34  | 2026-11-05 | 候选快照与真实生成树 manifest/静态 G/固定格式器回归；无变化计划文件也须保持只读核对，不计完整 CLI 或宿主格式适配。                                                                                                                                                                          |
| v2.33  | 2026-11-05 | 报告与生成物硬检查进入实现；记录 native 临时字段隔离、方向规则不直接采用原生等级、servers 仅诊断及 partial 覆盖边界。                                                                                                                                                                       |
| v2.32  | 2026-11-05 | 新 CLI 底座：参数/source planner、唯一参与记录锁及可恢复文件事务本机测试；区分存活进程、已知新旧及未知状态，非完整七命令/平台验收。                                                                                                                                                         |
| v2.31  | 2026-11-05 | 新 source/Orval 模块实测：严格读取与冻结引用、Swagger 外部模型转换、递归模型组件化及真实调用类型检查；非完整安装/平台验收。                                                                                                                                                                 |
| v2.30  | 2026-11-05 | 新分支启动与固定工具链实测；Orval/native oasdiff 模型探针及安装链/hook 保护修复留证，不计新 SDK/templ 验收。                                                                                                                                                                                |
| v2.29  | 2026-11-05 | 用户采纳 R3-3/C39：浏览器统一阻断、Node 默认拒绝及显式同源逐跳读取；同步错误/宿主/服务端与 RD01–RD28、AC-143–AC-154/E26，持久化协议探针并区分待验收，不开始 SDK 实现或 CI。                                                                                                                 |
| v2.28  | 2026-11-04 | 记录 C38 收敛与可复现模型证据：实际留存/分层终止/工作实际结束归还/有界失败记录；关联 E25，修正仅 R3-3 待确认，不冒充新 runtime 验收，无 CI。                                                                                                                                                |
| v2.27  | 2026-11-04 | R3-2 已采纳为 C37，算法/声明/宿主提示由资源契约单一维护，RL01–RL30/AC-119–AC-130/E24 待本地验证；数值为待测起点，仅余 R3-3 待确认，无 CI。                                                                                                                                                  |
| v1.1   | 2026-10-21 | 增加宿主应用使用指南入口。                                                                                                                                                                                                                                                                  |
| v1.2   | 2026-10-21 | 增加待确认的目标架构方案入口。                                                                                                                                                                                                                                                              |
| v1.3   | 2026-10-22 | 记录无规范时的 Orval 边界及原生 Fetch transport 方案建议。                                                                                                                                                                                                                                  |
| v1.4   | 2026-10-22 | 补充 operation 级匿名认证和登录接口接入说明。                                                                                                                                                                                                                                               |
| v1.5   | 2026-10-22 | 区分规范中的公开 operation 标注与宿主逐次认证配置。                                                                                                                                                                                                                                         |
| v1.6   | 2026-10-22 | 将目标架构中的 HTTP transport 方向更新为保留 Ky，并明确 AE 与 Ky 的职责边界。                                                                                                                                                                                                               |
| v1.7   | 2026-10-22 | 澄清现有 OpenAPI/Swagger 可登记到 AE `nds-api` source；独立 Orval 配置属于绕开 AE 主路径的可选方案。                                                                                                                                                                                        |
| v1.8   | 2026-10-22 | 固定 `nds-api` 主线、Orval 内部生成支撑、Ky HTTP 底层依赖；清理旧决策并列出 security scheme、servers 映射和变更审批待确认项。                                                                                                                                                               |
| v1.9   | 2026-10-22 | 明确 AE 按目标方案从头实现；旧代码可完全忽略，不作为需求来源、迁移/兼容目标或失败回退；以已确认产品诉求和独立验收契约为准。                                                                                                                                                                 |
| v2.0   | 2026-10-22 | 将 source 变化治理限定为开发环境：支持检查远端变化、提示、拉取候选版本、生成报告，并由使用者决定是否采用及覆盖；不纳入 CI 流程。                                                                                                                                                            |
| v2.1   | 2026-10-22 | 固定生成 API 的宿主目录为 `src/api/<sourceId>/`，生成文件纳入 Git 管理并由工具维护。                                                                                                                                                                                                        |
| v2.2   | 2026-10-22 | 明确生成 `sourceId` 绑定逻辑 `originTag`，实际 `baseURL` 按部署环境运行时加载；OpenAPI `servers` 不直接决定请求地址。                                                                                                                                                                       |
| v2.3   | 2026-10-22 | 固定宿主根目录 `nds-api.config.json` 为 source/tags/origins/绑定的单一声明输入；AE 自动生成 API 与运行时注册清单，不静默修改宿主手工配置。                                                                                                                                                  |
| v2.4   | 2026-10-23 | 固定认证目标为宿主 resolver 提供类型化凭据、AE scheme adapter 按 OpenAPI security requirement 注入；补充 unsupported scheme fail closed 原则。                                                                                                                                              |
| v2.5   | 2026-10-25 | 记录 Q3 受控刷新目标：默认关闭、按认证上下文 single-flight、会话/凭据版本、安全重放及宿主回调责任；契约已确定，代码与本地验收待执行。                                                                                                                                                       |
| v2.6   | 2026-10-25 | 记录 Q4 操作上下文/helper 与服务端幂等契约：默认不注入、业务定义边界、重试保留 key、并发防重与结果恢复/过期；目标已定，E9 本地验收待执行。                                                                                                                                                  |
| v2.7   | 2026-10-25 | 记录 Q5：默认静态 api、稳定 source 独立入口、显式 lazy 预留且无 Proxy；类型/元数据和 runtime 边界保持，lazy 首期排期由 E10 的真实生产构建证据决定。                                                                                                                                         |
| v2.8   | 2026-10-25 | 记录 Q6 生成 API/http 默认准确数据、可选完整 HttpResult；原始响应契约和解包投影双视图、端到端类型提示及运行时一致性列为 AC-16–AC-20/E11 硬验收。                                                                                                                                            |
| v2.9   | 2026-10-25 | 记录 Q7：默认单实例多 origin，正式 createGeneratedApi(instance) 复用生成 API；实例贯穿执行链、资源归属、销毁/重建及禁止默认回退为硬要求，E12 待执行。                                                                                                                                       |
| v2.10  | 2026-10-25 | 记录 Q8 方案 B：现代桌面浏览器兼容目标、SSR 宿主仅客户端接入及显式实例工厂的同页多应用；区分借用/专属实例所有权与版本边界，排除首期服务端 SSR 请求/特定框架完整适配，AC-26–AC-30/E13 待本地验证。                                                                                           |
| v2.11  | 2026-10-25 | 记录 Q9/C24 方案 C 与 A4 已补设计：最终路径预览格式化、LF/稳定头、宿主优先/AE 固定兜底、保守分类和逐文件 manifest；generate/preview 只读基线，输出同事务，AC-31–AC-36/E14 未验收，不进入 CI。                                                                                               |
| v2.12  | 2026-10-25 | 记录 Q10/C25：zy-api 仅作产品参考，不考虑迁移；撤销 A8/映射/迁移指南/codemod/旧调用兼容及验收，归档标题保留历史，旧迁移建议不再作为现行任务。                                                                                                                                               |
| v2.13  | 2026-10-25 | 记录 Q11/C26 为既有路径决策收敛，清理“同批定”及根目录候选误解；suggested/sourceId 可重建、不入 Git、不自动生效，生效配置和基线/正式生成产物各守原位置。                                                                                                                                     |
| v2.14  | 2026-10-26 | 记录 Q13/C27：默认原始响应、宿主运行期可选策略及局部覆盖，分类/解包独立且准确类型，原始错误体与脱敏日志分离；指向契约 §0.13、宿主示例及 AC-37–AC-44/E15，本地实现验收未执行，无 CI。                                                                                                        |
| v2.15  | 2026-10-26 | 记录 Q12/C28 首期不做周期检查，保留手动一次性 check 与自主 pull/apply；Q1–Q13 全部决策，关联契约/宿主入口和本地验证，A6/A11 与实现验收未完成，无 CI。                                                                                                                                       |
| v2.16  | 2026-10-26 | A11 四项历史问题已按现行契约归并，新增 §14.2 未明确细节的单一入口；记录 A 待补文档仅 A6、U14-1–U14-4 独立跟踪，清理过期注册表/分类规则引用，不更改已定决策或实现验收状态。                                                                                                                  |
| v2.17  | 2026-11-01 | 记录 U14-1/C29 已采纳，检测与运行时路由分离、前缀条件提示及来源/生成视图由唯一契约承载；登记 AC-45–AC-52/E16 待验，剩余 U14-2–U14-4，清理当前“全部 U 未定”描述，无 CI。                                                                                                                     |
| v2.18  | 2026-11-02 | 记录 U14-2/C30 用户确认：规则/生成影响、报告 v1/schema/样本及非敏感复现输入由管线单一维护；登记 AC-53–AC-60/E17，剩余 U14-3/U14-4，本地引擎/新 CLI/templ 未验收，无 CI。                                                                                                                    |
| v2.19  | 2026-11-02 | 记录 U14-3/C31：A6/声明、认证首期矩阵与双链、自动客户端 boot/manual/所有权集中公共契约 §15；登记 AC-61–AC-70/E18，A 待补为 0、U 仅余 U14-4，类型/文档检查不计新实现/templ 验收，无 CI。                                                                                                     |
| v2.20  | 2026-11-02 | U14-4/C32 自定义 JSON v1/schema/映射/子集/诊断及样本由独立契约维护；登记 AC-71–AC-80/E19，A/U 待补归零。文档/schema 检查不计新转换/生成/runtime/templ 验收，无 CI。                                                                                                                         |
| v2.21  | 2026-11-02 | 完整梳理重构文档：领域唯一语义来源/新旧入口/历史归档与阶段依赖统一；原 A/U14 成文、U15 新发现三项未决分开，不增 C/E/AC 或宣称新实现验收。                                                                                                                                                   |
| v2.22  | 2026-11-02 | 用户确认 U15-1/C33：N/G/D、alias/接受参数与只读生成、纯命名候选和双比较报告集中公共契约 §5/管线 §2.13，固定样本和 AC-81–AC-90/E20 待验证；仅余 U15-2/U15-3，未实现，无 CI。                                                                                                                 |
| v2.23  | 2026-11-03 | 记录 U15-2/C34：普通接入完整响应体/准确类型自动生成，unwrap 仅可选高级功能；语法/机器附件与编译分属唯一契约，AC-91–AC-100/E21 待验，仅 U15-3 未明确，无 CI，非实现验收。                                                                                                                    |
| v2.24  | 2026-11-03 | 记录 U15-3/C35：模板 init/pull 建议、统一选择/默认状态、读取/单源 JSON/退出和整批恢复均已定，唯一语义入口与 CL01–CL40/AC-101–AC-112/E22；当前 A/U 为 0，未实现，无 CI。                                                                                                                     |
| v2.25  | 2026-11-03 | 再次审计无新增必需产品决策，记录 architecture-proposal v3.0/完整旧稿归档、C1–C35 覆盖和 A–F；流公共面/安全重试按现行契约收敛，技术实验与产品决策分开，E/AC 未验，无 CI。                                                                                                                    |
| v2.26  | 2026-11-03 | 记录用户采纳 C36：生成物强校验与宿主调用影响分离，唯一规则见管线 §2.15，CLI 见公共契约 §15.9；TV01–TV10/AC-113–AC-118/E23 待验，另两项红队发现未确认，无 CI。                                                                                                                               |

- [Git文本与生成事务](../verification/rebuild-git-text-20261106.md)：项目内规则单独证明，真实工作树再核对；使用原生NUL协议解析宏/引号/优先级，不猜filter等歧义状态。属性原始hash/不存在位置随事务冻结，外部规则只点检，恢复沿已准备字节不依赖Git。受管路径/工具/Git匹配或文件打开策略变化时重跑真实checkout/CLI/恢复反例；macOS CRLF设置试验不外推Windows。
- [缺省ID与公开分组调用](../verification/rebuild-operation-ids-20261106.md)：用户确认内部ID按全路径派生、公开名继续分组/alias/N；真冲突报错。共享Path Item上下文保持原始引用与位置；隔离校验解决合法相邻字段，隔离Orval视图解决内联Response数字Pointer类型缺失。模型生成/校验器/派生算法变化时重跑真实生成类型和协议，不能用手写DTO或旧包替代。
- [集合与外部引用稳定性](../verification/rebuild-source-stability-20261106.md)：仅处理OpenAPI/schema实际位置的无序集合，例子/扩展/有序分支保留。外部目标按最终表示的相对逻辑位置和原始Pointer生成不透明标识，不按读取顺序编号或按内容改名；raw/canonical摘要分开。规范化器、引用/转换或身份算法变化时重跑真实CLI/Orval与位置反例；R3、完整规则及跨平台仍待验。
- [新实现工具链](../verification/rebuild-toolchain-20261105.md)：固定依赖与本机原生二进制实际运行，参数/模型来自 Orval；安装链和严格 hook 归属修复可复验。仅工具探针，完整生成、runtime/templ 与跨平台仍待验收。
- [新报告与生成物硬检查](../verification/rebuild-report-integrity-20261105.md)：实际 oasdiff 严格执行及脱敏报告、方向性规则、多 servers 元数据诊断；生成树自身检查与宿主调用问题分离。比较覆盖、命名锁、正式七命令及安装/平台仍待验收，不能以引擎空列表断言全部兼容。
- [新候选与 manifest 内部验证](../verification/rebuild-candidate-manifest-20261105.md)：快照摘要/附属文件、冻结配置过期、纯命名候选、静态实际导出、固定格式与文件所有权；无变化条目也受事务只读保护。宿主格式/最终协调、实际部分更新和 CLI/新包/平台保持待验。
- [实际生成批次与局部更新](../verification/rebuild-generation-plan-20261105.md)：真实 Orval 树经格式/类型/manifest/事务，仅替换所选 source 和必要共享文件；未选配置变化不能混入当前生成事实，基线只读。仍是内部固定格式层，七命令/宿主格式及后续安装/templ 未完成。
- [宿主格式与实际事务](../verification/rebuild-host-format-20261106.md)：Oxfmt/Prettier 静态配置、最近/最终路径解析、跳过探针、LF/BOM、环境冻结、有效注释和逐文件 profile；已接 prepareGeneration，动态配置/插件及完整 CLI/Git LF/安装/平台仍保留边界。

- [正式七命令与真实采用](../verification/rebuild-command-adoption-20261106.md)：仅 check/pull 读当前源；check 轻量，pull 建建议且不猜匿名；G→拟提交与 N→拟采用独立报告。真实 Orval 两源 SIGKILL 验证整批旧/新恢复，未知手改保留证据；已提交后不再以宿主新编辑伪报前置失败。入口/事务/命名/生成器变化时重验 cli-v3、cli-boundaries-v3、adoption-recovery-v3；完整方向规则、宿主影响和新包/平台/templ 仍另验。

- [响应与认证边界修复](../verification/rebuild-response-auth-20261106.md)：按Q13保留核心403/HTTP/解析错误，401仅由有效策略细化；策略异常/非法异步结果不能制造过期认证或迟到成功。非法异步工作仍记实际生命周期，Bearer provider不伪造Basic/API key，scopes证明不做子串匹配。响应/认证/工作配额变化时重验runtime-v3-classification/http；完整策略映射、恢复、流和真实宿主仍待验。

- [宿主调用影响检查](../verification/rebuild-host-impact-20261106.md)：真实拟提交字节与当前G分别覆盖同一源码/依赖缓存；TS诊断文本仅内存比较，报告保留相对位置/TS编号。输入变动、关闭检查、Vue/插件/references或worker未完成明确partial/不可用；不把宿主源码作为采用恢复的只读前置条件。检查器/TypeScript/配置解析/生成绑定改变时重验host-impact-v3/host-worker-v3及完整回归；新包/平台/templ与Vue适配仍待验。

- [重定向边界（R3-3/C39）](../development/request-api-ae-redirect-policy-contract.md)：浏览器统一阻断，Node 文档默认拒绝/显式同源逐跳，凭据/引用/错误/服务端边界由领域契约维护。配置/错误类型只在其所属契约维护；[22/17 原始探针及复现](../verification/redirect-policy-20261105.md)是协议/临时策略证据，新 AE/新包/templ 和最低浏览器 E26 未验收，公开范围/依赖/协议变化时须重验。

- [资源收敛有限模型与原生 SSE 反例](../verification/resource-convergence-20261104.md)：持久化 Node22 的源码/命令/结果和范围，覆盖计量、分层终止及共享任务记账，恶化规则可产生反例；不证明新 runtime/浏览器/templ 已验收或绝对无缺陷。

- [有界运行期资源（R3-2/C37）](../development/request-api-ae-resource-limits-contract.md)：HTTP 留存/排队、SSE 背压与 WS 缓冲/发送拒绝、资源机器码和消费者/实例归属的唯一算法。C38 已进一步精确留存、终止与共享任务/失败记录，首期每句柄独立连接；用户已采纳语义，P0 参数未压测；新 runtime、服务端协议与 templ 需 E24/E25 留证，不把声明编译当作实现验收。

- [生成物校验与宿主影响分离（C36）](../development/request-api-ae-spec-pipeline.md)：§2.15 为算法唯一来源；生成物自身合法性强制阻断，宿主调用影响由使用者决定是否先修复。CLI/报告成功不代表宿主可构建；原 Q/U 和 C36–C39 已成文，当前已登记待决策为 0；实现/验收继续待执行。适用于新架构，验收 E23 尚未执行。

- [宿主应用接入与使用指南](../development/host-usage-guide.md)：面向首次使用者，比较 OpenAPI 生成、直接 HTTP、独立实例、已有生成器及 SSE/WS，并说明认证、错误与生命周期。

- [request-api-ae 目标架构方案（确认稿）](../development/request-api-ae-target-architecture-proposal.md)：汇总宿主减负目标、根目录声明配置及 AE 自动生成与实例绑定、多 origin/认证、SSE/WS、错误、批量和无元数据路径；目标能力不等同于已实现。

- [受控认证刷新契约（公共 API §0.8）](../development/request-api-ae-api-surface-contract.md)：Q3/C18 已确定；宿主提供刷新及受会话保护的凭据发布，AE 协调并发及安全重放。适用于新架构实现；当前运行时不可据此宣称已支持，验证记录须覆盖 E8。

- [操作上下文与服务端幂等契约（公共 API §0.9）](../development/request-api-ae-api-surface-contract.md)：Q4/C19 已确定；宿主决定业务操作边界，AE 可选 helper 保持 key，后端落实可信作用域、原子防重、内容冲突、结果保存/恢复与有限保留期。协议或后端实现变化时复核；AE/RuoYi 支持均待 E9 本地验证。

- [生成 API 加载契约（公共 API §7.2）](../development/request-api-ae-api-surface-contract.md)：Q5/C20 已确定；首期静态总入口 + source 独立导出，预留无 Proxy 的显式 lazy，保证依赖方向、类型/元数据和运行时语义。loader 是否首期实现待 E10；生成器/构建工具或入口依赖变化时须重验，不能复用 100 KB 估算或旧构建结论。

- [准确响应类型与完整 HTTP 结果（公共 API §0.10）](../development/request-api-ae-api-surface-contract.md)：Q6/C21 已定并修订 C11；默认 TData，可选 body/data/status/headers/url。原始响应/投影模型与重载须由规范自动推到实际调用，unwrap 可选且不丢 body，JSDoc/$meta 不替代类型。规范/投影/Orval 或包装入口变化时复核 E11；当前实现未验收。

- [实例工厂与资源生命周期（公共 API §0.11）](../development/request-api-ae-api-surface-contract.md)：Q7/C22 已定；高级正式工厂不读/切换默认实例，资源按 runtime 归属，销毁后旧绑定永久失效，不回退、不清空共享认证。Q5/Q6 能力保留，平台范围按 Q8/§0.12 限定；实例执行上下文/资源池/加载缓存变化时重验 AC-21–AC-25/E12，当前未实现验收。

- [平台范围与同页多应用（公共 API §0.12）](../development/request-api-ae-api-surface-contract.md)：Q8/C23 方案 B 已定；桌面 Chrome/Edge 119+、Firefox 124+、Safari 17.4+ 为待验收目标，SSR 只在客户端初始化，多应用显式绑定并区分借用/专属实例所有权；服务端 SSR 请求及特定框架完整适配暂不支持。平台细则集中于契约，提案仅保留边界、指南提供装配步骤，避免多处维护完整规则；以 2026-10-25 官方兼容数据为依据，产物/依赖、boot、生命周期或支持范围变化时重验 AC-26–AC-30/E13，当前未验证，不进入 CI。

- [生成格式与产物清单（公共 API §7.3/§7.4）](../development/request-api-ae-api-surface-contract.md)：Q9/C24 方案 C 已定，A4 已补设计；宿主格式优先，AE 固定 Oxfmt 兜底，按最终路径在 preview 打印，稳定头与来源分离，manifest 记录实际 profile/文件字节 hash，generate 不改恢复后的 baseline。配置字段在配置参考 §3.11，事务在 spec 管线，避免复制完整规则；2026-10-25 Oxfmt 0.49.0 探针仅验证路径 override 与打印幂等，官方 Oxfmt/Prettier/Orval/Git 依据见契约。格式器/插件/模板/manifest/提交路径变化时重验 AC-31–AC-36/E14；新管线和跨系统字节一致性尚未验证，无 CI。

- [原始响应与宿主可选策略（公共 API §0.13）](../development/request-api-ae-api-surface-contract.md)：Q13/C27 已定；无策略不猜 code，实例统一注入后 source/operation/单次可替换或关闭，分类不改类型且不覆盖核心失败；unwrap 独立，原始错误响应可供宿主消费，日志仍脱敏。运行期策略不进入生成 JSON/指纹，精确类型已由 A6/契约 §15 汇总；策略/evaluator/适配器/投影/认证恢复变化时重验 AC-37–AC-44/E15，并联合 E8/E11/E12。以 2026-10-26 用户确认和契约为依据，当前仅设计完成，不计为实现验收，不进入 CI。

- [一次性规范检查（公共 API §0.2）](../development/request-api-ae-api-surface-contract.md)：Q12/C28 已按 2026-10-26 用户确认定案，首期仅手动 check 后退出，不提供 --watch/后台轮询/周期提示，不自动采用。Q1–Q13 已全部决策；A11 文档已归并，A6 已成文，提案 §14.4 的 U15 三项均已定；新实现/本地验收仍待完成。命令范围改变时重审本地检查/错误参数/退出及不改基线要求，不把范围收敛当作功能已验收，不进入 CI。

- [四项历史问题的已定结论与未明确细节（目标方案 §14）](../development/request-api-ae-target-architecture-proposal.md)：2026-10-26 按用户要求完成 A11 文档回填，四项逐一链接现行契约；其中多 servers 的 U14-1 已于 2026-11-01 定案并转入 C29/E16；U14-2 也已于 2026-11-02 定案为 C30/E17；U14-3/A6 也已于 2026-11-02 定案为 C31/E18；U14-4 现也于 2026-11-02 定案为 C32/E19，不直接继承旧评审建议。规则与验收入口变化时复核；原 A/U14 文档完成，U15 三项均已定，当前 A/U 为 0；最新追加为 C35/AC-101–AC-112/E22，不代表新实现或 templ 联调通过，无 CI。

- [多 servers 诊断与条件提示（公共 API §0.4.2）](../development/request-api-ae-api-surface-contract.md)：2026-11-01 用户采纳 U14-1，登记 C29。检测只汇总声明/候选/来源及不确定性，运行时只按 source→origin→宿主 baseURL；不自动拆分、探测或按前缀改路由。生成/比较/来源视图在 spec 管线 §1.9，宿主示例在指南；规范版本、解析来源、Orval 适配或输出/部署映射变化时重验 AC-45–AC-52/E16。目标已定，新实现及 templ 联调未验收，不引入 CI。

- [方向性变化规则与报告 v1（spec 管线 §2.7–§2.11）](../development/request-api-ae-spec-pipeline.md)：2026-11-02 用户采纳 U14-2，登记 C30。API 契约按 request/response/security 判断，生成客户端影响独立，未知 REVIEW/partial；报告 schema 与正反例在同目录，规则/工具版本与 reportVersion 分开，采用时 AE 自动保留非敏感生成输入。引擎优先验证 oasdiff，具体版本/离线跨平台分发待 E17；规则、规范化器、生成配置/工具或 JSON 结构改变时复核 AC-53–AC-60，联合 E11/E14/E16。schema 检查不替代新算法/CLI/templ 验收，用户自主采用、Q9/R9/只读基线保持，无 CI。

- [A6 公共符号/认证与 boot（公共契约 §15）](../development/request-api-ae-api-surface-contract.md)：2026-11-02 用户确认 U14-3/C31；八份可编译声明与正反类型样本为设计资料，普通 Quasar 运行期模块＋自动客户端 boot，高级 manual/显式实例工厂。认证要求和材料来源分开，Cookie/Basic/scopes/自定义 adapter 范围明确，errorCode 与业务 code 分开；初始化取消、HMR/订阅/实例所有权及安装文件保护须在真实 tarball 验证。来源为现行 Q 契约、上一轮官方/锁定 Quasar 源码核对；导出/类型、provider/scheme、Quasar 装配/版本或生命周期变化时重验 AC-61–AC-70/E18，联合 E8–E17。原 A/U14 文档完成，U15 三项均已定，当前 A/U 为 0，新实现未验收，无 CI。

- [自定义定义 v1 契约与机器附件](../development/request-api-ae-custom-definition-contract.md)：2026-11-02 用户确认 U14-4/C32，JSON v1 只作为 OAS3.1 输入适配，复用 Orval/Q6/Q7/认证/采用主线；schema/语义检查分开，严格诊断不丢字段，原文位置/版本随 adopted 记录，跨 source 重叠 REVIEW、不隐式覆盖。字段入口由配置 §3.3、集成由管线 §1.10、宿主步骤由指南维护；模型/版本/转换或媒体/参数语义变化时重验 AC-71–AC-80/E19，联合 E11/E12/E14/E16–E18。本文不构成实现或已发布 schema 证明，原 A/U14 文档完成，U15 三项均已定，当前 A/U 为 0、E1–E22 待本地验证，无 CI。

- [命名变更与只读生成（公共契约 §5）](../development/request-api-ae-api-surface-contract.md)：2026-11-02 用户确认 U15-1/C33；N 为采用锁、G 为当前配置有效导出、D 为建议，只有 apply 锁定，generate/preview 不写 baseline。显式 alias 无重复确认，apply 两接受参数只选择非 alias 推导变化；纯命名候选/声明快照与报告双视角由管线 §2.13 维护，manifest 记实际 G、不作命名兜底。命名/声明投影/生成与事务或 CLI 变化时重验固定 NM01–NM24、AC-81–AC-90/E20，联合 E6/E11/E12/E14/E17–E19；当前仅设计资料，U15 已定、当前 A/U 为 0，不计新 CLI/生成器/templ 已验收，无 CI。

- [macOS 接续初验（2026-10-20）](../verification/macos-20261020.md)：记录 `dev` 分支本机检查、候选 SHA 和固定 Node/原 tarball 待补项；取得原包或工具链变化后更新。

- [提交署名与旧、新 SHA 映射](../verification/author-attribution-20261020.md)：用户指定身份、初始化提交标识变化、原内容保留与 Mac 本地设置；旧证据按映射定位。

- [Mac 接续实施与验收](../tasks/mac-handoff.md)：提交/上传、旧候选与新候选边界、Mac 本地命令、质量 CI/发行及 V2 台账；接口/工具链/候选供给变化时更新。

- [V1 / V2 范围与实施状态](../archive/v1-v2-scope-and-status.md)：2026-10-20 汇总请求工程实现、分发实证与发行缺口；已补充 AE 自有 OpenAPI CLI、认证 provider 与 templ/RuoYi 联调，区分尚未覆盖的生成边界和 V2 业务侧职责。

- [候选建议位置（公共 API §9.3）](../development/request-api-ae-api-surface-contract.md)：Q11/C26 沿用已有 .nds-api/suggested/sourceId，别名保留 nds-api.aliases.suggested.json；不入 Git、不自动生效，目录已由仓库 .gitignore 覆盖。它与未采用规范 candidates、已采用 baseline 和 src/api 产物分工不同；本轮修正文档残留，不新增实现/验收。

- [zy-api / zy-auth 架构调研与迁移论证](../archive/zy-api-migration-architecture-review.md)：历史归档标题保留，用于理解当时的功能与调用体验研究；按 Q10/C25 当前仅作产品参考，其中旧迁移边界/验收建议不再作为现行任务，范围以公共 API 契约 §1.1 为准。

- [app-vite 上游修复核验](../verification/app-vite-upstream-20261018.md)：截至本次官方最新 3.10.3 尚未修复扩展 Windows 路径，发布源码与受控复现已核对；新版本发布后重验，不能据此撤补丁。

- [Quasar 路径补丁与宿主接入](../../patches/README.md)：本仓库的安装机制、分发验证如何带入补丁、公开包与宿主配置边界；版本或分发流程改变后重验。

- [工程目录与协议扩展边界](../development/directory-guide.md)：发布包、调试宿主与工具的分工；目录或发布入口变化时复查。

- [架构图解与源码阅读](architecture-reading.md)：区分 CLI/浏览器入口与显式初始化，跟踪插件接入及 HTTP 调用；配套图位于并列宿主仓库。

- [AE 双入口分发](ae-distribution.md)
- [请求运行时契约](request-runtime.md)

- [分发与协议实测经验](distribution-verification.md)

- [历史清理与来源辨别](../verification/history-cleanup.md)：保留提交脉络、核对新旧标识、阻止未清理历史回流；备份不能公开。

- [默认完整响应与可选投影（公共契约 §0.10.7）](../development/request-api-ae-api-surface-contract.md)：2026-11-03 用户确认 U15-2/C34。规范→整个响应体类型和字段提示自动生成，不要求额外配置；HTTP status 与 body.code 分开，业务策略默认关闭。高级语法/schema/正反例唯一在[配置 §3.9](../development/request-api-ae-config-schema-v1.md)，生成期匹配/投影类型及计划/错误报告唯一在[管线 §1.3.1](../development/request-api-ae-spec-pipeline.md)。来源为本轮用户边界、Q6/Q13、RFC6901/OAS3.0/JSON Schema 组合官方规范；默认/投影配置、方言/ref/生成器/模板或解析执行方式变化时重验 AC-91–AC-100/E21，联合 E11/E12/E14/E15/E17–E20。机器附件结构合法不表示产品语义、生成、运行时或 templ 已验收；不新增 CI/自动采用，generate 不改基线。

- [CLI 读取与 source 选择（公共契约 §15.9）](../development/request-api-ae-api-surface-contract.md)：2026-11-03 用户确认 U15-3/C35。init 只建模板，pull 生产真实建议，统一 --source/默认集合/状态、读取隔离/单源 JSON 和 0/1/2；批次准备/共享实际 G/日志与恢复唯一在[管线 §2.14](../development/request-api-ae-spec-pipeline.md)，建议摘要与首次候选有效性在[配置 §10](../development/request-api-ae-config-schema-v1.md)。来源是本轮用户确认及既定 Q1/Q9/Q11/Q12/C33/C34；参数/状态、来源读取、模板/输入摘要、部分生成、事务或报告改变时重验 CL01–CL40/AC-101–AC-112/E22，联合 E6/E14/E17–E21。当前 A/U 为 0，工具版本/预算/lazy 等仍待实验，不以 JSON/文档检查计新 CLI/生成/恢复/templ 已通过；无 CI/隐式采用。

- [全新实施架构 v3.0](../development/request-api-ae-target-architecture-proposal.md)：2026-11-03 按用户要求再次核对 Q1–Q13/C1–C35、域契约/声明/样本，未发现必须追加的产品取舍；§14.3 单列实现实验，§14.5 覆盖全部 C，§13 A–F 指导后续全新分支及 templ 验收。旧主稿的流接口/重试/SSE 游标残留按 C31/Q3/Q4 与官方 SSE/Fetch 标准校正；[v2.28 完整历史快照](../archive/request-api-ae-target-architecture-proposal-v2.28.md)只作追溯。来源为已确认决定、现行 A6 与本轮官方规范核验；公开行为/范围、生成/版本/平台或服务端协议改变时重新审计，技术探针失败不能悄悄降级。当前 A/U 为 0、E1–E22/AC-1–AC-112 未因文档重写通过，不冒充新实现/包发布/templ 联调完成。

- [新 source 阶段验证](../verification/rebuild-source-20261105.md)与[真实生成闭环](../verification/rebuild-generator-20261105.md)：固定 schemasafe/Swagger2/Scalar/Orval 版本的实际经验；示例数据不解析为引用，外部 Swagger 模型先冻结再转换，Orval 递归 schema 需在隔离视图保留命名组件关系。转换器/遍历器/生成版本或模板变化时重验 source-v3 和 generator-v3；内部 source link、Node Fetch/shim 不等于正式 tarball/浏览器/templ 验收。

- [CLI 计划、锁与恢复底座](../verification/rebuild-cli-foundation-20261105.md)：Node22 本机真实进程验证；锁等待到期不撤销存活持有者，初始记录需完整独占发布，恢复依实际字节而非阶段标记判断。锁/文件/事务算法、文件系统或 Node 版本改变时重验 project-lock-v3/transaction-v3，完整 CLI、生成完整性、Windows 及 tarball 仍另验。

多媒体响应的复用结论见[实际类型与协议验证](../verification/rebuild-response-media-20261106.md)：原始schema模型保留，不代表XML已解析成对象；同状态的多解码返回联合，状态/媒体匹配与错误守卫分别验证。HEAD/204/205无体优先，不能沿schema虚构返回DTO。参数化媒体声明仍明确失败，完整请求编码/投影及平台待验。

请求编码的复用结论见[实际类型/消息验证](../verification/rebuild-request-input-20261106.md)：同一计划连接Orval输入模型和运行编码，canonical保留原始声明；不要用URLSearchParams二次打印已编码query，也不要把Blob按schema.string检查。FormData边界交给Fetch，分部头等不能表达的协议明确失败。

- 方向性分析：原始规范/使用上下文/物理引用位置分开。请求看旧输入是否仍被允许，响应看新输出是否超出旧假设；复杂约束不展开覆盖后猜等级。已知集合去噪须计入覆盖，未知扩展不可整树删除。schema完整性校验之外还须校验报告计数/状态/profile；原文位置只用已录映射。真实生成类型与协议是独立证据，不能由报告“complete”替代，见[本轮记录](../verification/rebuild-direction-report-20261106.md)。

- 客户端类型比较直接读取实际正式字节，不从旧规范按新配置重建。别名相同不证明模型相同，双向可赋值不证明旧字段读写/字面量都成立；用真实模型构建成对消费者，仅before接受/after拒绝时提示破坏。路径分类用统一规范键、展示保留大小写；类型合成属性用checker实际实例化类型，不强求物理声明。生成模型可能内联在单文件，位置从声明读取。当前依赖和历史SDK重放不是一回事，见[真实记录](../verification/rebuild-client-types-20261107.md)。

- E17经验见[本地证据](../verification/rebuild-e17-local-20261107.md)：相同schema注解会因方言改变解释；历史未知用null，不从当前配置伪造。故障仅注入临时SDK副本，禁网先用独立反例确认生效。合法旧基线与候选/半缺/坏摘要分开，源码和已有依赖验证不等同新包离线安装。

- [认证接入经验](../verification/rebuild-auth-20261107.md)：认证要求与材料来源逐层独立解析，不能复用一个auth对象短路两条链。适配器输出先验证形状/禁止头/冲突再合并，失败分支不污染其他OR分支；scope和手工材料不可混为会话证明。实际Promise未结算时继续占控制任务额度。scheme身份沿冻结原始引用定位，不能从Orval变换后的私有视图猜根文档。

- [HTTP恢复经验](../verification/rebuild-recovery-20261107.md)：不能只缓存refresh Promise后立即删除；保留每上下文固定大小的失败版本决定，先检查当前版本失败/运行态，再处理旧401。取消等待不代表实际回调已结束；逻辑失效先撤销发布权限，工作真实结算后归还。每调用只重放一次，出队前再次核会话/版本；宿主发布仍须同步比较epoch/version，AE不能替任意外部store原子提交。响应体属于当前请求，不在共享恢复记录中借用。

- 恢复的会话检查应在最终Fetch前同步执行，并在成功结果交付前复核；进入Ky前的检查无法覆盖其异步准备。超长合法期限用单调截止时间和有限计时器分段，避免平台溢出改成即时超时。来源是[三个真实失败反例](../verification/rebuild-recovery-20261107-before.txt)，最终专项和回归见同轮恢复记录。

- 非法同步钩子返回Promise时，除了保留实际工作占额，还须阻断相同失败源的重复调用；否则连续结束的调用能在同一共享许可下无限追加子工作。验证见[context反例](../verification/rebuild-recovery-20261107-context-before.txt)及最终恢复记录。

长时对照的复用边界：判定固定在预登记的600/720秒重叠窗；JS/backing达标与Network原生记录增长分别报告，不能用控制台清理或活动连接为零推断浏览器整体稳定。缺环境不等于统计未达标；沙箱监听EPERM没有形成压力样本，须独立保留并重新完整运行。原始CSV和判定函数摘要共同留证。
