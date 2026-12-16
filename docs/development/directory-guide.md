# nds-request-api-ae 目录与功能编码要求

## 功能域目录

从仓库根目录运行 `pnpm check:governance` 校验已登记的子目录。CLI 按命令、来源、模型、快照、流程、比较、报告、分析、生成、投影、格式、事务、基础能力和工具指纹分组。Worker 与启动器同目录，模板在 `generation/templates/`，Schema 副本随各自读取者。指纹输入按 `profiles/` 的相对路径定位，保留逻辑文件名并拒绝重名。本机服务产生的 `logs/*.log` 只供本地排查，不提交，不在其中新建目录。目录归属与迁移依据见[走查报告](./functional-directory-review.md)。

测试按 `tests/cli`、`tests/runtime`、`tests/integration`、`tests/tooling` 分组。夹具与预期输出放在 `tests/fixtures` 对应子目录。历史证据原文保持不动，旧路径通过[历史源码索引](./archived-source-links.md)核对，不给当前文档提供路径兜底。

`scripts/` 根层保留包命令、活跃交接入口和构建工具。专项脚本进入 `scripts/verification/{browser,contracts,heap,host,resources}`，记录器在 `scripts/verification/records/<域>/`。历史命令如直接写旧脚本路径，可用 `git ls-files "scripts/**/文件名.mjs"` 查找，复现历史版本时请检出原提交。

HTTP 内核的 `state.ts`、`types.ts`、`error-types.ts` 和 `capabilities.ts` 留在 `ae/src/client/core/`。认证与配置校验分属 `auth/` 和 `config/`，刷新及重放在 `recovery/`，请求和响应在 `http/`，操作、幂等与去重在 `operations/`，投影在 `projection/`，排队和取消在 `scheduling/`，URL、时间和守卫在 `foundation/`。宿主从包公开入口引用。

## 历史工具职责说明

离线实时日志质量核对复用native-response-bridge标记规则；native-log-quality只做NDJSON校验、目标进程阳性和归档绑定分层，不采集系统配置、不进入SDK。[职责与边界](../verification/dev16-alpha13-safari-logstream-20261207.md)

协作执行器租约只保护共用临时根的native运行，避免固定端口并发；不抢旧owner、不入SDK。失败样本和原生MIME解析继续复用既有模块。[职责复核](../verification/dev16-alpha13-safari-natural404-20261206.md)

直接响应关联独立于URL散列佐证，共用原生四元标识；MIME校准复用native报告器，显式404标记由fixture-static处理，默认语义不变。仅诊断，不进SDK。[职责复核](../verification/dev16-alpha13-safari-response-bridge-20261206.md)

离线URL/Task解析复用一个模块，新ownership入口只检查精确上层引用；文档观察统一JS/CSS白名单并声明版本，归属器显式区分未覆盖和未匹配。诊断不进入SDK。[职责复核](../verification/dev16-alpha13-safari-ownership-20261206.md)

阶段间有界等待属于native运行编排，最小404消费等待属于机制校准；原生URL校准服务与只读归属分析分离，复用native报告器，不进入SDK。[职责复核](../verification/dev16-alpha13-safari-expiry-20261206.md)

最小推测加载校准拆分服务端和浏览器页，复用native报告器；与真实SDK资源验证分开计数，不引入第二套运行时。静态上下文统一脱敏Purpose/Priority提示，缺提示不推断无预取。[本轮职责评估](../verification/dev16-alpha13-safari-initiator-20261206.md)

本轮抽象复核：fixture-document只管理显式诊断HTML注入和有界观察；fixture-static负责响应ID和原/改字节摘要。document-attribution跨阶段按精确响应ID、资源路径和真实iframe身份关联，不复刻SDK，也不靠URL猜页面。native运行器仍负责导航/夹具生命期，原模式与UI检查器模式分开。[职责与证据](../verification/dev16-alpha13-safari-document-20261206.md)

静态响应/有界来源白名单集中到fixture-static；stable-assets仅在夹具复制assets且冲突先失败，不改冻结HTML/运行配置或SDK。static-stage-repro定义无SDK的已知旧文档/预加载请求链，verify脚本复用原生回传收集器。RL30仍由原native运行器调度，默认不切换稳定模式。[职责与证据](../verification/dev16-alpha13-safari-stage-20261206.md)

模块诊断复用目标realm观察器，显式依赖观察最多8项且在原结果之后执行。browser-module-graph只读分析语法图；inspect脚本核对冻结包；minimal fixture与runner独立验证浏览器模块恢复，不包含AE或UI框架。图的动态回指不当作运行期死锁，最小复现不当SDK验收。[职责与证据](../verification/dev16-alpha13-safari-graph-20261206.md)

本轮职责复核：模块观察从RL30父页提取到独立只读诊断函数，先在真实Safari校准；校准复用nativeIframeReporter。只在原结果后观察，不复制SDK或重跑runChecks；静态close仅显式profile。收集器按summary.transport校验所有权，不再由研究文件名选择语义；目录与输出名仍严格绑定。[边界](../verification/dev16-alpha13-safari-modules-20261205.md)

Safari诊断复用既有会话客户端和收集器；仅POST/session等待45秒以接收驱动约30秒的HTTP500，记录status/error/耗时；其他WebDriver30秒与产品预算不改。Terminal证据、原生控制和旧失败独立归档，不新增SDK运行时。[职责和边界](../verification/dev16-alpha13-safari-terminal-20261205.md)

本轮沿用safari-session的同一协议客户端，显式外部endpoint只借用驱动、只删除自有会话；原模式继续自建驱动。RL30运行器透传预检诊断，收集器区分未执行与SDK失败，不改SDK或旧SSR/iframe入口。[诊断与职责](../verification/dev16-alpha13-safari-driver-20261205.md)

Safari RL30增加显式WebDriver会话/重复参数；新helper只管理自己创建的驱动和会话，原SSR/iframe入口不改。会话预检未过，不声明真实会话已验。重复日志核对复用原Safari收集器，逐轮区分失败与CLI整体退出码。[固定origin与原生会话记录](../verification/dev16-alpha13-safari-sessions-20261205.md)

