# 当前实施状态

## Phase 1 · `E1`/`E5` 实测、52 AC 缺口审计与 `E9` 双进程幂等闭环（2026-12-07，台账v1.169）

按 [3.0.0-rc.1 闭环执行计划](./rc1-closure-plan.md) 完成 **Phase 1**：在 `../RuoYi-Vue-Plus` 隔离克隆（JDK 21 / Springdoc 3.1.1）与冻结 `3.0.0-alpha.13` 全量 CLI 上完成 **`E1`**（新增 `add()` 令 `add_17`/`add_18` 平移至 `add_18`/`add_19`，命名锁保持公开导出名 `add_17`/`add_18` 且冲突触发 `GENERATION_NAME_CONFLICT`）与 **`E5`**（`ResponseEntity<Resource>` + `produces` 输出 `format: binary` 并零配置生成 `HttpResult<Blob, Blob, 200>`，[证据](../verification/dev02-alpha13-e1-e5-ruoyi-20261207.md)）；完成 52 条待开发 AC 与 8 项薄弱实验只读审计（47 条可追溯补链转 `开发中`，`AC-52`/`80`/`90`/`112`/`154` 保持 `待开发`，0 源码阻塞缺口，[审计报告](../verification/rc1-phase1-gap-audit-20261207.md)）；按 **D3 = A** 新增本地双工作进程持久化幂等夹具并通过 `pnpm test:helpers`（35/35）与 `pnpm test:rebuild`（670/670，[E9 证据](../verification/dev13-e9-durable-idempotency-20261207.md)）。当前 `26/26` 实验均转 `开发中`，下一步进入 **Phase 2（Windows 原生快筛排雷与 `3.0.0-rc.1` 冻结）**。

## DEV-16 · Phase 0（D1）Safari 止损与独立源 RL30 复验通过（2026-12-07，台账v1.168）

按已批准 [3.0.0-rc.1 闭环执行计划](./rc1-closure-plan.md) 中的 **D1** 完成 Phase 0：停止 `sudo /usr/bin/log config` 与 `diagnosticd` OS 内核日志追查，保留 `MEM-0189`（9 次）/ `MEM-0215`（3 次）及 [2026-12-04 原始失败矩阵](../verification/dev16-alpha13-rl-matrix-20261204.md) 原字节并将二者转 `mitigated`（交由 Phase 4 Waiver ADR 正式签收）；在冻结 `3.0.0-alpha.13`（SHA256 `5f6f94854fcb96e8b900cba8f90a78fdca3f5b420dc5e28b1b90155ee1e94cea`）上使用 `--webdriver-shared --fresh-origin` 完成 Safari 27.2 `RL30` 双 UI 联调通过（`naive`/`antd` 各 `36` HTTP / `25` WS、32 MiB/64B/16B 卸载后全零、共享 WebDriver 会话真实 `DELETE` 结束），macOS 本机 `RL01–RL44` 达 `44/44`。[Phase 0 证据](../verification/dev16-alpha13-safari-rl30-d1-20261207.md)。下一步进入 Phase 1（`E1`/`E5`、52 AC 与薄弱实验审计、`E9` 双进程持久化夹具），Windows 留待 Phase 2 排雷，DEV-16/17/18 继续 `开发中`。

## RC-1 加速验收与闭环执行计划已批准（2026-12-07，待主对话执行）

用户已审阅并批准 `3.0.0-rc.1` 闭环交付计划（[rc1-closure-plan.md](./rc1-closure-plan.md)）：确认 D1（止损 `MEM-0189`/`MEM-0215` 的 `sudo log`/`diagnosticd` 追查，原失败保留不删；Safari `RL30` 正式采用 WebDriver 或每 UI 独立 origin）、D2（不可测环境与外部/延期边界在 Phase 4 以 Release Waiver ADR 显式签收）、D3=A（补本地双进程+持久化文件模拟夹具闭环 `E9`）与 D4（Gate 2 后冻结唯一 `3.0.0-rc.1`）。本轮仅固化文档，0 新增运行验收；Phase 0–4 待主对话执行，既有 `RL30` 未达标、台账 `v1.167` 与未验边界保持不变。

## DEV-16 · 管理员只读查询待返回（2026-12-07，台账v1.167）

已推送AE e92385b与templ cb7e147a，两仓远端跟踪SHA一致。本轮ps未发现旧486/492，也未找到当前Safari/Networking；转交全局/WebKit/Network只读查询，管理员输出待返回。不能将当前或新进程配置回填给历史492，RL30未达标，Windows最后。 [终端命令与边界](../verification/dev16-alpha13-admin-log-query-20261207.md) 本轮0新SDK/日志流，不把进程缺失计作SDK失败。

## DEV-16 · 日志延时与单PID交付（2026-12-07，台账v1.166）

同alpha.13补100秒暖场/交付对照及35秒单PID控制，15普通响应均在归档绑定Page/Frame/Task、PID492实时仍0。精确确认宽读取器丢2387/879688条；准入获允且去掉宽订阅仍未恢复，底层原因未确认。纠正辅助进程标签，19自然404身份仍未验，RL30未达标，Windows最后。 [完整记录](../verification/dev16-alpha13-safari-log-delivery-20261207.md) 本轮无新增SDK流量，不重复计上一步稳定控制。

## DEV-16 · 日志流分层校准与旧404复核（2026-12-07，台账v1.165）

846142e/68808c56已推送；同alpha.13日志对照排除格式/PTY/结束方式与选择器单点解释：主进程实时可见，Networking实时0、12个控制归档可绑定Page/Frame/Task。19条旧自然404延后复查仍未建立直接关联，不回填历史。稳定双UI72HTTP/50WS归零，RL30仍未达标，Windows最后。 [完整记录](../verification/dev16-alpha13-safari-logstream-20261207.md) 实时底层原因与自然目标身份仍未验，DEV-16/17/18开发中。

## DEV-16 · 标记自然404与原生缺口（2026-12-06，台账v1.164）

a759b73/2332b71f已推送；同alpha.13主样本22UI为17过5败（612HTTP/425WS），捕获19条标记自然404，7条精确归属失败JS/CSS文档；原生直接关联仍缺失。另2UI重叠样本及4个端口冲突子项保留排除；加入夹具互斥，RL30未达标，Windows最后。 [完整记录](../verification/dev16-alpha13-safari-natural404-20261206.md) 普通归档控制成功不替代自然目标；实时流未过阳性，DEV-16/17/18开发中。

## DEV-16 · 直接响应关联与回溯边界（2026-12-06，台账v1.163）

aee861e/a09769d0已推送；同alpha.13十UI全过（360HTTP/250WS），本轮未复现自然404。六个受控响应以唯一MIME直接绑定原生Page/Frame/Task；历史响应缺标记，不能回填上层对象，旧JS/CSS失败链保留。RL30仍未达标，Windows最后。 [完整记录](../verification/dev16-alpha13-safari-response-bridge-20261206.md) 真实自然404的MIME关联未获阳性；不再用相同历史资料重复推断Page，DEV-16/17/18开发中。

## DEV-16 · 父页上下文与CSS覆盖（2026-12-06，台账v1.162）

6afa3f7/fc696e2f已推送；同alpha.13十UI九过一败（324HTTP/225WS）。修正旧CSS未覆盖边界，新JS/CSS404精确归属后续失败Ant根iframe；历史Task2514及6750/6751获父页URL上下文佐证，上层Page/Frame仍未验，RL30未达标，Windows最后。 [完整记录](../verification/dev16-alpha13-safari-ownership-20261206.md) 不追补旧CSS或历史原生Page，DEV-16/17/18开发中。

## DEV-16 · 时间间隔与传输候选（2026-12-06，台账v1.161）

d055d6c/73e96855已推送；同alpha.13间隔0/15/40秒双UI六次全过（216HTTP/150WS），40秒组另有两个未归属静态404。最小对照两次立即复用404、15秒两次及40秒一次重新200；历史Task2514/C3658获URL散列正反校准佐证，上层对象仍未验，RL30未达标，Windows最后。 [完整记录](../verification/dev16-alpha13-safari-expiry-20261206.md) DEV-16/17/18继续开发中，不追补历史上层对象。

## DEV-16 · 原生推测加载校准（2026-12-06，台账v1.160）

5fd10b5/4bc997a9已推送；同alpha.13本轮17UI全过（612HTTP/425WS），原404未复现。无SDK最小对照三次复现跨阶段404复用，原生采样及慢缓存日志指向推测加载；历史检查器404仍未归属，RL30保持未达标，Windows最后。 [完整记录](../verification/dev16-alpha13-safari-initiator-20261206.md) 最小页面机制已校准，不追补历史请求对象或宣布SDK修复；DEV-16/17/18开发中。

## DEV-16 · 失败文档归属与稳定重复（2026-12-06，台账v1.159）

8fd5976/9205ed76已推送；同alpha.13三次失败响应精确关联到后续Naive根iframe，另1个检查器404未匹配。稳定托管未注入HTML的双顺序12UI全过；整轮26UI为23过3败（828HTTP/575WS）。原失败保留、RL30仍未达标，Windows最后。 [完整记录](../verification/dev16-alpha13-safari-document-20261206.md) 已确认失败结果的使用文档；浏览器首次发网代理/内部缓存机制尚未验证，DEV-16/17/18继续开发中。

## DEV-16 · 请求链与稳定托管（2026-12-06，台账v1.158）

b2437a4/542b8a00已推送；同alpha.13完成20UI反向对照（15过5败、540HTTP/375WS），稳定64个assets的6UI全过，切回原树再失败。已知旧文档/预加载404链校准完成，真实反例具体页面归属仍未验；RL30保持未达标，Windows最后。 [完整记录](../verification/dev16-alpha13-safari-stage-20261206.md) 本机稳定模式已验证，原模式仍保留；DEV-16/17/18开发中，下一步完善正式重复验证路径与真实发起页面归属。

## DEV-16 · 模块图与最小复现（2026-12-06，台账v1.157）

同alpha.13普通进程10UI为8过2败（288HTTP/200WS）；模块图无静态环，捕获Ant托管期Naive入口404，七依赖可导入。五组无SDK最小复现显示入口/依赖404恢复边界不同，根因未闭合；RL30未达标，Windows最后。13d7f4b/9cec55dc已在连接恢复后补推送。 [完整记录](../verification/dev16-alpha13-safari-graph-20261206.md) DEV-16/17/18保持开发中；下一步追踪跨阶段404请求的发起链及稳定资源托管对照，不改候选或放宽门槛。

## DEV-16 · 自动化启动与模块诊断（2026-12-05，台账v1.156）

6102ace/babe37bc已推送；同alpha.13确认普通Safari因非自动化启动模式拒绝会话。经授权退出后由驱动启动，共享/每UI新建/保留旧标签反序12UI全过（432HTTP/300WS、6会话各DELETE一次）。退出前固定origin7次Naive模块导入失败保留，原生控制9过7败（324HTTP/225WS）；RL30仍未达标，Windows最后。 [完整记录](../verification/dev16-alpha13-safari-modules-20261205.md) 本机三种WebDriver模式已验证；普通进程模块失败和完整平台仍未闭合，DEV-16/17/18保持开发中。

## DEV-16 · Terminal会话对照（2026-12-05，台账v1.155）

同alpha.13实际连接用户Terminal驱动：8次创建均HTTP500，45秒观测窗口确认驱动自身约30秒创建超时，真实会话行为未验证。原生控制固定origin为1通过/1失败，独立origin两UI通过，合计108HTTP/75WS；失败首次有Naive正确入口DOM和静态200证据。RL30仍未达标，Windows最后。 [实际记录](../verification/dev16-alpha13-safari-terminal-20261205.md) 不再等待Terminal启动；下一步需解决Safari原生自动化会话创建失败及固定origin模块未就绪，二者不混为同一根因；SDK真实会话与Windows仍未验。

## DEV-16 · Safari驱动阶段诊断（2026-12-05，台账v1.154）

f4c5945/ef7fc12c已推送；同alpha.13原生打开双UI两轮4次通过（144HTTP/100WS）。共享/新建驱动仍在POST /session超时；已定位AppIsReady之后的阻塞阶段，GUI bootstrap仅线索，严格会话对照未验证。旧反例及RL30未达标保留，Windows最后。 [详细记录](../verification/dev16-alpha13-safari-driver-20261205.md) 下一步等用户Terminal专用驱动启动后，串行实测同一会话复用及每UI新建；未取得ID前不计通过。

## DEV-16 · 固定origin原生会话（2026-12-05，台账v1.153）

5f40b99/18463d1b已推送；同alpha.13固定origin重复41次UI，40通过/1失败（反转后Naive入口未挂载），1440HTTP/1000WS；WebDriver开关/认证已确认，重启前后POST会话均超时，严格会话对照未验证。旧失败保留，RL30仍未达标，Windows最后。 [固定origin与原生会话记录](../verification/dev16-alpha13-safari-sessions-20261205.md) 用户已完成认证，但驱动创建会话仍超时；严格会话复用/新建比较尚未执行；已捕获Naive反例，不能再将问题仅归于Ant。

## DEV-16 · Safari启动隔离（2026-12-04，台账v1.152）

e6181d7/01c0e1f9已推送；同alpha.13的Safari隔离11组/21次UI均通过（756HTTP/525WS），12次独立origin；修正夹具缺资源仍200的问题。原Safari根因未确认、反例保留，RL30整项仍未达标，Windows未验。 [Safari隔离与复验](../verification/dev16-alpha13-safari-isolation-20261204.md) 14项执行器回归通过；固定origin原反例根因未闭合，下一步按原生会话/重复次数对照继续定位，不能把夹具404修正写成SDK修复。

## DEV-16 · alpha.13 资源矩阵（2026-12-04，台账v1.151）

071d4be/8aba5b04已推送；同alpha.13的RL01–RL44为43达标/1未达标/0未验证，24组1234HTTP/101WS、55项安装包Node通过；RL30本机4版双UI通过，Safari Ant原模式启动失败仍open，诊断轮不覆盖；完整平台及Windows未验。 [逐项矩阵](../verification/dev16-alpha13-rl-matrix-20261204.md) 默认32MiB、30秒停滞（30003.1ms）、89个阳性对象ID释放后0已核对。RL30完整平台仍未验证；Safari原iframe/Firefox headers-only/lazy失败保留。下一步优先Safari Ant启动隔离对照，再补alpha.13长期/入口，Windows最后。

## DEV-11/15/17 · alpha.13 客户端宿主复验（2026-12-04，台账v1.150）

431c59c已推送；同alpha.13通过SSR的Chrome/Safari开发生产与templ双UI安装/生成/类型/生产/浏览器，共32HTTP/4WS；六基线九TS不变，失败与CLI partial保留，Windows仍未验证。 [本轮同包实测](../verification/dev17-alpha13-client-hosts-20261204.md) 空目录含空格templ安装通过；严格SSR生成调用0正例/2预期反例，普通宿主类型检查保留skipLibCheck。DEV-11/15/16/17/18开发中，未验矩阵不自动完成。

## DEV-07/17 · alpha.13公开枚举值空间修复（2026-12-04，台账v1.149）

f7dbac0已推送；alpha.13补齐公开枚举值空间比较，20/667回归、同包TS/JS安装、8组变更及实际alpha.12 G对照通过，共36HTTP。旧失败保留，Windows及新候选完整平台矩阵未验证。 [完整记录](../verification/dev17-alpha13-enum-values-20261204.md)。MEM-0186仅在alpha.13专项范围解决；DEV-02/07/11/16/17/18仍开发中。下一步按新候选推进SSR/templ/资源及平台复验，不继承alpha.12矩阵，Windows最后。

## DEV-02/07/17 · E3与公开常量比较缺口（2026-12-04，台账v1.148）

ae619a6已推送；同alpha.12补E3八组生成、32类型反例和16次HTTP，确认命名扩展被消费；公开枚举常量值空间比较已测未达标，首轮夹具失败保留，Windows仍未验证。 [本轮记录](../verification/dev17-alpha12-enum-extensions-20261204.md)。E3转开发中；下一优先补公开常量值空间比较并以新候选验证，不重打alpha.12，DEV-11/16/17/18仍开发中。

## DEV-17 · 严格声明配置的SSR客户端（2026-12-04，台账v1.147）

56090f0/d6ffa38已推送；同alpha.12受控声明配置完成SSR的Chrome/Safari开发及生产复验，最终显式pnpm10.29.2为24HTTP/4WS、服务端零I/O与结束归零；保留缓存失败和工具版本偏差，Windows仍未验证。 [实际记录](../verification/dev17-quasar-strict-ssr-20261204.md)。DEV-11/16/17/18继续开发中，原失败证据不覆盖。

## DEV-17 · 审计夹具往返与失败检测（2026-12-04，台账v1.146）

已提交审计夹具空安装往返通过；撤回Build/Core/两补丁分别以52/15/67条Quasar错误被拒绝，恢复后0正例/11反例；补丁变化冻结拒绝和旧输出不覆盖均通过。Windows仍未验证。 [实际记录](../verification/dev17-quasar-profile-guards-20261204.md)。预设失败结果原样保留，DEV-11/16/17/18继续开发中。

## DEV-17 · Quasar严格声明处理方案（2026-12-04，台账v1.145）

c61b082已推送；完整Quasar声明在版本锁定与两份定向补丁的独立配置下通过0正例/11反例，新空安装、Vue检查、构建及Chrome生成调用通过。原11/69/75失败、Windows未验及未补丁边界保留。 [验证记录](../verification/dev17-quasar-strict-solution-20261204.md)。DEV-11/16/17/18继续开发中，受控审计配置通过不替代原始依赖环境或Windows验收。

## DEV-17 · Quasar依赖补齐与Safari重复对照（2026-12-03，台账v1.144）

已推送3399ee8/fd5c4d0；同alpha.12七项Quasar类型依赖补齐实验仍未达标（11→69条上游诊断），独立生成模型严格编译0错误；Safari三轮通过，原失败和Windows未验边界保留。 [实际记录](../verification/dev17-alpha12-quasar-completion-safari-20261203.md)。69条错误与纯Quasar逐条一致，Workbox67/Electron Builder2独立复现；DEV-11/16/17/18继续开发中。

## DEV-17 · alpha.12宿主与跨浏览器复验（2026-12-03，台账v1.143）

同alpha.12在最新执行器下通过SSR开发/生产、隔离templ双UI及Firefox124/161与Safari27.2共15组回归；工具失败与Windows未验证边界保留。 [实际记录](../verification/dev17-alpha12-host-browser-recheck-20261203.md)。Firefox RL30本轮仅initial-byte，Safari本次单轮通过不关闭历史DOM-only反例，DEV-11/16/17/18继续开发中。

## DEV-18 · Windows浏览器验收入口适配（2026-12-03，台账v1.142）

补齐Windows浏览器验收入口的路径、IPC清理与BOM配置，冻结alpha.12本机真实生成调用复验；Windows原生执行仍未验证。 [实际记录](../verification/dev18-alpha12-browser-entry-adapter-20261203.md)。269ac1d已推送；DEV-11/16/17/18继续开发中。

## DEV-18 · Windows执行前置复核（2026-12-03，台账v1.141）

完成external免JAR联调、审计只读与RL30启动失败留证修复；macOS同包真实API8HTTP、双UI各5HTTP及RL30各36HTTP/25WS通过，Windows仍未验证。 [本轮证据](../verification/dev18-alpha12-windows-readiness-20261203.md)。DEV-11/16/17/18继续开发中。

## DEV-18 · Windows私密迁移包与真实联调适配（2026-12-01，台账v1.140）

已制作不入Git的RuoYi Windows私密包（JAR/35表逻辑备份/匹配配置/恢复启动工具），隔离恢复、拒绝覆盖、3组Node回归及同alpha.12真实生成API8HTTP、templ双UI各5HTTP通过。跨平台入口实现，Windows仍未验证。 [操作手册](../verification/ruoyi-windows-migration.md) · [实际记录](../verification/ruoyi-windows-migration-20261201.md)。DEV-17/18保持开发中；PowerShell/原生JVM/junction/进程及浏览器需Windows验证。原地构建的组件声明差异和首轮失败保留，最终隔离构建不改宿主；ZIP/SQL/密钥/账户配置不入Git，不重打SDK。

## DEV-18 · alpha.12 一致性审计与 Windows 最终验收交接（2026-12-01，台账v1.139）

已完成冻结`3.0.0-alpha.12`（SHA256 `f612f3387fc3ec71e0f019d378a65e4eb35a06ca20f58908b4354fd931826590`）的一体化一致性审计：`ae/package.json`全部25项导出/`bin`/`main`/`types`与8份公开`.d.ts`均与tarball 100%匹配，[验收台账](./nds-api-rebuild-acceptance.json)（`26`项实验+`154`项AC）全部唯一证据路径0缺失。[DEV-18总清单与未验边界](../verification/dev18-alpha12-handoff-20261201.md) · [alpha.12 Windows最终验收手册](../verification/dev18-alpha12-windows-handoff.md)。macOS端同包与真实RuoYi有效token验证已全部收口，待切换原生Windows完成最终复验后再评估关闭DEV-11/16/17/18（DEV-18转`开发中`，无推送/发布/CI）。

## DEV-15 · alpha.12 templ 双 UI 真实 RuoYi 有效 token 联调（2026-12-01，台账v1.138）

同一冻结alpha.12构建`../nds-web-templ` Naive UI与Ant Design Vue双生产SPA（同级仓库零改动），在Chrome 158对接真实`RuoYi-Vue-Plus`(:8080)完成公开验证码、空token零发网`AUTH_CREDENTIAL_MISSING`、匿名原始`code:401`/策略`AUTH_REJECTED`、注入有效JWT后`getCurrentUser`返回`admin`（HTTP 200 / `code:200`）以及真实`logout`后再次请求拒绝`AUTH_REJECTED`（`code:401`），JWT全程脱敏不落盘且8080端口已释放。[templ双UI联调证据](../verification/dev15-alpha12-templ-ruoyi-live-20261201.md)。下一步整理`DEV-18`一致性审计与`alpha.12` Windows交接清单，Windows留到最后。

## DEV-17 · alpha.12 真实 RuoYi 有效 token 鉴权与登出失效（2026-12-01，台账v1.137）

同一冻结alpha.12在macOS启动真实`../RuoYi-Vue-Plus`后端（`:8080`，JDK 21 / `dev`）并读取`../ruoyi-plus-soybean/.env.dev`的`Clientid`与RSA/AES配置，经`nds-api pull/apply`（`getCode`/`getInfo_6`/`getRouters`/`logout`）、`tsc --strict`（`skipLibCheck:false`）及Chrome 158完成8次上游HTTP闭环：验证公开`getCode`、缺凭据`AUTH_CREDENTIAL_MISSING`零发网、加密登录获取真实JWT访问`getInfo`（`admin` / 1角色 / 1权限）与`getRouters`（9条路由）、错误`Clientid`校验失败（HTTP 200 `{code:401}` -> `AUTH_REJECTED`）以及`POST /auth/logout`后失效JWT在raw（`code:401`）/策略（`AUTH_REJECTED`）双模式一致拒绝，全程验证JWT在`ApiError.toJSON()`与持久化产物中零泄露并清理释放8080端口。[真实RuoYi有效token记录](../verification/dev17-alpha12-ruoyi-live-auth-20261201.md)。至此macOS本机与真实后端有效token验证已全部补齐；Windows留到最后，`DEV-17`保持`开发中`。