Safari隔离复用原native运行器，以显式UI顺序/单UI/独立回环origin切换观测；服务静态文件先读再发头。RL30资源与树校验集中resource-matrix-rl30，新收集器只核验不同试验模式，不复制SDK。[Safari隔离与复验](../verification/dev16-alpha13-safari-isolation-20261204.md)

资源执行器的候选版本/目录绑定集中在resource-matrix-candidate；解析器、生命周期及浏览器准备共用校验。新增通用record-resource-matrix收集器和RL30证据核对模块，不再复制按版本收集器；旧日期收集器只保留历史复现。SDK冻结，无第二套运行时。[逐项矩阵](../verification/dev16-alpha13-rl-matrix-20261204.md)

值空间复用现有checker/指纹/读取探针，排除operation/builder；同包准备与场景验证分离，共用原宿主模板、CLI命令日志、归档审核和浏览器管理，不复制请求运行时。 [新候选记录](../verification/dev17-alpha13-enum-values-20261204.md)。

E3执行器负责冻结包与CLI/类型观测，fixture只造合成规范和消费代码，浏览器专用助手仅校验受限echo协议；共用审计、Git环境和原生浏览器管理，不复制SDK。 [E3证据与复现](../verification/dev17-alpha12-enum-extensions-20261204.md)。

审计夹具中的pnpm锁文件和补丁保持工具原始格式；统一diff空白上下文标记沿用根patches既有的定向whitespace规则，避免改写补丁校验和。

本轮职责评估：verify-quasar-declarations-v3只做冻结包审计和内存类型正反例，独立依赖快照/补丁置于tests/fixtures/host/quasar-full-types-profile；发布SDK和默认工作区依赖不应用这套配置。

本轮职责评估：原生路径/本次浏览器子进程和IPC结束约定集中于native-browser-process-v3，CDP/Firefox/RL30及安装夹具复用，平台套件继续只负责协议断言和结果留证。未创建第二套SDK运行时。

补齐Windows浏览器验收入口的路径、IPC清理与BOM配置，冻结alpha.12本机真实生成调用复验；Windows原生执行仍未验证。 [本轮记录](../verification/dev18-alpha12-browser-entry-adapter-20261203.md)。

本轮沿用既有RuoYi配置和双联调入口，按后端归属计算JAR摘要；原生RL30启动/关闭共用templ-rl30-native，避免两个浏览器重复错误处理。审计继续复用distribution/audit，仅显式写入新结果。 [实测](../verification/dev18-alpha12-windows-readiness-20261203.md)。

本轮职责评估：真实API与templ探针共用ruoyi-live-config/backend及登录助手，不复制Java清理和加密规则。制包工具只导出/校验私密资料，恢复器仅对空目标执行，PowerShell负责路径装配；结果收集采用白名单摘要。隔离templ构建避免第三方声明生成器改写宿主；SDK不变。[迁移说明](../verification/ruoyi-windows-migration.md)。

本轮职责评估：签名专项复用原公共示例、既有安装/生成/卸载执行器及auditClientTarball；不复制SDK逻辑或DTO。符号核对与消费编译的断言不同，保留独立执行器；日期收集器仅组装相应状态/失败记录，未把浏览器生命周期与纯编译归并为相同验收。[专项](../verification/dev17-alpha12-signatures-20261127.md)。

用途：帮助第一次阅读 nds-request-api-ae 的人找到源码、确定功能放置与编码要求。本文随本仓库维护，单独下载本仓库即可阅读。先从根 README 运行，再看本页。AE 是 Quasar App Extension（应用扩展）；playground 是本仓库内用于验证它的前端宿主。

## 修订记录