## DEV-17 · alpha.12 公共运行行为、认证双链与复杂生成模型（2026-12-01，台账v1.136）

同一冻结alpha.12复用含空格SSR宿主完成71客户端/CLI文件审计、真实`nds-api pull/apply`、`tsc --strict`（`skipLibCheck:false`）及Chrome 158全链路运行实测（40HTTP / 1SSE / 1WS / 1ticket，结束活动连接均0）：验证默认生命周期、`ApiError.from/.is/toJSON()`脱敏白名单、认证双链（Bearer、header/query API key、`allowQueryApiKey`、Basic ASCII/UTF-8、`browser-cookie`、`oauth2` scopes与`AUTH_SCOPE_INSUFFICIENT`、自定义`AuthSchemeAdapter`、`mutualTLS` I/O前阻断、OR/AND、origin策略与单次覆盖）、helpers（`allSettledLimited`/`dedupe`/`createOperationContext`快照及unknown重放）及复杂生成模型（`unwrap`剥壳+原体保留、`200/201/204`、400/409/422守卫、JSON/text/Blob多媒体、`urlencoded`/`multipart`、生成SSE `.stream`与WS）。[公共运行行为记录](../verification/dev17-alpha12-runtime-behavior-20261201.md)。DEV-17 macOS本机同包验证项已收口（保持`开发中`）；待留边界为上游`@quasar/app-vite@3.10.2` 11条`TS2307`、Safari仅DOM移除历史边界、真实RuoYi有效token鉴权（未验证）、Windows（留到最后）与DEV-18收尾交接。

## DEV-17 · alpha.12 跨浏览器同源 iframe 与重连销毁（2026-12-01，台账v1.135）

同一冻结alpha.12在Chrome 119/158、Firefox 124/161、Safari 27.2（直接打开）完成同源`iframe`实例隔离、共享SSE/WS订阅释放、DOM移除HTTP对照、重连卸载与`ticket`响应头/部分体在途销毁全部4组套件（5版共95HTTP/53SSE GET/55ticket POST/45WS升级、结束活动连接与待结算ticket均为0），并已卸载两份Firefox只读DMG镜像。Safari 27.2本次1/1单次全过，同时保留alpha.11仅移除DOM未显式取消HTTP的间歇性反例边界。[同源iframe复验记录](../verification/dev17-alpha12-iframe-realms-20261201.md)。DEV-17开发中；下一步补齐同一安装包公共运行行为、认证双链、辅助类型与复杂生成模型（含`pnpm test:rebuild`），有效token鉴权保持未验证，Windows留到最后。

## DEV-17 · alpha.12 五版浏览器生成响应与错误模型（2026-12-01，台账v1.134）

同一冻结alpha.12复用含空格SSR宿主生成5个HTTP接口，在`tsc --strict`（`skipLibCheck:false`）及4个类型反例通过后构建单一ES2022生产bundle，在Chrome 119/158、Firefox 124/161、Safari 27.2各完成11次真实HTTP调用（共55次、结束active均0），实测分页原始envelope、null/可选字段区分、8字节Blob/ObjectURL、204空体、200/201状态窄化、404 Problem错误守卫及手写http前置认证拦截/显式匿名放行。[五版响应证据](../verification/dev17-alpha12-browser-responses-20261201.md)。DEV-17开发中；下一步推进同包跨浏览器同源iframe与重连销毁矩阵，有效token鉴权保持未验证，Windows留到最后。

## DEV-17 · alpha.12 五版浏览器能力诊断（2026-12-01，台账v1.133）

同一冻结alpha.12复用含空格SSR宿主完成Chrome 119/158、Firefox 124/161、Safari 27.2各23项能力诊断（共115场景、85HTTP/20WS握手、结束活动连接均0）。[五版能力证据](../verification/dev17-alpha12-capabilities-20261201.md)。DEV-17开发中；下一步补齐同包五版生成响应与跨浏览器iframe矩阵，有效token鉴权保持未验证，Windows留到最后。

## DEV-17 · alpha.12 Quasar 11 条依赖错误归属（2026-12-01，台账v1.132）

同一冻结alpha.12在全新含空格JS/TS宿主完成对照归属验证（不重打归档，保留原11/27失败证据）：仅导入`@quasar/app-vite@3.10.2`（零AE导入）在`skipLibCheck:false`下独立复现完全相同的11条`TS2307`（6个optional peer+1个devDependency）；AE全8个入口检查中自有声明0错误、3个Quasar消费反例全命中且11条错误与纯Quasar对照1:1一致；6个非Quasar公共入口在`skipLibCheck:false`下0错误；两宿主真实`vue-tsc`与`finish:install`卸载均通过（各20文件保护）。[归属定位证据](../verification/dev17-alpha12-quasar-deps-20261201.md)。DEV-11/17保持开发中，Quasar完整声明在`skipLibCheck:false`下仍受上游可选依赖约束；下一步推进alpha.12跨浏览器DEV-17矩阵与公共运行行为验证，有效token鉴权保持未验证，Windows留到最后。

## DEV-17 · alpha.12 公共消费类型（2026-11-27，台账v1.131）

同alpha.12全新JS/TS宿主各通过30核心契约、9真实生成与3Quasar消费反例；核心/生成完整声明检查通过，Quasar完整声明各11条TS2307未达标。保留环境/卸载失败及恢复，各20文件保护通过。 [类型与声明边界](../verification/dev17-alpha12-signatures-20261127.md)。DEV-11/17开发中；Quasar完整声明不是未验证，而是本轮已测未达标。下一步定位其依赖声明边界及其余同包复杂模型/公共行为缺口，不以skipLibCheck通过替代。Safari iframe原反例保留，有效token未验证，Windows最后。

## DEV-11/17 · alpha.12 公共符号与配置诊断（2026-11-27，台账v1.130）

同一alpha.12在全新含空格JS/TS宿主核对11个值入口和7个类型入口，名称无缺失/额外；18项安装包钩子、4次真实CLI双后缀拒绝及恢复构建通过。首轮夹具8/1失败保留，各20文件卸载保护通过。 [逐项证据](../verification/dev17-alpha12-public-20261127.md)。仅名称/固定诊断通过；完整类型语义、公共函数行为和平台未关闭，DEV-11/17保持开发中。Safari iframe原反例与有效token未验证保留，Windows最后。以下历史段落的待验描述保留其采集时点。

## DEV-11/17 · alpha.12 安装生命周期（2026-11-27，台账v1.129）

同一alpha.12在全新含空格JS/TS宿主完成安装/prepare/invoke/生成/构建；Chrome自动boot4GET，HMR/manual/销毁16GET及真实卸载通过，各21文件保留，旧alpha.10会话未改。 [逐项核对](../verification/dev17-alpha12-lifecycle-20261127.md)。DEV-11/DEV-17保持开发中；其他浏览器、双后缀/公共符号完整矩阵等仍需分别核对，未把局部通过算整项完成。Safari iframe原反例保留，有效token未验证，Windows最后。

## DEV-16 · alpha.12 长期与入口（2026-11-27，台账v1.128）

同一alpha.12两组180秒暖场/720秒观察，600/720窗口均达标；360次入口冷暖导航通过静态/source预算，lazy节省8111B差81B、full首载35817B超3049B，继续延期。 [长期证据](../verification/dev16-alpha12-long-comparison-20261127.md) · [入口实测](../verification/dev16-alpha12-entry-20261127.md)。DEV-16/DEV-17保持开发中，RL矩阵43/0/1不变。自然GC/RSS/整夜、完整平台未验；Safari iframe原反例、有效token未验证保持，Windows最后。下一步核对alpha.12剩余安装/生命周期及本机E/AC证据，不把旧候选自动升级。

## DEV-16 · alpha.12 RL30本机（2026-11-27，台账v1.127）

alpha.12在Chrome119/158、Safari27.2、Firefox124/161双UI联合压力10组通过（360HTTP/250WS）；32MiB、共享64B/16B及显式卸载资源归零。RL30本机达标，完整平台未验证。 [同包压力证据](../verification/dev16-alpha12-templ-rl30-20261127.md)。矩阵仍为43/0/1，DEV-16/DEV-17开发中。Safari iframe原反例与有效token未验证保留，Windows最后；下一步本机同包长期堆及生产入口预算，完整平台不提前验收。

## DEV-16 · alpha.12 资源矩阵（2026-11-27，台账v1.126）

同一alpha.12重跑24组生成API浏览器资源场景（1233HTTP/101WS）、解析器及55项安装包Node用例。RL01–RL44为43达标、0未达标、1未验证（RL30）；32MiB/默认30秒及89个堆阳性ID释放通过。 [同包逐项证据](../verification/dev16-alpha12-rl-matrix-20261127.md)。DEV-16/DEV-17保持开发中。下一步优先补alpha.12的RL30 templ双UI本机联合压力，其后补约定浏览器/平台；长期堆及入口预算独立待验。Safari iframe原反例保留，有效token未验证，Windows最后。

## DEV-17 · alpha.12 SSR 与 templ（2026-11-26，台账 v1.125）

同一 alpha.12 完成含空格路径 SSR 新安装/生成/生产与五版浏览器双模式，共60HTTP/10WS；templ 双UI冻结安装/生成/类型/生产、各8项UI与共8HTTP通过，六基线和九TS文件不变。 [同包宿主实测](../verification/dev17-alpha12-client-hosts-20261126.md)。DEV-17 开发中。CLI 的 Vue影响检查/类型比较预算限制保留；Safari iframe 原反例保留，有效token未验证，Windows最后。下一步按同一 alpha.12 复验资源、长期堆及生产入口预算，旧候选证据不升级。

## DEV-17 · 同址 SSE 修复与新候选（2026-11-26，台账 v1.124）

alpha.12 修复同址并行 SSE 缓存停滞；六处独立安装/真实生成，五版浏览器基础与共享所有权共11轮109HTTP/5WS、74项源码回归通过。alpha.11失败保留，完整新候选矩阵待验。 [同址 SSE 诊断与候选验证](../verification/dev17-alpha12-sse-cache-20261126.md)。DEV-17 开发中；下一步使用同一 alpha.12 补齐 SSR 和宿主验证。Safari iframe 原反例保留，有效 token 未验证，Windows 留到最后。

## DEV-17 · 同页多浏览器验证（2026-11-26，台账 v1.123）

同包 Firefox161/Chrome119 同页实例与所有权两组通过，Firefox124所有权组通过；共5组51HTTP/3WS。Firefox124基础SSE建连两轮超时，保留未达标。 DEV-17 开发中。Safari iframe 反例保留，有效 token 未验证，Windows 留到最后。[同页多浏览器验证与反例](../verification/dev17-alpha11-native-bundles-20261126.md)。

## DEV-17 · 五版响应验证（2026-11-26，台账 v1.122）

同包五版浏览器完成真实生成的分页、Blob字节/对象URL、204、多状态及错误模型，各11次请求；strict类型正反例通过，保留准备失败。 DEV-17 开发中。Safari iframe 反例保留，有效 token 未验证，Windows 留到最后。[五版浏览器响应验证](../verification/dev17-alpha11-browser-responses-20261126.md)。

## DEV-17 · 四版能力诊断（2026-11-26，台账 v1.121）

同包 Safari27.2、Firefox124/161 各23项能力诊断通过，Chrome158共享执行器回归23项通过；四版共92项，零发网边界和最终清理成立。 DEV-17 开发中。Safari iframe 反例保留，有效 token 未验证，Windows 留到最后。[四版能力诊断](../verification/dev17-alpha11-native-capabilities-20261126.md)。

## DEV-17 · 四浏览器 SSR 客户端（2026-11-26，台账 v1.120）

同包 Safari27.2、Firefox124/161、Chrome119 各完成 SSR 开发/生产客户端接入，共8场景48HTTP/8WS，服务端零初始化/I/O、最终活动连接归零。保留 CSP 观测失败。 DEV-17 开发中。Safari iframe 反例保留，有效 token 未验证，Windows 留到最后。[四浏览器 SSR 实测](../verification/dev17-alpha11-native-ssr-20261126.md)。

## DEV-17 · Safari 同页正式路径（2026-11-26，台账 v1.119）

Safari27.2 同包独立生产 bundle 的同页显式卸载、共享刷新与物理流所有权通过，9+11 HTTP 最终归零；iframe DOM 移除反例仍未解决。 有效 token 未验证，Windows 留到最后。[Safari 正式路径与诊断](../verification/dev17-alpha11-safari-supported-20261126.md)。

## DEV-17 · Safari 局部验证（2026-11-26，台账 v1.118）

Safari 27.2 同包固定场景取得局部证据；DOM 移除 HTTP 清理三轮中两轮失败、一轮通过，列未达标并保留 WebDriver 拒绝。 DEV-17 开发中，有效 token 未验证，Windows 留到最后。[Safari 局部验证与反例](../verification/dev17-alpha11-safari-realm-20261126.md)。

## DEV-17 · Firefox 双版本（2026-11-26，台账 v1.117）

同包 Firefox 124.0/161.0 完成同源 iframe 绑定、共享流、DOM 移除、重连与 ticket 销毁，每版 19 次生成 HTTP 调用。保留两轮探针超时和修正证据。 DEV-17 开发中，有效 token 未验证，Windows 留到最后。[Firefox 双版本实测](../verification/dev17-alpha11-firefox-realm-20261126.md)。

## DEV-17 · ticket 在途销毁（2026-11-26，台账 v1.116）

同包 Chrome 119/158 完成重连 ticket 响应头/部分响应体在途销毁；原生 HTTP 中止、服务端补完后无新增握手、资源归零。 DEV-17 开发中，有效 token 未验证，Windows 留到最后。[ticket 在途销毁](../verification/dev17-alpha11-ticket-inflight-destroy-20261126.md)。

## DEV-17 · 重连等待期间销毁（2026-11-26，台账 v1.115）

同包 Chrome 119/158 验证重连等待期间父实例销毁，四项消费者读取与旧发送 API_ABORTED，重连停止、资源归零，独立实例调用成功。 DEV-17 开发中，有效 token 未验证，Windows 留到最后。[重连期间父实例销毁](../verification/dev17-alpha11-reconnect-owner-destroy-20261126.md)。

## DEV-17 · 共享连接重连期间卸载（2026-11-26，台账 v1.114）

同包 Chrome 119/158 完成共享 SSE/WS 重连期间卸载：A 释放后 B 恢复收发，全部释放后重连取消，最终资源归零。 DEV-17 开发中，有效 token 未验证，Windows 留到最后。[共享重连实测](../verification/dev17-alpha11-shared-reconnect-20261126.md)。

## DEV-17 · DOM 移除与在途 HTTP（2026-11-26，台账 v1.113）

仅移除 iframe 后生成 HTTP 请求继续执行，B 调用成功，A 的响应仍可送达；父实例销毁后剩余请求 API_ABORTED，两端计数归零。 DEV-17 开发中，有效 token 未验证，Windows 留到最后。[HTTP DOM 移除对照](../verification/dev17-alpha11-iframe-http-dom-20261126.md)。

## DEV-17 · 仅移除 iframe DOM（2026-11-25，台账 v1.112）

仅移除同源 iframe 后旧 WS 回调仍执行，兄弟 iframe 继续收发；父实例销毁后两端连接和 SDK 所测资源归零。 DEV-17 开发中，有效 token 未验证，Windows 留到最后。[仅移除 DOM 的对照](../verification/dev17-alpha11-iframe-dom-20261125.md)。

## DEV-17 · 同源 iframe 长连接（2026-11-25，台账 v1.111）

同源 iframe 的 A 卸载后 B 继续 SSE 接收与 WS 收发；最后一个实际订阅释放后两端关闭，两版 Chrome 均通过。 DEV-17 开发中，有效 token 未验证，Windows 留到最后。[同源 iframe 长连接实测](../verification/dev17-alpha11-iframe-streams-20261125.md)。

## DEV-17 · 同源 iframe（2026-11-25，台账 v1.110）

同一 alpha.11 在 macOS Chrome 119 和 158 的同源 iframe 中通过显式实例双向绑定、生成 HTTP 请求和卸载隔离。每版 8 次调用均命中对应实例路径，卸载 A 后只剩 B 的在途请求。DEV-17 开发中。 有效 token 未验证，Windows 留到最后。 [同源 iframe 逐项实测](../verification/dev17-alpha11-iframe-realm-20261125.md)。

## DEV-17 · 浏览器能力诊断（2026-11-25）

alpha.11 在 macOS Chrome 119.0.6045.105 和 158.0.8127.88 各通过 23 个浏览器能力场景。 [双版本能力诊断](../verification/dev17-alpha11-capabilities-20261125.md)。DEV-17 开发中，Windows 留到最后。

## DEV-15 · 本机生产反向代理（2026-11-25）

同一 alpha.11 的 Naive UI 和 Ant Design Vue 生产页面通过本机 Apache 反向代理访问真实 RuoYi。两套各 3 次上游请求，缺凭据检查各 0 次发网；原始 HTTP 200 / 业务 401 与宿主 AUTH_REJECTED 提示均已核对。 [本机生产代理复验](../verification/dev15-alpha11-production-proxy-20261125.md)。有效 token 未验证，Windows 留到最后。

## DEV-15 · 真实后端（2026-11-25）

alpha.11 真实文档与已采用规范一致；隔离旧基线检出差异，显式采用后同步。templ 双 UI 经开发代理验证公开响应、缺凭据、原始业务 401 与宿主异常提示。有效 token 未验证，Windows 最后验收。 [同包真实联调](../verification/dev15-alpha11-ruoyi-live-20261125.md)。

## DEV-17 · 同包独立宿主（2026-11-25）

alpha.11 在本机七处独立安装通过 SSR 仅客户端 boot、同页生成 API、共享刷新及 SSE/WS 多消费者卸载隔离。DEV-17 开发中，Windows 留到最后。 [本轮实测](../verification/dev17-alpha11-platform-20261125.md)。

## DEV-16 · 生产入口复验（2026-11-25）

静态总入口和 source 独立入口通过本机体积及首次调用 P95 预算。实验 lazy 首屏比 source 节省 8104 B（26.84%），距 8192 B 门槛差 88 B；优先调用 full 新增 35821 B，超出上限 3053 B。首期暂缓公开 lazy。 [alpha.11 生产入口复验](../verification/dev16-alpha11-entry-20261125.md)。Windows 留到最终验收，DEV-16 开发中。

## DEV-16 · 长期堆复验（2026-11-25）

alpha.11 使用两个独立 Chrome 进程串行复验。开启与从未开启 Network 的两组均通过原 600 秒和 720 秒窗口。 [同包长期堆实测](../verification/dev16-alpha11-long-comparison-20261125.md)。DEV-16 开发中。

## DEV-16 · Chrome 最低版本与 Windows 交接（2026-11-25）

macOS Chrome 119.0.6045.105 和 157.0.8103.80 已在重新构建的 templ 双 UI 上通过同包压力。Windows 排在最终验收，RL30 整项仍为未验证。 [Windows 最终验收交接](../verification/dev16-alpha11-windows-handoff.md)。

## DEV-16 · Firefox 双版本复验（2026-11-25）

Firefox 124.0 与稳定版 161.0 在 SSE 首字节立即发出时通过 alpha.11 的 templ 双 UI 压力、共享缓冲与卸载验证。仅响应头对照四组均超时。 [Firefox 实测](../verification/dev16-alpha11-rl-matrix-20261124.md#firefox-124-与稳定版2026-11-25)。 RL30 完整平台继续未验证，DEV-16 开发中。

## DEV-16 · Safari 27.2 双 UI（2026-11-24）

Safari 27.2 已用同一 alpha.11 通过 RL30 的 templ 双 UI 联合压力。两套页面各完成 36 次 HTTP、25 次 WS 握手，共享计量和带 16 B 缓冲的卸载断言均通过。 [Safari 验证记录](../verification/dev16-alpha11-rl-matrix-20261124.md#safari-272-接续验收)。 RL30 整项仍待平台矩阵，DEV-16 继续开发中。

## DEV-16 · Safari 会话复核（2026-11-24）

Safari 27.2 原生会话因远程自动化关闭再次返回 500。同包及双 UI 入口已核对，当时 Safari 页面尚未执行；后续实测见上方记录。[RL30 复核记录](../verification/dev16-alpha11-rl-matrix-20261124.md#safari-272-接续验收)

## DEV-16 · 同包资源矩阵核对（2026-11-24）

alpha.11 资源矩阵按完整样例计为 43 项已达标、0 项未达标、1 项未验证。RL30 的 templ 双 UI 本机压力已达标，完整平台仍待验。 [RL01–RL44 逐项证据](../verification/dev16-alpha11-rl-matrix-20261124.md)。 19 个新浏览器组与安装包 55 项 Node 用例已通过。Safari 会话创建被拒；DEV-16/17、完整 E24/E25 和生产默认容量校准继续待验。

## DEV-16 · RL30 本机联合压力（2026-11-24）

alpha.11 的 templ 双 UI 在本机 Chrome 各通过 RL30 联合压力样例，32 MiB 实例接收上限、共享存储计量和带 16 B 缓冲卸载归零均已实测。 [RL30 实测](../verification/dev16-alpha11-templ-rl30-20261124.md)。 Windows、最低与其余稳定浏览器仍待验，完整 E24/E25 继续开发中。

## DEV-16 alpha.11 认证失败记录（2026-11-24）

alpha.11 在本机 Chrome 通过 RL44。13 次 401 各自保留原响应体，宿主释放引用后，失败记录仍存活，89 个跟踪 ID 全部消失。 [RL44 堆快照与 RL26 对照](../verification/dev16-alpha11-rl44-20261124.md)。 当时安排 RL30 的 templ 联合压力。跨平台矩阵待验，DEV-16/17 仍在进行。

## DEV-16 alpha.11 双实例销毁隔离（2026-11-24）

alpha.11 在共享认证存储的双实例样例中通过 RL28。销毁 A 后迟到建连与消息均未恢复交付，B 保持连接并完成认证重放。 [RL28 实测](../verification/dev16-alpha11-rl28-20261124.md)。 当时计划补 RL44 失败记录对响应体及错误栈的堆保留链验证。RL30 联合压力与完整平台仍待验。

## DEV-16 alpha.11 共享刷新期限（2026-11-24）

alpha.11 默认容量下通过 RL37。两等待者取消后调用额度归零，迟到请求沿用原 2 秒刷新期限，原回调实际结束才归还工作额度。 [RL37 实测](../verification/dev16-alpha11-rl37-20261124.md)。 RL37 完成后安排了 RL28 的共享认证与双实例卸载交错。RL30/44 和完整平台仍待验。

## DEV-16 alpha.11 双 UI（2026-11-24）

alpha.11 已在 templ 双 UI 完成冻结安装、生成、类型、生产构建与浏览器验证。每套 8 项 UI 和 4 次实际协议请求通过。 [同包宿主记录](../verification/dev16-alpha11-templ-20261124.md)。 双 UI 复验后安排了同包 RL37 最后等待者退出后的原始截止时间；RL28/30/44、真实鉴权与完整平台仍待验。

## DEV-16 alpha.11 共享存储修复（2026-11-24）

alpha.11 修复 RL33。同一实例共享 64 B 底层存储的三个浏览器对照均计 64 B，最后释放归零。RL13/14 同包定向复验通过。 [候选复验](../verification/dev16-alpha11-rl33-20261124.md)。 修复完成时的下一项为同包 templ 连调；两候选的完整平台与资源状态分别跟踪。

## DEV-16 alpha.10 第三轮资源验收（2026-11-23）

同包 RL13/14 达标，RL33 在两条连接共享 64 B 底层存储时重复计为 128 B。44 个本机样例中 39 项达标、1 项未达标、4 项未验证。 [同包逐项验收及失败记录](../verification/dev16-alpha10-rl-matrix-20261123.md)。

优先修正 RL33。在新候选上需验证同底层两个视图、不同底层同尺寸、一个引用先释放及复制时的峰值。RL28/30/37/44 仍缺完整证据。DEV-16/17 继续开发中。

## DEV-16 alpha.10 第二轮资源验收（2026-11-23）

同一 alpha.10 已补测 RL36 流句柄关闭与 RL42 会话刷新交错。44 项本机样例中，37 项达标、0 项未达标、7 项未验证。 新增 14 次协议 HTTP、4 次 WS 握手。DEV-16/17 继续开发中。 [同包资源验收矩阵](../verification/dev16-alpha10-rl-matrix-20261123.md)。

第二轮结束时优先补测 RL13/14/33。RL28/30/37/44 也缺完整证据。

## DEV-16 alpha.10 首轮资源验收（2026-11-23）

alpha.10 逐项核对 RL01–RL44：35 个样例在表内层级达标，9 个仍缺完整证据，已确认的资源预算未达标为 0。 14 组生产浏览器共 193 HTTP、50 WS，54 项安装包 Node 回归通过。 [同包资源验收矩阵](../verification/dev16-alpha10-rl-matrix-20261123.md)。

- 已保留 RL44 首轮 53 通过、1 失败的测试记录。复验已区分 provider 错误与 SDK 配置错误。历史 alpha.9 RL09 反例与 alpha.10 入口预算未达标各自保留。
- 首轮列出的下一优先级为 RL36 末次释放与迟到建连、RL42 新旧会话刷新交错。9 个未完成条目为 RL13/14/28/30/33/36/37/42/44。DEV-16/17 继续开发中。

## DEV-16 alpha.10 生产入口与冷暖缓存（2026-11-22）

alpha.10 三种生产入口共 360 次导航、732 次请求。静态和 source 达标，实验 lazy 的绝对节省量差 197 B，full 首载超 2960 B，继续延期。 [生产入口冷暖复验](../verification/dev16-alpha10-entry-20261122.md)。

- 313+3 个操作重新生成，69 个安装模块与原包一致。两种调用顺序、每组冷暖各 30 次。三种入口首结果 P95 均达标，最高为 6.7 ms。
- 本轮已完成本机入口预算复验。随后完成的 RL 逐项核对见顶部记录。lazy 行为等价、真实后端性能和其他目标平台仍未验证。DEV-16/17 开发中。

## DEV-16 alpha.10 Network 长时对照（2026-11-22）

- 同 alpha.10 完成两组 180 秒暖场、720 秒观察。按原 600/720 秒窗口，开启 Network组双窗口达标，从未开启 Network组双窗口达标。原生 Network 记录分别为 21812 → 56483 → 102183 与 0 → 0 → 0。完整平台及自然 GC/RSS 未验证。 [报告及证据](../verification/dev16-alpha10-long-comparison-20261122.md)。
- 两组同包独立生成、构建、类型检查与真实调用各完成。合计 106248 HTTP、72696 WS 握手、6 份快照，执行收尾活动协议归零。当时待补的生产入口和冷暖预算已在顶部复验。
- 自然 GC、后台/休眠、整夜/RSS、其他目标平台及真实后端仍未验证。DEV-16/17 开发中，180 项完整状态保持。

## DEV-16 alpha.10资源与清理后堆：2026-11-22

- [本轮证据](../verification/dev16-alpha10-resources-20261122.md)：同SHA原安装，两组新生成/严格类型/生产、各三轮512/8/64与32MiB/默认30秒通过；316HTTP/12WS、各7类型负例、8堆快照。Chrome157.0.8103.80，SDK/归档/templ及旧证据不改。
- 默认停滞30002.6/30002.7/30001.2ms，空闲不误判；消费者64MiB/256为隔离配置，不称全默认。清理后所跟踪state/queue/call/task/record及流hub/frame候选均0，但核心组三轮堆+854692/+1004108/+1044332，流组+490360/+666480/+779464字节。有限窗增长已观察，原600/720秒平台期本轮未执行，不能记成已达标或已测未达标。
- 该轮待补的同包 Network 长时对照已由顶部接续。完整资源/平台、后台/自然GC/整夜/RSS与真实后端未验；DEV-16/17开发中、180项完整状态保持，无CI/推送/发布。
- 首轮pull后apply正确拒绝应用内sites/git凭据Git环境覆盖，按MEM-0162保留失败目录/日志；仅对子进程核对作用域后隔离，未改SDK/全局规则。复用既有宿主依赖的隔离探针不算新的安装、SSR或templ双UI验收。

## DEV-16/17 alpha.10共享刷新与物理流所有权：2026-11-19

- [本轮证据](../verification/dev17-alpha10-ownership-20261119.md)：同SHA三个新安装/生成应用、四个strict/生产bundle、Chrome11HTTP/1WS通过；三种刷新卸载各1次宿主回调，A/B依次释放共享SSE/WS后所有者继续；真实2.0.0/序列化实例共6次拒绝且零新增请求。
- 复用18日SSR准备，19日输出独立ownership-20261119；三处frozen安装均审计全部69客户端模块，SDK/归档/templ及旧证据不改。主实例销毁后迟到回调不发布/不重放，最终活动HTTP/SSE/WS归零，自有端口已释放。single-flight回调计数不等于已验真实后端刷新HTTP端点。
- 该轮待补资源固定样例已由顶部接续；长时堆与生产入口预算仍待复核；共享连接故障恢复/压力、无所有者消费者释放、并发私有实例刷新、真实后端及Windows/最低稳定浏览器仍未验。DEV-16/17开发中，180项完整状态保持；只加本轮证据，无CI/推送/发布。
- 首次沙箱监听EPERM在本组安装/协议前，按MEM-0115第三次留证；首次治理报告未落盘断链按MEM-0161留证，分别纠正，不计SDK失败。

## DEV-16/17 alpha.10 SSR仅客户端与独立多应用：2026-11-19

- [本轮证据](../verification/dev17-alpha10-platform-20261118.md)：18日开始采集、19日收敛；同SHA四处独立安装/生成/严格类型与生产构建，SSR dev/production 12HTTP/2WS、三个独立应用9HTTP通过。服务端零凭据/SDK网络I/O，四实例ID、借用取消/订阅、私有销毁/重挂载与无默认回退成立。
- 保留alpha.8/9与alpha.10原宿主/templ证据；SDK、归档及templ工作树未改，不重打候选。首次SSR冻结安装使用原alpha.10真实TS宿主锁；SSR模式/部署补装非冻结，三个应用各自冻结安装，同归档69客户端JS逐一匹配。
- 该轮待补共享刷新single-flight所有权、共享物理流多消费者与不兼容实例固定样例已由顶部接续；剩余资源/长时堆及平台仍待验。共享认证继续请求不等于已验共享刷新，不同SSE连接不等于已验同一物理流。Windows、最低/稳定版矩阵、真实后端本轮未验，DEV-16/17开发中及180项完整状态不升级；无CI/推送/发布。

## DEV-15/16 alpha.10宿主、生命周期与迟到认证：2026-11-18

- [本轮证据](../verification/dev16-alpha10-hosts-20261118.md)：同alpha.10 templ双UI类型/生产/各8项及各4HTTP、6生成器通过，6基线/9API不变；独立JS/TS生命周期16GET/各21文件保护，templ依赖迟到响应10快照/7类型负例通过；完整平台/资源未验。
- 同SHA 0f7f1fff3412c83fe524033fd27f680434151b99ff473977f4d6c40c07fe2c40，不改SDK/归档；新建JS/TS卸载宿主与此前alpha.10宿主/templ隔离，21受保护文件保留；卸包前显式迁移消费者，未承诺移除后全量类型检查。
- 旧体进入策略/交付0，两个请求ID结算后消失，宿主持有state/queue合理保留，释放后原ID消失；强制GC样本不等于长期稳定。RuoYi8080本轮ECONNREFUSED，未采用远端规范/验证认证。
- 该轮待补SSR仅客户端/独立多应用固定样例已由顶部接续；仍需核对剩余资源/平台；DEV-16/17及180项完整状态不升级，无CI/推送/发布。

## DEV-16 alpha.10修复与新包复验：2026-11-18

- [完整证据](../verification/dev16-alpha10-control-20261118.md)：alpha.10修复满额ticket重复占额，WS31/完整659通过；同新tarball JS/TS安装/boot和RL09/10各三轮通过（867HTTP/39WS，另4boot HTTP）。同Chrome旧alpha.9仍三轮未达标；完整平台/templ等待验。
- 修复源码e87b1f9；新候选SHA256为0f7f1fff3412c83fe524033fd27f680434151b99ff473977f4d6c40c07fe2c40，只打包一次。MEM-0159在该固定样例确认修复，alpha.9原归档/失败不改；首次strict失败保留。
- 下一优先级：同alpha.10更新templ双UI并补迟到认证/生命周期回归；新包HMR/manual/卸载/SSR/多应用/长时堆及平台不继承alpha.9结论。DEV-16/17和180项完整状态保持，无CI/推送/发布。

## DEV-16 MEM-0159源码阶段（打包前）：2026-11-18

- [源码记录](../verification/dev16-alpha10-control-20261118.md)：旧回归2失败/1通过；修复后WS31/完整重构659通过（0失败/0跳过）。默认8与宿主异步工作记账不改，私有协议选项发网前拒绝。
- 本节保留打包前源码阶段：当时新包待验，后续结果见顶部alpha.10候选记录；alpha.9原失败不回写，完整状态不升级。

## DEV-16 RL09/10：2026-11-18（含已测未达标）

- [本轮证据](../verification/dev16-alpha9-rl09-10-20261118.md)：同alpha.9两组各三轮，864HTTP/33WS/14类型负例；128业务单刷新与RL10固定移交通过，8个ticket满额结算重复记账三轮未达标。原失败保留，SDK/归档/templ不改，完整平台未验。
- 新发现MEM-0159为产品缺陷：默认8个ticket满额时，内部判定再次申请共享工作导致成功响应失败；释放/复用正常不抵消缺陷。下一优先级在新候选修复并重测默认8全满，不重打alpha.9、不靠提高限额掩盖。DEV-16/17继续开发中，180项完整状态不升级，无CI/推送/发布。

## DEV-16 RL05–08累计队列、重试、取消与join：2026-11-18

- [本轮记录](../verification/dev16-alpha9-rl05-08-20261118.md)：同alpha.9 RL05–08两组各三轮：15秒累计队列不重置、1.7秒总期限、退避留存、9个迟到读体竞态及3000join通过；46HTTP/14类型负例。私有只读计数/读体注入/sharedWork128隔离边界明确，完整资源/平台未验。
- 同包69模块/两组独立生成/strict/生产/Chrome通过，SDK/归档/templ未改；旧失败保留，类型工具日期改读profile。下一项RL09/10；180项完整状态不升级，无CI/推送/发布。

## DEV-16 RL22/23/34发送计量与原生缓冲：2026-11-17

- [本轮记录](../verification/dev16-alpha9-rl22-23-34-20261117.md)：同alpha.9 RL22/23/34三轮6种发送计量与真实bufferedAmount精确边界通过；18超大/75缓冲拒绝、3显式重试，健康消费者/生成SSE继续。15HTTP/9握手、7类型负例；完整资源/平台未验。
- 同包69模块匹配，独立宿主生成/strict/生产/Chrome通过，SDK/归档/templ未改；旧失败证据保留。真实bufferedAmount达到AE预算不等于OS内核耗尽；当轮待补RL05–RL08由顶部固定样例接续，完整180项状态不升级，无CI/推送/发布。

## DEV-16 RL24/25心跳、资源终止与关闭码：2026-11-17

- [本轮记录](../verification/dev16-alpha9-rl24-25-20261117.md)：同alpha.9 RL24/25三轮心跳容量拒绝不伪报超时/刷新，正常网络重连对照通过；SSE/WS资源终止200ms无重连，9次原生close均无参。18HTTP/12握手与7类型负例，首轮类型失败保留；完整资源/平台未验。
- SDK/归档/templ未改；同包69模块匹配，新目录生成/strict/生产/Chrome通过。1字节发送预算不是内核缓冲饱和；当轮待补RL22/23/34由顶部固定样例接续，完整180项状态不升级，无CI/推送/发布。

## DEV-16 RL26已发送后的重试容量错误：2026-11-17

- [本轮记录](../verification/dev16-alpha9-rl26-20261117.md)：同alpha.9 RL26三轮已发503后重试排队超时保留may-have-executed，未发接纳/排队为not-sent；POST不自动重放、SSE作用域与真实503模型通过。16HTTP/7+3类型负例，完整资源/平台不升级；当轮待补RL24/25由顶部固定样例接续。
- 同包69客户端模块匹配；独立宿主生成/strict/生产/Chrome通过，SDK/归档/templ未改。原失败记录保留；500ms是显式小测试配置，默认profile/真实后端/断网/跨平台未外推，无CI/推送/发布。

## DEV-16 RL27错误与提示：2026-11-17

- [本轮记录](../verification/dev16-alpha9-rl27-20261117.md)：同alpha.9 RL27真实SSE/WS容量错误同对象、HTTP接纳/取消/422与JSON白名单通过；8类构造样本/10码宿主分支分列，4提示/1普通取消。保留Chrome目录复用启动失败，完整资源/平台未验；下一项RL26。
- 最终新目录的生成/strict/生产/Chrome及7个共享HTTP类型负例通过；SDK/归档/templ未改。当轮待补RL26/RL24/25固定样例现由顶部接续；完整180项状态不升级，无CI/推送/发布。

## DEV-16 RL11配置预检：2026-11-17

- [本轮记录](../verification/dev16-alpha9-rl11-20261117.md)：同alpha.9 RL11固定矩阵364反例均在凭据/I/O前拒绝；最小/相等限额、retry0及真实生成HTTP正向对照通过。完整资源/平台状态不升级，下一项RL27。
- SDK/同包/templ不改；当轮待补RL27固定样例现由顶部接续，任意JS对象形状/认证心跳配置及外部平台仍未验。无CI/推送/发布。

## DEV-16 WS版RL19/RL21：2026-11-17

- [本轮记录](../verification/dev16-alpha9-ws-next-20261117.md)：同alpha.9 WS补RL19/RL21：100额外next拒绝、原等待者/登记复用/关闭正常；订阅前3帧未解码无隐式历史，2个宿主async回调未完成时仍可继续交付和关闭。2ticket/2WS通过；保留首轮匿名配置拒绝，完整RL/平台及堆保证仍未验。
- 当轮待补RL11/RL27现由顶部固定样例接续；任意竞态/宿主任务堆/完整平台不外推。SDK/归档/templ不改，180项完整状态保持，无CI/推送/发布。

## DEV-16 RL19/SSE并发next：2026-11-17

- [本轮记录](../verification/dev16-alpha9-rl19-20261117.md)：同alpha.9真实生成SSE补RL19：1个待决next加100额外调用均明确拒绝，原等待者只结算一次；小限额登记满额/归还复用、重复return及关闭后登记通过。1HTTP/2次发送、未捕获异常0；SSE固定样例不外推WS/任意竞态，完整E/AC未完成。
- 当轮待补的WS版RL19/RL21订阅前消息/async回调，已由顶部接续完成固定样例；任意竞态仍未验。SDK/归档/templ不改，180项完整状态保持，无CI/推送/发布。

## DEV-16 RL29显式业务checkpoint：2026-11-17

- [本轮记录](../verification/dev16-alpha9-rl29-20261117.md)：同alpha.9真实生成SSE补RL29：已交付ID100不推进宿主checkpoint90；资源终止后句柄closed，120ms无自动请求，宿主显式resumeFrom90，服务端收到Last-Event-ID90并回放91/100。2HTTP/4发送通过；内存样例不保证持久化或零丢失，完整E/AC未完成。
- 下一项RL19并发next与登记时序，真实业务checkpoint持久化/回放等仍未验证。SDK/归档/templ不改，180项完整状态不变，无CI/推送/发布。

## DEV-16 RL35 SSE消费者隔离：2026-11-17

- [本轮记录](../verification/dev16-alpha9-rl35-20261117.md)：同alpha.9真实生成SSE补RL35：慢消费者局部溢出一次，健康及同伴句柄继续，消费者/连接额度可复用；3HTTP/8事件、峰值2连接和最终归零通过。小容量固定样例不等于默认生产profile；保留并发到达顺序汇总失败，完整E/AC未完成。
- 下一项RL29业务checkpoint显式恢复，随后RL19；44条RL/180项完整E/AC状态保持，SDK/归档/templ不改，无CI/推送/发布。

## DEV-16 RL01–RL44归属/双source：2026-11-17

- [本轮记录](../verification/dev16-alpha9-rl-ledger-20261117.md)：按RL01–RL44登记同包证据/精确剩余边界；新补RL04双source共origin共享128留存（各100调用，拒72/取消128/复用2，3HTTP），另对安装包解析器/消费者执行8项Node组件测试。组件与浏览器证据分开，完整RL/E/AC不升级完成。
- 下一项RL35 SSE慢/健康消费者独立同包验证，随后RL29/RL19专项；平台/生产profile及180项完整E/AC状态保持。SDK/归档/templ不改，无CI/推送/发布。

## DEV-16 alpha.9四入口HTTP/留存：2026-11-17

- [本轮记录](../verification/dev16-alpha9-parity-20261117.md)：同alpha.9四生成HTTP入口各12项行为及160突发接纳/取消/复用通过；69HTTP/2WS、无未捕获异常，7个共享类型负例通过。动态模块已静态引用，不算冷lazy；共享流缩小限额单列，完整跨协议组合/平台仍未验。
- 下一步梳理RL01–RL44/E/AC同包覆盖归属及可补组合，四入口跨协议/策略全组合与目标平台仍未验证。SDK/归档/templ不改，180项完整状态不变，无CI/推送/发布。

## DEV-16 alpha.9本机矩阵/HTTP默认：2026-11-17

- [本轮记录](../verification/dev16-alpha9-local-matrix-20261117.md)：补同alpha.9 HTTP默认8/128/15000ms三轮：24超额拒绝、360排队超时、24在途取消，27HTTP2请求/额度复用及7类型负例通过；汇总八份同包记录，仅做候选身份核对，不冒充重跑。lazy未达、Network原生增长及平台/完整profile缺项分列。
- 下一项同alpha.9四生成入口运行/默认资源关联，随后核对RL与外部环境清单。180项完整E/AC不变，DEV-16/17开发中，SDK/归档/templ未改，无CI/推送/发布。

## DEV-16 alpha.9生产入口/冷暖：2026-11-17

- [完整记录](../verification/dev16-alpha9-entry-20261117.md)：同alpha.9重新生成313+3接口、四生产构建/360冷暖样本和732夹具请求通过；最终磁盘字节复核后静态/source达预算，lazy节省7999字节、full首载35724字节，两项未达，继续延期。保留首轮钩子计量失败，完整行为/平台仍未验。
- 全部69客户端JS同包匹配，重建前后生产SHA相同；旧数据/原失败保留。三方案两顺序冷暖各30次，类型正反例及资源闭包通过，不外推完整loader行为或全部操作调用。
- 下一步核对同包本机矩阵与DEV-16/17剩余证据；自然GC/整夜/RSS/后台、目标平台和真实后端仍未验。180项完整E/AC不变，无CI/推送/发布。

## DEV-16 alpha.9双组有限长时：2026-11-16

- [本轮证据](../verification/dev16-alpha9-long-comparison-20261116.md)：同alpha.9两独立Chrome进程完成180秒暖场/720秒观察，原600/720秒固定窗口：开启：本次JS/backing双窗口达标；从未开启：本次JS/backing双窗口达标；原生记录开启 21749→56400→104272；从未开启 0→0→0。保留沙箱首轮失败；完整长时/平台未验，SDK/归档/templ不改。
- 每组重新真实CLI生成/严格类型/生产，14个类型负例、21项窗口/堆图测试与两组完整CSV/摘要/判定复核通过；原函数与门槛不变，180项E/AC完整状态不变。独立安装/templ/SSR导航不在本次重复执行。
- 下一步同alpha.9生产入口/冷暖与本机矩阵核对；自然GC、后台/休眠、整夜、多日、RSS、最低/稳定版与Windows及真实后端仍未验证。DEV-16/17保持开发中，自有服务和Chrome均收尾，无CI/推送/发布。

## DEV-16 alpha.9流/helper保留链：2026-11-16

- [实际记录](../verification/dev16-alpha9-flow-20261116.md)：同alpha.9重新生成四组探针、30快照与28类型负例通过；SSE/WS关闭后清队列、helper原ID/Map/Set释放、五轮混合190HTTP/130WS留证。堆仍增长，完整长时/平台未验，保留工具失败，不改SDK/归档/templ。
- 同归档全部69客户端模块、四组实际CLI生成/严格生产和Chrome调用、14项堆图单测及旧证据只读回归通过；不是新安装或新的templ UI/SSR导航。旧失败与快照保留，自有服务和Chrome均收尾。
- DEV-16/17及180项E/AC完整状态不变；下一步同alpha.9开启/从未开启Network长时暖场及600/720秒原门槛复测。自然GC/后台/休眠/整夜/RSS、目标平台、真实后端仍未验；不引入CI/推送/发布。

## DEV-16 alpha.9逐组类型补验：2026-11-16

- [补验记录](../verification/dev16-alpha9-retention-types-20261116.json)：六组各7个负例及参数/原体/full/状态/错误模型正例严格通过，42负例均由实际声明约束；每组生产文件摘要不变，没有重新采集或替换34快照。
- 纠正此前只有刷新组有负例却按全部组概括的覆盖归属；首批保留链记录已提交78411ce，追加类型证据和修订，SDK/归档/templ不改。堆增长/未验证范围与E/AC完整状态保持，无CI/推送/发布。

## DEV-16 alpha.9迟到响应/资源/堆：2026-11-16

- [真实记录](../verification/dev16-alpha9-retention-20261116.md)：同alpha.9六组真实生成/严格生产与Chrome调用、34快照及14图测试通过；旧体策略/交付0，原ID与Map保留链释放；512/8/64及32MiB/默认30秒各三轮通过。堆仍增长，资源窗口主要可见code浅大小增量，长期未验。
- 两套真实安装依赖均与同tarball全部69客户端模块匹配；本轮是隔离生产探针，不冒充新templ双UI/SSR导航。SDK/归档/templ不改，首轮模块数假定失败保留，所有自有服务和Chrome收尾。
- 本机子项通过，完整E/AC和DEV-16/17保持；下一步同alpha.9流/幂等去重保留与完整profile/按原门槛长时观察。目标平台/真实后端/自然GC/后台/RSS仍未验，无CI/推送/发布。

## DEV-17 alpha.9共享所有权：2026-11-16

- [实际证据](../verification/dev17-alpha9-ownership-20261116.md)：同alpha.9三应用独立安装/生成、四bundle类型/生产与Chrome11HTTP/1WS通过；三种刷新卸载各single-flight，物理SSE/WS借用者释放与六次无效绑定零发网留证。完整平台/资源未验。
- SSR/独立接入阶段已提交b3f8d1d；本阶段归档SHA不变、SDK/templ不改，旧2.0.0仅作真实拒绝负例，无CI/发布/推送。
- 本机子项通过，DEV-16/17及完整E/AC保持；下一步同alpha.9迟到认证响应隔离与资源/堆profile。其他版本/realm、目标平台、真实后端及长期仍未验；所有自有服务和Chrome收尾。

## DEV-17 alpha.9 SSR/独立安装应用：2026-11-16

- [真实记录](../verification/dev17-alpha9-platform-20261116.md)：同alpha.9新SSR dev/production服务端零凭据/I/O、客户端12HTTP/2WS通过；三个应用各自冻结安装/CLI生成/严格生产及浏览器9HTTP通过。保留404/缺LF失败及无锁恢复，完整平台和资源未验。
- 归档/SDK/templ未改，固定SHA `0f5471891c0ac7cb6e639f99d05a4366911bc6854b3e3bdad5b823479f9c905b`；SSR新宿主、三个各自安装目录、生成/锁/构建摘要和客户端/服务端边界留证，服务与Chrome收尾。
- 本机子目标完成，DEV-16/17及完整E/AC保持；接续同alpha.9共享刷新和共享物理流所有权，再做迟到认证响应/资源。Windows/最低稳定浏览器/真实后端/长期仍未验，服务端SSR与跨窗口共享仍范围外，无CI/发布/推送。

## DEV-16/17 alpha.9生命周期/templ：2026-11-16

- [同包记录](../verification/dev16-alpha9-hosts-20261116.md)：同alpha.9新JS/TS安装、自动HMR/manual/销毁与卸载通过16GET/各21文件保护；templ双UI类型/生产/各8UI及各4请求、6生成器通过，6基线不变。完整资源/平台及同包SSR/多应用待验。
- 归档SHA `0f5471891c0ac7cb6e639f99d05a4366911bc6854b3e3bdad5b823479f9c905b`不变；SDK不改，alpha.8不重打，旧session/失败证据保留，自有服务与Chrome收尾。
- RuoYi8080本轮ECONNREFUSED；下一步同alpha.9 SSR客户端/独立多应用，再复验迟到认证响应与资源。最低/稳定浏览器、Windows、真实后端及长期仍未验。DEV-15已实现待验收，DEV-16/17与完整E/AC保持，无CI/发布/推送。

## DEV-17 能力诊断/alpha.9：2026-11-16

- [真实证据](../verification/dev17-capabilities-20261116.md)：alpha.8保留5/23满足精确断言与18项检查缺口；源码461ccf4统一预检，17项单测/656项回归、源码Chrome23项通过。
- 新alpha.9只打包一次，SHA256 `0f5471891c0ac7cb6e639f99d05a4366911bc6854b3e3bdad5b823479f9c905b`；新含空格TS宿主实际安装/invoke/生成/严格类型/生产及Chrome23项通过，缺失操作凭据/fetch/WS构造均0。原TS5112与认证夹具失败保留。
- Safari27.2原生会话因未启用远程自动化阻塞，未改设置；最低/稳定版浏览器、Windows仍未验。下一步同alpha.9独立JS、自动boot/HMR/manual/卸载及templ双UI，再补SSR/多应用/资源。alpha.8不重打、templ不改，DEV-16/17及完整E/AC保持开发中，无CI/发布/推送。

## DEV-17 alpha.8共享所有权/不兼容实例：2026-11-16

- [实际证据](../verification/dev17-alpha8-ownership-20261116.md)：四独立bundle strict/生产/Chrome11HTTP/1WS通过；A卸载、全部借用者取消与所有者销毁三种刷新边界各一次single-flight，原请求/新调用与迟到发布分开对账。
- 共享SSE/WS各一物理连接，A/B逐个卸载后主应用消费者继续，监听回调不再交给卸载者。三个alpha.8工厂分别拒绝真实2.0.0及序列化实例，共六次API_INSTANCE_INVALID、无效绑定零发网。
- SDK/归档/templ不改，四次构建/类型失败保留。DEV-16/17与完整E/AC保持；接续能力缺失诊断与目标浏览器/Windows矩阵，其他版本/realm、真实后端及长期资源仍未验。无CI/发布/推送。

## DEV-17 / DEV-16 alpha.8 SSR客户端/独立bundle：2026-11-16

- [真实证据](../verification/dev17-alpha8-platform-20261116.md)：新含空格SSR宿主同归档实际安装/生成/类型/生产，dev与production服务端零初始化/零协议请求，浏览器12HTTP/2WS成功。
- 独立三bundle strict/生产/浏览器9HTTP通过：借用API取消和订阅隔离、私有销毁与重新挂载、默认不回退及所有连接归零。SDK/归档/templ不改，保留安装/部署/CSP/provider夹具失败。
- 子项通过，DEV-16/17及完整E/AC不提前完成。接续共享刷新/共享物理流消费者卸载及多副本错误边界；目标平台、真实后端和长期资源仍未验。无CI/发布/推送。

## DEV-16 alpha.8开启Network对照：2026-11-16

- [真实记录](../verification/dev16-alpha8-network-20261116.md)：同归档/输入/生成/4个dist/Chrome157完成295轮暖场、1085轮720秒观察；含暖场52440HTTP/35880WS握手，所有协议断言及活动连接归零通过。
- 原600/720秒JS/backing窗口均达标；Network原生记录21691→56247→101448、embedder读数增长，不宣称浏览器/进程整体稳定。1085行CSV/三快照及同候选对照留证，旧组1119行只读复核。
- 子项完成，DEV-16/E/AC整体状态保持。优先SSR客户端/独立多应用bundle本机验收；owner关闭回收、整夜/自然GC/后台/RSS、目标平台及真实后端继续未验证。SDK/归档/templ不变，无CI/发布/推送。

## DEV-16 alpha.8生产入口/冷暖：2026-11-16

- [实际证据](../verification/dev16-alpha8-entry-20261116.md)：同包重建313+3接口，四生产构建、真实生成类型正反例、360冷暖样本/732夹具请求通过。只借templ实际安装依赖，不算新独立安装或全部接口执行。
- 静态/source满足本轮预算；实验lazy仅省8009字节（27.07%）且full首载35687字节，两项已测未达门槛，首期继续延期。SDK/归档/templ不变，完整E/AC状态保持。
- 下一步同alpha.8开启Network长时对照；整夜/自然GC/后台/RSS、平台/SSR客户端/独立bundle及真实后端仍未验证。无CI/发布/推送。

以下为各次历史记录，后续完成项以上方最新记录和本机矩阵为准。

## DEV-16 alpha.8有限长时/本机矩阵：2026-11-16

- [真实单组](../verification/dev16-alpha8-long-20261116.md)：按预登记never-enabled暖场287轮/180388ms，正式观察1119轮/720135ms；含暖场53428HTTP/36556WS握手，活动连接归零。600/720秒原窗口均达标，三份快照Network原生记录为0。
- [本机证据矩阵](../verification/dev16-alpha8-local-matrix-20261116.md)区分所有同包本机子项和未验范围；原alpha.7入口313接口/冷暖结果不自动升级为alpha.8。旧失败、未达标记录保留；本轮不是整个进程/整夜无泄漏证明。
- 14项图/窗口测试、旧CSV只读复核及本轮1119行CSV/哈希/窗口复核通过；新CLI/Orval/严格编译/生产与安装模块摘要留证，SDK/归档不变。完整E/AC状态不提前完成。
- 下一步优先同alpha.8入口体积/冷暖复验或开启Network对照；整夜/自然GC/后台/休眠/RSS、平台/SSR客户端/独立bundle和真实后端仍未验。无CI/发布/推送。

## DEV-16 alpha.8 HMR/manual/卸载：2026-11-16

- [双宿主实际证据](../verification/dev16-alpha8-lifecycle-20261116.md)：全新含空格JS/TS同归档安装、真实生成/类型/生产、自动HMR/slow迟到/manual声明HMR/默认销毁均通过；16条GET与实例ID/配置模块URL留证。
- 两宿主真实uninvoke保留包/文件并构建，显式迁移入口消费者后remove保留各21文件/框架依赖且构建。未承诺原源码零改动卸包后typecheck。旧session已备份，旧资源宿主SDK保留，当前新session=finished，自有服务/Chrome收尾。
- 归档/SDK不改，HMR/manual/卸载本机子项已补；完整E/AC状态不提前完成。下一步汇总DEV-16本机资源矩阵、补同包长期观察；平台/SSR客户端/独立bundle及真实后端继续未验证。无CI/发布/推送。

## DEV-16 alpha.8接收总预算/默认停滞：2026-11-16

- [真实三轮](../verification/dev16-alpha8-retention-20261116.md)：同alpha.8真实生成/严格类型/生产与18HTTP/12WS握手通过；32MiB精确边界保持open，追加256KiB拒绝，局部终止、健康连接/实例隔离及额度复用成功。
- 消费者显式64MiB/256条以隔离实例预算；生成SSE无limits覆盖，默认30秒实测30003.2/30002.0/30002.6ms，空闲对照不误判并继续交付。各轮连接归零，堆仍正增量479836至777120字节，不宣称无泄漏或平台期。
- 本轮子目标完成，归档/SDK不变，E/AC整体状态保持。下一步优先alpha.8 HMR/manual/卸载复验；完整生产profile、长期/自然GC/后台/RSS、平台/SSR客户端与真实后端继续未验证。无CI/发布/推送。

## DEV-16 alpha.8流资源五轮：2026-11-16

- [真实五轮](../verification/dev16-alpha8-stream-20261116.md)：同alpha.8安装包/CLI/Orval/严格类型/生产与190HTTP/130WS握手通过；16混合连接、16/64消费者、慢消费者隔离、消息/发送边界和HTTP/SSE/WS共用一次刷新留证。
- 五轮发送各4接受/20拒绝，服务端收帧对账；最终连接归零。显式GC后堆仍比起点高880124至1145824字节，不宣称平台期或无泄漏。旧主/对照流断言只读复核通过，不冒充新采集。
- SSE停滞150ms、恢复5000ms和reconnect=false为显式条件；下一步同alpha.8补32MiB总接收预算和默认30秒停滞/空闲对照。完整profile、长期/自然GC/后台/RSS、平台、HMR/manual/卸载与真实后端仍未验。DEV-16/E/AC状态不提前完成，归档/SDK不变，无CI/发布/推送。

## DEV-16 alpha.8关联512/8/64：2026-11-16

- [真实三轮](../verification/dev16-alpha8-total-20261116.md)：同alpha.8五source生成/严格类型/生产构建与293次协议HTTP通过；每轮512接纳与38拒绝、单槽归还、实例隔离，8共享工作实际寿命、single-flight和64失败记录/失效回收均符合样例。
- 显式1/2/3秒恢复期限不冒充默认刷新期限；512逻辑接纳不冒充物理并发。每轮及最终活动连接归零，前/后三轮显式GC读数仅为观察，不证明长期稳定或对象归属。归档/SDK不变，旧失败证据保留。
- 下一步同alpha.8流连接/消费者/缓冲/发送及跨协议关联；完整profile/长期/自然GC/后台/RSS、平台、HMR/manual/卸载与真实后端继续未验证。DEV-16/E/AC状态不提前完成，无CI/发布/推送。

## DEV-16 HTTP默认8/128/15秒：2026-11-16

- [同alpha.8实测](../verification/dev16-http-defaults-20261116.md)：不同query下HTTP2三轮峰值8，每轮接纳128、超额8拒绝、排队120按默认15秒超时，在途8取消后复用成功。27条实际HTTP2请求；只覆盖origin HTTP边界，总请求期限显式60秒。
- 同URL两轮未达8、不同query首轮检查器batch字段错误均保留；底层同URL原因未确认，不标成缺环境，也不计通过。最终三轮独立目录已通过，SDK与alpha.8归档不改。
- 真实包内CLI/Orval生成、严格类型/生产及默认/完整body调用通过。下一步同alpha.8关联512/8/64及流默认矩阵；长期/自然GC/后台/RSS、平台、HMR/manual/卸载继续未验证。DEV-16/E/AC仍开发中，无CI/发布/推送。

## DEV-16 幂等/去重堆阳性分析：2026-11-16

- [实际证据](../verification/dev16-helper-positive-20261116.md)：11月15日同alpha.8的16阶段采集已完成原ID、保留路径和Map/Set成员复核；真实生成/严格类型/生产构建及6次HTTP调用通过。单个/全部等待者取消、上下文release/destroy及unknown显式重试符合本样例预期。
- 首轮无头断连未产生预期拒绝，12份快照与两次POST记录保留；通过组正文截断得到API_PARSE_FAILED，unknown后由宿主显式同key重试，服务缓存重放。重发来源未精确验证，不能归因SDK自动重试。
- 14项图/成员/队列路径测试和旧HTTP/认证快照只读复核通过；没有重新采集旧场景、重打归档或改SDK。未使用弱模板数量证明活动泄漏。
- 本轮子目标完成，DEV-16/E/AC整体状态不变。下一步默认profile完整校准；自然GC/长期/后台/RSS、平台矩阵、alpha.8 HMR/manual/卸载、真实服务持久化幂等继续未验证。无CI/发布/推送。

## DEV-16 alpha.8同包复验：2026-11-15

- [实际证据](../verification/dev16-alpha8-20261115.md)：alpha.8同SHA完成独立JS/TS安装/生成/Chrome自动boot、20份迟到响应快照和templ双UI类型/生产/UI/请求；旧体进入策略与最终交付均为0。alpha.7冻结，DEV-16/完整平台及资源矩阵仍未完成。
- 归档只打包一次，基线99f864b含修复20c8d45；SHA256为64d10ecb4776d363a10308613d741537810850e276d4b5a92689400e597e1499。templ/vendor保存同字节文件；三宿主关键执行模块与归档一致。
- 独立JS/TS含空格路径首次prepare/invoke/文件保护、包内CLI/严格类型/生产及HTTP/SSE/WS/helpers通过；Chrome自动boot和工厂调用通过。独立/templ依赖各10份迟到快照：策略旧体0、成功交付0。
- templ双UI类型/构建、原有UI各8项、页面各4次HTTP通过；6份基线不变，报告Vue影响不可用/ruoyi partial保持原义。双方自有服务和Chrome已收尾。
- 本轮指定子目标完成，DEV-16/E/AC不提前整项完成。下一步幂等/去重堆阳性及默认profile完整校准；新候选HMR/manual/卸载、整夜/自然GC/后台、Windows/其余浏览器/SSR客户端继续未验证。无CI/发布/推送。

## DEV-16 迟到业务响应与解码隔离：2026-11-15

以下为alpha.8之前的历史状态；其中新候选待验事项已由本页最新alpha.8记录完成，其他未验范围继续保留。

- [实际证据](../verification/dev16-late-positive-20261115.md)：同alpha.7/Chrome十阶段迟到响应拒绝最终交付，但半响应旧体曾进入宿主策略；源码已补解码后会话/取消校验，45项恢复及639项完整回归通过。旧归档不变，修复后新候选/Chrome/templ仍待验。
- 已安装alpha.7真实生成API、严格类型/生产构建及10份快照：两组AUTH_RECOVERY_FAILED:stale、0次最终成功交付/刷新/重放，QueueCall在实际响应结束后释放，实例可继续调用。半响应组旧体进入策略1次是旧包的真实缺口。
- 源码修复：解码后、进入策略和构建响应/错误副本前复查会话/取消/期限；校准后的默认/完整响应旧源码2失败、修复后45项恢复/639项完整回归通过，check:source通过。不能用源码回归冒充旧tarball已修复。
- **最高优先级**：准备递增的新候选（不得重打alpha.7），复验同包首次安装/生成调用、两组Chrome迟到响应和templ；修复后新候选/Chrome/templ当前未验证。
- 随后补幂等/去重上下文阳性；默认profile完整校准、整夜/自然GC/后台、Chrome156与其余浏览器/Windows/SSR客户端仍未验证。E/AC保持开发中，无CI/推送/发布。

## DEV-16 成功刷新/同实例上下文失效：2026-11-15

- [实际证据](../verification/dev16-auth-positive-20261115.md)：同alpha.7/Chrome157.0.8103.52完成成功刷新与同实例上下文失效十阶段堆对照：成功Task释放，有效Record保留至失效；迟到回调阻断后Task/失效Record释放，同实例新会话调用成功。13项单测及旧HTTP/WS/SSE只读回归通过；幂等/去重、长期和平台仍未验。
- 真实生成API验证默认原体、withResponse及类型正反例；第一轮3个401共享一次刷新、各重放一次。Task完成后释放，Record在有效会话中保留，失效通知后Record和订阅清理，instance仍ready。
- 第二轮同实例/同provider使用新epoch，失效后3个AUTH_EXPIRED:stale且不重放；Task和失效Record保留到宿主Promise实际结束，迟到发布被拦截。随后新epoch/新凭据调用成功，状态/队列原ID始终一致，宿主释放后消失。
- 10份快照及11次协议GET留证；不解码smi许可计数、不宣称全局无泄漏。SDK/同归档不变，E/AC保持开发中。
- 下一步补幂等/去重上下文阳性及已发业务响应迟到对照；默认profile完整校准、整夜/自然GC/后台、Chrome156与其余浏览器/Windows/SSR客户端仍未验证。无CI、推送或发布。

## DEV-16 HTTP/刷新生命周期阳性：2026-11-15

- [实际证据](../verification/dev16-http-positive-20261115.md)：同alpha.7/Chrome157.0.8103.52完成HTTP与刷新八阶段阳性：排队取消不发网，销毁调用终止与宿主回调实际结束分开，Task/Record原ID按阶段释放；10项单测及WS/SSE只读回归通过。成功刷新/上下文/整夜/平台仍未验。
- 本日实际生成调用和八份快照，HTTP三个调用只有一条到达服务端；401三调用共享一次refresh，destroy后订阅归零、三个API_ABORTED，未完成Task/失效Record保留到宿主回调实际结束。释放宿主根后实例/队列原ID消失。
- 一个AllocationSite候选始终单列；不解码smi数值，不声称直接测得许可计数或全进程稳定。SDK/归档未改，180项E/AC状态不提前完成。
- 下一步优先补成功刷新及同实例上下文失效的堆保留链，再补幂等/去重阳性；整夜/自然GC/后台、Chrome156、Windows/其他目标浏览器/SSR继续未验证。无CI、推送或发布。

## DEV-16 SSE对象指纹阳性校准：2026-11-15整理

- [实际证据](../verification/dev16-sse-positive-20261112.md)：整理11月12日SSE四阶段快照：state/hub/直接队列帧为0/0/0→1/1/3→1/1/0→0/0/0；原始弱候选0/10/1/1独立保留，模板不冒充消息，实际ID释放已核对。9项单测和WS只读复核通过；其他对象/平台仍未验。
- 浏览器采集在11月12日完成，本次复核既有快照，不冒充11月15日重跑。真实生成SSE调用、独立严格类型和生产构建已有证据；CLI内置宿主影响检查缺tsconfig，仍保留未完成提示。
- 关闭后宿主仍持有实例/Hub是预期；9个非模板候选关闭后消失，宿主释放后state/Hub实际ID消失。模板仍存在不判泄漏。SDK与同alpha.7归档未改。
- 下一步补HTTP/认证恢复等关键对象的阳性和生命周期对照；Chrome156同条件、整夜/自然GC/后台/跨平台及全进程RSS继续未验证。DEV-16/E/AC状态不提前完成，无CI/推送/发布。

## DEV-16 WS对象指纹阳性校准：2026-11-12

- [实际证据](../verification/dev16-positive-20261112.md)：Chrome157同alpha.7完成WS堆指纹阳性/关闭/宿主释放四阶段：state/hub/frame为0/0/0→1/1/3→1/1/0→0/0/0，按实际ID验证；其他协议/平台仍未验。
- 真实包内生成/严格类型/生产构建、1次ticket与1次WS握手通过。关闭后宿主仍持有实例/Hub是预期；释放根后实际ID消失，不能把“destroy后仍可达”直接当SDK泄漏。
- 下一步SSE及其他关键对象阳性校准；Chrome156同条件、整夜/自然GC/后台/跨平台和全进程RSS继续未验证。旧首启未达标记录不改，DEV-16/E/AC保持开发中，无CI/发布/推送。

## DEV-16延长暖场复测：2026-11-12

- [实际复测](../verification/dev16-extended-20261112.md)：enabled：两个固定窗均达标（600秒=observed-window-plateau，720秒=observed-window-plateau）；never-enabled：两个固定窗均达标（600秒=observed-window-plateau，720秒=observed-window-plateau）。累计103018协议HTTP/70486WS握手；暖场和观察耗时、两个固定判定、CSV及六快照均留证。
- 本机Chrome157，上轮为156，不能把差异只归因于暖场；156同条件复测未验证。旧未达标结果保留；整夜/自然GC/平台矩阵/真实后端和指纹阳性校准仍未验证。SDK/default profile/lazy决定未改，DEV-16/E/AC继续开发中。

## DEV-16持续压力与Network owner对照：2026-11-09

- [本轮证据](../verification/dev16-long-20261109.md)：同alpha.7原生产dist，独立Chrome156/直接CDP三组各至少600秒，enabled=974轮、disabled=945轮、never-enabled=916轮；累计108490协议HTTP/74230WS握手，每轮和最终活动连接归零，原始堆保持忽略。
- 开启组本窗未稳定、同页关闭组本窗JS/backing达标、从未开启组本窗未稳定。Network记录enabled末72636条，异会话disable后72636条，实际owner关闭后0条，关闭后/从未启用持续压力末仍为0；原生增长与JS平台分开，不作为整个进程RSS或无限期稳定证明。
- 下一步优先延长首启/从未启用组的暖场与持续观察，复测严格平台；再补整夜/多日、后台/休眠、最低/稳定浏览器、Windows/SSR客户端及真实后端缺口。A/C为本窗已测未达门槛，不写成缺环境未验证；SDK对象指纹阳性校准和完整协议矩阵仍未验。DEV-16/E10/E24/E25及E/AC/F继续开发中，SDK/默认值和暂缓lazy不变，无CI/发布/推送。

## DEV-16真实堆快照与保留链：2026-11-09

- [本轮证据](../verification/dev16-heap-20261109.md)：审批已允许执行；修复驱动动态import不受CLI VM支持的问题后，同alpha.7生产dist取得warm/repeated/inspector-cleared三份快照，原始堆只存忽略目录。六轮228次协议HTTP/156握手，结束活动连接归零。
- 2轮暖场后再4轮快照浅大小增196248字节，native/code分别增110868/76748。实际DevToolsSession→InspectorNetworkAgent→NetworkResourcesData持有ResourceData；清控制台/Log/Timing后PerfTiming/ConsoleMessage归零，Network记录仍451个。新增156个Object/Array均有AllocationSite路径，不直接当活动SDK实例；不能将快照浅大小与usedSize混算。
- 本批指纹/计数未发现SDK活动实例/消费者/帧递增证据；不据此证明所有场景无泄漏。当时下一步为持续压力平台期/Network-agent关闭对照，现见本页最新记录；更长时段/平台/真实后端继续待验；旧无快照批次不能按本批字节追溯归因。DEV-16/E10/E24/E25及E/AC/F仍开发中，SDK/默认值和暂缓lazy不变，无CI/发布/推送。

## DEV-16接收总预算与默认停滞：2026-11-09

- [本轮证据](../verification/dev16-retention-20261109.md)：同alpha.7/Node22/Chrome156，实例默认33554432字节接收预算在精确边界保持open，新增262144字节被拒绝；消费者显式64MiB/256条，不冒充全默认配置。同实例健康连接、独立实例和新连接继续可用。
- 生成SSE无limits覆盖，约30002.1ms报默认30000ms停滞错误，空闲对照保持open并继续交付。实际包内生成、严格类型和生产构建通过，6次协议HTTP/4握手，结束活动连接归零、控制台0错误/警告；未重新验证RuoYi健康或有效token。
- 当轮堆快照启动因自动审批usage limit未执行，未绕过审批；本轮已恢复执行并取得快照/选定路径，见本页最新记录。旧批次的精确对象归因仍不能追溯。长期混合压力、目标浏览器/Windows/SSR客户端和真实后端缺口继续未验证。
- E10/DEV-16/E24/E25及E/AC/F继续开发中；SDK、候选和默认值不变，首期暂缓lazy，无CI/推送/发布。

## DEV-16流默认边界与重复堆：2026-11-09

- [本轮证据](../verification/dev16-stream-20261109.md)：同alpha.7主/对照各5轮，默认16混合连接、16/64消费者、128条/1MiB慢消费者隔离、256KiB消息和SSE64KiB行边界通过；真实发送每轮4接受/20拒绝，HTTP/SSE/2WS共享1次刷新。
- 每批190次协议HTTP/130握手，均归零；原产物默认模式隔离回归60/2通过。主批暖场后堆增268932、Timing清理对照增272868字节，未定位对象；不能宣称无泄漏。150ms停滞是显式覆盖，不代表默认30秒验证。
- 当轮后续为堆保留链、实例32MiB接收预算/默认30秒计时及完整平台/真实服务；32MiB/30秒现已补本机证据，见本页最新记录。E10/DEV-16/E24/E25及E/AC/F继续开发中，默认值不改、首期暂缓lazy，无CI/推送/发布。

## DEV-16实例总额/共享工作推进：2026-11-09

- [本轮证据](../verification/dev16-total-20261109.md)：同alpha.7五source/五origin、550调用接纳512/拒绝38，单个归还/复用和独立实例通过；默认8共享工作在取消/超时后仍占额、实际结束后可复用，single-flight和默认64失败上下文/显式失效/销毁通过。
- 主批100次协议HTTP（不含控制/静态），其中挂起12/峰值5；62次离散堆采样起点2124924、观察最大7088044、结束GC后2962712字节，正增量837788保留，原因未确认。公共工具改为profile，原单source在隔离目录实际回归，历史证据不重写。
- 下一步完整P0流/原生发送压力、跨协议共享及重复堆/保留对象调查，再补平台/真实后端。完整E10/DEV-16/E24/E25/E/AC/F未验收；首期暂缓lazy、SDK默认值不改，无CI/推送/发布。

## DEV-16入口行为/容量推进：2026-11-09

- [本轮证据](../verification/dev16-runtime-20261109.md)：同alpha.7包内CLI生成八operation，严格类型/生产构建和真实Chrome四入口通过；code500默认原体、完整HTTP、认证覆盖/关闭、规范匿名、422/401/parse/取消、工厂销毁无回退有实际网络证据。
- 160调用中128接纳、32明确拒绝；128取消含排队，服务端仅6个P0请求/挂起峰值3。取消/3轮复用/销毁归零，以及SSE2连接拒绝复用、WS4消息消费者溢出/新连接通过；最终60次HTTP/2握手。首次资源夹具认证假设错误已留证和禁网负例，不改SDK。
- 下一步512实例总额/共享工作、流P0/发送压力、长期堆/GC及平台补验。混合静态/动态页不当独立冷loader验收；首期暂缓lazy不变。完整E10/DEV-16/E24/E25/E/AC/F未完成；默认值不改、实验服务收尾，无CI/推送/发布。

## DEV-16完整规范生产推进：2026-11-09

- [本轮证据](../verification/dev16-full-20261109.md)：同alpha.7生成full313加demo3接口，四方案生产对照；修正前/后各360次实际Chrome双顺序冷暖导航，正式复验732次明示夹具请求，严格生成树/选定宿主类型正反例通过。
- 保留条件import导致full被预加载的反例；独立loader复验隔离后，C较B仅少8006字节，未达8192；full首次新增35689超32768。B满足本轮体积/本地首结果预算，首期暂缓正式lazy，保持静态/source主路径。SDK/归档/资源默认值不变。
- 下一步静态/source行为、错误/认证/并发等价性补验和HTTP/SSE/WS资源压力、峰值/释放校准。完整E10/DEV-16/E/AC/F未完成，平台/真实认证缺口保留；RuoYi运行、实验服务已收尾，无CI/发布/推送。

## DEV-16冷暖推进：2026-11-09

- [本轮记录](../verification/dev16-browser-20261109.md)：Chrome156对同一alpha.7五接口生产产物完成三方案冷暖各30，共180导航；366次本地协议请求含6次暖场。暖JS传输全部为0，code/参数校验通过。
- 真实验证码高频触发HTTP200/code500限流，失败批排除并保留，不关闭/绕过限流；RuoYi保持运行。完整规范同包pull/apply生成313接口，是大样本前提而非大样本性能结论。
- 当时下一步为313接口生产/冷暖与独立source首传闭包，现见上方完整规范实验；行为等价性与资源峰值/释放仍待验。DEV-16/E10及完整E/AC/F仍开发中，不输出正式lazy、不改profile，无CI/发布/推送。

## DEV-16开始：2026-11-09

- RuoYi已用原Java21/dev/jar恢复，Docker原MySQL/Redis运行；实际8080/OpenAPI200、公开验证码HTTP200/code200，保持服务运行，不宣称鉴权成功。
- [首轮生产实验](../verification/dev16-production-20261109.md)按预登记预算比较同alpha.7的baseline/A静态/B source/C lazy原型，保留完整import图和压缩数据。五接口样本的lazy节省未达筛选条件，不作最终采用/延期决定。
- DEV-16/E10转开发中。下一步冷暖30次与真实调用等价性、大规范、资源峰值/释放校准；默认profile不改，完整E/AC/F未验收，无CI/发布/推送。

## 接续实施：2026-11-09（alpha.7浏览器/卸载与templ）

- [本轮证据](../verification/rebuild-alpha7-browser-templ-20261109.md)：同一bcb193e8归档在真实Chrome156完成默认/独立实例、HMR、慢准备/迟到、manual及销毁，9次GET；两宿主真实uninvoke/remove保护和显式迁移后构建通过，session已finished。
- templ已升级同一alpha.7并保存vendor/锁/生成物；双UI类型/生产构建、原有UI各8项、实际四模式合计8次HTTP通过。generate保持6份基线字节，Vue宿主影响检查不可用及ruoyi客户端partial保留。8080本轮连接失败，不刷新真实后端成功结论。
- 下一优先级DEV-16静态/source/lazy生产对照与资源校准，再补本机可执行的平台/多应用/浏览器协议。DEV-14/E21/完整E/AC及F未完成；最低/稳定浏览器、Windows、SSR客户端和真实认证/幂等等未验。无CI/发布/推送，测试服务已收尾。

## 接续实施：2026-11-08（alpha.7首次归档与独立宿主）

- [同包验证](../verification/rebuild-alpha7-install-20261108.md)：ed21845首次打包alpha.7，SHA256为bcb193e88e369fad6a0bce87ea2ba466a6c74c7270926b0c5cc521efba0a5328。JS/TS含空格宿主prepare/invoke/配置保护/包内CLI/strict类型与生产构建通过。
- 从宿主node_modules实际加载SDK和生成API，新增投影/原体、batch/幂等header、SSE与原生Node22 WS/ticket合计18次HTTP及2次握手通过。明确window.location shim，不算浏览器/SSR验收。归档未覆盖重打。
- 下一步同包浏览器、HMR/销毁/卸载复验及templ双UI；templ仍alpha.6。DEV-14/E21/DEV-17和整轮继续未完成；跨平台/最低与稳定浏览器/资源/真实后端未验范围保持，无CI/发布/推送。

## 接续实施：2026-11-08（DEV-14嵌套投影与协议）

- [本轮补验](../verification/rebuild-nested-projection-20261108.md)：共享嵌套联合/optional/null的map已保持字段关联，严格可选模式开/关、数字对象键/深层/独立节点通过真实Orval/宿主/HTTP验证。128分支实际生成编译，256分支前置拒绝。
- range/default成功投影、HEAD/205无体、422/default错误原体、SSE不套JSON投影、自定义JSON转换与手写http原体/unknown均有实测。89专项通过；E21/DEV-14保持开发中，不把局部样本当完整交叉矩阵。
- 下一步统一alpha.7新tarball、独立宿主与templ双UI；尚未打包，templ仍alpha.6。平台/最低与稳定浏览器/SSR客户端、完整E21/压力与真实后端幂等继续未验证。无CI/发布/推送。

## 接续实施：2026-11-08（DEV-14 可选投影）

- [本轮源码与实际生成验证](../verification/rebuild-projection-20261108.md)：有限语法/原名/Pointer/可选与null/分页map/根组合、同源类型与执行、策略及错误边界、正式CLI生成影响和只读基线均有局部证据。
- DEV-14仍开发中，E21与AC-91–AC-100进入开发中。嵌套多字段map共用联合/可选/null中间值时，当前明确拒绝，不能把字段联合打散后假装准确。E/AC无整项验收。
- 后续补组合/协议验收，再统一新tarball在独立宿主与templ双UI联调；alpha.7尚未打包，templ仍alpha.6。最低/稳定浏览器、Windows、完整E21/压力及真实后端幂等仍未验证，无CI/发布/推送。

## 接续实施：2026-11-08（DEV-13 批量/去重/幂等）

- [源码及真实生成验证](../verification/rebuild-helpers-20261108.md)：包根导出allSettledLimited/createOperationContext；显式dedupe join/reject、固定输入与key、认证来源/会话约束、未知结果保护、必填header单一注入槽已有局部证据。
- DEV-13/E9进入开发中。18项任务当前为1项已验收、3项已实现待验收、12项开发中、2项待开发；E/AC仍无整项验收。旧alpha.6与本轮alpha.7源码分开，templ未改动。
- 后续优先DEV-14高级投影，再统一新tarball、独立宿主/templ、资源/平台与交接。真实RuoYi幂等、持久化/关键事务崩溃/多服务实例并发、目标浏览器与跨系统未验；本轮无CI/发布/推送。

## 接续实施：2026-11-08（DEV-12 WS/ticket）

- [本轮源码验证](../verification/rebuild-ws-20261108.md)：新增真实/ws入口；独立ticket POST复用HTTP/Ky认证/错误/安全恢复，控制请求有限接纳和队列优先但不突破origin并发。原生握手不猜HTTP状态，4401最多一次恢复/新票/重连，4403终止；消息/心跳/发送与实例销毁有界。
- 28项WS专项与515项完整回归通过；真实Orval生成HTTP/SSE与两WS共享一次凭据刷新，各自取票。Chrome156源码宿主已验证七组协议/隔离行为；容量替身和Node位置shim分开计证，不冒充目标平台或新包安装。
- [服务端契约](../development/request-api-ae-websocket-server-contract.md)补签发/原子消费/代理/Origin/错误/关闭码及日志边界。原生浏览器失败握手可能在DevTools显示query ticket，SDK不能改写；持久化证据已脱敏。
- DEV-12与E/AC仍开发中；AC-125/126/127/146有实际局部实现，转开发中。alpha.7未打包、templ仍alpha.6；真实后端ticket/生产代理/跨平台/最低与稳定浏览器及完整E24/E25待验。继续DEV-13/14后统一候选联调，无CI/发布/推送。

## 完成情况核对与当前优先级：2026-11-08

- [本轮核对与验证](../verification/rebuild-progress-audit-20261108.md)：18项任务现为1项已验收、3项已实现待验收、11项开发中、3项待开发。26项E和154项AC均未整项验收；AC-62/63及DEV-17根据已有局部证据改为开发中，补齐机器台账1.24–1.27修订历史。
- 已优先修复36项严格源码诊断及playground旧入口引用，未降低编译选项；新增check:source纳入test:rebuild。Node22完整typecheck、SDK/playground生产构建和487项重构回归通过。此前“36项未修复”属于历史状态。
- 下一步：DEV-12 WS/ticket/跨流认证 → DEV-13批量/去重/幂等 → DEV-14高级投影 → 新包独立宿主与templ → 资源/平台/交接。alpha.7仍未打包，templ仍是alpha.6；本轮不新增后端/浏览器/平台验收，不进入CI，不发布或推送。

## 接续实施：2026-11-08（SSE客户端类型比较）

- [实际类型比较验证](../verification/rebuild-stream-types-20261108.md)：已识别HTTP/SSE ABI同程序比较，参数元组/字面量、.stream签名、协议转换及unknown消息均有真实生成证据；声明层显式TEvent泛型另作探针，不能宣称生成器已有消息推断。正式CLI实际宿主提示/采用和只读基线继续验证。
- 已补真实旧调用，方法赋值通过不再掩盖新增必填参数导致的调用失效；规则profile升级1.4并纳入HTTP分面模块。未知ABI/any/预算、依赖、历史缺口仍partial/failed；不新增CI或采用门禁。
- alpha.7未打包、templ原alpha.6不变。WS/ticket、完整流认证及平台/新包/宿主验收仍待做，DEV-12/E/AC保持开发中；扩大严格项目检查仍有既有36项诊断。

## 接续实施：2026-11-08（DEV-12 生成SSE）

- [生成SSE与宿主调用](../verification/rebuild-stream-generated-20261108.md)：真实Orval参数/模型、静态/source/实例三入口、严格宿主类型正反例、三方言协议调用和正式CLI采用/只读基线重生成通过；6专项、478回归。宿主使用生成`.stream`，无需手写路径和method。
- 消息unknown，不把HTTP schema猜成消息DTO；混合媒体/状态等技术缺口有定位诊断。SSE客户端完整差异比较仍partial，已有HTTP比较及实际宿主类型提示保留。
- alpha.7仍未打包，templ原alpha.6不变；WS/ticket/跨流恢复、新包/浏览器/templ与平台待做，扩大严格检查仍有既有36项诊断。DEV-12/E/AC继续开发中，无CI/发布/推送。

## 接续实施：2026-11-07（DEV-12 SSE）

- [SSE源码与有界消费者](../verification/rebuild-sse-20261107.md)：24项专项、472项完整回归及生成声明类型正反例通过；DEV-12转开发中。SSE握手复用Ky/HTTP，解析、共享存储、多消费者、背压/停滞、Last-Event-ID、终止与安全重放已形成Node22本地协议证据。
- 源码版本alpha.7尚未打包，templ的alpha.6归档保持不变；生成`.stream`、WS/ticket/跨流认证、真实新tarball、浏览器/templ和平台验收仍未完成。
- 扩大严格整项目检查未通过：6443a66基线和本轮都是36项诊断，新增0；后续工程检查需处理，不以build/check:cli通过替代。未推送/发布，不进入CI。

## RuoYi恢复后的真实后端补验：2026-11-07

- [RuoYi恢复后真实补验](../verification/rebuild-ruoyi-live-20261107.md)：templ@4849d70a继续使用原alpha.6。8080真实OpenAPI3.1读取288个path、仅生成验证码/用户信息两项；双UI类型/生产构建、真实生产调用与原有UI各8项通过，Naive开发代理实测。
- 无凭据AUTH_CREDENTIAL_MISSING发网前拒绝；公开验证码200；显式诊断保留HTTP200/code401；宿主source策略映射AUTH_REJECTED。后端实际状态/data:null与声明存在差异，不宣称成功用户模型已验证；SDK未改码/重打包。
- 当前8080不可达限制解除。有效token/登录成功/真实刷新、平台与最低/稳定浏览器、SSR客户端、完整生成器及后续流/投影仍未验证，DEV-15与E/AC/F保持未完成。测试服务已停，用户启动的RuoYi/依赖保留。无CI/发布/推送。

## 接续实施：2026-11-07（DEV-15 templ）

- [DEV-15 templ接入](../verification/rebuild-templ-20261107.md)：templ新建feat/nds-api-rebuild，提交3bef4948；使用AE@759c79c的alpha.6同一tarball，vendor/锁/生成API/基线随Git保存。旧手工初始化和逐接口client已删除，自动boot配合静态生成门面。
- 双UI宿主/真实生成类型正反例、生产构建、开发/生产16次HTTP和原有UI套件各8项通过；独立协议样例覆盖参数、完整响应、HTTP422和Blob，生成器5/治理10通过。SDK源代码及归档未变，本轮AE侧只同步文档/台账，不重新宣称448项回归已执行。
- DEV-15已实现待验收，完整E/AC/F及后续流/投影候选保持未完成。启动前8080不可达已由上节解除；Windows/Linux/最低与稳定浏览器矩阵、SSR客户端、真实鉴权和完整新工程安装矩阵未验证。接续DEV-12/13/14，再在templ复验；无CI/发布/自动推送。

## 接续实施：2026-11-07（DEV-11安装与自动boot）

- [安装与自动boot证据](../verification/rebuild-install-20261107.md)：alpha.6同一tarball完成JS/TS含空格独立宿主首次prepare/invoke、配置保护、实际CLI/Orval、strict类型正反例与生产构建。Chrome156真实9次HTTP验证自动/manual、HMR所属实例销毁、独立实例存活和迟到准备失效。
- 真实uninvoke/remove保留用户文件、生成API、基线/报告及共享框架；显式迁移消费者后卸包构建通过，不宣称保留SDK import的源码卸包后仍能类型检查。20专项/448串行回归留证，早期候选和并行构建失败保留。
- DEV-11已实现待验收；E12/E13/E18仍开发中。Windows/Linux/其他架构、最低与稳定浏览器矩阵缺本轮环境；SSR客户端实际宿主/templ接入尚未执行。接续DEV-15真实候选接入与DEV-12流协议；完整SDK/E/AC及F阶段未完成，无CI/发布/自动推送。

## 接续实施：2026-11-07（DEV-10 HTTP认证恢复）

- [恢复与安全重放证据](../verification/rebuild-recovery-20261107.md)：默认关闭、同实例/context/epoch单任务、失败版本保留，原请求与实际共享工作分开记账。42专项、428项Node22回归通过；两source/两origin真实生成/严格宿主/18次HTTP，5次独立刷新，服务端只执行1次明确授权写操作。
- 覆盖不同上下文/实例、迟到401、显式200认证错误、会话切换、单个/最后等待者取消、原请求总超时与刷新超时、不合作回调、满额、销毁、流体拒绝重放及再排队检查；原始错误模型和数据类型保留。
- DEV-10 HTTP源码已实现待验收，E8/E25及整轮仍开发中。下一步DEV-11安装/自动boot，之后DEV-12接通SSE/WS/ticket共用协调器。新包、真实浏览器/Cookie、Windows、templ及真实后端刷新未验证；无发布/CI/自动推送。

## 接续实施：2026-11-07（DEV-09认证）

- [认证接入证据](../verification/rebuild-auth-20261107.md)：要求链和材料来源链独立、首期scheme/adapter、原始scheme引用身份/脱敏与配置保护进入实现；31项专项，真实两source/两origin/24次HTTP，386项Node22回归。
- 只换provider不抹掉匿名/规范要求，只换requirement保留命名provider；自定义材料可经显式adapter接管标准scheme，mTLS仍诊断不支持。错误分类、取消/实际回调占额和helper延迟读取已验证。
- DEV-09整体仍开发中，浏览器Cookie/跨站/最低版本及真实后端凭据未验证。下一步DEV-10刷新协作和DEV-11安装/自动boot；流/投影/新包/templ仍待完成。无CI/自动推送或发布。

## 接续实施：2026-11-07（E17本地样例）

- [E17本地证据](../verification/rebuild-e17-local-20261107.md)：F01–F38有已声明本地样本/工作流，118对Swagger2/OAS3.0/3.1规范，真实生成/宿主类型正反例，24次规范更新请求＋5次配置请求；355项Node22回归。
- 修复方言切换缺少接口/方向提示及历史缺输入快照不能到达partial；规则1.3.0、真实历史/引擎故障/本机OS禁网留证。generate不补历史，工具切换L4保守CODE_REVIEW。
- DEV-07/E17仍开发中。Windows/Linux/其他架构、新包离线安装与真实升级版本对未验证；高级投影、安装/自动boot、templ和其余D–F待实现，不归咎于环境或提前验收。无CI/发布/推送。

## 接续实施：2026-11-07

- [完整客户端类型比较](../verification/rebuild-client-types-20261107.md)：DEV-07在已知HTTP生成ABI范围完成签名/参数、TData/TBody/状态关联、错误及公开DTO比较，检查真实字面量/读写消费；同一当前依赖下直接用实际G，历史/宿主/未知类型分别报告。223项Node22回归，真实规范采用/宿主类型/8次HTTP留证。
- complete限于明确ABI/编译器profile，不证明任意条件类型或运行时行为；技术Worker失败为failed、未知/预算为partial。合法采用/只读generate不新增门禁，完整E17/平台/投影生成和D–F、新候选/templ仍未完成，无CI/自动推送。

## 接续实施：2026-11-06

本节按最近在前记录各阶段事实；下方较早的“待完成”保留当时语境，接续以最新条目和任务总表为准。

- [方向性规则与变化报告](../verification/rebuild-direction-report-20261106.md)：DEV-07实现有界包含证明/已校验反例、共享双向聚合、具体REVIEW、认证/状态覆盖、Swagger原文映射和报告语义校验；真实规范变更/Orval/类型/HTTP和205项回归留证。完整client/F样本、E17平台分发、安装/templ仍未完成，不进入CI或自动采用。

- [请求体与参数编码](../verification/rebuild-request-input-20261106.md)：DEV-05补encoding计划、JSON/文本/文件/表单及path/query/header/content，保留认证query和输入错误来源；真实生成调用、类型/HTTP/CLI及162项回归有本机证据。浏览器不可表达能力明确拒绝，复杂结构/完整规则、投影/安装/templ仍未全部完成。

- [多媒体响应](../verification/rebuild-response-media-20261106.md)：DEV-05补全部媒体联合、状态/解码与错误守卫及HEAD/204/205；真实CLI、OAS3.0/3.1/Swagger2、类型正反例及HTTP有局部证据。完整请求媒体/encoding/参数、投影/方向规则和E11/新包/templ仍未完成。

- [Git文本与事务](../verification/rebuild-git-text-20261106.md)：项目持久化/实际工作树双检查覆盖源码、选定基线及归档报告；真实Git checkout、规则漂移/只读基线/无Git恢复有本机证据，FIFO读取阻塞已修复。完整E6/E14、Windows/安装/templ仍未完成。

- [缺省ID与分组调用](../verification/rebuild-operation-ids-20261106.md)：用户确认内部全路径ID与公开短名分离；实现来源报告、共享Path Item上下文、标准校验及Orval隔离视图适配。真实类型/请求/错误和后端补ID后锁定名有本机证据；完整媒体/规则、Git LF及安装/templ仍待完成。

- [集合与外部引用稳定性](../verification/rebuild-source-stability-20261106.md)：按实际结构稳定required/parameters/根tags，保留有序数组及字面量；按最终表示/目标Pointer生成稳定标识，并联动引用与原文对象位置。真实CLI/Orval验证等价重排无候选/代码变化、新增更早引用不改旧模型；完整结果见留证。canonical operationId/完整规则、媒体、安装和templ仍待完成。
- [宿主调用影响](../verification/rebuild-host-impact-20261106.md)：TS/JS同一源码分别关联当前/拟提交API，保守区分原有/相关/未确定/不可用；真实CLI验证错误仅提示、预演只读和普通apply仍成功。100/100回归，真实脱敏报告与摘要留证；Vue/插件/references及完整E23、安装/templ/平台未完成。
- [响应与认证边界修复](../verification/rebuild-response-auth-20261106.md)：核心HTTP/解析错误不被业务策略覆盖，401仅有效auth分类可细化，取消/销毁不返回迟到成功；非法异步策略到实际settle才归还工作槽，Bearer helper/scopes/Basic形状验证。85/85组合回归；DEV-09/14为部分实现，刷新/完整策略/投影和后续范围未完成。
- [正式七命令与真实采用](../verification/rebuild-command-adoption-20261106.md)：包 bin 已换接新执行链，旧 CLI/测试删除；双视角命名、建议、报告与基线/代码整批事务，以及真实 Orval 两源 SIGKILL 恢复通过，78/78 组合回归。当前宿主影响与完整方向覆盖仍明确 partial；无新 tarball、安装/自动 boot 或 templ 验收。
- 用户确认具体目的地后，AE feat/nds-api-rebuild 已推送 origin，远端 51d29c7；无 npm 发布。下方“尚未推送”为各历史时点，不代表当前远端状态。
- [宿主格式验证](../verification/rebuild-host-format-20261106.md)：静态 Oxfmt/Prettier、最终路径/嵌套/忽略/快照与逐文件 profile 已进入实际生成事务，60 项回归与严格 JSDoc 检查通过。动态配置/插件与原生 EditorConfig EOL 限制明确诊断，未计完整 E14/CLI/新包或 templ 通过。
- 接续完整方向报告、投影和D–F；请求编码的受控范围与明确失败见本节最新记录，Git LF跨平台仍待验；宿主检查仍需Vue等适配及完整交付验收，之后推进D–F。当前仍无新可安装候选，templ未换接。

## 新实现启动：2026-11-05

- 用户授权执行完整 DEV-01–DEV-18；已创建 feat/nds-api-rebuild，原 dev 不新增重构提交。三批设计基线 bd854c0/66c679d/9603ffa，尚未推送；保留成果与工程设施，不做旧 API 兼容。
- [任务总表](./nds-api-rebuild-plan.md)和[验收矩阵](./nds-api-rebuild-acceptance.json)追踪依赖、E1–E26/AC-1–AC-154，只有新实现证据才能完成验收。DEV-01 已完成，DEV-02–DEV-05 正在推进工具链/运行时/source/生成，后续任务待开发；templ 尚未换接。
- DEV-02 初步证据：Orval8.46.0/core8.46.0、Ky2.0.0、schemasafe1.3.0、oasdiff-js1.0.0/native1.15.0 已锁定，本机真实分页/Blob 模型及删除操作比较通过；完整 frozen/prepare 和 hook 保护回归通过。[工具链记录](../verification/rebuild-toolchain-20261105.md)明确完整生成/runtime/跨平台仍未验收。
- DEV-03 已开始替换旧运行时：新实例/HTTP/Ky、八类错误、原始/完整响应、受限认证节点、队列/取消/共享回调实际结束计量与 C39 保护已实现并编译；10 个实际 SDK 的 Node 本地协议测试及真实源码类型正反例通过。该测试使用明确浏览器位置 shim，不算真实浏览器、完整生成/包/templ 或 E/AC 通过；旧 API 测试与旧 playground 尚未换接。
- DEV-04/05 已进入实际实现：[source 验证](../verification/rebuild-source-20261105.md)记录 7 项读取/转换/引用测试（含 D01–D08/N01–N20）；[生成验证](../verification/rebuild-generator-20261105.md)记录真实 Orval 的静态/source/工厂、类型正反例和 HTTP 闭环。外部递归模型的实际类型缺口已修复并回归；暂存产物/内部链接不计新包、浏览器、templ 或完整 E/AC 通过。
- DEV-06/08 底座已开始：[CLI 计划/锁/恢复验证](../verification/rebuild-cli-foundation-20261105.md)记录 15 项内部测试（4 参数/计划/init、3 锁、8 事务），含真实子进程 SIGKILL 和多 source 回滚。尚未接管 bin，整合仍需 DEV-07 报告及格式/manifest/类型硬检查；不是完整 CLI/E6/E14/E22 或新候选验收。
- DEV-07/08 新增[报告与生成物硬检查](../verification/rebuild-report-integrity-20261105.md)：真实比较引擎、report v1、多 servers 诊断与生成代码实际导出/类型检查已运行。完整方向规则未覆盖时报告 partial；正式命令、格式/manifest、独立宿主影响和命名锁仍待接入。API/包/templ/跨平台全量验收保持未完成。
- [候选与 manifest 阶段验证](../verification/rebuild-candidate-manifest-20261105.md)：45 项组合回归通过，新增快照/只读准备、候选完整性、固定格式器与真实生成树 manifest/AST 事实；补无变化文件在事务期间的只读校验。仍是内部模块/源码夹具，完整七命令、宿主格式、部分更新、自动 boot/新包/templ 尚未完成。
- [实际批次与部分更新验证](../verification/rebuild-generation-plan-20261105.md)：48 项组合回归通过；真实生成树经 manifest/硬检查/事务安装，只更新 A 时保留 B 实际 G/config/profile/字节，基线不改；根配置冻结及文件角色单一来源已加测试。仍需正式七命令/宿主格式/apply 协调，后续 D–F 与全部 E/AC 未完成；接续入口见任务总表 §4。
- 基线最小事件：首批归档发现 EOF 空行后误继续提交，后续 66c679d 修正；首批 hook 使用默认 Node25，后续显式 Node22 并通过。后续提交检查必须先判断退出码，不以顺序调用代替成功判断。

## 架构决策更新：2026-11-05（R3-3/C39 已固化，SDK 未开始）

- 用户采纳 C39：[重定向契约 v1.0](../development/request-api-ae-redirect-policy-contract.md)唯一维护浏览器统一 manual 阻断、Node 默认 deny/显式 same-origin 逐跳读取、固定 3 跳、来源凭据与最终 ref 基址、错误/服务端边界。配置/公开错误/管线/宿主分别按职责同步；不改运行期 origin/baseURL，不进入 CI。
- 新增 RD01–RD28、AC-143–AC-154/E26；当前 C1–C39/E1–E26/AC-1–AC-154 连续追踪，已登记 Q/A/U/R3 待决策为 0。E26 及其他新实现验收保持待执行，不把决策完成当产品完成。
- [协议验证记录](../verification/redirect-policy-20261105.md)保存原始 Chrome 156.0.8078.74/Ky 2.0.0 的 22 个用例与 Node22.22.2 的 17 个探针，原始 JSON 字节保留；脚本参数化/格式化后用 Chrome 156.0.8078.80 和 Node22 重新产生两份结果，独立断言退出 0。Node 三项仅纯 URL 判定，SSE 仅 Fetch GET，API_REDIRECT_BLOCKED 探针是普通 Error；不冒充新 ApiError、SDK、生成类型、完整读取器、SSE 状态机或 templ 验收。所有本次临时浏览器/服务已退出。
- 主稿 v3.4/公共 v2.26/重定向 v1.0/资源 v1.2/台账 v0.29/指南 v1.30/配置与管线 v0.25/知识 v2.29/README v1.8；errors/类型样本 v1.3 仅设计声明。未开始 SDK 实现、未修改产品源码/依赖/宿主/CI，未建分支/提交/推送；以下旧条目保留当时版本和未确认事实，以本节最新状态为准。
- 本轮检查：原始与复验快照独立断言、Node22 strict/noEmit/skipLibCheck=false 声明正反例通过；12 份 Markdown 的 343 个本地链接、围栏/LF/空白、239 条历史修订行保留、C39/E26/AC154/RD28 连续编号、8 个证据摘要及 2 个原始结果字节核对通过，87 份产品/工程/schema 文件摘要未变。8 份类型/样本/探针/元信息的 Oxfmt 0.49.0、治理与 git diff --check 通过，保留两项既有源码拆分提示。探针 CLI 的格式化尾分号问题已以具名回调修正并实际复验，最小事件见验证记录；不归为 SDK 缺陷。真实最低浏览器、Firefox/Safari、TLS/代理/Service Worker、新 tarball 和 templ 均仍待验收，不计 E26 已通过。

## 架构收敛更新：2026-11-04（C38 已采纳，设计与有限模型证据）

- 用户同意三项收敛：[资源契约 v1.1](../development/request-api-ae-resource-limits-contract.md)按实际留存计量 SSE，分开发送/消费者/句柄级终止，并以调用许可、实际共享工作和有效上下文失败记录分别记账；首期每句柄独立连接、句柄内多消费者。超时/取消不冒充回调已结束，失败记录不做 LRU/普通 TTL 淘汰。
- 新增 C38/AC-131–AC-142/E25，扩展 RL01–RL44 并修正旧 RL14 的 data 计量和 RL28 活动/后台回调区分。core 的 sharedWork/auth 可选预算、资源码、认证回调协作、宿主配置/错误提示和修订同步；原八类错误/调用类型、Q3/Q4/C36/CLI/基线保持，R3-3 仍待确认。
- [有限模型验证记录](../verification/resource-convergence-20261104.md)保留仓库内脚本、源摘要、命令和实际 JSON。四轮模型/原生 SSE 反例是独立设计证据，不导入产品源码、不代表新 runtime/新包/浏览器/templ 已验收或绝对无缺陷；E25 真实实现故障注入仍待执行。
- 主稿 v3.3/公共 v2.25/资源 v1.1/台账 v0.28/指南 v1.29/配置与管线 v0.24/知识 v2.28/README v1.7，原 C1–C38/E1–E25/AC-1–AC-142 追踪完整。未改产品源码/宿主/依赖/schema/CI，未建分支/提交/推送；只保存设计声明和验证模型。
- 本轮检查：22 份文件的 320 个本地链接、围栏/LF/空白、224 条原 Markdown 修订记录、C38/E25/AC142/RL44 连续编号、修正样本及证据 SHA256 核对通过，66 份产品/schema/依赖保护摘要未变。Node22.22.2 下核心声明类型正反例 strict NodeNext/noEmit/skipLibCheck=false、11 份文件 Oxfmt 0.49.0、治理及 git diff --check 通过；保留两项既有源码拆分提示。持久化模型和原生探针重跑均退出 0，结果与已复盘有限模型一致；原生 EventSource 有 Node 实验性提示。真实 runtime/Ky/新包/最低浏览器/templ/跨平台尚未执行，E25/AC 保持待验，不能宣称零缺陷。

## 架构决策更新：2026-11-04（R3-2/C37 已采纳，非实现验收）

- 用户采纳有界留存/有限等待及明确失败：HTTP 超限拒绝新调用；SSE 暂停/停滞终止；WS 慢消费者隔离、发送前拒绝，无容量错误自动重放/重连。[资源限制契约](../development/request-api-ae-resource-limits-contract.md)唯一维护算法/覆盖/候选 profile，公共 §15.10 与既有八份声明维护 ABI，指南给配置/提示/恢复示例。
- 新增 C37/AC-119–AC-130/E24 和 RL01–RL30 设计资料，数值仍是未压测起点，不能声称生产默认已验证。原 C36/CLI/基线只读、八类错误、响应类型及认证/幂等/批量规则保持；仅 R3-3 凭据重定向待确认，不自动采纳。
- 主稿 v3.2/公共契约 v2.24/配置及管线 v0.23/台账 v0.27/指南 v1.28/知识 v2.27/README v1.6 同步修订；core/streams/errors 声明与类型样本 v1.1 仅为设计扩展。未改产品源码、依赖、报告/配置 schema、宿主或 CI，未建分支/提交/推送；当前 C1–C37/E1–E24/AC-1–AC-130 均待真实新实现验收。
- 本轮资料检查：15 份文件的 309 个本地链接、围栏/LF/空白、215 条原 Markdown 修订记录、C37/E24/AC130/RL30 连续表及候选 profile/容量边界核对通过，52 份产品源码/schema/依赖保护摘要未变。Node22.22.2 下核心声明关联类型正反例 strict NodeNext/noEmit/skipLibCheck=false 通过，5 份类型/JSON 文件 Oxfmt 0.49.0、治理与 git diff --check 通过，保留两项既有源码拆分提示。类型样例首次校验发现误将流门面直接调用，已改为已定 .stream 入口并复验；不将该资料错误当作新 runtime 缺陷。未执行新 runtime 压力/服务端/新包/最低浏览器/templ 或跨平台验收，不计 E24/AC 已通过。

## 架构决策更新：2026-11-03（C36 红队第一项已采纳，非实现验收）

- 用户采纳“生成物自身类型合法性强制阻断、宿主调用不兼容由使用者决定”。[管线 §2.15](../development/request-api-ae-spec-pipeline.md)唯一维护检查范围/归因/提交算法，[公共 CLI §15.9](../development/request-api-ae-api-surface-contract.md)维护退出；普通 apply 表达采用意图，不增加确认或绕过参数，generate 仍只读基线。
- 修正整仓 tsc 失败就停止写入的旧表述：生成物/共享入口/实际 runtime 类型依赖错误及自身校验不可用为硬失败；宿主新旧调用错误只报告，检查不可用/未完成明确 partial。两类检查不能仅按诊断文件位置归类，成功采用不等于宿主构建/业务通过。
- 新增 C36、AC-113–AC-118/E23 与 TV01–TV10 设计样本，当前 C1–C36/E1–E23/AC-1–AC-118；原 Q/U14/U15 成文，红队另两项 R3-2 缓冲溢出/R3-3 凭据重定向仅登记未确认，纠正上一条“无新增产品边界”的结论。未改变其运行时策略，不代替用户采纳。
- 主稿 v3.1、公共契约 v2.23、管线 v0.22、台账 v0.26、指南 v1.27、知识索引 v2.26、README v1.5 及 CLI/命名设计附件 v1.1 同步修订；旧记录/归档保留。未改产品源码、声明 ABI、报告/配置 schema、依赖、宿主或 CI，未建分支/提交/推送；所有新 E/AC 保持待实际新 CLI/Orval/新包及 templ 本地验收。
- 本轮资料检查：10 份文件的 274 个本地链接、围栏/LF/空白、183 条原 Markdown 修订记录、版本地图和 C36/E23/AC118 连续表核对通过；原 CL40/NM24 内容保留，新增 TV10 的结构与预期边界一致，产品源码/八份声明/设计 schema 的保护摘要未变。Node22.22.2 下两份 JSON 的 Oxfmt 0.49.0、治理及 git diff --check 通过，保留两项既有源码拆分提示；未执行新 CLI/Orval/宿主类型检查/templ 或跨平台验收，不计 E23/AC 已通过。

## 架构重整：2026-11-03（architecture-proposal v3.0，非实现验收）

- 用户要求再次核对是否仍需决策；对照 Q1–Q13/C1–C35、域契约、A6 八份声明及机器附件，未发现必须由使用者追加的产品取舍。Orval/转换器/比较引擎版本与物理类型装配、资源参数、lazy 首期等是已授权技术实验，不冒充已完成或新增待产品决策。
- [主架构稿](../development/request-api-ae-target-architecture-proposal.md)按定位/协作/模块与数据流、完整响应、认证/流协议、CLI/批次/输出及 A–F/templ 本地证据全新重写为文档 v3.0；[v2.28 全文](../archive/request-api-ae-target-architecture-proposal-v2.28.md)完整归档，仅调整相对链接，旧修订保留。§14.5 逐项覆盖 C1–C35，精确语义仍由域契约维护。
- 纠正能按 C31/Q3/Q4/标准消解的旧主稿残留：SSE .stream 返回同一 SseClient，无不存在的 http.stream 降级；WS send(message)/codec 不自动保证 ACK；网络失败不无条件重放写请求；SSE 空 id 重置及平台禁止方法不伪称支持。按精确配置 §3.5 修正自定义 source 示例，output 必填并显式采用约定目录，不引入未经决策的新默认值。公共声明/机器 schema/固定样本未改，不新增 C/E/AC，A/U 仍为 0、E1–E22/AC-1–AC-112 待实测。
- 本轮共涉及 11 份 Markdown（含 1 份新归档），主稿由 970 行重写为 482 行；365 个本地链接/围栏/LF/空白、历史修订完整性、归档全文（仅相对链接调整）、版本地图、C35/E22/AC112 连续性和 5 份完整 JSON 根配置示例核对通过，19 份既有设计附件 SHA256 未变。Node22.22.2 下核心七份声明/类型正反样本 strict NodeNext/noEmit/skipLibCheck=false 通过；schemasafe 1.3.0 编译三份设计 schema，报告 7 正例/17 结构反例、自定义 8 正例/8 结构反例、response 12 正例/18 结构反例及 18 项语法边界符合预期；报告 8/自定义 12/response 27 个语义样本与 response 8 个运行时样本只确认结构合法，未执行产品语义。治理及 git diff --check 通过，保留两项既有源码拆分提示。未建实现分支、修改 ae/src/依赖/宿主或 CI，未提交推送；未执行新 CLI/runtime/Orval/安装/平台/templ，不计 E/AC 已通过。

## 架构决策更新：2026-11-03（U15-3/C35 文档已补齐，非实现验收）

- 用户确认 U15-3：[公共契约 §15.9](../development/request-api-ae-api-surface-contract.md)唯一维护 init 模板/pull 建议、六命令重复 --source、默认/显式集合与状态、读取/单 source JSON/0–2 退出；[管线 §2.14](../development/request-api-ae-spec-pipeline.md)维护批次冻结/全量准备、共享实际来源、日志及整旧/整新恢复；[配置 §10](../development/request-api-ae-config-schema-v1.md)维护建议摘要与首次候选/过期有效性。新增 CL01–CL40 设计附件，不是已运行 CLI 测试。
- 原 A/U14/U15 当前已列问题全部形成目标：A/U 待补=0，C1–C35/E1–E22/AC-1–AC-112；新增 C35/AC-101–AC-112/E22 待实际新 CLI/Orval/恢复/宿主本地验证。工具版本/分发/预算及 lazy 首期仍由 E 项实测决定，实现中新缺口另列，不声称所有未知已消除。
- init 不读规范/凭据或生成接口建议，pull 统一体检/建议；显式错状态或批次一项失败不提交半批。部分更新不采用未选 source 的候选/新 alias，项目遗留恢复不能按选择器绕过；报告/manifest v1、generate 只读基线、默认完整响应、用户自主采用及无 CI/watch 保持。
- 本轮同步 8 份 Markdown 与 1 份 CLI 设计 JSON，未修改 ae/src、依赖/exports、runtime 声明、原 schema/样本、宿主或 CI，未建实现分支、提交/推送。8 份文档的 303 个本地链接/围栏/LF/空白、历史修订完整性、版本地图与 C35/E22/AC112/A=0/U=0 连续表核对通过；CL01–CL40 编号/字段、非法或失败不发布、只读/基线/选择隔离及恢复预期等资料一致性检查通过，7 组集成验收仍待执行。Node22 环境下 CLI JSON 的 Oxfmt 0.49.0 检查、治理及 git diff --check 通过，保留两项既有源码拆分提示。没有执行实际新参数解析/planner/loader/CLI/事务/Orval/跨平台或 templ，不计 E22 或其他 E/AC 已通过。

## 架构决策更新：2026-11-03（U15-2/C34 文档已补齐，非实现验收）

- 用户确认“默认完整响应体及准确类型自动生成，unwrap 仅为宿主主动选择的高级功能”。[配置 §3.9](../development/request-api-ae-config-schema-v1.md)维护精确语法与 response 子 schema/样本；[管线 §1.3.1](../development/request-api-ae-spec-pipeline.md)维护生成期匹配、同源类型/计划、optional/null/map/组合、运行时路径检查及诊断报告；[公共契约 §0.10.7](../development/request-api-ae-api-surface-contract.md)维护对宿主边界，指南先讲不配置的调用。
- 清理“不匹配即类型错误”“第二条规则必需”等旧表述；code/msg 等保留为业务字段，HTTP status/headers/url 独立，默认不猜业务成功码。只有主动投影才改变 TData，原始 TBody 始终保留；HTTP/业务策略/解包各自边界、只读 generate/preview 和用户自主采用不变。
- 登记 C34/AC-91–AC-100/E21：A 待补=0，U 待明确=1（U15-3），C1–C34/E1–E21/AC-1–AC-100；E21 尚未执行。新增 response 精确子 schema 和 UP/UN/US/UR/UI 固定设计样本，不是产品 parser/编译器/runtime。原 Q/U14/U15-1、无 CI/周期监控、lazy 首期由 E10 决定均保持。
- 本轮同步 8 份 Markdown 与 2 份设计 JSON，未改 ae/src、依赖/exports、runtime 声明或宿主；未创建实现分支、提交或推送。8 份文档的 287 个本地链接/围栏/LF/空白、历史修订完整性、版本地图和 C34/E21/AC100/U=1 连续表核对通过，73 个固定设计样本编号与关键预期一致。Node22.22.2 下用现有 schemasafe 1.3.0 编译 draft-07 子 schema，12 个正例/18 个结构反例及 18 项语法边界检查符合预期；27 个语义/8 个运行时样本仅确认配置结构合法，未执行其产品语义/投影。Oxfmt 0.49.0、治理及 git diff --check 通过，保留两项既有拆分提示。新 CLI/Orval/类型生成/协议/runtime/跨平台/templ 均未执行，不计 E21 或其他 E/AC 已验收。

## 架构决策更新：2026-11-02（U15-1/C33 文档已补齐，非实现验收）

- 用户确认 U15-1；[公共契约 §5](../development/request-api-ae-api-surface-contract.md)唯一维护 N/G/D、alias 优先/采用前后删除、RENAME/MOVE 和 apply 接受参数；[管线 §2.13](../development/request-api-ae-spec-pipeline.md)维护纯命名候选/声明投影、输入冻结/双报告视角和事务。新增固定 NM01–NM24 设计样本，不是产品 parser/resolver/CLI 实现。
- generate/preview 仅 synced、只读 adopted spec/names/meta，按当前 alias 算 G；只有 apply 锁定最终名字，显式 alias 不再重复接受，两个接受参数只处理非 alias 推导建议。spec 相同而命名声明变化仍保留候选，已采用规范保留旧名后不重复劝改；manifest 记真实 G，不作下次名字兜底，未新增 manifest/report 协议版本或 runtime 导出。
- 登记 C33/AC-81–AC-90/E20，A 待补=0，U 待明确=2（U15-2/U15-3），C1–C33/E1–E20/AC-1–AC-90。Q1–Q13/U14、开发环境无 CI、无周期监控、lazy 首期由 E10 决定、独立实例/类型/事务边界保持；未确定的 unwrap/CLI 选择器不由本轮推断。
- 本轮仅同步 8 份 Markdown 与 1 份命名样本 JSON，未改 ae/src、依赖/exports、宿主、runtime 声明、原 report/custom schema 或 CI；未创建实现分支、提交或推送。8 份文档的 269 个本地链接/围栏/LF/空白、历史修订完整性、版本地图及 C33/E20/AC90/U=2 连续表核对通过；24 个样本的编号、只读/失败写入边界、apply 最终名字、交换/碰撞及纯命名候选/noop 的资料一致性核对通过，未运行命名解析器。Node22 环境下样本 JSON 的 Oxfmt 0.49.0 检查、治理及 git diff --check 通过，保留两项既有源码拆分提示。命名解析/真实 CLI/生成/采用/中断恢复、跨平台与 templ 联调均未执行，不计 E20 或其他 E/AC 已通过。

## 文档完整梳理：2026-11-02（非实现、非新增产品决策）

- 以[架构基线 §0/§1/§13/§14](../development/request-api-ae-target-architecture-proposal.md)统一阅读地图、唯一语义来源、整体图、后续 A–F 依赖与实际状态；旧候选 README/包说明和新目标宿主指南分开，保留旧实现/带日期验收的历史证据。
- 修正两层 API 示例、grouping.by=single 漏列、无 tag 兜底/重复别名样例、responseType 缺省覆盖与原模型/方言、security 声明顺序和比较视图、R9/对象键去噪及 Windows 安全报告目录；自由请求 origin 不要求虚构 source，E1–E3 探针不允许降级既定稳定性/类型/保留目标；不按整理动作增加 API、配置字段或 CI。
- 公共契约中的早期提案差异/Pont 原文移至[历史生成工具资料](../archive/request-api-ae-generation-research.md)，原文保留、只调整跨目录链接；活跃契约保留追溯入口，已有归档正文不改。
- 原 A 文档待补=0，U14 四项均已形成目标，C1–C32/E1–E19/AC-1–AC-80 保持；本次新发现 U15-1 命名变更与只读生成、U15-2 unwrap 精确匹配、U15-3 CLI 读取/源选择三项，唯一问题定义见提案 §14.4，状态为待明确而非已确认方案。上一轮 A/U=0 按当时已列清单理解，不表示本轮新发现已决策。
- 本轮只修改 12 份 Markdown（含 1 份新历史资料），未开始代码实现、建分支、提交/推送，声明与机器 schema/样本内容保持。核对 13 份文档的 288 个本地链接/围栏/LF/空白、历史修订完整性、归档原文（只改相对链接）、版本地图及 C32/E19/AC80/U15=3 连续表通过。Node 22.22.2 + TypeScript 6.0.3 的核心声明/类型样本 strict NodeNext/noEmit/skipLibCheck=false 通过；schemasafe 1.3.0 对两份 schema 编译、报告 7 正例/17 结构反例及自定义 8 正例/8 结构反例符合预期，报告 8 个/自定义 12 个语义反例仅确认结构合法，未运行产品语义检查。13 份声明/类型与自定义 JSON 资料的 Oxfmt 检查、治理及 git diff --check 通过，保留两项既有源码拆分提示。以上不计新 runtime/生成链/安装/跨平台/templ 或 E/AC 通过，lazy 首期仍由 E10 决定。

## 架构决策更新：2026-11-02（U14-4/C32 文档已补齐，非实现验收）

- 用户确认 U14-4；[自定义定义契约](../development/request-api-ae-custom-definition-contract.md)唯一维护精确 JSON v1/schema/语义校验、OAS3.1 转换/原文映射、首期子集/稳定诊断和固定样本，结构 schema、完整订单文件及正反/集成样本为设计附件，不是当前包已发布导出或产品实现。
- 配置 §3.3 新增 spec.format（auto/openapi/nds-api，默认 auto），file/url 位置含义及根 version=1 保持；公共契约 §16/管线 §1.10 接入既有 Orval、Q6/Q7/认证/类型/原始响应、自主采用/恢复事务/来源记录，generate 不读当前手写定义或未采用候选；无元数据自由 http 保持，跨 source 重叠只提示，不隐式合并/改配置或运行地址。
- 新增 C32/AC-71–AC-80/E19；A 待补=0、U 待明确=0，C1–C32、E1–E19、AC-1–AC-80。Q1–Q13、lazy 由 E10 决定首期、A8 撤销及开发环境无 CI 保持；只冻结本轮已列细节，不把工具版本/分发/资源预算等实验选择当已验收。
- 本轮仅同步 9 份 Markdown 和 4 份 JSON 设计资料；未改 ae/src、依赖/exports、宿主或 CI，未创建实现分支、提交或推送。Node 22.22.2 下用现有传递依赖 schemasafe 1.3.0 编译 draft-07 结构 schema：8 个合法样本/订单文件通过，8 个结构反例及 3 个补充反例被拒绝，12 个语义反例结构通过且明确待后续语义校验；订单 D01 与完整文件一致，人工原生对照的模型/引用/参数一致性核对通过，未执行转换器。4 份 JSON 的 Oxfmt 0.49.0 检查、9 份 Markdown 的 254 个本地链接/围栏/LF/空白/历史修订完整性、C/E/AC 连续表与 A/U=0 核对通过；治理及 git diff --check 通过，保留两项既有源码拆分提示。parser/语义校验器/转换器/Orval 生成、runtime、跨平台和 templ 联调均未执行，不计 E19 或其他 E/AC 已通过。

## 架构决策更新：2026-11-02（U14-3/A6 文档已补齐，非实现验收）

- 用户确认 U14-3，登记 C31；[公共契约 §15](../development/request-api-ae-api-surface-contract.md)集中维护逐符号/类型/平台、认证首期矩阵/双链与安装/invoke/boot 所有权，八份 .d.ts 及一份类型正反例为设计附件，不是当前包已发布导出。普通宿主维护开发期 JSON 和运行期模块，AE 自动客户端 boot await 初始化；高级 manual/工厂保持显式实例，无默认回退。
- 明确 provider 对象/一致快照/命名与 origin 授权、Basic/query/Cookie/OAuth/OIDC 与 unsupported 边界；关闭材料继承不改后端要求，none 不保证浏览器无 Cookie；错误 errorCode 与业务 code 分开。Q3 默认关闭/单次安全重放、Q4、Q6/Q7/Q8/Q9/Q13 及 U14-1/U14-2 保持。
- 清理旧 provider 返回 headers、auth.origins/override、operationId policy 键、六字段计数、普通宿主手写旧 factory/boot 等现行表述；历史修订记录保留。A6 文档完成，A 待补=0，U 未明确=1（U14-4），C1–C31、E1–E18、AC-1–AC-70；lazy 首期排期待 E10，A8 撤销。E18 及新 runtime/安装/templ 联调全部待执行，无 CI。
- 本轮同步 8 份 Markdown、8 份声明和 1 份类型样本；未改 ae/src、包依赖/exports、宿主或 CI，未建实现分支。文档验证：Node 22.22.2 + TypeScript 6.0.3 对核心七份关联声明/样本执行 strict、NodeNext、skipLibCheck=false、noEmit，正例及 20 个类型反例符合预期；Quasar 声明用锁定 app-vite 3.10.2 的真实 BootCallback、Bundler 模块解析验证 context/app/router/AE signal、fallback 配置和 4 个反例，通过（该消费探针 skipLibCheck=true，不检查框架依赖声明体）。九份类型资料 Oxfmt 0.49.0 检查通过；八份 Markdown 的 232 个本地链接/围栏/LF/空白、七份新修订及任务时间线、历史修订完整性、八份声明版本/职责/无显式 any、A6/U4 状态和 C31/E18/AC70 连续表格核对通过，既定 ServerDiagnostic 与 report v1 未改语义。治理及 git diff --check 通过，保留两项既有拆分提示；没有执行新 runtime、生成器、安装/invoke、SSR/HMR、跨平台或 templ 联调，不计 E18/AC-61–AC-70 已验收。

## 架构决策更新：2026-11-02（U14-2 目标已补齐，非实现验收）

- 用户确认 U14-2，登记 C30；[spec 管线 §2.7–§2.11](../development/request-api-ae-spec-pipeline.md)是方向性规则、引用/方言边界、影响与建议模板、报告 v1 和非敏感输入复现的唯一语义来源。API 风险与生成客户端影响独立，servers 复用 U14-1 旁路；保留 RENAME/命名锁定、R9、Q9 L4 与自主采用，不进入 CI。
- 新增[报告 JSON Schema](../development/request-api-ae-change-report.schema.json)及[结构/语义正反例](../development/request-api-ae-change-report.examples.json)，均为设计资料。优先验证本地 oasdiff 适配，具体版本、Node22/macOS/Windows 离线分发待 E17 实测后锁定；未安装新依赖，不把当前有限规则或结构校验当作已完成新引擎。
- 新增 AC-53–AC-60/E17，覆盖 F01–F38、有效 security、schema 与跨字段计数/状态/稳定编号、真实生成/宿主类型影响、历史信息缺失、失败/脱敏/自主采用及只读基线。AE 采用时自动保存非敏感生成输入，不反写根配置；generate 不补写 baseline/meta。E17 联合 E11/E14/E16 待执行，不计新 CLI/runtime/templ 联调通过。
- 8 份 Markdown 与 2 份机器契约/样本已同步。当前 Q1–Q13 已定，C1–C30，A 待补文档仅 A6，A11 文档回填完成；U14-1/U14-2 目标已定，剩余未明确细节 2 项 U14-3/U14-4；E1–E17/AC-1–AC-60 待执行，lazy 首期排期待 E10，A8 撤销。历史计数按各自日期理解，以本节为准；本轮不建实现分支、不重写运行时。
- U14-2 文档验证：Node 22.22.2 下用现有传递依赖 @exodus/schemasafe 1.3.0 编译 draft-07 报告 schema，7 个合法样本通过、17 个结构反例被拒绝；8 个跨字段反例结构合法、由临时语义校验识别，兼容可选字段与未知 rule/action 编号检查通过。未新增依赖；该临时校验只覆盖文档样本，不是产品语义校验器。8 份 Markdown 的 223 个本地链接、围栏/LF/空白、7 份修订记录及任务时间线、2 份 JSON、C/E/AC 连续表格、未明确项与 ServerDiagnostic 序列化一致性核对通过；治理及 git diff --check 通过，保留两项既有源码拆分提示。以上不计 E17/AC-53–AC-60、新引擎/CLI/生成器或跨平台/templ 联调已验收。

## 架构决策更新：2026-11-01（U14-1 目标已补齐，非实现验收）

- 用户采纳 U14-1，登记 C29；[公共 API §0.4.2](../development/request-api-ae-api-surface-contract.md)为检测/提示唯一语义来源，[spec 管线 §1.9](../development/request-api-ae-spec-pipeline.md)定义来源/比较/生成视图。解析分层有效声明及全部候选，保留不确定性；七类 code 聚合输出，info/warning 不阻断自主采用，仅原有规范错误走失败处理。
- source→origin、生成来源与运行时地址独立的决策保持：不按 server 数量/名称/前缀自动拆分，不创建 origin、不改 path/baseURL/认证、不探测 server 或转发下载凭据；Orval 输出须验证不受 server 路由影响，模型同名字段保留。前缀提示已从“必须包含/排除”改为区分直连和代理映射的条件表达，公共契约、配置参考、提案及指南同步。
- 新增 AC-45–AC-52/E16 本地验收，覆盖层级/变量/相对引用/Swagger2、include、诊断结构与等级、纯元数据差异/只读基线、真实生成字节/manifest、认证与网络去向、直连/代理及 Q6/E11/E12 兼容。新诊断器/生成适配尚未实现，本轮不计新 CLI/runtime/templ 联调通过，不进入 CI。
- 8 份相关文档已同步修订记录。Q1–Q13 已定，C1–C29，A 待补文档仅 A6，A11 文档回填完成；U14-1 仅目标已定，剩余未明确细节 3 项 U14-2–U14-4，E1–E16/AC-1–AC-52 待执行；lazy 首期排期待 E10，A8 撤销。以下旧 U/C/E/AC 数量与状态按各自历史日期理解，以本节为准。
- U14-1 文档验证：Node 22.22.2 治理及 `git diff --check` 通过，保留两项既有拆分提示；8 份文档链接/围栏/LF/空白、7 份版本/日期修订及任务时间线、地图、U1 关闭/U2–U4 保留、C29/E16/AC52 连续表格、七类 code 和旧绝对前缀表述清理核对通过，历史修订行保留。从文档提取 ServerDiagnostic 声明用仓库 TypeScript strict/noEmit 验证正常记录及非法 code/level/analysis 反例；同一 Node 22 复验相对原文基址、追加路径和重复前缀的纯 URL 探针通过。以上没有执行网络、真实生成器、诊断算法或代理联调，不计 E16 通过。

## 架构文档更新：2026-10-26（A11 四项历史问题回填完成）

- 已按用户最新要求将[提案 §14](../development/request-api-ae-target-architecture-proposal.md)改为四项明确结论及现行契约链接，覆盖 source/逻辑 origin、变化检查与用户采用、SSE/WS/批量/幂等分工、无元数据路线。A11 仅文档回填完成，不把归档评审建议当作用户决定。
- §14.2 单列 U14-1–U14-4：多 servers 诊断规则、完整变化严重度/报告 schema、A6 精确公共面/宿主装配、自定义定义输入。未冻结或未验证的部分保持明确状态；U14-3 与 A6 重合，不重复计为交付，不把 Q 待决策为零解释成没有任何契约缺口。
- 清理 §14 的重复待确认和“确认前不得继续”旧段落，保留后续全新分支实施要求而不在本次建分支；同时纠正提案的运行时注册表/manifest 混淆、旧 source 摘要字段及 discard 图、指南的旧输出目录、spec 管线无完整规则表却声称沿用旧评审 12 条的问题。已定注册模块、投影/原始类型、Q12 无周期检查/Q13 宿主策略、事务及生成基线规则保持。
- 同步提案、公共契约、spec 管线、决策台账、宿主指南、知识索引和各自修订记录。Q1–Q13 已定、C1–C28；A 待补文档仅 A6，U 实施前待明确细节 4 项，E1–E15/AC-1–AC-44 仍待执行，A8 撤销，lazy 首期排期待 E10。不改运行时/生成器，不以文档检查替代新实现/templ 联调，不进入 CI；以下旧 A6/A11 状态属于历史记录。
- A11 文档验证：Node 22.22.2 治理检查、`git diff --check` 通过，保留两项既有拆分提示；7 份文档链接/围栏/LF/空白、6 份修订版本与日期/任务时间线、地图、A11 完成/A6 待补/U14 四项及既有 Q/C/E/AC 连续表格核对通过，旧修订行完整保留。source 摘要 JSON 解析及字段结构核对通过，仅为文档检查；没有执行新 CLI、生成器、运行时或 templ 联调验收。

## 架构决策更新：2026-10-26（Q12 首期不做周期检查）

- 用户已确认 Q12 首期不做 check --watch、后台轮询或周期提示，登记 C28；保留开发者手动一次性 nds-api check，结果后退出，由使用者决定 pull/apply。唯一命令契约见[公共 API §0.2](../development/request-api-ae-api-surface-contract.md)，不进入 CI。
- 已同步提案、契约、决策台账、宿主指南、知识索引及各自修订记录，清理现行“可选周期检查/频率后定/仍待确认”描述。既有事务恢复、七命令与 apply 唯一推进基线规则保持；本地 CLI 实现后须验证一次性退出、失败不当作未变、拒绝 --watch 及检查本身不改候选/基线/生成文件。
- 当前 Q1–Q13 全部已决策，C1–C28；A6/A11 仍待补，E1–E15/AC-1–AC-44 验收仍待执行，lazy 首期排期待 E10。本次不实施新 CLI、不新增周期功能任务或新 E/AC 编号，不将文档收敛计为运行时/生成器/templ 联调完成。下文此前“仅 Q12 待定”及旧计数为历史记录，以本节为准。
- Q12 文档核对：Node 22.22.2 治理检查及 `git diff --check` 通过，保留两项既有源码拆分提示；6 份文档的链接/围栏/LF/空白、5 份版本修订与任务时间线、地图、Q 状态及 C/E/AC 连续表格核对通过。未运行新 CLI 的一次性检查/错误参数/退出验收，不计为功能实现完成。

## 架构决策更新：2026-10-26（Q13 文档定案，非实现验收）

- Q13 已按用户确认定案并登记 C27：[公共 API 契约 §0.13](../development/request-api-ae-api-surface-contract.md) 为唯一语义来源。AE 默认保留按声明解码的原始响应，业务判定由宿主运行期可选策略注入；支持实例统一配置及 source/operation/单次替换或 false 关闭，不新增构建期 business/函数加载字段。
- 分类只影响 resolve/reject，与显式 unwrap 独立；策略开关不改 TBody/TData/nullable/withResponse 重载。HTTP/网络/超时/取消等核心错误不被吞，401 过期须明确映射并满足 Q3；原始错误 response 供宿主内存消费，日志脱敏/摘要与原始体分离。
- 提案、契约、配置参考、spec 管线、宿主指南、待决策台账和知识索引已同步；按 AR-03 延续唯一来源分工，不复制完整规则。宿主示例说明默认用法、boot 一次注入、自定义策略/可选 helper、局部关闭及错误上下文，均标明为目标而非当前候选可用代码。
- 新增 AC-37–AC-44/E15 本地验收要求，联合 E8/E11/E12 验证状态/类型/覆盖/实例/取消与协议边界；尚未运行新 runtime/生成器/templ 联调，不计为实现通过，不进入 CI。
- 当前 Q1–Q11 与 Q13 已定，仅 Q12 待决策；C1–C27、E1–E15、AC-1–AC-44；A6/A11 仍待补，A8 按 Q10 撤销，lazy 首期排期待 E10。下方 2026-10-25 的计数/待定描述是历史记录，以本节为准。
- Q13 文档验证：固定 Node 22.22.2 下治理检查、`git diff --check` 通过，保留两项既有源码拆分提示；临时脚本核对 8 份文档的链接/围栏/LF/空白、7 份版本修订、地图及 Q/C/E/AC 状态，编号连续且表格完整。从文档提取最小策略/helper 类型与自定义 classifier，用仓库 TypeScript strict/noEmit 检查正例及异步策略/返回 DTO/非法 kind 等反例通过；这只证明片段类型形状，不证明正式导出、生成 API 或新 runtime/E15 已实现。

## 架构决策更新：2026-10-25（文档修订，非实现验收）

- Q3 已采纳默认关闭的受控认证恢复，登记 C18；[公共 API 契约 §0.8](../development/request-api-ae-api-surface-contract.md) 为细则唯一来源，提案 §6.3 与宿主指南同步。
- 已明确认证上下文隔离、会话/凭据版本、single-flight 回调与失败/取消、写请求和不可重建 body 的重放限制，以及多个 WS 连接只共享凭据刷新、分别获取 ticket。
- Q4 已确定为默认不注入、业务定操作边界、AE 提供可选上下文 helper，登记 C19；[公共 API 契约 §0.9](../development/request-api-ae-api-surface-contract.md) 明确 key 生命周期、服务端隔离/原子防重/内容冲突、结果重放、故障恢复、处理中及过期协议，宿主指南已补目标示例。
- Q5 已确定为默认静态 `api`、首期 source 独立入口、无 Proxy 的显式 lazy 预留，登记 C20；完整规则在[公共 API 契约 §7.2](../development/request-api-ae-api-surface-contract.md)，已同步提案、宿主示例及配置边界。
- E10 生产构建对比尚未执行：须用新生成器/runtime 比较静态总入口、延迟路由 source 入口及显式 lazy，记录真实产物、压缩/首屏口径和冷暖缓存成本后决定 lazy 是否首期交付。旧候选构建和 100 KB 估算不作为该结论。
- Q6 已定生成 API/http 默认准确类型数据、可选完整 HttpResult（body 原始体/data 投影/status/headers/url），修订 C11 并登记 C21；[公共 API 契约 §0.10](../development/request-api-ae-api-surface-contract.md) 为细则来源，spec 管线已改为保留完整响应契约并派生投影。
- OpenAPI 已声明结构、原始响应体及解包结果的准确提示列为 AC-16–AC-20/E11 硬验收，须验证实际消费类型/重载和真实响应一致；不能用模型文件存在、宿主补泛型或旧候选检查替代。
- Q7 已定默认单实例多 origin，高级正式 createGeneratedApi(instance)，登记 C22；[公共 API 契约 §0.11](../development/request-api-ae-api-surface-contract.md) 明确实例贯穿、禁止默认回退、资源归属、销毁/重建和 Q5/Q6 兼容，方式三与提案同步。
- AC-21–AC-25/E12 为实例硬验收，覆盖默认未初始化而显式实例可用、默认重建后旧绑定失效、A/B 同名 origin/连接隔离、销毁/迟到结果及类型完整复用。
- Q8 已采纳方案 B，登记 C23；[公共 API 契约 §0.12](../development/request-api-ae-api-surface-contract.md) 固定桌面 Chrome/Edge 119+、Firefox 124+、Safari 17.4+ 为兼容目标，SSR 宿主仅客户端接入，同页多应用显式绑定并区分借用/专属实例所有权与销毁；暂不支持服务端 SSR 请求及特定微前端框架完整适配。
- 新增 AC-26–AC-30/E13 本地平台验收：最低目标/稳定版实际浏览器、能力缺失及 Node 安全导入、Quasar SSR 客户端 boot/生产构建、两个独立 bundle 的卸载/热更新/重新挂载和共享认证/版本边界；缺环境保持未验证，不进入 CI。提案、配置/管线边界、指南、决策台账及知识索引已同步修订记录。
- Q9 已采纳方案 C，登记 C24；[公共 API 契约 §7.3/§7.4](../development/request-api-ae-api-surface-contract.md) 冻结宿主格式优先/AE 固定 Oxfmt 兜底、最终路径预览格式化、LF/稳定头、保守代码/格式/元信息分类，并补齐 A4 产物清单与 src/api/nds-api.manifest.json v1、逐文件 profile/hash/所有权及部分生成规则。
- 根级可选 formatting.engine 与 schema/验证规则已进配置参考 §3.11；spec 管线补齐输出/manifest 的可恢复提交、generate --preview 及恢复后只读基线，generate 不读 candidate/不改 spec/names/meta，允许受控格式化但禁止语义改写，不引入 CI。
- AC-31–AC-36/E14 覆盖最终路径格式器规则、Windows/macOS 字节确定性、manifest 完整/部分 source/未知文件、保守分类、generate 基线不变和输出中断恢复，当前新管线尚未实现/验收。A4 标记为设计已补齐，不标生成能力已交付；提案、指南、台账及知识索引同步修订。
- Q10 已按用户决定关闭并登记 C25：zy-api 仅作产品参考，不考虑迁移；A8 映射表、迁移指南/codemod/旧调用兼容及迁移验收撤销，不再作为待交付工作。提案、契约 §1.1、指南、台账与知识索引已同步修订；归档迁移论证保留历史，不恢复为现行任务。
- Q10 文档验证：Node 22.22.2 下治理检查及 `git diff --check` 通过，保留两项既有源码拆分提示；6 份文档链接/围栏/空白/修订/地图及范围计数核对通过。Q1–Q10 已决策，剩余 Q11–Q13；A8 撤销，待补仅 A6/A11；C1–C25 连续唯一，既有 E1–E14/AC-1–AC-36 保持，不新增迁移实现或验收。
- Q11 已按用户纠正收敛为既有决策，登记 C26：建议目录沿用 .nds-api/suggested/sourceId，别名保留 nds-api.aliases.suggested.json 文件名，不入 Git/不自动生效；修正契约 §9.2、配置参考“同批定”、精确忽略清单及台账，唯一细则契约 §9.3。仓库原 .gitignore 已覆盖 suggested，无需新增路径方案。
- Q11 文档核对：Node 22.22.2 下治理检查、`git diff --check` 及 8 份文档的链接/围栏/空白/修订/状态/地图核对通过，保留两项既有源码拆分提示；`git check-ignore --no-index --stdin` 确认别名/policy 建议被忽略、baseline/reports 示例路径未被忽略。Q1–Q11 已定，剩余 Q12–Q13；C1–C26 连续唯一，A6/A11、E1–E14/AC-1–AC-36 状态不因本次收敛改变，不声称新工具实现已验收。
- A6 的 Q3–Q11 语义与范围前置已清空，待统一汇总精确导出/类型、平台诊断/取消释放及 CLI 参数，不能标为已经实现。
- AE 及服务端代码尚未按上述契约实现/联调；E8–E14 本地验收待执行，RuoYi 幂等协议支持未验证。Q12–Q13 仍待决策；文档/探针通过不等于目标运行时或完整生成流程已验收，本轮未修改运行时/生成器实现。
- Q8 文档验证：Node 22.22.2 下运行 `node scripts/check-governance.mjs` 通过，保留 `tests/http.test.ts`（361 行）和 `tests/openapi-cli.test.mjs`（314 行）两项既有拆分提示；8 份文档的相对链接、代码围栏、空白、日期/版本及状态一致性检查通过，C1–C23/E1–E13/AC-1–AC-30 编号连续且唯一，`git diff --check` 通过。以上仅为文档/治理检查，不计为 E13 平台验收通过。
- Q9 文档验证：Node 22.22.2 下治理检查和 `git diff --check` 通过，保留上述两项既有提示；临时脚本核对 8 份文档的链接/围栏/空白/日期/版本/架构地图、formatting JSON/schema 片段、A4 设计状态及 Q/C/E/AC 数量，C1–C24/E1–E14/AC-1–AC-36 连续且唯一。Oxfmt 0.49.0 隔离探针复验最终路径与 preview 路径命中不同 override、CRLF 输入输出 LF、重复打印字节一致；未运行新生成器、manifest 恢复或 Windows/macOS 对照，不计为 E14 完整验收。

## 最新核验：2026-10-21

- 之前下文标成“未完成”的 Swagger 2.0 转换、外部 `$ref`、风险分级和媒体类型处理，当前源码已有实现：Swagger 2.0 转 OAS 3.0；外部引用受目录/origin allowlist 限制并纳入 snapshot hash；diff 以规则归类破坏/复核/兼容；生成器支持多种请求与响应媒体类型。详情以 `ae/README.md` 为当前使用说明，旧段落保留为 2026-10-20 当时状态。
- 2026-10-21 Node 22.22.2 / pnpm 10.29.2 复验：OpenAPI CLI 6/6、runtime 24/24、format check、typecheck、治理硬门禁、治理测试 9/9 与 playground build 均通过。之前 Node 25 的首次 runtime 记录保留为历史；该轮首次发现并修正了测试断言 API 的误用。
- 2026-10-21 收到 `migration-artifacts.zip` 后，包内 tarball 的 SHA256 与 Windows/Linux 原验收包一致（`eb2aca03…0b817d`）；Node 22 下 `pnpm test:distribution <原包>` 在 macOS 通过。该原包不能代表 10-21 最新 AE dev 候选；当前候选 SHA 为 `15dc8cca…9d8efc1`，已在 Templ 生成工程验收通过，详见 [macOS 验收记录](../verification/macos-20261020.md)。
- RuoYi 规范未声明 `securitySchemes` 表示文档没有说明认证方案，不能推断服务公开。CLI 将 security 状态标为未声明并交给宿主 AuthProvider；只有 operation 显式写 `security: []` 才表达匿名。实际 RuoYi 联调未使用有效 token，因此不声称认证成功。
- templ 已包含由 RuoYi spec 生成的四个 typed operation（验证码、用户信息、`rows` 分页列表、`Blob` 下载）；2026-10-21 宿主 `pnpm typecheck`、`pnpm build` 与治理硬门禁通过。浏览器真实调用仍只覆盖验证码与无/无效 token 用户信息错误；分页/下载需要服务端可用账号和有效文件 ID。
- 尚待推进：Pont custom template 到 AE adapter 的集成试点；真实 token 认证成功、RuoYi `rows` 分页/下载调用；Windows/Linux 回归。breaking 分类当前是有限规则实现，不等同完整 oasdiff 兼容性证明。
- 2026-10-21 新增[宿主应用接入指南](../development/host-usage-guide.md)，按新手常见场景说明 OpenAPI 生成、直接 HTTP、多实例、外部生成器接入、SSE/WS、认证凭据、错误和生命周期；根 README 与包 README 已加入导航。

## 本轮实现与联调：2026-10-20

- 按 [执行 handoff](../archive/request-api-ae-next-turn-handoff.md) 完成 AE 到 templ 到本机 RuoYi 的纵向链路：宿主配置远端 `/v3/api-docs` → AE `nds-api pull/diff/generate` → typed operation → 显式绑定 `NdsAPI` → 浏览器调用。
- AE 随包提供 Node CLI：source 支持本地 JSON/YAML 文件与远端 URL，远端 header 只从环境变量注入；支持 OpenAPI 3.0/3.1 和 Swagger 2.0 转换，校验唯一 operationId、参数位置/路径参数及受限外部 `$ref`；保存快照并以中文 diff 展示 operation 变化。当前命令为 `pull`、`diff`、`generate`；开发者查看 diff 后自行决定是否生成，没有独立 review/approve 命令或强制批准快照门禁。生成器从 schema 推导输入/输出类型，处理 path/query/header/body、query style/explode/deepObject 和常见请求/响应媒体类型（包括 Blob 二进制响应）。
- runtime 新增 `AuthProvider` 与三级决议：请求 provider/`none` → origin provider/`none` → 明确允许继承的实例默认 provider。来源按 origin 隔离；单请求显式 headers 覆盖 provider 默认头。宿主管理 token 存储/刷新/登录状态。
- templ 已接入由 RuoYi OpenAPI 生成的验证码与用户信息 API；开发环境注册本机 `ruoyi-local` origin，并从 localStorage 动态读取 Authorization。真实浏览器：验证码接口成功返回；用户信息在无 token/无效 token 时以 `ApiBusinessError` 到达 UI，错误文案为“登录状态异常，请重新登录”。认证成功路径未测，因为本轮没有可用有效 token。
- 验收：AE `pnpm typecheck` 通过；runtime 22/22；OpenAPI CLI 2/2；host `pnpm typecheck` 与 production build 通过；真实源为 OpenAPI 3.1.0、313 operations，CORS 预检通过；远端 CLI pull/diff/generate 成功，SHA256 `56f6dfea92ec88f67016a5ec0fffcd7be4eed8dde69f9a38ea69bcc644c8331a` 与前次一致、diff 为 0。host 浏览器运行于 `http://127.0.0.1:9527/home`，RuoYi 为 `http://127.0.0.1:8080`；最终页面复验公开验证码成功、无 token 用户信息显示业务 401，并清除临时 token。Node v25.6.0 与项目要求 Node 22 不一致；两个仓库的治理门禁已通过。
- 当前 AE 候选包已重打并用于宿主连调，位于忽略目录 `.workbuddy/ci-artifacts/`，SHA256 `15dc8cca287873ae4ecbe17062b736b5015e34a6f76f0d0f458bca0329d8efc1`；宿主锁文件的 tarball integrity 已与该包一致。该候选仍是本地未发布产物。
- 当日限制（后续状态见本文开头的 2026-10-21 核验）：真实服务无 securitySchemes，所以 token 约定来自 RuoYi 的 `Authorization` 配置；没有有效 token 就不声称鉴权成功。Swagger 2.0 转换、受限外部 `$ref`、有限 breaking-change 分类和常见媒体类型处理已在后续实现；Pont custom template 仍是可选后续适配，不作为 AE 通用生成能力的前置条件。

## request-api-ae 产品目标澄清：2026-10-20

- 用户确认：OpenAPI/Swagger source 接入、校验、变更提示和 API 生成属于 request-api-ae 产品要提供的能力；宿主只配置本地/远端数据源及必要的环境凭据，不自行搭建生成工具链。
- 目标消费体验为 AE 根据 OpenAPI 自动生成分组、类型化函数；调用方传业务参数，不手写 endpoint path、HTTP method 或 path/query/body 参数搬运。生成 client 显式注入 AE runtime，Quasar/global API 可作为可选便利入口。
- tooling 可与 runtime 分开发包，但对宿主仍由 request-api-ae 统一维护和交付。规范变更在开发期/构建期经过 pull、校验、diff、review、generate；应用运行时调用已生成 API。
- （需求澄清时的状态）用户同意将认证覆盖策略列为后续接入契约；当前状态以本文开头“本轮实现与联调”和 handoff 的执行结果为准。
- （需求澄清时的状态）当时 `generated-client` 仅提供 runtime 接入底座；当前新增的 AE CLI 和生成 API 的实际消费状态以本轮结果为准。详细架构原则见[迁移架构评审](../archive/zy-api-migration-architecture-review.md)。

## zy-api 能力迁移调研：2026-10-20

- 用户已确认：Pont 优先进入 P1 并与 Orval 比较；资料可脱敏用于测试；可以使用新的分组 client，但 API identity 必须唯一；SDK 需要通用注入能力、接入规范和接入节点实现；P0 先覆盖业务 code、分页 envelope、文件下载。
- 架构稿已更新；除保留一个故意缺失 `$ref` 的单操作校验 fixture 外，还从旧授权模块 OpenAPI 3.0.3 文档生成完整脱敏多操作样本（54 operations / 61 schemas / 105 refs / 7 tags），唯一性、引用、路径参数及业务标识扫描通过。见[调研与迁移论证](../archive/zy-api-migration-architecture-review.md)。另有合成 P0 base/revision 对照 spec，覆盖 code envelope、`rows` 分页和文件响应演变。
- 已新增生成 client 接入节点 `ae/src/client/generated.ts`，提供实例/source 唯一 client、分组 operation 定义、operationId 冲突检查和路径参数校验；同步公开入口/子路径与 README。格式检查、`pnpm typecheck`、`pnpm build:client`、候选打包与 `./generated` export 核对通过；治理硬门禁通过。候选 tarball SHA256：`77e221a8e40fdeb773313a447fcdcaf21ca709aa4afbf800ba3ffa764f1fe10d`。未新增或执行运行时测试。
- P1 首轮合成 P0 spec 的 Pont / Orval / oasdiff 对比已完成；追加真实结构的脱敏 OpenAPI 样本后，Pont HTTP pull/default fetch template 生成 67 个文件（约 512 KiB，55 个文件引用 PontCore），Orval 生成单文件 108,103 bytes / 54 endpoint functions。建议 Pont custom template 生成分组 wrapper，oasdiff 负责兼容级别；custom template/mutator 联调、Swagger V2、多源和跨平台仍待完成，详情见架构稿。未把这些工具加成运行时依赖。
- AE generated-client 接入节点已实现，格式/typecheck/client build/candidate pack 与治理检查通过；本轮没有新增或执行运行时测试。P1 结果允许进入 P2 契约冻结，再实现 Pont pull/diff/generate 纵切。
- 本机开发服务已复核 HTTP 200：`nds-web-templ` 在 9527，`nds-request-api-ae` 在 9528；两个 watcher 使用较高文件描述符上限运行。Node v25.6.0 与仓库要求的 Node 22 不符，pnpm 发出 engine warning。

## macOS 接续初验：2026-10-20

- `dev` 分支已在 Mac 完成本地安装、格式/类型/治理检查、19 项运行时测试及 playground 构建；分支提交 `741aa85fb24d332115835d37bbd5b042c109a85b`。服务运行于 `http://127.0.0.1:9528/`，机器与命令记录见 [macOS 初验](../verification/macos-20261020.md)。
- 原验收 tarball 不在本机，重新打包候选 SHA 与交接记录不同；Node 版本也不符合严格分发脚本要求。T-01 的同包复验仍待原包及 Node 22.22.2 环境，不宣称 Mac 验收完成。

## 提交署名更正：2026-10-20

- 用户指定 natureworkds <natureworkds@gmail.com>；本仓 12 个实施提交（含初始化）已更正作者/提交者，保留内容、说明、时间与历史关系。main 初始化 SHA 随之改变；旧、新映射及内容核对见 [署名记录](../verification/author-attribution-20261020.md)。
- 仅设置本仓本地 Git 身份并写入 AGENTS.md，Mac 克隆后按交接清单设置。远端以明确旧 SHA 的 --force-with-lease 同步，不覆盖别人新增提交；后文首次上传 SHA 为更正前历史，不表示协议或发行重验。

## GitHub 首次上传完成：2026-10-20

- main/dev 已成功非强制推送，远端完整 SHA 已重新核对一致。首次核对点：main=89a48f69a18afea92c549df247c5b973338b217f，dev=fd57a9e8f1d7d873dc4301639368ae37c0d99c2d；本记录随后形成新提交，最新 dev 以远端为准。已跟踪 origin 对应分支，当前工作分支 dev。
- Mac 克隆命令为 git clone --branch dev https://github.com/natureworkds/nds-request-api-ae.git。实际托管 CI 结果、Mac 验收和 npm/OIDC 发行仍未验证；下方未建仓/未推送是历史记录。

## GitHub 连接恢复：2026-10-20

- Git 直连仍失败，但本机系统代理 127.0.0.1:7890 可用；单次 Git 指定该代理后，本仓库明确目标的 ls-remote 退出 0 且无 refs，确认当时为空。网络阻塞解除，未修改个人/Git 全局设置。
- 按既有授权上传 main/dev；dev 包含最新成果。实际 push 后须比对远端完整 SHA，GitHub CI 结果单独判断，不包含 npm 发布、可见性变更或所有历史 refs 的上传。

## GitHub 推送授权与网络阻塞：2026-10-20

- 用户明确目标 https://github.com/natureworkds/nds-request-api-ae，已完成本机 Git Credential Manager 设备授权，并已授权 main/dev 推送；同范围无需重复授权，不包含 npm 发布或改变可见性。
- 本轮 GitHub 查询连接重置/443 超时，HTTP/1.1 重试仍失败，尚未执行 push。不能确认远端内容/默认分支、写权限或 CI 结果。接续时先重验 ls-remote 和远端历史，再非强制推送并比对完整 SHA；认证使用单次 manager 助手，不修改个人全局配置。

## 分批本地提交：2026-10-20

- 用户明确要求分批本地提交，明确远端地址提供后再推送；按目录治理/补丁说明、上游核验、跨平台与工具证据、范围及 Mac 交接四批整理。提交标识以 git log 为准，保留 dev，不改 main 或远端配置。
- 提交前全仓格式、治理硬门禁及 9 项治理/提交范围/目录回归通过；本轮没有重跑协议、浏览器、Linux 或 Mac 产品验收。
- 提交不代表已上传 GitHub，外部验收候选 zip 也不随 Git 提交；按交接清单另行迁移。较早“未提交成果”为本轮提交前快照。

## Mac 交接状态复核：2026-10-20

- [Mac 交接清单](./mac-handoff.md)已按证据更新：H-02 基线远端上传和 R-02 配套宿主集成完成；R-01、R-03、R-04、R-09、R-10 部分完成，其余候选收口、发行和 V2 项未完成。Mac 初验不是全量完成。
- 只读检查发现当前 `dev` 工作树包含未提交改动；基线 HEAD 与 `origin/dev` 均为 `741aa85fb24d332115835d37bbd5b042c109a85b`。最新候选 SHA256 `77e221a8e40fdeb773313a447fcdcaf21ca709aa4afbf800ba3ffa764f1fe10d` 来自未提交工作树，不能称为远端已交付包。
- 只读查询 GitHub Actions：Quality run [39379836513](https://github.com/natureworkds/nds-request-api-ae/actions/runs/39379836513) 的 pack job 成功；Windows 与 Ubuntu jobs 在 `check:commits` 因无法读取新提交范围失败，后续分发步骤跳过。CI 门未通过。
- 只读确认 Mac 上配套宿主与请求扩展服务分别在 `9527`、`9528` 返回 HTTP 200。没有在本轮重跑协议、Mac 同包分发、npm/OIDC 或真实业务验收。原验收 tgz 在 Mac 工作区不可用，见 [macOS 初验](../verification/macos-20261020.md)。

## 范围与状态复核：2026-10-20

- 本轮范围说明及导航完成格式化，本仓库治理硬门禁通过；以上为文档/治理检查，不代表协议、分发或产品测试重跑。

- 已整理本仓库独立的 [V1 / V2 范围与实施状态](../archive/v1-v2-scope-and-status.md)：请求核心、宿主基础集成、同包 Windows/Linux 本地验收已完成；完整治理情景、全项目用户验收、真实托管 CI、registry 消费和发行仍待完成。V2 认证/业务接入未实施，页面/权限归业务宿主，不进入请求包。
- 当前 V1 不含 PontCore/旧生成模板或 pont-config。用户已确认 Pont 优先做 P1 评估；generated-client runtime adapter 已实现，但 custom template 与 pull/diff/generate 业务链未打通。基础协议/默认模板生成通过不代表 AE 中 Pont 业务链通过；本轮只核对既有证据与远端 CI 状态，未重跑产品测试或执行公开动作。

## 最新补验：2026-10-18

- 官方 npm 最新 app-vite 3.10.3 已核对发布包完整性、源码差异及六组路径风格用例；扩展 Windows 路径问题仍存在，见 [上游核验](../verification/app-vite-upstream-20261018.md)。撤补丁升级的前提未满足，本次保留 3.10.2、兼容门禁与补丁，未改依赖/锁文件或宣称新版分发通过。

- 已补 [patches 详细说明](../../patches/README.md)：安装注入链、playground 与外部宿主的补丁前提、发布包不自动携带 workspace 政策；本次只读确认当前依赖与既有生成入口含修复，没有重跑分发或构建。

- 目录与编码要求按用户更正独立维护在本仓库；内容覆盖包源码、验证宿主及公开接口/错误/生命周期约束，不要求调用方采用其他仓库的目录结构。

- 已补 [请求工程目录说明](../development/directory-guide.md) 与根目录、ae/src、ae/src/client 边界检查；README、规则和治理入口已接入。治理测试 9/9 通过，见 [目录验收](../verification/directory-policy-20261018.md)；不包含本次协议或分发重验。

- 已完成 [配套架构图解](../knowledge/architecture-reading.md)：插件安装/构建/运行接入时序与 HTTP 内部调用，连同宿主整体/启动图共四图；源码溯源与 Chrome 图表检查通过。本次没有据此重记协议测试或发布验收。

- 已利用现有 Docker Desktop/WSL2 完成 Linux：固定工具链安装、19 项运行时、类型/构建/治理、同一候选 tarball 的真实完整生命周期通过，见 [补验记录](../verification/environment-20261018.md)。
- 用户已明确批准约定内容的模型只读验证；Codex 根/子目录独立会话均完成，AE 子目录正确检索 MEM-0003。OpenCode 根/子目录与新增政策情景完成；Cursor 输入仍受自动化限制，未提交提示。三工具全矩阵尚未完成，见 [原生工具记录](../verification/native-tools-20261018.md)。
- Cursor 宿主根目录手动验证已按用户提供结果复核通过；本工程 ae 子目录第二次新会话尚待结果，不能记作已通过。
- 最新：Cursor ae 子目录第二次结果已提供，父级规则及 MEM-0003 检索复核通过；三工具基础只读根/子目录验证范围完成，前述待验已解除。完整治理/修改情景与桌面自动化修复不包含在此结论中。
- 托管 Actions、registry 安装、账户/权属及公开发布仍待完成；不创建远端、不 push、不发布。以下 10-16 快照保留历史意义，Linux 当前状态以本节为准。

- HTTP/SSE/WS、配置/初始化、取消/销毁/资源池及双入口已实现；19项运行时/配置/生命周期、公开类型和CLI checkJs/playground类型通过。
- 最终2.0.0 archive在Windows独立含空格宿主的实际安装/prepare/exports/types/build、重复invoke、浏览器三协议/destroy/HMR、uninvoke留包、remove文件/依赖保留及构建通过；见../verification/acceptance-windows.json。
- CI一次pack/双平台共享archive/核验SHA256已配置，真实GitHub Actions和Linux未执行。
- main/dev仅本地，未创建GitHub仓库或联系AE远端；未push/npm发布。OIDC只有未启用模板，首版仍需维护者登录与2FA。
- V1不保留PontCore/旧业务模板，直接HTTP不依赖Pont；见ADR-0002。源仓库只读，未给旧仓库修复/回写。
- 下一阶段为Linux、权属/公开内容、账户/2FA、真实CI、首版及registry/后续OIDC；统一用户准备清单在工作区docs。

本地实现提交：76756ea914b1fc8bfedf9a00a19ae8de41b72d17（dev）；main保留初始化种子，未合入本候选/创建发布tag。详见../verification/checkpoints.json。

## 2026-10-16：A 方案历史清理

目标历史已按用户授权完成清理和逐提交核对；原始六仓库只读，不创建远端、不推送、不发布。AR-08 已加入入口/规范/模板，所有新写或修改文档须新手友好。范围、签名限制、复核与后续步骤见 [历史清理记录](../verification/history-cleanup.md)。Linux/托管 CI 等原有门禁仍待完成。