| 版本 | 日期 | 修订内容 |
| --- | --- | --- |
| v1.74 | 2026-12-16 | 登记 legacy-v2 对照目录及其复现命令。 |
| v1.73 | 2026-12-15 | 登记运行时内核 8 个功能域及公开入口边界，更新本地检查说明。 |
| v1.72 | 2026-12-15 | 区分公开工程命令、专项验证和证据记录脚本。 |
| v1.71 | 2026-12-15 | 登记测试和夹具功能域、不可变报告对应的源码路径索引。 |
| v1.70 | 2026-12-15 | 登记 CLI 功能域与模板、Worker、Schema 和指纹归属。 |
| v1.69 | 2026-12-15 | 登记 CLI 宿主分析和本地运行日志目录，区分本地日志与验收证据。 |
| v1.68 | 2026-12-07 | 离线日志质量核对复用响应标记解析，分开进程可见性/原生绑定，不进入SDK。 |
| v1.67 | 2026-12-06 | 捕获19条MIME自然404及7条文档归属；记录原生缺口、实时流失效和端口冲突，新增协作租约；排除项不删。 |
| v1.66 | 2026-12-06 | 验证六个响应直接关联原生Page/Frame/Task；十UI未复现，预置显式404标记，历史归属不回填。 |
| v1.65 | 2026-12-06 | 更正历史CSS未覆盖；新JS/CSS404关联失败Ant根iframe，补父页URL佐证和上层未验；10UI九过一败留证。 |
| v1.64 | 2026-12-06 | 补齐0/15/40秒时间对照和历史传输候选佐证；六UI通过但两个静态404保留，上层对象及精确过期未验证。 |
| v1.63 | 2026-12-06 | 补齐推测加载阳性校准与17UI未复现证据，保留历史检查器404首次发网对象未验证及RL30未达标。 |
| v1.62 | 2026-12-06 | 精确关联三个失败文档，完成12次未注入稳定托管重复，保留首次发网对象及检查器404未验证边界。 |
| v1.61 | 2026-12-06 | 补齐跨阶段请求上下文、预加载发起链及64文件稳定托管反向对照，保留原失败和具体页面归属边界。 |
| v1.60 | 2026-12-06 | 拆分只读模块图、冻结身份核对与无SDK最小复现职责，沿用原观察/验收分界。 |
| v1.59 | 2026-12-05 | 模块诊断/校准分责，收集语义按实际传输元信息选择，保留标签由自有会话统一释放。 |
| v1.58 | 2026-12-05 | 会话客户端分离创建观察上限与产品超时，Terminal归档沿用共同校验。 |
| v1.57 | 2026-12-05 | 外部驱动接入复用会话客户端，明确进程所有权和预检未验计数。 |
| v1.56 | 2026-12-05 | 登记原生会话待验路径和多轮证据核对，不改变SDK/旧通用入口。 |
| v1.55 | 2026-12-04 | 登记Safari隔离参数/夹具静态响应修正与共用资源断言，SDK冻结。 |
| v1.54 | 2026-12-04 | 集中资源候选选择，通用矩阵与RL30证据收集分责；保留历史收集器，不复制SDK。 |
| v1.53 | 2026-12-04 | 值空间复用现有checker/指纹/读取探针，排除operation/builder；同包准备与场景验证分离，共用原宿主模板、CLI命令日志、归档审核和浏览器管理，不复制请求运行时。 |
| v1.52 | 2026-12-04 | E3执行器负责冻结包与CLI/类型观测，fixture只造合成规范和消费代码，浏览器专用助手仅校验受限echo协议；共用审计、Git环境和原生浏览器管理，不复制SDK。 |
| v1.51 | 2026-12-04 | 增加可复现完整声明审计脚本/配置夹具职责，产品运行时保持冻结。 |
| v1.50 | 2026-12-03 | 补齐Windows浏览器验收入口的路径、IPC清理与BOM配置，冻结alpha.12本机真实生成调用复验；Windows原生执行仍未验证。 |
| v1.49 | 2026-12-03 | 记录external归属、RL30进程共用节点及只读审计职责。 |
| v1.48 | 2026-12-01 | RuoYi联调抽共享配置/后端/登录节点；制包与恢复/验收分责，PowerShell仅组装，敏感产物固定.workbuddy。 |
| v1.47 | 2026-11-27 | alpha.12签名探针复用原契约样例与安装/生成执行器；核心、真实生成、Quasar消费分开，证据收集不执行SDK。 |
| v1.46 | 2026-11-27 | alpha.12独立导出探针复用安装器和既有9项钩子断言；专项核对与只读证据收集分离，历史alpha.6探针冻结。 |
| v1.45 | 2026-11-27 | alpha.12安装/boot/lifecycle复用既有执行器；共用收集器按旧会话installed/finished状态核对，独立包装器只读留证。 |
| v1.44 | 2026-11-27 | 同包长期/入口串行编排复用原采样/分析/预算；汇总器只生成实际结果文档，执行日志终态后再固定摘要。 |
| v1.43 | 2026-11-27 | RL30复用隔离宿主/既有组件与原生执行器，以注册候选选择版本和路径；共享白名单环境帮助函数，收集器只读核对生产字节。 |
| v1.42 | 2026-11-27 | 资源执行器增加冻结alpha.12，白名单环境隔离复用既有函数；新收集器沿用审核映射但按本次产物推导状态，不继承旧通过。 |
| v1.41 | 2026-11-26 | alpha.12 SSR与templ沿用既有准备/浏览器编排，按profile控制离线锁更新；独立收集器只读核对模块、基线和生产摘要，不改SDK/旧候选。 |
| v1.40 | 2026-11-26 | SSE 新候选沿用独立安装/生成/构建与原生浏览器执行器；已知本地 Git 环境隔离共用白名单，收集器只读审计归档/声明/原始结果，候选禁止重打。 |
| v1.39 | 2026-11-23 | 资源矩阵运行器复用既有生成、生产构建和 CDP 执行器。共享候选审计用于两个安装包组件入口，收集器核对原始文件摘要并由矩阵逐行生成机器记录。 |
| v1.38 | 2026-11-22 | 生产入口基准复用现有准备、构建、浏览器与汇总器；按候选读取实际 CLI 报告并校验冷暖各组样本编号和缓存信号。 |
| v1.37 | 2026-11-22 | 长时对照复用原执行器、分析器和窗口函数。新汇总读取显式 profile 与执行记录。 |
| v1.36 | 2026-11-22 | alpha.10资源复验复用原准备/三轮/堆分析/类型工具及夹具；新profile隔离输出，运行器记录日期、未捕获异常和失败，不复制SDK资源实现。 |
| v1.35 | 2026-11-19 | 共享所有权沿用既有三应用执行器和场景夹具，按新场景日期分目录，不覆盖18日平台结果；归档复用全量客户端审计。 |
| v1.34 | 2026-11-19 | 平台第三次复验保留共享执行器，归档复用统一审计；新增显式profile只读收集器，不改历史候选记录。 |
| v1.33 | 2026-11-18 | 归档枚举提取auditClientTarball；当前生命周期只读校验独立，复用堆图重算；历史alpha.9收集器不改，不混合候选。 |
| v1.32 | 2026-11-18 | 新候选沿用真实安装/协议/生成/CDP，boot与只读收集分责；类型工具新旧入口均验证，不混合候选验收。 |
| v1.31 | 2026-11-18 | ticket固定判定归响应内核；宿主策略仍独立记账，新增控制工作专项；历史alpha.9夹具不改，alpha.10成功要求独立留证。 |
| v1.30 | 2026-11-18 | RL09/10复用生成/CDP/审计与只读计量，控制协议暂停/失败独立有界模块；三次服务扩展的职责评估，反例不伪装通过。 |
| v1.29 | 2026-11-18 | RL05–08共用队列观测/真实协议与生成工具，累计预算和join/迟到体分两组；私有计数只读，不复制SDK调度。 |
| v1.28 | 2026-11-17 | RL22/23/34复用原生被动审计；服务端sendMeter只记录有界binary/bytes元数据，旧profile不改变。 |
| v1.27 | 2026-11-17 | RL24/25复用流协议/生成/CDP，原生审计只记录并转发方法；close事件按profile附加，默认服务输出不变。 |
| v1.26 | 2026-11-17 | RL26用profile选入503规范/协议计数，复用生成/CDP/类型审计；测试通过provider门闩调度，不复制队列或改写fetch。 |
| v1.25 | 2026-11-17 | RL27沿用生成/CDP/候选与类型审计，协议夹具仅增加固定合成标记；序列化和宿主分支与实际协议错误分别断言。 |
| v1.24 | 2026-11-17 | RL11复用候选审计/生成/CDP/类型工具，矩阵只定义配置输入和断言，不复制校验器。 |
| v1.23 | 2026-11-17 | WS next/async夹具只调用公开SDK，沿用CDP/ticket服务/候选审计；独立错误与协议计数核对。 |
| v1.22 | 2026-11-17 | RL19复用CDP/发送/候选与类型审计，独立next及登记断言，不复制ReceiveHub。 |
| v1.21 | 2026-11-17 | RL29复用生成/服务/CDP及候选审计，独立恢复语义断言；checkpoint模式固定有界，仅测试profile记录恢复头。 |
| v1.20 | 2026-11-17 | RL35复用同一SSE发送/执行器，独立场景与汇总；并发握手按集合核对，不假定到达顺序。 |
| v1.19 | 2026-11-17 | RL台账只做设计/证据归属，RL04复用现有CDP；组件仅适配import到安装模块，原断言不改。 |
| v1.18 | 2026-11-17 | 四入口沿用原协议夹具，新增每入口留存小函数；CDP执行/证据断言分责，共同候选审计复用。 |
| v1.17 | 2026-11-17 | HTTP默认复验共用runner/server/分析器，通过profile隔离；矩阵只核对同候选身份，不复制协议或伪装重跑。 |
| v1.16 | 2026-11-17 | 生产计量转到最终文件，prepare/browser按profile复用；保留旧数据，原浏览器产物SHA与重建逐项核对。 |
| v1.15 | 2026-11-16 | 有限长时继续共用采集/窗口/图/CSV校验，candidate profile审计支持run记录的严格收尾；两组独立配置和汇总，不复制SDK或统计规则。 |
| v1.14 | 2026-11-16 | 共用流/认证字段与候选profile字节审计；采集、图分析、协议断言和alpha.9汇总分责，旧证据只读回归，避免依赖最新安装session。 |
| v1.13 | 2026-11-16 | 第三处相同认证堆属性指纹抽到共享常量，沿用原堆图/Map/ID算法；候选profile控制全客户端摘要与可选轮次快照，采集/分析/汇总分责。 |
| v1.12 | 2026-11-16 | 共用platform profile固定版本/输出，独立应用安装/生成抽到专用夹具帮助函数；记录固定锁快照、失败恢复及只读验收。 |
| v1.11 | 2026-11-16 | 生命周期执行/采集按候选参数复用；templ编排/浏览器profile/只读收集分责，不复制SDK或协议服务。 |
| v1.10 | 2026-11-16 | core/capabilities为唯一内部能力预检；安装准备、真实浏览器故障注入和只读证据收集分责，新增23场景及源码回归。 |
| v1.9 | 2026-11-16 | 复用bundle执行器按受限profile切换所有权夹具，旧模块仅作负例；新增只读所有权收集器，不复制请求/协议内核。 |
| v1.8 | 2026-11-16 | 平台验收复用主机构造/协议/CDP工具，准备、SSR、独立bundle及只读收集分责；不新增SDK入口或目录。 |
| v1.7 | 2026-11-08 | 嵌套相关类型展开留在既有投影模板、保守组合预算留在计划编译器；测试共用真实严格宿主工具，不新增公开SDK入口。 |
| v1.6 | 2026-11-08 | 投影语法/结构证明/计划/生成关联/报告/运行职责分层；移除旧内部投影执行器，新增test:projection。 |
| v1.5 | 2026-11-08 | 根导出helpers编排、核心快照/去重/幂等租约与生成codec分责；补test:helpers，清理WS待实现旧表述。 |
| v1.4 | 2026-11-08 | WS生命周期/消息/票据与原生连接分责，HTTP三入口共用预检与最终执行，消费者共享资源而按协议分发；新增test:ws入口。 |
| v1.3 | 2026-11-08 | check:source纳入新实现回归，playground以manual模式承担工程类型/构建烟测，不替代候选或业务宿主验收。 |
| v1.2 | 2026-11-08 | 类型比较按共同编排/HTTP响应分面划界，SSE调用和消息分面复用探针与预算。 |
| v1.1 | 2026-11-08 | 登记共用请求准备/SSE绑定模板及协议识别职责；生成SSE已部分实现，WS待做。 |
| v1.0 | 2026-11-07 | 从本次实质修改起补版本；登记新Quasar装配/Node辅助模块职责及实际验证入口，旧版本标记boot已移除。 |

## 根目录怎么读

```text
nds-request-api-ae/
├─ ae/           唯一发布包
├─ playground/   开发验证宿主，不随请求包发布
├─ scripts/      构建、候选打包、独立宿主与发布检查
├─ tests/        运行时、协议、类型/治理测试；fixtures 为测试资料
├─ config/       治理、提交、目录等配置
├─ patches/      固定工具链依赖补丁
└─ docs/         开发、决策、知识、记忆、任务和验收记录
```

根 package.json 提供跨 workspace 命令，pnpm-workspace.yaml 定义 ae/playground；锁文件和补丁一起固定安装结果。.github 放 CI，.cursor 是规则薄入口，.vscode 放共享编辑器配置，.git 是 Git 内部数据；node_modules、artifacts、coverage、test-results、playwright-report 是依赖或输出；.workbuddy 是本地临时执行资料，不放正式协议源码；.nds-api 保存 CLI 拉取的本地 OpenAPI 快照和差异基线，不提交源规范或任何凭据。

patches 中补丁解决的 Windows 扩展路径问题、pnpm 如何应用、外部宿主为何不会自动继承，以及升级与检查步骤见 [补丁目录说明](../../patches/README.md)。

docs/development 放使用规范，decisions 放架构取舍，knowledge 放可复用结论，memory 放错误与防复发，tasks 放当前进度，verification 放真实验收记录。不要为同一主题再建一套平行资料目录。

## ae：发布内容与源码

| 位置                                        | 职责                                                       | 修改约束                                                |
| ------------------------------------------- | ---------------------------------------------------------- | ------------------------------------------------------- |
| ae/package.json                             | main、exports、发布 files 与依赖契约                       | 改入口后重新验收真实 tarball，不能只验证 workspace 源码 |
| ae/src/index.js                             | Quasar CLI 构建扩展入口，兼容检查与追加 boot               | Node 侧代码，不导入浏览器业务/宿主主题                  |
| ae/src/install.js、uninstall.js、prompts.js | 安装、卸载、交互钩子                                       | 共用缺失运行期模板处理；保留已有文件，不改宿主业务                |
| ae/src/runtime/host-config.js、extension-boot.js | Node侧模板/文件保护、boot路径规范化与去重 | 不执行宿主TS或读取token |
| ae/src/client/quasar.ts、quasar-boot.ts、quasar-owner.ts | 类型化宿主配置、客户端装配与实例所有权 | 私有租约隔离HMR/销毁；manual不拥有借用实例 |
| ae/src/client/runtime.ts                    | 显式 init/get/destroy 与全局门面                           | 保持配置与销毁契约                                      |
| ae/src/cli/                                 | Node 侧 OpenAPI source 校验、快照、差异报告和 API 生成命令 | 由 `nds-api` CLI 使用，不进入浏览器 runtime             |
| ae/src/client/runtime.ts、core.ts            | 面向使用者的 HTTP 门面                                     | 业务接口函数不放这里                                    |
| ae/src/client/core/                         | 配置、实例、队列、传输、响应、错误与生命周期               | 公共协议规则；功能变化补协议/生命周期回归               |
| ae/src/client/sse.ts、ws.ts                 | SSE/WS及生成流已有部分源码验证                                  | 显式连接，明确取消与销毁归属                            |
| ae/src/client/streams/                      | SSE/WS 的共同流与资源池能力                                | 保持协议差异，不机械合并                                |
| ae/src/templates/                           | 当前仅占位                                                 | 不因为目录存在就往里放订单、登录等业务模板              |
| ae/dist/client/                             | 编译后的浏览器 ESM 与类型                                  | 生成；用 pnpm build:client 更新，不直接编辑             |
| ae/README.md、LICENSE、NOTICE               | 包使用说明与来源许可                                       | 与实际导出/发布内容同步                                 |

## playground：用来验证，不是新的产品目录

playground/src/pages 是测试页面入口，boot 是验证用初始化，router 是验证路由，components 是验证组件，assets/css 是验证资源与样式；public 放验证配置。playground/.quasar、dist 和 node_modules 由工具维护。

正式业务页面、业务 API、权限与主题属于**使用本包的宿主工程**，不要从 playground 反向导入 ae，不要把调试示例变成发布包的默认业务请求。需要同时改两边时，包负责公开能力，playground 负责展示如何调用。

生成边界：`generator-streams.js`识别协议与技术缺口；`bind.template.ts.txt`/`stream.template.ts.txt`管理HTTP/SSE返回面，`invocation.template.ts.txt`共用参数/头/错误准备。实际协议与资源由client/streams负责，Node生成阶段不执行宿主认证或业务请求。

类型比较边界：`client-type-compare.js`编排参数/签名/模型/协议与预算；`client-type-http.js`维护HTTP响应/错误分面；`client-type-probes.js`统一旧调用/字段消费证据。SSE不伪装HttpResult、不另建全套比较引擎；当前ABI/profile及声明探针边界见验证记录。

helpers边界：`client/helpers.ts`编排batch并由包根导出；`core/operations/helper-input.ts`承担有界快照/摘要，`operation-input.ts`核对真实wire内容，`idempotency.ts`拥有实例上下文与请求租约，`dedupe.ts`管理逻辑等待者与物理请求，结果所有权单独处理。生成器私有codec复用既有序列化，不在宿主重复定义path/method。HTTP预检与物理执行分离，共享调用接管已接纳许可，复用同一传输/恢复链。`pnpm test:helpers`先构建/严格检查，再验证真实生成、宿主类型及本地协议。

投影边界：`unwrap-rules.js`维护有限语法，`unwrap-schema.js`分析引用/组合/响应方向，`unwrap-plan.js`产生selector和guard；`generator-projection.js`对接原名/状态/媒体及诊断。Orval保留TBody，`projection.template.ts.txt`从selector关联TData；`core/projection.ts`执行同一计划，仅检查自身路径，不携带规范/glob。相关节点的类型分支展开仍归既有projection模板，保守组合计数归unwrap-plan，运行期沿用同一guard路径树，不另建schema执行器。报告模块说明生成事实，不新增采用门禁。原始响应、宿主策略与投影各有职责，不另开请求或解码链；验证入口为`pnpm test:projection`。

## 新功能放哪儿

| 需求                                 | 放置位置                                                |
| ------------------------------------ | ------------------------------------------------------- |
| 订单/客户等业务接口                  | 调用方应用自己的业务模块；本包提供通用请求能力          |
| 通用 HTTP 响应、重试、取消或并发能力 | ae/src/client/core 的对应模块                           |
| SSE/WS 协议能力                      | 对应 sse.ts、ws.ts；共有部分评估放 streams/             |
| Quasar 构建阶段接入                  | ae/src/index.js 或 runtime；与浏览器 exports 区分       |
| 可复现缺陷或功能回归                 | tests；需要完整应用生命周期时补 playground/独立宿主验收 |
| 发布或工具链自动化                   | scripts；不让浏览器运行时导入这些脚本                   |

## 功能编码要求

- **执行环境分开**：ae/src/index.js 等 CLI 入口保持 JavaScript 与 JSDoc 类型检查；浏览器请求实现使用 TypeScript。Node 侧构建钩子不访问浏览器实例，浏览器 exports 不依赖 CLI、playground 或工程脚本。
- **公开接口有契约**：参数、返回值、错误和资源归属写清类型；新增导出同步 ae/package.json、类型与 ae/README.md。内部实现不依赖调用方的页面、主题、登录状态或仓库路径。
- **生命周期明确**：初始化、连接、取消与销毁显式区分；清理拥有的请求、订阅、监听器和重连计时器，保持既有重复销毁与热替换契约。
- **错误与重试可解释**：沿用现有错误模型、取消语义和重试策略；不能为让场景通过而吞错、无限重试或默认重试所有写请求。改变默认行为时同步使用说明和回归场景。
- **协议与验证分开**：发布能力写在 ae，调用示例写在 playground，断言写在 tests。修改功能时覆盖成功、失败、取消/销毁等相关分支；改包入口后验证真实 tarball，不以 workspace 内导入成功替代。

通用文件规模、重复设计、提交格式与证据要求统一以 [AGENTS.md](../../AGENTS.md) 和 [治理规范](agent-governance.md) 为准。本页只补充本包的职责与编码边界。

## 新建目录与验证

现有职责内先扩展文件。根目录、ae/src、ae/src/client 下新增目录前，说明既有目录为何不能容纳、公开入口与依赖方向、是否发布，并同步 [目录政策](../../config/directory-policy.json) 和本说明；改变公开边界时记录 ADR。不要并建 api、service、utils 等含糊入口绕开 core/streams，也不要为了一个 helper 创建新 workspace 包。

在本仓库根目录运行 pnpm check:governance，会检查目录政策中全部已登记层级的子目录与非空职责；未登记目录会失败。政策内可选目录允许不存在。检查已接入现有提交钩子及 CI 的治理命令，但不解析全部深层目录和 import，不替代职责评审。

WS入口为client/ws.ts，streams/ws-config、ws-ticket、ws-connection、ws-messages和ws-heartbeat分别处理配置、票据、单次原生连接、消息与心跳；不从普通OpenAPI推断WS协议。core/http/request-input.ts与request.ts供HTTP/SSE/ticket共用，控制接纳为私有路径。

当前重构改协议后运行 pnpm test:rebuild（含check:source严格源码检查）；WS专项另运行pnpm test:ws；安装装配另运行 pnpm test:integration。playground使用src/nds-request.config.ts的manual模式，不建立业务origin；pnpm typecheck检查SDK与该宿主，pnpm build构建两者。工程烟测不代替真实生成业务调用或tarball安装；v3 运行时专项使用 `pnpm test:runtime`，别名为 `pnpm test:runtime:v3`。新增运行时用例放入 `tests/runtime/*.test.mjs`。旧版对照独立放入 `tests/legacy-v2/`，在 v3 下运行 `pnpm test:runtime:legacy` 和 `pnpm exec tsc -p tests/legacy-v2/tsconfig.json` 预计均返回非零，具体见[任务记录](../tasks/current.md)。改发布入口/依赖后须按分发手册构建新版本候选并在干净宿主验证，目录检查不代表协议或发布通过。

来源与核验：2026-10-18 实际目录、根/ae/package.json、ae/src、playground/src、scripts/build-client.mjs。本文介绍既有职责与本次新增的目录政策；包入口、协议拆分或发布 files 改变时复查。

平台验收工具：scripts/prepare-platform-v3.mjs只装配真实SSR宿主，verify-platform-v3.mjs检验SSR双模式，verify-platform-bundles-v3.mjs检验独立bundle所有权，record-platform-v3.mjs只读核对与脱敏留证。复用distribution及既有协议/CDP；不把实验端口/CSP写入SDK默认配置。运行方式与限制见[同alpha.8记录](../verification/dev17-alpha8-platform-20261116.md)。

共享所有权验收沿用verify-platform-bundles-v3.mjs，profile选择夹具和独立输出，2.0.0归档仅提供不兼容实例负例；record-platform-ownership-v3.mjs只读核对并留证，不重新安装/生成/发请求。脚本不增加SDK兼容层或产品回退。具体边界见[所有权记录](../verification/dev17-alpha8-ownership-20261116.md)。

能力预检边界：`core/capabilities.ts`按HTTP/SSE/WS检查实际所需API，工厂/init/Quasar与请求/流创建共用，不复制到生成代码，也不修改全局内建对象。`prepare-capability-candidate-v3.mjs`负责真实新归档/安装，`verify-platform-capabilities-v3.mjs`复用CDP和协议服务逐页故障注入，`record-platform-capabilities-v3.mjs`只读核对摘要/结果。三者不实现第二套SDK。验证入口为`test:platform-capabilities`，证据不替代真实平台矩阵。

候选复验职责：`verify-installed-lifecycle-v3.mjs`/`record-installed-lifecycle-v3.mjs`按版本复用既有安装与生命周期工具，`verify-templ-candidate-v3.mjs`只编排宿主冻结安装/生成/类型/构建，`verify-candidate-browser-v3.mjs`通过受限profile定位生产产物并选择templ-only；跳过独立宿主时也跳过其统计。`record-candidate-hosts-v3.mjs`只读核对同包/文件/结果并持久化证据，不发业务请求。默认alpha.8历史profile保留，不把新候选数据写入旧证据。

平台复验职责：`platform-profile-v3.mjs`统一读取归档/输出/锁快照配置，三个执行器共用，默认保留alpha.8旧路径；`platform-bundle-host-v3.mjs`负责各应用实际安装/生成/摘要，避免以SSR依赖symlink冒充独立接入。`record-platform-candidate-v3.mjs`只读核对新alpha.9证据；原alpha.8收集器保留历史边界。`retry-platform-registry-v3.mjs`仅恢复本轮失败安装，不是SDK网络重试实现。测试锁快照放tests/fixtures，不改普通宿主的配置契约。

堆工具职责评估：迟到、刷新阳性、资源三处共用同一认证属性指纹，因此`heap-auth-fields-v3.mjs`为唯一字段来源，`heap-graph-v3.mjs`继续承担图/非weak路径/Map成员，`candidate-late-evidence-v3.mjs`与原阳性分析器保留各自阶段语义。`analyze-resource-heap-v3.mjs`只做快照类型浅大小/新增ID/代表根链，不宣称dominator；`record-alpha9-retention-v3.mjs`组合真实证据。采集器仅在profile指定时追加资源轮次快照，旧profile默认行为不变；不复制SDK资源或认证实现。

本轮职责复核：`heap-stream-fields-v3.mjs`只保存state/hub/frame共同指纹，state仍引用认证字段；`candidate-profile-evidence-v3.mjs`核对profile原宿主/归档/完整客户端集合/准备摘要，供汇总复用。`record-alpha9-flow-v3.mjs`只组合四组已有分析、30份摘要、类型与原始失败日志；不实现SDK协议。各分析器继续负责不同生命周期的ID/Map/Set/队列门槛。原WS/SSE/helper/资源组通过verify-only回归，历史证据不重写；第三处联动的共同字段和审计责任不复制。

职责评估：run-long-profile负责真实压力和原始阶段，long-profile-window仅定义固定门槛，analyze-extended-profile做快照/逐轮CSV分析，verify-long-profile独立核对持久化数据。record-alpha9-long只组合候选完整字节审计、两组比较与失败日志；candidate-profile-evidence对capture/run分别检查其真实收尾，不伪造capture。runner/分析器从profile原安装宿主定位归档，避免最新session耦合；保留历史profile行为，预算函数不改。

生产入口职责复盘：prepare-alpha8-entry保留默认旧profile，新profile指定host/候选且审计完整客户端集合；run-entry-browser仅编排既有CLI/服务，独立session。profile-entry负责最终磁盘计量与导入图；record-entry-full负责资源闭包/预算/类型及首轮失败持久化，不改SDK或生成算法。

职责复盘：HTTP默认runner/server/record保留旧profile默认入口，新profile明确output/候选/report；原协议和计数断言保持。record-alpha9-matrix复用candidate-profile完整字节审计，汇总八份持久化记录身份，不重复认证/队列/流实现，不将历史脚本SHA变更视为历史实验失效。

职责评估：原runtime行为与resources夹具保持，新增admission-parity只做group参数化的128留存/取消/复用，独立实例/路由沿生成API绑定。run-entry-parity只编排既有CDP/服务，record-entry-parity核对四入口网络与结果；不复制SDK队列/认证实现。stream资源补充仍在既有factory helper中，未将不同生命周期强行合成通用测试框架。

职责评估：resource-ledger组合原44条JSON/同包报告，不能将归属当验收；installed-components只改测试import，保留源/适配/模块SHA。run-entry-parity可按profile仅输出返回值，复用真实服务和收尾，不复制SDK。

RL35职责复盘：SSE夹具只消费真实生成API，限额与断言显式写入fixture；stream-profile-server仍为有界数据发送，run-entry-parity仍统一执行/收尾。record-sse-isolation校验网络/额度复用和类型摘要，不实现第二套消费者或回退逻辑。

第三处职责评估：parity、SSE隔离、checkpoint的候选/安装字节核对共用verifyPreparedProfile，类型用例共用verify-retention-types，执行/收尾共用run-entry-parity。网络/身份/游标预期生命周期不同，保留独立收集器，避免按相似字段机械合并；stream-pressure服务只加固定有界回放数据，不实现SDK重连或业务存储。

RL19职责评估：延用共同prepare/runner/candidate/类型探针，fixture只调用生成API和公开迭代协议，record-sse-next仅核对该场景精确结果。SSE隔离、checkpoint、next的时序和预期不同，独立语义断言保留；不建立新运行时或把共享源码等同跨transport已验。

WS边界职责：fixture只驱动真实WS工厂和宿主gate，record-ws-next-observer核对首失败/成功网络及结果；未复制Observers/ReceiveHub或造新SDK任务池。候选字节/类型/执行仍共用现有工具。

RL11职责评估：entry-config-preflight只构造公开SDK/生成API的输入，record-config-preflight只核对同包和结果；共同准备、CDP、类型与69模块审计继续复用。不同场景的语义断言保留独立，避免把SDK正数/关联校验复制进测试当作通过证据。

RL27职责评估：record-ws-next-observer、record-config-preflight、record-error-privacy共用候选身份/69模块审计及verify-retention-types执行器；场景结果和少量类型产物摘要核对保留独立，避免为了统一报告改变历史证据入口。构造错误仅做字段白名单，不代替协议触发；stream-profile-server只新增固定有界redaction标记，旧模式未改。

RL26职责评估：既有runtime协议、stream-pressure与helper-contexts、此次retry-state都需共享HTTP/控制端和计数。retry-profile-server只持有9种固定合成角色与GET/POST内存计数，主server按显式profile接入；spec复用原声明，仅启用503模型，默认SHA不变。prepare/CDP/7例类型与候选审计复用，3例503类型和错误状态断言独立；不复制SDK队列/重试实现，也不为测试增加运行时公开API。

RL24/25职责评估：WS next/async、RL27敏感标记、此次心跳/关闭验证共用stream-profile-server；仅在closeAudit启用时记录close事件/允许固定network-close命令，默认counts不变。native-audit夹具只被动记录原始send/close，不复制心跳计时器或改写bufferedAmount；共享生成/类型/候选审计仍复用，场景断言独立。主夹具与采集器均按非空行限额检查，不增加SDK公开面。

发送验证职责评估：既有entry-stream-data的sendChecks、RL24/25原生审计、RL22/23/34精确边界共享真实pause/resume服务和native-audit，未复制SDK编码/预算逻辑。sendMeter仅在显式profile记录最多512帧大小/类型；新场景单独核对UTF8、偏移view和1048570+7边界。旧场景及快照不改；候选/CLI/类型/CDP工具继续共用，不抽象掉各协议独立断言。

队列职责评估：RL26重试状态、RL05/07累计预算、RL06/08取消/join复用CLI/CDP和support；queue-support只读当前候选Symbol计数，queue-profile-server仅9种标签首次503/再次200，不提供替代调度器。迟到读体门闩在独立fixture中，显式修改Response.text交付而不改数据；join共享工作额度单独隔离，不能混作生产默认压测。两组分文件均低于源码行门槛。

## 2026-11-18 控制/移交夹具职责评估

第三次同类协议扩展分别为RL26的retryState、RL05/07的queueCases、本轮RL09/10的controlCases。共同不变量是仅profile选入、真实HTTP、最终计数与日志脱敏；仍共用serve-entry-runtime/prepare-entry-runtime/run-entry-parity/candidate-profile-evidence，不复制SDK调度。差异在503重试状态、累计队列、票据/响应头暂停与结束协议，各留在独立小模块，暂不引入统一状态机。control-profile-server有界16条挂起登记，关闭即移除；control-support只读已审计alpha.9状态，不是公共ABI。再次出现重复协议变体时复审边界。两组真实生成/strict/生产/Chrome及旧默认分支源码检查与未重跑边界见[本轮记录](../verification/dev16-alpha9-rl09-10-20261118.md)。

## 2026-11-18 ticket修复的职责复审

response.ts已有20c8d45解码后会话检查、1fddaff投影处理、dcb01aa helper响应状态接入，本次再次实质修改先审边界：共同不变量是解码后验证会话、分类失败再交付，不改变八类错误和默认原体。固定ticket分类是内核协议规则，留在该响应阶段；不将它抽成可接收任意宿主函数的免记账策略，也不提前释放真实ticket许可。宿主策略保持原policy-decision.ts记账与非法Promise处理，专用新回归验证满8/401/403/坏票据和draining。

alpha.9反例模板已被历史记录摘要绑定，保持字节不变；alpha.10新模板复用同一协议服务/只读观测/生成/CDP，128恢复前置暂保留同语义副本以核对版本差异，成功满额分支独立；不因修改旧夹具破坏旧证据。类型验证器新增显式profile路径，旧alpha.9按kind调用保持，不复制生成/类型工具。再次扩展这些模板时优先用新共享夹具接口，不能回写被冻结历史输入。

## 2026-11-18 新候选证据归属

安装复用verify-install/rebuild-host，boot执行器复用serve-install和CDP，仅增加独立宿主UI断言，不把templ旧候选接入混入新候选。record-control-candidate复用auditTarball/verifyPreparedProfile，按固定候选收集真实安装/类型/网络与旧反例，和原alpha.9收集器保留各自语义；不放宽历史摘要或把before/after计数强行合并。新旧模板同语义前置保留的理由见上节；本轮旧候选同Chrome对照验证旧kind类型入口，新候选使用显式profile入口。新候选完整平台/资源结论不得从旧候选继承。

## 2026-11-18 归档和宿主证据复用

verify-templ、verify-installed-lifecycle和候选收集器的实际归档枚举为同一语义，提取到distribution/audit.mjs的auditClientTarball，保留原auditTarball默认行为，允许额外安装入口；与已完成templ69模块审计逐项相等。该工具改动不进入SDK tarball。旧alpha.8/9收集器保留历史约束，不为本批次改写它们；新candidateLifecycle只读校验当前已完成的独立宿主、保护文件和前会话。record-alpha10-hosts复用candidateLate重算10堆图/ID，模板UI、独立生命周期与templ依赖隔离探针分开归属。没有增加产品路由、修改SDK或把临时宿主卸载应用到templ。

## 2026-11-19 SSR与独立多应用职责复审

alpha.8、alpha.9、alpha.10为第三次同类平台复验：共同安装/SSR/独立bundle流程继续复用prepare-platform、verify-platform、verify-platform-bundles和platform-bundle-host；显式profile携带日期、同包SHA与真实锁来源，历史无参数默认不变。客户端模块审计统一复用auditClientTarball，不再次手写枚举；SSR网络单独落盘避免后续三应用覆盖原12HTTP证据。

原alpha.8/9平台收集器带历史锁、失败及目录假设，保持原样。新record-platform-hosts-v3是只读收集器，按显式profile核对四个真实安装、生成与build/network，复用共享tarball审计，不复制执行器/SDK。新手写源码按非空行评估，收集器在300行目标范围；未为测试扩大运行时公开API。后续同类版本应先评估该收集器复用，不再创建按版本复制的执行流程。实际结果与未验边界见[alpha.10平台记录](../verification/dev17-alpha10-platform-20261118.md)。

同日共享所有权复验继续使用verify-platform-bundles、platform-bundle-host、旧场景child/shell/support和真实2.0.0负例，不复制安装/刷新/流实现。执行器第三次同类联动仅增加场景日期优先于准备日期，允许复用18日SSR准备而在19日新目录运行；已有无date场景行为保持。新只读所有权采集按显式profile复用auditClientTarball，旧固定日期/部分模块收集器作为历史工具保留，不回写原结果。

本轮record-current-ownership-v3仅做显式平台/场景profile的只读核验，复用auditClientTarball；保留原record-platform-ownership的固定日期和历史失败假设。新收集器分别审计每个独立安装全部客户端模块，比较CLI生成树、编译/构建及原始诊断，未复制SDK刷新/消费实现，非空行在300行内。新组与18日SSR/三应用隔离，不重写旧输入和结果。

## 2026-11-22 资源与堆复验职责评估

alpha.8/9/10为第三次同类资源复验，仍复用prepare-entry-runtime、run-alpha8-total、analyze-resource-heap、verify-retention-types及原业务夹具。运行器只补profile日期、未处理异常与失败记录；新profile与失败目录隔离，不复制SDK限额/刷新/消费实现。旧record-alpha8-total/retention固定旧安装session与日期，保持历史假设；新resource-cycle-evidence只验证冻结协议样例，record-current-resources复用verifyPreparedProfile做全量同包/生成/类型/快照归属和只读落盘，分别低于300非空行。后续新候选应复用这些节点，不再按版本复制执行器。

## 2026-11-22 长时对照工具职责

alpha.8/9/10 同类验证共用原 prepare、采样、堆图、CSV 复算和窗口逻辑。第三次复验继续保留历史收集器的固定日期和失败场景假设。新只读汇总接收两个明确的 profile 与执行清单，复用 verifyPreparedProfile 与原窗口判定，核对同包、两组归属、快照、日志和退出码。它汇总两组数据，不接管协议压力或更改门槛。
