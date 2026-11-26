# request-api-ae 公共 API 面契约（v2.83）

2026-11-22：[alpha.10资源与清理后堆](../verification/dev16-alpha10-resources-20261122.md)：同alpha.10两组各三轮512/8/64及32MiB/默认30秒通过，316HTTP/12WS、各7类型负例与8堆快照留证；所跟踪对象清理而有限窗堆仍增，长时平台期未验证。

2026-11-19：[alpha.10共享刷新与物理流所有权](../verification/dev17-alpha10-ownership-20261119.md)：同alpha.10三个新安装/生成应用及四bundle严格类型/生产通过；Chrome11HTTP/1WS，三种single-flight卸载、共享物理SSE/WS与六次无效绑定隔离通过。原证据保留，完整资源/平台未验。

2026-11-19：[alpha.10 SSR与独立应用](../verification/dev17-alpha10-platform-20261118.md)：同alpha.10四处独立安装/生成/严格类型与构建通过；SSR双模式12HTTP/2WS、独立三应用9HTTP/四实例隔离通过。原证据保留，共享刷新/物理流及完整资源/平台未验。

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

> **所属体系**：本文是[目标架构方案](./request-api-ae-target-architecture-proposal.md)（**架构基线 · 唯一入口**）§1 / §3 / §4 / §6 / §7 的落地细化。本文维护运行时/生成 API 的精确语义；字段/输入/变化管线由各领域契约维护，归属见提案 §0.4。若现行条文矛盾，按用户已确认决定校正；无法校正时登记待明确，不能仅按版本高低覆盖决定。

- 状态：**部分已冻结的目标契约**（Q1–Q13 全部已决策；A11 文档回填完成；A6/U14-3 文档已补齐；U14-4 文档已补齐；新实现/验收仍未完成）
- 文档版本：v2.68；日期：2026-11-16；历史修订完整保留在 §14。
2026-11-09接续：[持续压力/Network对照](../verification/dev16-long-20261109.md)补同包本机三组各至少10分钟，开启组本窗未稳定、同页关闭组本窗JS/backing达标、从未开启组本窗未稳定；真实owner关闭与异会话负对照分开，公开面未改。整夜/平台/完整验收仍未验，不将JS平台称为整个进程内存稳定。

- 范围：端到端流程、生成 API 的命名空间、OpenAPI → 命名的映射规则、稳定性机制、可发现性
- 上游：[实施架构方案](./request-api-ae-target-architecture-proposal.md)、[架构评审](../archive/request-api-ae-target-architecture-review.md)（P0-1 / P1-10）
- 决策与验收：[决策与验收台账](./request-api-ae-open-decisions.md)（Q1–Q13 全部已决策，A6/A11 文档已完成，U14-4 目标已定，新实现/验收待执行）。Q3/Q4 见 §0.8/§0.9，Q5 见 §7.2，Q6 见 §0.10，Q7 实例工厂见 §0.11，Q8 平台范围见 §0.12，Q9/A4 格式与产物清单见 §7.3/§7.4；均为待实现/验收目标，lazy首期按本轮E10实测暂缓，完整验收继续待补；Q10 参考定位见 §1.1，Q11 既有候选建议目录见 §9.3，Q13 原始响应/宿主策略见 §0.13
- 实施前细节：原 A/U14 与 U15 三项均已形成目标；新增 C36 将生成物完整性与宿主调用影响分开，检查算法唯一见管线 §2.15，CLI 入口见 §15.9、批次执行/恢复见管线 §2.14。C1–C39/AC-1–AC-154/E1–E26 仍待新实现本地验证；R3-2 已采纳为 C37，资源算法见独立契约；R3-3 已采纳为 C39，算法见重定向契约；E26 未验收。精确声明、schema 和设计样本不表示新包/templ 已验收。
- 决策论证：[归档的《`operationPolicy` 设计阐述》](../archive/request-api-ae-operation-policy.md)（§0.4 已吸收其结论）
- 下游：按提案 §13 的 A–F 依赖安排实施；E/AC 保持待执行，U15 问题不由旧代码补成默认行为。

文中 RuoYi 的 313 operations/271 schemas 等数字引用 2026-10-24 固定调研快照，只解释样本约束；不代表当前运行后端或新实现验收。历史论证见 §10/§12 的归档入口。

2026-11-09：[完整规范生产实验](../verification/dev16-full-20261109.md)已用当前313接口输入实测生产构建/双顺序冷暖及选定类型调用；B满足本轮预算，C未达体积门槛，首期暂缓正式lazy。预留签名/语义保持，未实现不输出入口；完整E10、行为与资源验收仍待补。

2026-11-09接续：[同包真实Chrome四入口/容量](../verification/dev16-runtime-20261109.md)补原始/完整响应、认证/错误/取消及显式工厂生命周期；HTTP默认128留存和缩小容量SSE/WS有局部证据。混合静态/动态页不代表独立冷loader，8槽/512总额、完整P0和平台仍未验，不改变任何公开签名。

2026-11-09后续：[512/8/64实测](../verification/dev16-total-20261109.md)已补实例总额、共享工作真实寿命与失败上下文上限；此前待验范围按日期保留。完整流/长期堆和平台继续待验，未新增公开计数器或改变语义。

2026-11-06：[方向性报告及真实生成调用](../verification/rebuild-direction-report-20261106.md)已有局部源码验证；默认/完整响应和错误模型仍由真实规范生成，报告不要求宿主补 DTO 或泛型。完整 E17/AC-53–AC-60 与新安装候选尚未验收。

2026-11-07：[客户端类型比较](../verification/rebuild-client-types-20261107.md)已在已知HTTP生成ABI范围完成本机验证；参数、TData、TBody、完整状态响应、错误守卫/模型和公开DTO分面报告。compare complete不表示宿主/历史环境都已验证；精确算法和预算唯一见管线§2.8.3.1，完整E17及安装/templ仍待验收。

2026-11-07 E17接续：[本地验证记录](../verification/rebuild-e17-local-20261107.md)关联AC53–60；规范、生成/宿主正反类型与请求、禁网和失败保护有本机证据。完整E17及平台/新包验收仍开发中。

## 0. 端到端流程（先读这一节）

宿主侧只有四步，但**分属两个阶段、两份配置**。把这两份配置混成一件事，是这个架构最容易被误解的地方。

### 0.1 两份配置，互不重叠

| | 构建期（开发者本地） | 运行期（浏览器） |
| --- | --- | --- |
| 载体 | `nds-api.config.json`（文件，进 Git） | `src/nds-request.config.ts/js`（AE boot 调用 configure 后传给 initNdsRequest） |
| 谁写 | 宿主开发者 | 宿主开发者 |
| 只回答 | 规范从哪来、生成什么、写到哪 | 请求发到哪个**真实地址**、凭据从**哪来** |
| 明确不含 | baseURL、token、任何环境地址 | spec、tag 分组、operation 名 |
| 产物 | `src/api/**`（进 Git，禁手改） | 默认一个 NdsAPI、多 origin；高级独立实例及其工厂门面见 §0.11 |
| 执行时机 | 开发者在宿主工程本地手动运行 `nds-api apply`（或分步 `pull`/`diff`/`generate`） | 应用启动一次，**必须 `await`** |
| 失败后果 | 生成失败，不写任何文件 | 之后所有请求抛 `ApiConfigError` |

一句话：**构建期决定"代码长什么样"，运行期决定"请求发到哪、带谁的票"。**

### 0.2 四步流程

**Step 1 — 宿主写构建期配置**（一次，之后很少改）

```jsonc
// nds-api.config.json（宿主根目录）
{
  "version": 1,
  "sources": [{
    "id": "ruoyi",
    "spec": { "type": "url", "url": "http://127.0.0.1:8080/v3/api-docs" },
    "origin": "ruoyi",          // 逻辑标识，不是 URL
    "grouping": { "by": "tag" },
    "output": "src/api/ruoyi"
  }]
}
```

**Step 2 — 生成**（可重复；默认路径是 `pull → apply`，想看细节再插 `diff`）

```sh
# 默认路径：两行
nds-api pull      # 拉规范 → 写候选 + 打印 L1/L2 摘要（不推进基线）
nds-api apply     # 显式采用 → 生成 → 可恢复提交 src/api/** + baseline → 清候选

# 可选：摘要里出现 BREAKING，或想逐字段核对时
nds-api diff      # 候选 vs 基线（只读，可重复；--code 追加生成物预演）
```

日常只用两行：`nds-api pull` 看摘要，`nds-api apply` 落地。`diff` 在摘要里出现 `BREAKING` 或想逐字段核对时才需要（`pull` 结束时也会提示这句，不让人先猜"该不该跑 diff"）。

（`nds-api` 是 AE 包声明的 bin。若当前 shell 里不在 PATH，用 `pnpm exec nds-api …` / `npx nds-api …`，或写进 `package.json` scripts 后 `pnpm api:pull`。**下文统一写 `nds-api <cmd>`**，指同一个命令，不绑定包管理器。）

#### 命令一览（七个命令，各自只做一件事）

| 命令 | 读什么 | 写什么 | 推进基线 |
| --- | --- | --- | --- |
| `nds-api init` | 本地模板目标是否存在，不读取来源规范 | 仅创建缺失的 `nds-api.config.json` 模板；已有文件保留 | 否 |
| `nds-api check` | 一轮选定本地/远端规范及已采用基线检查 | 终端变化/未变/未采用/失败结果；不发布候选或建议，随后退出 | 否 |
| `nds-api pull` | 选定远端/本地规范、配置及基线 | 候选、报告及 `.nds-api/suggested/<id>/`；打印 L1/L2；按管线批次发布 | 否 |
| `nds-api diff` | 候选 + 基线 | 报告（`--format`/`--out` 可落盘） | 否 |
| `nds-api apply` | 候选 + 基线 | `src/api/**` + 基线 + 报告归档 | **是（唯一）** |
| `nds-api discard` | 候选 | 删除候选 | 否 |
| `nds-api generate` | **基线** | `src/api/**` | 否 |

U15-3/C35：六个 source 命令统一接受可重复的 `--source <id>`；不传时按命令职责选择全部配置或待审候选。精确选择/状态/JSON/退出规则唯一见 §15.9，批次写入与共享输出由管线 §2.14 维护。下述“不改文件/基线”均指前置历史事务恢复完成后的本次操作；恢复单独报告。

#### check 的首期范围（Q12 已决策）

首期只提供开发者手动执行的一次性 `nds-api check`：对本次选定 source 完成一轮检查、打印结果，然后退出。不提供 `--watch`、常驻轮询、周期提示或自动安装到宿主启动/dev-server 钩子的监控；这不是“默认关闭但可开启”。不新增命令或周期配置字段，不进入 CI。

沿用版本信息/摘要比较，远端不可达或超时要明确报告失败，不能当作“未变化”。发现变化后由使用者自行执行 pull/apply；检查本身不创建候选、不生成代码、不推进基线或自动采用。命令启动前的既有事务恢复规则保持，不能把恢复动作说成 check 自动采用。

`nds-api check --watch` 须在参数校验阶段明确报不支持并失败退出，不能静默按一次性检查成功执行，也不启动网络检查/后台任务。将来加入周期功能需另立需求，不作为首期欠账。

CLI 实现后的本地验证须覆盖“已变化/未变化/不可达/超时”，确认一轮结束退出、无残留轮询定时器/子进程；错误参数在读取凭据/发网前失败；以恢复完成后的候选/基线/生成文件 hash 为参照，检查本身不改这些内容。本次仅冻结范围，未执行新 CLI 的这些验收。

三条容易混的分工，记住就不会用错：

- **`apply` 走"远端 → 代码"**：有新候选、要接受变化时用它。
- **`generate` 走"基线 → 代码"**：基线没变，但想按当前配置（改了 `aliases`、升级了 Orval）重新生成时用它。**它永不读候选**——否则会出现"看着候选代码跑通测试，以为已采用"。
- `discard` 是 `apply` 的反向操作：删候选、基线不动，用于"这次变化我不要"。

Q9 增补：`generate --preview` 只从已采用基线生成预览和差异，不替换正式产物/manifest、不读 candidate；正式 `generate` 更新受管代码及生成 manifest，仍不推进或重写 baseline。所有命令先恢复旧事务的既定规则不变，恢复行为单独记录；本次生成以恢复完成后的 baseline 为只读输入。完整规则见 §7.3/§7.4 和 spec 管线 §2.2c；以上为目标命令，当前候选尚未实现。

目标产物由工具托管，公共适配实现由 AE 维护模板写入，宿主不逐 operation 手写绑定：

```text
src/api/
├── ruoyi/ruoyi.ts     # Orval 生成，函数名 = operationId（扁平）
├── ruoyi/mutator.ts   # source/origin 常量 + 所选实例执行上下文
├── ruoyi/index.ts     # source 构建能力 + 默认门面、稳定键/$meta
├── factory.ts        # 正式 createGeneratedApi(instance)，不依赖总默认门面
├── bind.ts           # AE 维护共用适配模板，由工具写入
├── nds-api.manifest.json # A4：生成来源及受管文件清单，不由运行时导入
└── index.ts           # export const api = { ruoyi, ... } + $sources
```

两个要点，避免多出一层没用的间接：

1. mutator 在生成期固化 source→逻辑 origin，避免第二份动态注册表；请求时仍须通过所选实例的 origin 表解析真实地址。Q7 显式实例上下文必须传到 mutator，不能用默认实例替代。
2. **不需要独立的 `registry.ts`**。`sourceId → origin` 已由 mutator 持有，`api` 的组装与 `$sources` 由 `src/api/index.ts` 完成，introspection 由每个 source 的 `$meta` 提供。多一个注册表文件只会多一处可能与 config 漂移的副本。（评审 P0-3 里提到的 `generatedSources` 语义并入 `index.ts`。）

**Step 3 — 提供运行期配置，AE boot 自动初始化**（每次客户端应用启动一次；U14-3 目标）

```ts
// src/nds-request.config.ts；hostAuthProvider 由宿主认证模块提供
import { defineNdsRequestConfig } from 'quasar-app-extension-nds-request-api/quasar';
import { hostAuthProvider } from './auth/request-auth';
export default defineNdsRequestConfig({
  mode: 'default',
  configure: () => ({
    origins: [{ tag: 'ruoyi', baseURL: '/api' }],
    auth: {
      provider: hostAuthProvider,
      inheritOrigins: ['ruoyi'],
      fallback: { type: 'http', scheme: 'bearer' }
    }
  })
});
```

默认 AE 注册 server:false 的 boot，并 await initNdsRequest；普通宿主不再手写初始化 boot。复杂顺序/显式实例使用 manual，精确规则见 §15.7。地址/认证来源仍须宿主填写，本例不表示当前候选已支持。

**Step 4 — 宿主调用**（业务代码任意位置）

```ts
import { api } from 'src/api';       // 静态 import，安全

const page = await api.ruoyi.system.sysUserList({ pageNum: 1, pageSize: 20 });
```

调用链：生成门面先选定默认或显式绑定实例 → 类型/元数据适配 → Orval 函数及 mutator（传递实例上下文）→ 该 NdsAPI.request → transport → Ky。内层不得重新选择默认实例。

### 0.3 `initNdsRequest` 到底在第几步

**它是"应用启动的第一步"，不是"调用 API 的第一步"。** 两个说法差别很大：

| 说法 | 对不对 | 原因 |
| --- | --- | --- |
| 每个业务调用点都调用 initNdsRequest | ❌ | 默认/显式 runtime 都由应用组装层先准备好，调用点不反复初始化 |
| 普通宿主应用启动时由 AE boot `await initNdsRequest` 一次 | ✅ | 准备默认实例；显式工厂只要求所绑定实例 ready，不依赖默认实例初始化 |
| 生成 API 必须在 init 之后才能 import | ❌ | 静态 import 安全——生成模块顶层不发请求，只在**调用时**取单例 |

默认门面的顺序约束是：`initNdsRequest` 完成前，默认 `api` 调用须 reject `ApiConfigError`，说明默认实例未 ready。Q7 显式工厂检查传入实例自己的 ready/销毁状态，不因没有默认实例而失败，也不回退默认实例。Quasar boot 与高级实例的创建/就绪职责见 §0.11。

`initNdsRequest` 返回默认 NdsAPI 实例，普通宿主可直接使用静态 `api`；高级调用方也可显式调用 `createGeneratedApi(instance)` 或 `createHttp(instance)`。生成门面对象不是 NdsAPI，不能把二者都命名为 api 来混淆资源所有权。

### 0.4 `{ origins, auth }` 到底在配什么

`initNdsRequest` 最常用的两块是 origins/auth，凭据由 provider 动态读取；可选 responsePolicies 按 §0.13，完整字段及自动装配见 §15。

**`origins`——把构建期的逻辑标签映射到当前环境的真实地址**

```ts
origins: [
  { tag: 'ruoyi', baseURL: import.meta.env.VITE_API_BASE },  // 供生成 source 使用时，匹配 sources[].origin
  { tag: 'public', baseURL: 'https://open.example.com', auth: 'none' },
]
```

- 生成 API 的 sources[].origin 必须匹配运行期 tag；缺失或拼错时，对应 source 请求直接失败、不发请求。只用于自由 http/SSE/WS 的 origin 不要求先登记一个虚构 source；同实例内 tag 仍须唯一。
- 同一份构建产物部署到不同环境，只换 `baseURL`，生成代码零改动。

**认证要求与凭据来源分开解析**，完整规则唯一见 §15.5/§15.6：

- 要求：单次明确覆盖 → operationPolicy 明确覆盖 → operation.security → root security → origin fallback → 实例显式 fallback；无法确定则失败，不猜公开接口。
- 材料来源：单次 provider → operationPolicy 命名 provider → origin 专用 provider → 允许继承的全局 provider；不支持/缺材料在发送前失败。
- origin.auth='none' 只是匿名默认，不能覆盖已声明 security；origin.auth={provider:false} 明确关闭默认材料继承，protected 接口没有其他显式 provider 时失败。没有 origin.auth.mode=override，也不恢复 auth.origins 第二套容器。
- RuoYi 缺 security 时，显式 fallback 可统一注入 Bearer；登录由 security:[] 或 operationPolicy.auth='none' 一次声明，不逐调用重复写。none 不触发 Q3，也不保证浏览器不带 Cookie，credentials 单独控制。

规范/operationPolicy 的认证要求和 provider 引用在生成期固化，运行期 fallback/材料由所选实例提供；不得按实际 URL 模板反查，也不得把当前 token 编译进函数。单次显式 provider/要求的完整含义见 §15.6。

#### 0.4.1 `baseURL` 怎么填

**定义**：`baseURL` = 浏览器可访问的 **origin（scheme + host + port）＋ 可选的"所有 operation 共享的前缀"**，**不含任何单个 operation 的路径段**。最终请求地址：

```text
finalURL = trimTrailingSlash(baseURL) + operation.path     // operation.path 恒以 / 开头
```

以下是规范挂载路径与部署代理前缀的两类例子；实际承载位置由直连/代理映射决定，不能仅凭规范推导宿主必须填写的 baseURL：

| 来源 | 例子 | 说明 |
| --- | --- | --- |
| 规范声明的挂载前缀 | Petstore `servers: [{ url: '/api/v3' }]`，paths 是 `/pet` | 直连该规范目标的示例为 `http://host/api/v3`；走代理时宿主可用其他公开前缀，由代理映射上游路径 |
| 部署侧的反代前缀 | nginx 把 `/api/*` 转给后端 | baseURL 填 `/api` |

**判定边界**：baseURL 承载该 origin 的公开请求根地址/代理前缀，operation.path 保持规范中的接口路径。局部 server 的挂载差异交由 §0.4.2 提示，宿主选择代理承接或拆 source；检测器不向 path 注入挂载段，也不自动改写它。

三条拼接规则（不冻结会出现双斜杠或前缀重复）：

1. **必须字符串拼接，禁止 `new URL(path, baseURL)`**。后者会把 baseURL 的路径部分丢掉：`new URL('/orders', 'https://h/api')` → `https://h/orders`，`/api` 凭空消失。这是最容易踩的坑。
2. `baseURL` 允许带尾斜杠，拼接前统一剥掉；允许 `''` 或 `'/'` 表示"同源根"。
3. **不自动去重或推导前缀**：配置与部署应避免无意重复，但规范 server 路径与 operation path 同名不能直接证明错误。检测按完整路径段展示字面结果，不按 api/rest/版本号等关键词决定删改；有意重复由宿主核对，规则见 §0.4.2。

**两个直连示例的对照**（只解释该规范目标；代理部署不受这两种 baseURL 写法约束）：

| | RuoYi | Petstore |
| --- | --- | --- |
| `servers[].url` | `http://127.0.0.1:8080`（只有 host） | `/api/v3`（相对 URL + 挂载前缀） |
| operation path | `/system/user/list`；部分自带 `/api/snail/chat/*` | `/pet`、`/store/order` |
| 直连该规范目标的 baseURL 示例 | `http://host:8080` | `http://host/api/v3` |
| 最终 URL | `http://host:8080/system/user/list` | `http://host/api/v3/pet` |

pull 的前缀提示必须是条件表达：“规范声明挂载路径 /api/v3；若直连该服务，请检查 baseURL 是否承载它；若走代理，请核对转发映射。”不能据文档来源或 servers 自动填写宿主地址。

四种可填形态：

| 形态 | 示例值 | 适用场景 | 注意 |
| --- | --- | --- | --- |
| 同源根 | `''` 或 `'/'` | 前后端同域（生产 nginx 同域反代） | 最简单，无环境变量 |
| 同源 + 反代前缀 | `'/api'`、`'/prod-api'` | nginx 把 `/api/*` 转给后端 | 核对代理是保留、剥离还是补加路径，不能因名称相同直接判错 |
| 含规范挂载前缀 | `'/api/v3'`、`'https://host/api/v3'` | 规范里 `servers[].url` 带路径（Petstore 就是） | 仅为直连规范目标的例子；代理可提供不同的公开前缀 |
| **dev-proxy 前缀** | `'/api'`（配合 `devServer.proxy`） | 本地开发绕开 CORS | **推荐**，见下 |
| 跨域绝对地址 | `'https://api.example.com'` | 后端独立域名 | 需 CORS 预检；跨站 cookie 需 `SameSite=None; Secure` |

**可以是 dev-proxy 的代理地址吗？可以，而且推荐这么做。** 三个好处：开发期同源所以没有 CORS/预检/cookie 问题；`baseURL` 是运行时值，生成代码零改动；生产用 nginx 反代同一个 `/api` 前缀，**同一份构建产物可以直接部署**。

```js
// quasar.config.js —— 与 baseURL: '/api' 必须严格对应
devServer: {
  proxy: {
    '/api': {
      target: 'http://127.0.0.1:8080',
      changeOrigin: true,
      pathRewrite: { '^/api': '' },   // 剥掉前缀再转给后端（http-proxy-middleware v3 里叫 rewrite）
    },
  },
},
```

多 origin 场景下，每个 origin 一个前缀即可（`zy-api` 现网就是这么用的：`/t1` → `http://localhost:3000/`、`pathRewrite: { '^/t1': '' }`，三个数据源三套前缀）：

```ts
origins: [
  { tag: 'temple', baseURL: '/t1' },
  { tag: 'templelocal', baseURL: '/t2' },
  { tag: 'testAuthApi', baseURL: '/t3' },
]
```

**唯一要盯的点**：dev proxy 的 `pathRewrite` 与生产 nginx 的 `proxy_pass` 必须**同语义**。nginx 写 `proxy_pass http://backend/;`（带尾斜杠）会剥掉 `/api`，写 `proxy_pass http://backend;`（不带）则保留——两者不一致就会出现"本地好、线上 404"。这条要写进宿主接入检查清单。

**不能填的值**：

| 不能填 | 原因 |
| --- | --- |
| `http://ruoyi-admin:8080`（容器名/服务名） | 浏览器解析不了，只有容器内 DNS 认识 |
| `http://172.16.1.27:8250`（内网 IP） | 终端用户网络不可达 |
| `http://127.0.0.1:8080` 进生产构建 | 指用户自己的机器 |
| 直接抄 OpenAPI `servers[].url` | 它是"文档生成时的地址"，通常是 `http://127.0.0.1:8080`，正是不能进生产的值 |

**与 servers 的关系**：只用于生成期诊断，不参与运行时路由。规范挂载路径与 paths 是否出现同名片段，只能形成可定位的核对提示；不能据此推定后端 context-path、要求宿主必须包含/排除前缀，或把文档 host 当作部署地址。直连与代理的执行地址均遵守上述拼接公式；条件提示、层级解析和不确定性统一见 §0.4.2。

**多环境三种做法**（优先选靠前的）：

1. **纯同源相对路径**（`'/api'`）：不需要任何环境变量，后端由反代决定。同一产物跨环境。
2. **运行时读部署配置**：`window.__APP_CONFIG__.apiBase`，由 `public/config.js` 或 nginx 注入。同一产物跨环境，适合镜像化部署。
3. **按环境分别构建**（`import.meta.env.VITE_API_BASE`）：最直观，但同一产物不能跨环境。

**运行期校验**（`initNdsRequest` 必须做，失败即抛 `ApiConfigError`）：非空、以 `/` 或 `http(s)://` 开头、不以 `?`/`#` 结尾、不含连续斜杠（`https://h//api`）、不含占位符残留。

**`auth`——凭据由宿主提供，注入由 AE 完成**

```ts
auth: {
  provider: hostAuthProvider, // AuthProvider 对象：resolve + 可选 context
  inheritOrigins: ['ruoyi'],
  fallback: { type: 'http', scheme: 'bearer' }
}
```

精确类型见 [auth 声明](./request-api-ae-public-auth.d.ts)；普通 Bearer 可用 createBearerAuthProvider 读取宿主一致快照。专用 origin 使用 origins[].auth.provider，命名 provider 在 auth.providers 登记并限定目标。登录、token 存储/SSO/实际刷新及跳转仍由宿主负责，首期支持矩阵和 Q3 订阅规则见 §15.5。

#### 0.4.2 多 servers 的检测与提示（U14-1 已决策，待实现）

本节是 server 诊断规则的唯一语义来源。文档来源 URL、规范声明 server URL、运行期 originTag→baseURL 是三种不同信息：前两者供读取/解释规范，实际请求仍只走已生成的 source→origin 绑定及所选实例的地址。检测器不自动拆 source、创建 origin、修改 baseURL/path/认证，不扫描宿主代码猜代理配置，不要求宿主再维护一份 server 映射表。

```mermaid
flowchart TD
    A[读取规范并保留引用来源] --> B[复用 include 取得本 source 的接口集合]
    B --> C[解析各接口的有效声明与候选集合]
    C --> D[集合差异 / 挂载路径 / 分析完整程度]
    D --> E[诊断摘要与报告]
    F[生成 source 到 origin 的绑定模块] --> H[AE Runtime]
    G[宿主当前环境 baseURL 或代理地址] --> H
    H --> I[拼接原始 operation path 并发请求]
```

##### 声明解析与来源

1. 复用已有规范校验/引用解析；Swagger 2.0 经既定转换进入统一管线，并保留 host/basePath/schemes、operation schemes 与转换结果的来源关系。完整规范是否合法仍按版本校验，路由差异只分析本 source 通过 include 纳入的出站 operation，不因被排除的其他业务接口制造当前 source 的路由警告。
2. OpenAPI 3 按 operation.servers → Path Item.servers → 入口文档 servers 取声明，具体层级替代上层，不合并、不选第一个、不按描述或域名猜环境。记录稳定 METHOD /path、声明层级、原文档标识和 JSON Pointer；引用文件自己的根级 servers 不自动成为入口根声明。
3. 未声明字段才继承；非空数组保留所有候选。根级缺失/空数组按规范记录默认 `/`，不推导宿主 baseURL。path/operation 显式空数组记录 EMPTY_OVERRIDE 并标记目标比较信息不足，不擅自补成确定目标；这是 AE 的保守诊断约定，不表示关闭运行时服务，也不据此拒绝合法规范。无法确定的引用/覆盖保持 partial，不静默假定继承成功。
4. 相对 server 引用结合包含该声明的原文档来源解析，不以缓存文件、CLI 工作目录或重新打包后的路径作 Web 基址。本地规范无可靠 Web 来源时保留相对表达与可确定部分，不将 file:// 或机器目录虚构为 API 地址；相同来源/表达可以合并展示，跨来源等价性无法证明则保持 partial。
5. 变量保留模板与定义，default 只作示例，不代表当前部署。首期不展开变量组合的笛卡尔积；开放变量、未知来源或不能证明等价的候选不得据默认示例断言“没有共同目标”。校验按文档版本：3.0 中 enum 非空/default 属于 enum 的 SHOULD 不能升级为强制失败；3.1 对应 MUST 违反时走规范错误。缺必填字段/错误字段类型等同样按该版本规则处理。
6. 不使用 server 数量、tag、首段 path、description 中的开发/生产字样判断真实服务归属。不同声明只证明规范不同，不证明宿主网关无法承接，也不证明必须拆 source。需要独立运行时路由时仍由宿主拆 source、明确 include 并绑定 origin，两个 source 仍可共用 origin。

依据固定为 [OpenAPI 3.0.4 层级与变量](https://spec.openapis.org/oas/v3.0.4.html#path-item-object)、[OpenAPI 3.1.1 根对象/Server/Variable](https://spec.openapis.org/oas/v3.3.1.html#server-object)、[Swagger 2.0 root/operation](https://spec.openapis.org/oas/v2.0.html#swagger-object)。AE 额外诊断约定已在上面单独标明，不把建议说成规范强制要求；本节不新增 OpenAPI 3.2 支持范围。

##### 集合比较与诊断规则

内部对每个 operation 保留有效候选集合、挂载路径集合、来源和完整程度。仅在地址/路径的等价性可确定时归并；允许标准解析所确认的等价形式，但保留原文与原数组顺序，不改写 canonical spec，不做路径大小写转换、编码斜杠解码或按关键词删前缀。

所有接口共享同一组多候选地址，仅汇总 alternatives。对可完整比较的不同接口集合，计算其共同候选；不存在共同候选时才报告确定的声明目标差异。挂载路径差异同样在不同接口组间检查：同一组共同候选内部有多个挂载路径并不单独证明需要不同路由。变量等使比较不完整时，只展示已知差异与缺失信息，不能把示例值不同当成全量集合无交集。

下表 code/等级及触发边界为目标契约；它独立于 U14-2 的 API 兼容性分级，不自动映射为 BREAKING：

| code | 确定触发条件 | level / 提示与行为 |
| --- | --- | --- |
| SERVER_ALTERNATIVES | 同一接口集合共享多个有效候选 | info；显示去重后的数量与位置，仍走宿主 origin，不建议按数量拆分 |
| SERVER_OVERRIDE | path/operation 显式覆盖上层声明 | info；默认折叠，列受影响接口；覆盖成等价集合也不升级警告 |
| SERVER_TARGET_VARIATION | 至少两个纳入的接口组具有完整可比较集合，且共同候选为空 | warning；说明规范声明不同，检查网关承接；仅在宿主确需独立路由时手动拆 source |
| SERVER_MOUNT_VARIATION | 不同接口组的完整挂载路径集合无共同候选 | warning；列组与路径，检查部署映射，不自动生成 rewrite 规则 |
| SERVER_PREFIX_REVIEW | 规范 server 路径与 operation path 在完整路径段边界上出现重复前缀 | warning；展示规范字面拼接结果，请核实是否本意；不自动删改；/api 与 /apiculture 不算段匹配 |
| SERVER_ANALYSIS_PARTIAL | EMPTY_OVERRIDE、变量、原文档来源或引用覆盖导致不能完整比较 | info 用于接口共用的同一不完整表达；若局部覆盖导致相关接口无法判定等价则 warning。明确缺失原因/可比较范围，不逐接口重复刷屏，也不阻断生成 |
| SERVER_DECLARATION_INVALID | 既有规范校验确认违反对应版本的必填/类型/MUST 要求 | error；走规范校验失败路径，保留原文定位；不得因多 server、SHOULD 建议或代理情况未知而触发 |

info/warning 不阻断 pull/apply/generate，不要求逐接口确认；是否采用仍由使用者决定。本节只限定 server 诊断自身的阻断条件，配置/生成物完整性/格式/事务等硬失败保持；宿主类型影响按管线 §2.15 单列、不阻断。runtime 缺 origin 或 baseURL 非法仍按原有 ApiConfigError 处理，不取规范 server 兜底。SSE/WS 继续各自通信契约，不因 server 声明自动探测、连接或切换协议。

##### 条件提示与最小记录

存在单一可确定的共享挂载路径时，可补一条 info 说明；不能发“运行期 baseURL 必须包含它”的绝对指令。统一提示包含事实、影响范围、宿主可选动作及“不改变当前绑定”说明，例如：

```text
SERVER_TARGET_VARIATION (warning)
source=business，绑定 origin=business
GET /orders：根级声明，挂载路径 /order-api
GET /reports：/paths/~1reports/servers，挂载路径 /report-api
规范声明不同；AE 仍统一使用宿主配置的 origin。
检查网关能否按接口路径转发；确需独立运行时路由时再手动拆 source。
```

前缀提示采用：“规范声明挂载路径 /api/v3，operation path 为 /orders。若直连该服务，请检查 baseURL 是否承载挂载路径；若走代理，请核对转发映射。”不得仅凭 paths 含前缀就断言文档错误。规范 `/api` + `/api/orders` 的字面结果是 `/api/api/orders`，可以提示核实，不能擅自去重。

以下是服务器诊断最小记录，公共导出类型已由 A6/§15 汇总、嵌入的完整 report.json v1 格式由 spec 管线 §2.9/schema 定义（U14-2/C30 已定）；不额外建立运行时注册表或要求宿主填写这些字段：

```ts
interface ServerDiagnostic {
  code: 'SERVER_ALTERNATIVES' | 'SERVER_OVERRIDE' |
    'SERVER_TARGET_VARIATION' | 'SERVER_MOUNT_VARIATION' |
    'SERVER_PREFIX_REVIEW' | 'SERVER_ANALYSIS_PARTIAL' |
    'SERVER_DECLARATION_INVALID';
  level: 'info' | 'warning' | 'error';
  sourceId: string;
  originTag: string;
  operationKeys: readonly string[]; // 稳定 METHOD /path；source 级诊断可为空
  evidence: readonly {
    documentId: string;
    pointer: string;
    scope: 'document' | 'path' | 'operation';
    serverDisplay: string; // 脱敏展示值，不能作为实际路由输入
  }[];
  analysis: 'complete' | 'partial';
  message: string;
  suggestedActions: readonly string[];
}
```

原文档基址供解析器内部使用，documentId 是稳定资源标识/项目相对路径/安全文档标识，不是机器绝对缓存路径；公开记录中的 URL、描述和动作文本须脱敏，不输出 userinfo、敏感 query 或凭据。完整 source Map 可用性与展示脱敏分开；不能拿脱敏后失真的 URL 当原始解析基址。无法安全保留旧基址时，历史比较标 partial，不猜测。按 source/诊断事实合并接口和证据列表，终端折叠摘要，详细内容复用现有报告；不增加必须维护的映射、确认项或后台状态。

##### 命令、生成和验收边界

- check 仍是手动一次性检查，不建候选/不采用。仅版本信息变化而无完整内容时只能提示“版本已变，请 pull”，不能虚构具体 server 差异；有完整规范或可用缓存时，分别说明 API 定义和 server 元数据是否变化。拉取失败不算未变化。
- pull 分析候选；diff 对候选和基线的 server 诊断事实作旁路比较；apply 展示诊断、warning 不阻断自主采用；generate/preview 只用已采用基线，不读远端或候选。所有命令仍遵守既有事务恢复与唯一 apply 推进基线，不新增命令、周期监控或 CI。
- server 元数据保留在 canonical 规范中，移出的是 API 兼容性比较视图，不是完整规范/事务 hash。纯 server 变化应有独立提示，不能因 API diff 为空漏报；分析摘要不能取代 specSha256 或事务 hash。详细视图/来源规则由 spec 管线 §1.9 落地。
- AE 控制 Orval 的规范 base URL 提取，不让 server 的值、次序、局部覆盖或变量进入执行路由。须对选定并锁定版本验证输出，不能仅以配置开关存在作为证明。若需隔离生成视图，只作用于已识别的规范 server 声明位置，canonical/原始文档保持，不能全树删除同名字段，也不能文本修补生成代码。[Orval base URL 选项](https://orval.dev/docs/guides/set-base-url/)
- 规范解析不向声明 server 发 API 探测，不把文档下载认证转给 server；执行请求只按所选实例的 origin/auth。单纯 server 声明变化不应改变 API 函数/模型/实际地址；须比较真实输出验证，manifest 可出现来源 hash 的元信息变化，不能据此跳过检查或把实际代码变化伪装成 METADATA_ONLY。

U14-1 已确定为上述目标，登记 C29；硬验收 AC-45–AC-52、本地 E16 待执行。当前文档、URL 探针或声明片段的类型检查不证明生成器/诊断器已实现，也不证明真实代理或 templ 联调已通。

### 0.5 时序

```mermaid
sequenceDiagram
  participant Dev as 开发机
  participant CLI as nds-api CLI
  participant FS as src/api/**
  participant Boot as boot/request.ts
  participant Biz as 业务代码
  participant RT as NdsAPI 单例
  participant KY as transport → ky

  Dev->>CLI: nds-api pull（看摘要）→ apply（落地）
  CLI->>FS: 写入 Orval 产物 + mutator + barrel + index
  Note over FS: 进 Git，禁止手改
  Boot->>RT: await initNdsRequest({ origins, auth })
  Note over RT: 建立 origin→baseURL 表、绑定 provider
  Biz->>FS: import { api }
  Biz->>RT: api.ruoyi.system.sysUserList(...)
  RT->>RT: mutator 传入 origin（生成期常量）→ 查 baseURL
  RT->>RT: 调 provider 取凭据，按 scheme 注入
  RT->>KY: request(url, init)
  KY-->>Biz: 业务数据（已解包）
```

### 0.6 六个常见误解

| 误解 | 事实 |
| --- | --- |
| `nds-api.config.json` 里配 `baseURL` | 不允许。baseURL 是部署属性，只能在运行时配置 |
| `auth` 里直接写 token | `auth` 只有 provider 回调与 origin 覆盖；凭据不得进入配置文件、快照、报告、生成代码、日志 |
| `initNdsRequest` 返回 `api` | 返回 `NdsAPI` 实例；生成的 `api` 是独立静态对象 |
| 构建期和运行期都有 `origins[]`，是同一回事 | 不是。构建期的 `origins[]` **已删除**（v1.3）——`sources[].origin` 已声明绑定，再列一遍纯属冗余，且与运行期同名不同义 |
| 生成了 operation 函数就代表认证可用 | 不代表。scheme 不支持或 provider 取不到凭据时，运行时 fail closed 并报可诊断错误 |
| `apply` 和 `generate` 差不多，随便用一个 | 不是。`apply` = 接受候选并推进基线（远端 → 代码）；`generate` = 按**当前基线**重新生成（基线 → 代码）。无候选时 apply 报错；规范未变但命名声明改变时，pull 仍可形成命名候选。reviewing 中 generate/preview 拒绝，不能静默覆盖或丢弃候选 |

### 0.7 WebSocket 的错误与认证恢复

| 可观察阶段 | AE 对宿主的结果 | 自动行为 |
| --- | --- | --- |
| ticket HTTP 返回 `401/AUTH_EXPIRED` | `ApiAuthError(reason: 'expired')`，带 ticket 请求阶段与 `connectionId`，不带 ticket/凭据 | 仅在宿主配置 refresh policy 时刷新一次并重取票一次 |
| ticket HTTP 返回 `401/AUTH_INVALID` 或未知/缺少错误码 | `ApiAuthError(reason: 'rejected')`，带 ticket 请求阶段与 `connectionId`，不带 ticket/凭据 | 不自动刷新、不重试 |
| ticket HTTP 返回 `403/FORBIDDEN` | `ApiAuthError(reason: 'forbidden')`，带 ticket 请求阶段与 `connectionId`，不带 ticket/凭据 | 不刷新、不重试 |
| WebSocket `open` 前握手失败 | `ApiNetworkError`（`kind: 'network'`，`transport: 'websocket'`、`phase: 'handshake'`）；可带浏览器提供的 close code/`wasClean`，不能带推断的 HTTP status | 不做认证刷新；默认不重试。宿主可选择有上限的连接重试，每次重新取票 |
| 已 `open` 后服务端关闭码 `4401` | `ApiAuthError`，reason 为 `expired`/`rejected` | 按宿主 refresh policy 最多刷新一次、取新票并重连一次；同一连接生命周期再次出现则停止 |
| 已 `open` 后服务端关闭码 `4403` | `ApiAuthError(reason: 'forbidden')` | 不刷新、不自动重连 |
| 其他 close / 网络错误 | 通用 WS 断线错误，保留可观察的 close metadata | 只走有限的网络重连策略；每次重新取票 |

具体服务端 ticket endpoint、错误码、关闭码和脱敏责任见[目标架构方案 §8.3](./request-api-ae-target-architecture-proposal.md)及[服务端实施契约](request-api-ae-websocket-server-contract.md)。SDK/应用可控日志与浏览器原生DevTools日志分开；原生失败握手可能显示query ticket，SDK不能改写。HTTP 状态 `401` 本身不能证明凭据已过期；浏览器也不暴露 WebSocket 握手 HTTP 状态，因此握手失败必须作为 `ApiNetworkError` 报告，不能伪装成 401/403，也不能泄露 query ticket。

### 0.8 受控认证刷新与 single-flight（Q3 已决策）

**single-flight 是“同一认证上下文的一批失败请求，只共用一次正在进行的凭据刷新”**。例如三个页面请求都使用版本 7 的 token 并报告过期，AE 只调用一次宿主刷新回调；宿主发布版本 8 后，允许重放的三个请求分别使用新凭据再发送一次。业务请求本身不合并。

这是从头实现 AE 时必须满足的目标契约。**HTTP源码已完成本机专项与真实生成宿主验证，跨流/新包/浏览器/templ仍待验收**，见[DEV-10证据](../verification/rebuild-recovery-20261107.md)。宿主不配置刷新能力时默认关闭；显式启用后，同一认证上下文内的 single-flight 是强制安全约束，不提供“开启自动恢复但关闭并发收敛”的组合。原 Q3 的 `singleFlight: true`/`replayOnce: true` 片段只表达意图，不是已发布的 TypeScript API；回调和选项由 A6/§15 及 auth 声明冻结；实际HTTP实现范围见上述记录，不把源码验证当成新包交付。

#### 0.8.1 宿主、AE、服务端各自承担什么

| 参与者 | 必须承担的责任 |
| --- | --- |
| 宿主/auth 模块 | 提供当前凭据及其上下文/版本；实现 refresh 回调；以会话检查保护凭据发布；决定登录、登出与界面跳转 |
| AE | 判断是否允许恢复、按认证上下文协调一次刷新、等待有界结果、重新读取凭据、判断重放条件、统一失败与取消语义 |
| 服务端 | 提供可识别的认证失败语义；声明是否在认证拒绝前未执行业务；需要写请求重放时提供真实幂等保障 |

只有明确映射为“凭据过期、可恢复”的认证错误才进入协调器。匿名请求、`403`、明确无效/撤销且不可恢复的凭据、未知 `401` 默认直接返回错误。标准 ticket 接口使用 `401/AUTH_EXPIRED`；其他后端可以由宿主运行期 adapter 将自己的 HTTP 状态和业务错误码显式映射为可恢复认证错误。普通 HTTP 的此类 adapter 统一使用 §0.13 可选响应策略的分类节点，不另跑一条重复刷新链；标准 ticket 的固定协议保持独立。不得把任意 `401` 或任意响应体 `code: 401` 自动当作过期；RuoYi 的实际响应映射仍须实测后配置。

#### 0.8.2 合并范围与凭据版本

以下是**逻辑信息，不是已冻结的配置字段名**：

| 信息 | 用途 |
| --- | --- |
| 认证上下文标识 | 标识一套可一起刷新的凭据与授权目标；多个 origin 明确共享该上下文时才共用刷新 |
| 会话代次 | 登录、登出、切换账号或租户时更新，用于阻止旧请求和旧刷新结果进入新会话 |
| 凭据版本 | 同一会话内每次成功发布新凭据时递增，用于识别使用旧 token 的延迟失败 |

协调器以“运行时实例 + 认证上下文 + 会话代次”为隔离边界，记录失败请求使用的凭据版本。专用 origin/provider 或单请求认证覆盖必须解析到自己的上下文；无法确定上下文的覆盖请求不自动刷新。多个 origin 共用同一个 provider 并不自动证明刷新范围相同，宿主要明确登记可共享的授权目标。上下文标识不得包含 token/secret，也不得把刷新出的凭据扩散到未授权 origin。

收到认证失败后先读取当前快照：会话代次不同则停止旧请求；同一会话内凭据版本已更新则不再次刷新，只检查是否允许用新凭据重放；版本未变才加入/创建刷新任务。同一上下文、同一失败版本最多启动一次自动刷新。C38 要求先核对当前版本的失败/运行状态，旧 401 不盲目重放已知失败的新 token；有运行任务加入它，不创建第二个。刷新失败后记录该版本的失败状态，后到的旧请求共用失败结果；由宿主重新登录、发布新版本或显式恢复后才能开启下一轮，不能清空 Promise 后让旧 `401` 轮流触发刷新。

```mermaid
flowchart TD
    A[收到明确可恢复的认证错误] --> B{会话是否仍相同}
    B -->|否| X[停止旧请求并返回错误]
    B -->|是| C{凭据版本是否已更新}
    C -->|否| D[加入或创建同上下文的刷新任务]
    D --> E{刷新成功且新凭据已发布}
    E -->|否| X
    E -->|是| F[重新读取并校验凭据快照]
    C -->|是| F
    F --> G{会话相同且请求允许重放}
    G -->|否| Y[返回认证错误和恢复结果]
    G -->|是| H[重新注入凭据并重放一次]
    H --> I[返回数据或终止错误，不再进入认证恢复]
```

#### 0.8.3 刷新回调的完成、失败与取消

- 回调必须明确成功或失败；成功前，宿主须在确认会话代次和刷新任务仍有效后，一次提交新凭据及递增后的版本，保证 provider 不会读到“新凭据/旧版本”或相反的中间状态。AE 在回调完成后重新读取 provider，并校验上下文、会话及版本已前进；不能把回调正常返回或写入了一个 token 字符串当作成功证据。
- 登出、切换账号、运行时销毁和刷新超时会使对应任务失效。宿主必须在**发布凭据前**检查任务有效性，防止无法取消的迟到响应把已登出的用户重新写回登录状态；AE 同时拒绝使用失效任务的结果。
- 每次刷新有有限超时；刷新等待不长期占用业务请求并发槽位。刷新接口必须绕开认证恢复拦截，不能递归刷新，也不能排在被等待请求占满的同一队列后导致死锁；刷新 token 的请求默认不由 Ky/transport 自动重试。
- 一个等待请求取消，只解除它自己的等待，不取消其他请求共用的刷新。作用域销毁/会话失效才统一中止刷新；超时或失败须释放所有等待者。等待期间继续计入原请求总超时，已取消、超时或被销毁的请求不得重放。
- C38 明确调用者、共享工作和有效上下文记录分开占额；最后等待者取消不归还运行中工作许可，逻辑超时先失效发布权限，回调实际 Promise 结束才归还。有效会话失败记录不做 LRU/普通 TTL 淘汰，满额拒绝新恢复登记，明确失效后回收；精确算法唯一见[资源契约 §3.5](./request-api-ae-resource-limits-contract.md)。
- 刷新失败向所有仍在等待的调用返回结构化认证错误，保留脱敏的失败原因；每次刷新任务最多向宿主发出一次恢复失败通知。登录页跳转由宿主决定，不能因 N 个请求各跳转一次。

#### 0.8.4 刷新成功后，哪些请求可以重放

**刷新成功与业务请求可重放是两个独立判断。**本项目默认只允许符合只读语义的 `GET/HEAD` 在认证恢复后重放；所有写请求（包括 `PUT/DELETE`）默认不重放。宿主可以在运行期通过 operation/request policy 显式声明其他 operation 可重放；本轮不扩展构建期 schema v1 的 `operationPolicy` 白名单。

显式允许写请求重放时，至少须满足以下依据之一：服务端保证本次认证拒绝发生在任何业务副作用之前；或者该 operation 的语义实际幂等；或者后端实现了经过验证的幂等键去重/结果复用。同一个调用必须沿用同一个 key，仅设置 `Idempotency-Key` header 不构成后端已支持的证明。RFC 9110 允许的前提是已知语义幂等或原请求未执行。[RFC 9110 §9.2.2](https://www.rfc-editor.org/rfc/rfc9110.html#section-9.2.2)

此外，每次重放都须满足：

1. 上下文和会话仍匹配，重新获取凭据并替换 AE 注入的认证字段，不能复用旧 Authorization/query credential 或跨账号重放。
2. 请求体能按首次调用的输入快照重新构建；流式上传、已消费 body 等无法可靠恢复的请求默认拒绝重放。不能在第一次发送后再假定 `Request.clone()` 可用，也不默认缓存完整大文件/流来换取可重放。[MDN Request.clone](https://developer.mozilla.org/en-US/docs/Web/API/Request/clone)
3. 每个原始业务调用最多发生一次认证重放（包括“凭据已被其他请求更新”的情况）；重放再次认证失败立即结束。认证重放不叠加 Ky/transport 的自动重试，也不重置原调用的取消、总超时和幂等键。

凭据已刷新但请求不能重放时，仍返回该调用的 `ApiAuthError`，附“凭据已更新、原操作未自动重放”的结构化恢复结果；不得伪造业务成功。宿主决定是否让用户重新提交。恢复结果只暴露结果/原因等非敏感元信息，不暴露凭据。

HTTP实现接续（2026-11-07）：默认provider缺可读/可订阅context时启用恢复会初始化失败；单次覆盖无context、手工认证和匿名请求不借默认会话。只处理显式expired，当前调用保留自己的原始失败体/状态并附recovery；失败通知仅共享安全决定，不缓存另一调用响应。ID/epoch最多256字符，版本为非负安全整数。数据/二进制/表单在首发前取可重建快照，流不缓冲；server-idempotency依据还检查实际key存在，服务端保证仍由宿主确认。schema/类型/CLI字段未扩展。

#### 0.8.5 SSE、WS 与多个页面的边界

HTTP、SSE 重建连接和 WS 认证恢复在共享同一认证上下文时共用刷新协调器；每个连接仍遵守自己的重连次数和重放条件。SSE 的 POST 订阅不能因为它是 SSE 就跳过写请求重放检查。

多个 WS 连接可以共用一次凭据刷新，**每个连接的 ticket 仍须分别签发、分别消费**，不得对 ticket 申请做结果合并。§0.7 的 ticket POST 若要认证重放，服务端须保证认证拒绝前没有签发 ticket，且请求体可重建；WS `4401` 重连也不能绕开同一上下文内的刷新上限。

本能力首期只保障单个运行时实例内的协调。多个浏览器标签页/独立实例若共享会轮换的 refresh token，仍由宿主/auth 模块提供跨页面刷新协调；不得宣称一个内存 Promise 已保障跨页面安全。相关验收见[待决策清单 E8](./request-api-ae-open-decisions.md)。

### 0.9 幂等键、操作上下文与服务端契约（Q4 已决策）

幂等键用于表达“多次请求尝试仍属于同一次业务操作”。例如创建订单已提交但响应丢失，客户端带同一个 key 再试时，服务端返回已有结果，而不是再创建订单。这里冻结的是**新 AE 的目标契约，尚未实现/联调**；RuoYi 当前是否支持该请求头及服务端语义尚未验证。

Q4 决策：**默认不自动注入；业务确定一次操作的边界；AE 提供可选操作上下文 helper，负责生成/传递/保持 key；服务端落实幂等处理。**手工通过单请求 `options.headers` 传 key 仍可用。helper 的名称和类型已在 A6/§15 及 helpers 声明冻结；下面仍是示意，不代表现有包已提供此 API。

#### 0.9.1 一次操作的起点、重试与结束

| 场景 | key 与上下文的处理 |
| --- | --- |
| 用户明确开始一次提交 | 新建操作上下文，生成或传入一个 key，固定目标 operation 和输入快照 |
| 自动网络重试、Q3 允许的认证重放 | 沿用原上下文、输入和 key，不在每次发送时重新生成 |
| 用户点击“重试上一次提交” | 显式复用原上下文；必须仍在后端约定的重试窗口内 |
| 同一次提交被重复点击 | 宿主将两次触发关联到同一上下文，可配合提交状态或 AE 显式 join/reject；AE 不靠点击间隔自动识别意图 |
| 用户明确再创建另一张相同订单 | 新上下文、新 key，即使参数完全相同 |
| 用户修改输入 | 形成新操作；原结果未知时须先核实原操作，不能静默换 key 重新提交 |
| 超时、断网、取消或页面卸载 | 结果可能未知，不能据此判定服务端未执行，也不能自动废弃原 key 后生成新 key |
| 刷新页面、跨设备继续操作 | 宿主显式恢复保存的上下文，或使用后端稳定业务操作编号查询；AE 不默认写 localStorage/跨设备猜测关联 |

helper 至少提供创建上下文、将上下文附到生成 API/`http` 调用、显式复用及结束/释放的能力。上下文绑定规范化 operation 身份、目标后端/环境、业务主体和固定输入；不能因为两个 origin 共用认证就自动共用幂等上下文。换账号、换租户或换到另一套幂等存储的服务时，禁止自动迁移；重新登录后的恢复须由宿主验证同一主体、目标和原操作。

helper 在新上下文创建时生成高随机性的无业务含义 key，禁止按请求 body hash、调用栈或 token 自动生成同一操作标识；body 指纹只用于校验内容一致性，不决定两次提交是不是同一意图。若业务已有稳定操作编号，可由调用方显式传入符合后端约定的编号，不强制再造一个随机 key。

AE 可记录准备中、发送中、已成功、已确认失败、结果未知等非敏感状态；收到错误不能一概标记为“未执行”。helper 释放只释放客户端资源，不能撤销服务端操作。持久化恢复是宿主显式选择，须同时保存目标、主体、key、输入关联及有效期等必要信息；AE 不默认保存原始表单或敏感请求体。

```ts
// 新目标示例；正式签名见 §15/helpers 声明，非当前候选 API
const submission = createOperationContext(instance, {
  operation: submitOrder, // 生成函数携带身份，不重复写 method/path
  input: form, subject: 'opaque-subject', target: 'orders-environment'
});

await submitOrder(submission.input, submission.requestOptions);
// 若本次结果未知，重试仍传 submission；新订单才创建新的上下文。
```

#### 0.9.2 AE 的传递与重试约束

- 只有宿主明确选择使用上下文或手动传 key 才注入；不设置全局固定 key，不给所有写请求自动生成 key。生成 API 仍走已有请求选项入口，业务不用补 method/path。
- 默认传输字段为 `Idempotency-Key`；专用后端可以通过运行期 adapter 映射到已验证的 header/业务字段。helper 和显式 header 同时存在且值不同，AE 必须在发请求前报 `ApiConfigError`，不能静默择一。adapter 不得把 key 放入未约定的 query 或扩散到其他服务。
- 若 OpenAPI 把该字段声明为必需 header 参数，生成适配与 helper 必须使用同一注入位，不能让宿主同时维护“生成函数的 header 参数”和上下文中的同一个 key；没有上下文或显式 key 时，必需参数检查仍须生效，不能静默省略。
- 同一调用的所有允许重试、重新排队与认证重放保留同一个 key 和业务输入。认证刷新只更新凭据，不能改变操作身份；`requestId` 可按发送尝试追踪，不能拿它替换幂等键。
- 显式复用同一上下文的多次调用才能跨调用保留 key。宿主每次新建上下文，就表示新操作；AE 不对跨调用、跨页面、跨实例自动去重作承诺。
- helper 创建/附加 key **不自动开启重试**。写请求仍须满足 §0.8.4 的明确授权、可重建输入及服务端幂等/未执行依据；认证重放仍最多一次。未支持的后端可以收到手工 header，但 AE 不因此把该 operation 认定为可安全重试。
- 若上下文已成功、已确认失败或已超过已知保证窗口，helper 阻止再次提交并给出明确状态；查询既有结果走服务端查询接口。已发送且结果未知的操作在窗口内可由宿主显式重试原上下文，AE 不自动换 key。裸 header 调用没有完整上下文状态保护，生命周期由调用方负责。

#### 0.9.3 服务端接入前必须声明的能力

以下 HTTP 字段、状态和机器码是 **AE 推荐的项目协作契约，不宣称所有后端或 OpenAPI 自动具备**。服务可在文档中提供等价协议并由宿主注册 adapter；未经实现验证不标为支持。

| 项目 | 服务端必须明确的内容 |
| --- | --- |
| 支持范围 | 哪些 operation 支持或强制幂等键；默认头 `Idempotency-Key`；key 格式/长度限制 |
| AE 默认 profile | key 为 1–255 个字符，允许 ASCII 字母、数字、`-._:`；helper 默认采用 UUID v4 类随机标识；禁止包含个人信息/凭据。不同限制须显式适配 |
| 隔离范围 | 可信租户标识 + 业务主体标识 + 稳定 operation 身份 + key；租户/主体从服务端已校验认证上下文取得，不能信任前端任意传入值 |
| 参数一致性 | 指纹包含实际业务 path/query/body 及影响业务语义的选项，并固定规范化规则；排除 token、requestId、重试次数等传输变化。相同 key 改变业务内容必须拒绝 |
| 保证窗口 | 明确保存时长、起算点、处理中的保留策略、结果/过期记录清理规则；例如 24 小时只是可选业务值，不是 AE 全局默认 |
| 结果获取 | 明确保存/重放的 status、body、允许的响应头，以及结果未知/异步任务的授权查询接口 |
| 浏览器接入 | 跨域时允许该请求头；读取幂等结果/到期信息时暴露对应响应头；采用宿主代理时也须透传这些字段 |

每次请求都先验证当前身份和授权，之后才查询/返回对应幂等结果。不能因为 key 命中就跳过认证或读取其他主体结果。认证拒绝必须发生在业务副作用之前，不应将 `401/403` 记录为业务已完成结果；这使 Q3 刷新后仍可带原 key 发起首次获准执行。

#### 0.9.4 服务端请求、结果与冲突协议

```http
POST /orders
Authorization: Bearer <current-access-token>
Idempotency-Key: 3a741e2d-1a29-41cb-8e7c-3ce1cbe7d341
Content-Type: application/json

{"productId":1001,"quantity":1}
```

首次执行成功示例：

```http
HTTP/1.1 201 Created
Content-Type: application/json
Cache-Control: no-store
Idempotency-Replayed: false
Idempotency-Expires-At: 2026-10-26T12:00:00Z

{"orderId":"order-123","status":"created"}
```

同主体、同 operation、同 key 和同内容的已完成请求，返回保存的原业务 status/body（上例仍为 `201` 和 `order-123`），`Idempotency-Replayed: true`。这些响应头是本项目约定；`Idempotency-Expires-At` 使用 UTC 时间表示至少保证重放到何时，不能将处理中的操作按普通 TTL 提前遗忘。响应只重放白名单业务头，不复制旧 `Set-Cookie`、认证头、逐跳头或旧请求追踪信息；当前请求仍可有独立 requestId。

| 服务端状态 | 推荐 HTTP 与机器码 | AE/宿主应如何处理 |
| --- | --- | --- |
| operation 要求 key 但缺失，或 key 不合法 | `400 / IDEMPOTENCY_KEY_REQUIRED` 或 `IDEMPOTENCY_KEY_INVALID` | 不自动生成 key 补发；修正配置/创建正确上下文 |
| 同 key 但业务内容不同 | `409 / IDEMPOTENCY_KEY_CONFLICT` | 返回冲突，不能自动换 key 或自动重试 |
| 同 key、同内容，原请求仍在处理 | `409 / IDEMPOTENCY_IN_PROGRESS`，可附 `Retry-After` | 不启动第二次业务；AE 返回处理中错误，宿主按约定查询或显式稍后重试，不能无限重发 |
| 同 key、同内容，原结果已完成 | 原结果的 status/body，标记 `Idempotency-Replayed: true` | 交给正常响应/业务错误解析，不能把已保存的失败当成功 |
| 已知 key 过期，服务端仍有过期标记 | `409 / IDEMPOTENCY_KEY_EXPIRED` | 先查询原业务结果，不能自动换 key 重新执行 |
| 原操作可能执行，但结果无法确定 | `409 / IDEMPOTENCY_RESULT_UNKNOWN` | 查询/人工恢复；不得解锁后直接再执行业务 |

错误 body 统一为 `{ "code": "IDEMPOTENCY_KEY_CONFLICT", "message": "..." }` 一类稳定机器码；等价业务 envelope 由 adapter 显式映射。HTTP `409` 等沿用 `ApiHttpError`，保留受控机器码供宿主区分，无需新增一套错误类；AE 不默认把所有 `409` 归为幂等冲突。错误、日志和报告不输出完整 key、请求体或凭据，可用非敏感操作关联标识排障。

异步接口可首次返回 `202 + taskId`，同 key 必须返回同一个任务身份，不能再创建任务；后续完成结果通过已鉴权查询接口取得。流式/超大响应如果无法保存和重放，不得宣称通用结果重放：应改用稳定任务/资源引用，或明确排除该 operation 的幂等能力。AE 不根据响应中的任意 URL 自动携带凭据跳转查询；查询仍经过已登记 origin 和正常认证。

#### 0.9.5 原子处理、故障恢复与过期边界

服务端须使用数据库唯一约束或等效的共享原子机制占有上述隔离键，多实例并发也只能有一个执行者。推荐逻辑状态为 `PROCESSING → COMPLETED`，故障无法确定时保留 `RESULT_UNKNOWN`；这些是服务端状态，不强制特定数据库/缓存产品。

占有 key 后，**业务写入和可恢复的完成结果必须一致提交**。仅在内存/缓存“先查后写”，或只设置临时锁再删除，不能作为可靠幂等实现。若进程在业务提交后、完成记录前崩溃，恢复必须通过事务记录/稳定业务编号核实结果；不能因锁超时就重新执行业务。租约接管也须防止旧执行者继续提交，不能让两个执行者同时生效。

开始执行前已确定无副作用的认证/参数校验失败，可以不占有或按约定释放 key。执行已开始后，已确认的成功或终止失败保存并重放；结果未知则保留状态并查询/对账，不能把网络超时或普通 `500` 当作“肯定未执行”而释放。涉及外部支付、消息和异步任务的副作用时，须把稳定操作身份传入下游，配合业务唯一约束、outbox/对账等恢复机制；单个 HTTP key 不承诺跨系统 exactly-once。

保证窗口内必须保留足够信息恢复结果，处理未结束不能被普通过期清理变成新操作。窗口之后若还保留过期标记，按上表拒绝；**彻底清除所有 key 记录后，服务端可能无法识别旧 key，再次提交可能执行新操作**，文档必须如实说明。AE 对已知过期上下文阻止自动重试/换 key，宿主先核实原结果；客户端不曾收到到期头时也不能假设永久有效。

```mermaid
sequenceDiagram
    participant H as 宿主与AE
    participant S as 服务端
    participant D as 业务与幂等存储
    H->>S: 创建订单，key=K
    S->>S: 验证身份、权限、输入
    S->>D: 原子占有K并一致提交订单与结果
    D-->>S: order-123
    S--xH: 响应丢失
    H->>S: 复用同一上下文与K重试
    S->>S: 再次验证当前身份与权限
    S->>D: 查询同主体、同operation、同K与内容
    D-->>S: 已保存结果order-123
    S-->>H: 返回已有结果，不再创建订单
```

#### 0.9.6 来源、范围与验收

自动重试的前提以 [RFC 9110 §9.2.2](https://www.rfc-editor.org/rfc/rfc9110.html#section-9.2.2) 为依据；同 key 复用结果、内容校验与有限保留期可参考 [Stripe 幂等请求](https://docs.stripe.com/api/idempotent_requests)。本文的具体 helper、profile、响应头和冲突码是 AE 项目决策，不照搬为所有服务的事实。

实现前须明确后端哪些 operation 采用此契约；本地验收见[待决策清单 E9](./request-api-ae-open-decisions.md)，覆盖跨调用复用、新操作新 key、并发/崩溃、结果未知及过期。验收不进入 CI，未经实测不把 RuoYi 或 AE 当前候选标记为已支持。

当前实施：[DEV-13源码记录](../verification/rebuild-helpers-20261108.md)验证根导出helper、生成私有输入codec、必填Idempotency-Key单一注入槽、显式join/reject及已发送结果未知保护。源码与已安装alpha.6分开；E9仍需服务端持久化/崩溃、多实例后端、完整新包/宿主与平台验收。

DEV-14当前源码范围见[嵌套投影与协议验证](../verification/rebuild-nested-projection-20261108.md)：同一嵌套联合/可选/null分支的输出关联已实际生成验证，原始body保留；候选相关分支超过128时定位失败。完整E21与AC-91–AC-100仍开发中，新包/templ/平台未验收。

### 0.10 精确响应类型与可选完整 HTTP 结果（Q6 已决策）

**生成 API 默认返回准确类型的数据，并支持可选完整 HTTP 结果；`http` 使用同一语义。**撤销“完整响应只能通过手写 `http` 获取”的限制。OpenAPI 声明的返回结构、原始响应体和解包结果的准确提示是硬验收要求，不能让宿主自己补泛型/强制断言来弥补生成链的类型丢失。以下是新架构目标；默认/完整模式与部分媒体已有源码验证，**整体尚未实现/验收**。

#### 0.10.1 三个不同层次与统一返回形态

| 层次 | 含义 | 没有 `unwrap` 时 | 配置 `/data` 解包时 |
| --- | --- | --- | --- |
| `TBody` | 按媒体类型解码后的原始响应体，尚未业务解包 | 如 `GetUserBody = { code, msg, data: User }` | 仍保留完整 `GetUserBody` |
| `TData` | 成功响应按显式配置投影后的业务数据 | `TBody` 本身，字段都可提示 | `User`，而非完整 envelope |
| `HttpResult` | HTTP 元信息 + 原始 body + 数据投影 | 两者类型一致 | 同时提供完整 body 与解包数据 |

这里的“原始 body”指解码后的 JSON/Blob/text 等值，**不是**浏览器原生 `Response`、未消费字节流或原始 JSON 文本。统一目标结构为：

```ts
interface HttpResult<TBody, TData = TBody, TStatus extends number = number> {
  readonly body: TBody;
  readonly data: TData;
  readonly status: TStatus;
  readonly headers: Headers;
  readonly url: string;
}
```

`body.code` 是业务字段，`status` 是 HTTP 状态；`body.data` 是服务端 envelope 字段，顶层 `data` 是 AE 配置的投影。没有解包时 `body` 与 `data` 可以引用同一个解码值。启用解包也不得删改 `body` 的字段。一次调用只发一次 HTTP 请求、只解码一次响应，不因保留两个视图重新请求或默认深复制整份数据。

| 调用选项 | 生成 API 的静态返回类型 | 运行时成功结果 |
| --- | --- | --- |
| 不传或 `withResponse: false` | `Promise<TData>` | 数据本身 |
| 字面量 `withResponse: true` | `Promise<HttpResult<TBody, TData, TStatus>>` | 完整结果对象 |
| 类型为 `boolean` 的变量 | `Promise<TData \| HttpResult<TBody, TData, TStatus>>` | 根据该次实际选项决定，调用方须收窄 |

生成器必须提供相应重载/条件类型，保持业务参数和返回推导；不能用 `as F`、`any` 或宿主填写 `<User>` 掩盖不匹配。`withResponse` 是 AE 消费的选项，不能透传成 Ky/fetch 配置；不新增含糊的 `http.raw()` 入口。

动态 boolean 的结果不能靠“看起来有 body 字段”来可靠识别，因为业务 DTO 也可能有同名字段；建议在调用前按 flag 分支，以字面量 true/false 调用，或使用明确的模式收窄辅助，不能谎称普通 if 能自动关联所有泛型返回值。

#### 0.10.2 宿主使用示例

假设规范声明 `GetUserBody = { code: number; msg: string; data: User }`。以下是**目标示例，名称与具体重载见 §15，非当前候选包可复制代码**。普通接入不配置 unwrap，也不手写返回泛型：

```ts
const body = await api.ruoyi.system.getUser(1);
body.code;                     // number：业务字段
body.msg;                      // string
body.data.name;                // User.name：完整嵌套提示

const result = await api.ruoyi.system.getUser(1, { withResponse: true });
result.status;                 // HTTP 状态，不是 body.code
result.headers.get('X-Request-Id'); // string | null
result.body.data.name;         // 服务端完整响应体
result.data.data.name;         // 未解包时顶层 data 也是 GetUserBody
```

未解包时默认结果为 GetUserBody，完整模式是 HttpResult<GetUserBody,GetUserBody>；body 与 data 可以引用同一个解码值，不要求复制。两者同名层级须在新手文档写清，不能因此擅自删掉已定 HttpResult 字段。

仅当宿主主动选择 `/data` 投影后，默认调用才变为 User；完整模式仍能取 body.code/body.data.name，顶层 result.data.name 是显式投影结果。原始类型和投影类型都自动生成并可导入，绝不以配置投影作为获得字段提示的前提。

下载接口同样直接使用生成 operation 的完整模式，取得 `Blob` 与 `Content-Disposition`；Q4 幂等接口可读取已约定的结果/到期头，不要求宿主重新手写路径和 method。`headers` 仅包含浏览器实际可读取的头；跨域暴露由服务端/代理配置负责，OpenAPI 写了某个 header 不等于浏览器必能读取。`Headers.get()` 仍是 `string | null`，不会因 schema 声明整数就自动转为 number。[MDN Response.headers](https://developer.mozilla.org/en-US/docs/Web/API/Response/headers)

#### 0.10.3 手写 `http` 与生成 API 使用同一规则

`http.request(url, options)` 及其快捷方法也按 `withResponse` 返回 `TData` 或 `HttpResult<TBody, TData>`，默认无解包时两者相同。声明的 source/runtime 投影只对明确适用的 operation 生效，不能嗅探任意 JSON 中存在 `data` 就自动剥壳。

手写请求没有 OpenAPI 元数据时，默认响应数据为 `unknown`；宿主可显式提供类型或 decoder，但手填泛型不构成运行时验证。生成 API 从规范自动取得类型，业务无需反复传泛型。两种入口的区别是类型与 method/path 等元数据来自哪里，不是响应处理的两套实现。

#### 0.10.4 保留原始契约并派生数据投影

规范化阶段必须同时保留：完整响应契约（`TBody`）、显式解包后的数据视图（`TData`），以及 operation + status + media type 到两者的对应关系。不能只覆盖 2xx schema 后删除 envelope，再声称可返回带类型的原始 body；也不能只保留一份不可供生成器使用的原始 JSON 快照。

模型仍由 Orval 支撑生成，AE 维护视图/类型关联、请求选项重载与包装；不得手改 Orval 输出或退化为宿主逐接口写 DTO。具体是隔离的模型生成视图还是额外类型声明映射，在阶段 B 验证后落地；无论实现方式，都必须输出原始响应/投影类型并使 mutator、bind、静态/source/lazy 入口完整传递。双视图细则见[spec 管线 §1](./request-api-ae-spec-pipeline.md)。[Orval custom client](https://orval.dev/docs/guides/custom-client/)

```mermaid
flowchart LR
    C[完整响应契约] --> B[原始模型 TBody]
    B --> N[默认：完整返回，TData 等于 TBody]
    C --> P[宿主可选 unwrap]
    P --> D[同源派生 TData 与投影计划]
    B --> H[完整结果保留 body 和 HTTP 元信息]
    N --> H
    D --> H
```

#### 0.10.5 返回结构与异常的硬要求

- 对规范有明确 schema 的响应，生成所有已声明响应结构的模型及可追踪引用；字段类型、required/可选性、nullable、嵌套数组、枚举、组合类型和 `$ref` 必须准确传递。原始 body、默认结果与完整模式两种视图都须有提示；JSDoc 补充字段说明，`$meta` 用于来源调试，二者不能代替结构类型。
- 多个成功状态/媒体类型不能随意挑一种并抹掉其他模型。默认数据返回对应成功数据联合；完整结果应保持状态与 body/data 的关联，例如 `HttpResult<A, AData, 200> | HttpResult<B, BData, 202>`，使按 status 收窄后访问准确字段。默认/范围状态不能虚构成一个精确状态码；同状态下多个媒体类型也不能假装仅一种结构。[OpenAPI Response Object](https://spec.openapis.org/oas/v3.0.4.html#response-object)
- 分页 envelope 中的 `rows`、`total`、游标等字段必须保留在对应原始模型；显式 `map` 投影返回的分页对象也须准确。只有宿主明确投影掉的字段才可从 `TData` 消失，不能从 `TBody` 消失。
- 规范明确无响应体时是 `void`/`undefined`，完整结果仍保留 status/headers；JSON 标量、text 和 `Blob` 使用正确类型，不能都标为对象。SSE/WS 仍遵守独立协议契约，不因为 Q6 变成普通 `Promise<JSON>`。
- 非 2xx 响应的已声明模型同样须生成，不能进入成功数据联合。`catch` 仍从 `unknown` 开始；须提供按 operation/status 关联错误体类型的生成辅助，只有匹配本次 operation/status 且可用的错误体才可收窄，缺失、被截断或无法解码时保持 `unknown`/解析错误。辅助名称已定为 operation.isError(error,status)，见 §15/生成声明，不要求宿主手工复制错误 DTO 或用断言伪造类型；静态类型关联不代表已做完整运行时 schema 校验。
- 规范缺字段/自由对象时只提供已有信息并明确 `unknown` 的范围；有定义但解析器/生成器不支持的结构，必须给出 source、operation、status、media type 和 JSON Pointer 的诊断并阻断受影响生成，不能静默退化成 `any`。缺规范不能承诺凭空补全。

2026-11-06 [多媒体局部实现与验证](../verification/rebuild-response-media-20261106.md)：同状态全部媒体组成默认/完整数据联合，按实际 Content-Type 解码；非默认原始模型仍导出，HEAD/204/205为void。未匹配或多分支缺头的成功响应在宿主策略前以API_PARSE_FAILED拒绝；错误保留核心分类，可用体及匹配媒体满足时才授予声明联合。单分支缺头与自由http沿已有解析方式。带媒体参数或大小写重复的声明键当前明确GENERATION_MEDIA_UNSUPPORTED；响应头charset已验证，XML仍是文本，不宣称XML对象解析或完整E11/安装验收。

#### 0.10.6 完整模式不改变安全与失败语义

默认模式和完整模式都经过同一 origin/认证、队列、Q3/Q4 重试规则及 HTTP 失败检查；仅在宿主显式注入策略时进行业务判定。非 2xx、已判定业务失败、认证失败和解析失败仍 reject，`withResponse` 不绕过已启用的策略。Q13/§0.13 已明确默认不判业务码、运行期可选策略与局部覆盖，不在构建期添加 business 字段。

原始 body 必须先解码并完成核心错误检查及可选策略分类，再按已验证的投影规则得到 data；无法按契约解包时返回可定位的配置/解析错误。不会读取原生 Response.body 两次。响应头只按平台可见范围提供，结果对象不默认整体写日志；错误、报告的脱敏和截断策略仍有效。

硬验收条目见 AC-16–AC-20；本地验证计划见[待决策清单 E11](./request-api-ae-open-decisions.md)。只有模型文件存在、类型别名看似正确或旧候选通过检查，都不足以标记 Q6 实现完成。

#### 0.10.7 默认完整响应与可选高级投影（U15-2/C34）

2026-11-03 用户确认：**AE 自动依据规范生成整个响应体的准确类型，默认完整返回；普通宿主无需配置解包。** HTTP status/headers/url 属于通信元信息，code/msg/data/rows/total 等都是服务端 body 的业务字段，全部默认保留。是否按业务码 reject 仍由 Q13 宿主可选策略决定，与类型生成和投影分开。

只有主动改变函数默认返回形状时才使用 unwrap；宿主也可以始终取完整 body，在自己的有类型业务函数中封装。未命中规则是合法原样返回，不是类型错误、不要求补配。复杂可选/nullable/联合投影无法安全表达时明确诊断，不牺牲默认类型、不静默 any，也不假装生成类型即完成运行时 schema 校验。

精确字段/glob/名称来源/Pointer 仅由[配置 §3.9](./request-api-ae-config-schema-v1.md)维护；生成期匹配、TData/计划同源、空值传播、失败码与报告仅由[管线 §1.3.1](./request-api-ae-spec-pipeline.md)维护。运行时只执行选中计划，不携完整规范/glob、不按 body 字段重新挑规则；body 解码/核心及可选业务检查/投影的先后顺序保持 §0.10.6。投影违约沿 ApiParseError/parse 阶段，机器码 API_RESPONSE_PROJECTION_INVALID，保留可用原始体，不增加第九种错误 kind。

[response 子 schema](./request-api-ae-response.schema.json)与[固定样本](./request-api-ae-response.examples.json)均为设计附件；没有新增公开方法、运行时函数配置或宿主业务 DTO。generate/preview 基线只读、用户自主采用、命名锁及 Q9 受管输出边界不变。AC-91–AC-100/E21 联合 E11 等待真实新生成链/类型/协议/templ 验收，无 CI。

### 0.11 默认多 origin 与显式实例工厂（Q7 已决策）

**默认一个运行时实例配置多个 origin；高级场景正式提供 `createGeneratedApi(instance)`，完整复用生成 API。**工厂不是可有可无的后续逃生口，不得要求多实例用户退回手写 URL/method。以下为新架构目标，**HTTP实例工厂已有源码及alpha.6实际调用证据，完整E12仍未验收**；精确导出类型已在 A6/§15 汇总。

#### 0.11.1 origin、实例与生成门面的区别

| 对象 | 决定什么 | 不因此发生什么 |
| --- | --- | --- |
| source/生成定义 | 路径、method、参数、DTO、投影、错误及元信息 | 不保存某个用户的 token，不按实例重新生成代码 |
| origin | 在一个实例内，将逻辑服务标签映射到地址及服务策略 | 多个服务地址不自动意味着多个实例 |
| runtime 实例 | 实例内路由表、认证协调、队列/取消和连接资源的生命周期 | 创建两个实例不自动获得两套浏览器 Cookie 或隔离宿主共享 store |
| 生成门面 | 如 `api.ruoyi.system.getUser` 这一组带类型函数，连接一个实例解析方式 | 门面不是新的 runtime，不拥有所绑定实例 |

默认方案适用于一个当前登录上下文访问订单/报表/文件等多个服务；差异认证、超时、并发先按 origin/请求策略表达。多实例用于同时存活的独立会话/工作区、同一规范同时连接不同环境，或确有独立销毁与资源调度需要的模块。仅切换当前租户不强制多实例；仍须遵守 Q3 的会话代次与旧请求失效规则。

#### 0.11.2 绑定方式与正式工厂

默认 `api` 仍是 Q5 的普通静态对象：在**每次业务调用开始时**解析当前默认 runtime，并把选中的实例固定到该次调用直至结束。import 模块时不要求默认实例存在；一次在途请求的重试、刷新和流连接不得中途改用后来创建的默认实例。

正式生成工厂从专用入口 `src/api/factory.ts` 导出，目标语义为 `createGeneratedApi(instance): GeneratedApi`。工厂同步校验传入的是受支持、已 ready、未销毁的实例，再返回绑定门面；不初始化或替换默认实例、不创建新的 NdsAPI、不发请求或创建连接。工厂创建时不强制实例配置全部 source 的 origin；实际调用缺失 origin 时，在发请求/读取凭据前失败，不补用默认实例的地址或认证。

以下为**已实现HTTP工厂的目标用法，具体命名取决于宿主生成结果**；instanceA/B 指已按实例创建契约完成就绪的运行时，createNdsAPI 已定为异步返回 ready 实例，见 §15：

```ts
import { createGeneratedApi } from 'src/api/factory';

const apiA = createGeneratedApi(instanceA);
const apiB = createGeneratedApi(instanceB);

const userA = await apiA.ruoyi.system.getUser(1);
const responseB = await apiB.ruoyi.system.getUser(1, { withResponse: true });
// 同一份生成代码、相同参数/返回提示，各用自己的 origin/认证/资源。
```

每个实例仍可包含多个 origin；实例 A/B 可以将同一个逻辑 origin `ruoyi` 分别映射到 `/test-api` 和 `/staging-api`。生成的 source→origin 常量不变，由所绑定实例解析真实地址。`$sources` 仍是生成配置登记清单，不代表该实例已配置所有 origin；`$meta` 保持来源信息，不混入 token 或环境私密信息。

不提供会修改全局当前实例的 `api.with(...)`/`setCurrentInstance(...)` 绑定机制，也不引入 Proxy。原先认为 `.with(instance)` 必须每次调用都写的理由不成立；此次选择独立工厂是为了明确依赖和所有权，并只保留一个正式绑定入口。`createHttp(instance)` 继续用于无元数据/自由请求，不作为生成 API 的多实例替代要求。

#### 0.11.3 从生成函数到 transport 必须使用同一个实例

- 所有 source/分组/operation、Q6 的 TBody/TData/withResponse 重载、错误上下文及 `.stream` 等已实现协议入口，都须复用该门面绑定的实例；不能只在最外层包一个 factory，内层 Orval mutator 仍无条件读取全局单例。
- 生成适配以显式 executor/内部请求上下文把选定实例传到 mutator、认证、队列和 transport。内部实例引用不能混入原生 RequestInit 传给 Ky/fetch，也不作为业务参数要求宿主逐 operation 传递。调用方的 auth/header 覆盖只能影响允许的请求策略，不能把门面换绑到另一个 runtime。
- 禁止“调用前临时切换全局实例、finally 再恢复”，也禁止在实例缺配置/未 ready/已销毁时自动回退默认实例。默认实例健康与否不改变显式门面的目标。
- 同一实例创建多个门面可共享该实例的资源；门面对象引用是否相同不作保证。不同实例可共享只读生成代码、DTO、类型映射和模块下载；不得共享可变的实例路由、请求控制器或已绑定实例的函数缓存。

```mermaid
flowchart LR
    D[同一份生成 API 定义] --> S[静态默认 api]
    S --> R[调用开始时解析并固定默认 runtime]
    D --> F[createGeneratedApi instance]
    F --> A[apiA]
    F --> B[apiB]
    A --> RA[runtime A 的 origin / 认证 / 资源]
    B --> RB[runtime B 的 origin / 认证 / 资源]
```

#### 0.11.4 资源归属与外部共享边界

| 资源 | 隔离规则 |
| --- | --- |
| origin 表、默认认证/策略 | 归 runtime；缺失配置不从默认实例或其他实例补齐 |
| 在途/排队请求、取消与重试任务 | 归 runtime；单请求 AbortSignal 只取消所属调用，实例级取消只作用本实例 |
| Q3 刷新任务与失败版本状态 | 按 runtime + 认证上下文 + 会话代次隔离；不同 runtime 不自动共用刷新锁 |
| SSE/WS pool、心跳、重连、监听器 | 至少按 runtime 身份 + origin + connection key 区分；相同连接名不构成跨实例复用理由 |
| Q4 操作上下文、本地去重/结果状态 | 遵守主体/目标/operation 约束并带实例归属；若允许恢复到另一实例，须由宿主显式验证原操作及目标，不能隐式迁移 |

多个实例若仍读取同一个 token store，凭据并未隔离；若共用会轮换的 refresh token，宿主/auth 模块必须提供显式共享协调服务。销毁某个实例只解除它对共享服务的等待/订阅，不能中止另一个实例仍使用的共享任务。浏览器 Cookie 的作用域与 credentials 策略不因创建 SDK 实例而改变。[MDN Cookie](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Cookies#defining_where_cookies_are_sent)、[Request.credentials](https://developer.mozilla.org/en-US/docs/Web/API/Request/credentials)

origin 并发上限属于“实例内的 origin 队列”，不是同一浏览器所有实例对后端的总上限；拆实例会独立计数。若业务需要跨实例总限流，由宿主明确提供协调，不得通过每个服务各建实例绕过既定后端容量规则。多个实例不是服务端租户权限边界，后端仍须验证身份与授权。

#### 0.11.5 销毁、重建和禁止回退

runtime 的创建者负责生命周期。工厂和生成门面不接管/自动销毁传入实例，不新增含糊的门面 destroy；`instance.destroy()` 才释放实例拥有的资源。多个页面共用一个实例时，单页卸载不能擅自销毁其他页面仍在使用的实例。

销毁开始时同步标记该实例不可再接收调用，并失效其任务代次；C38 区分活动资源已结束与不合作回调仍未结束，后者继续有界 draining 记账至实际 Promise 结束，不以提前清零冒充物理取消；随后取消该实例尚未结束的排队/在途请求、私有刷新/重试、连接、定时器和监听器。重复销毁应安全且不重复释放其他资源；不必等平台 close 事件到达才拒绝新请求。取消不保证后端业务回滚，已发出的写操作仍按 Q4 处理结果未知。

尚未 settle 的所属 HTTP 调用因销毁以 `ApiAbortError` 结束，迟到结果不能复活实例或发布已失效的刷新结果；以后通过旧门面调用则以 `ApiConfigError`/`API_INSTANCE_DESTROYED` 在 I/O 前失败。销毁 A 不影响 B，也不擅自清空共享 token store、登出或跳转页面。

| 情况 | 必须行为 |
| --- | --- |
| 工厂参数无效/类型版本不兼容 | 同步抛 ApiConfigError，标记 `API_INSTANCE_INVALID`；不创建默认实例兜底 |
| 传入实例未 ready | 同步抛 ApiConfigError，标记 `API_INSTANCE_NOT_READY`；由实例所有者完成初始化 |
| 工厂或 operation 使用已销毁实例 | 工厂同步抛、HTTP operation reject ApiConfigError，标记 `API_INSTANCE_DESTROYED`；不发请求 |
| 绑定实例缺目标 origin | operation reject ApiConfigError，标记 `API_ORIGIN_NOT_CONFIGURED`；默认实例即使有此 origin 也不得使用 |
| 默认实例销毁后重建 | 新的默认调用可解析新实例；旧在途调用不迁移，显式绑定旧实例的门面永久失效 |
| 高级实例重建 | 创建新 runtime 并重新 `createGeneratedApi(newInstance)`；不得凭相同实例名/origin 让旧门面自动复活 |

错误上下文携带非敏感实例关联标识及 source/origin/阶段，精确类型见 A6/§15/errors 声明；不能输出凭据。`destroyNdsRequest()` 只管理默认实例，不作为清空所有高级实例的全局开关。

#### 0.11.6 Q5/Q6 与平台边界

`src/api/factory.ts` 不能依赖默认 `api` 或为了绑定实例调用默认初始化；可以静态组合 source 构建函数。source 独立入口也须保留 source 级实例构建能力，避免只绑定一个 source 却导入总门面；source 级导出已定为 createSourceApi，见 §15，不能让宿主逐 operation 接线。

factory、总入口及 AE 共用适配属于工具管理的输出，随基线/配置生成并纳入 Git；它们与 source 产物一起受[spec 管线 §2.2a](./request-api-ae-spec-pipeline.md)的项目写锁和可恢复事务保护，不额外维护手写注册表。

若 E10 决定实现 lazy，目标衔接语义是 `loadSource(sourceId, { instance })` 显式取得绑定 source；无 instance 时仍返回默认 source 门面。模块下载缓存可共享，**绑定后的门面缓存必须区分实例及其生命周期**；等待模块完成后须重新检查显式实例状态，A 的绑定结果不得复用给 B。lazy 不绕过 ready/销毁检查，Q6 重载及准确类型须完整保留。

工厂提供显式绑定与资源隔离基础；平台目标按 Q8/§0.12 限定为现代浏览器、SSR 宿主仅客户端接入及同页多应用协作。服务端 SSR 请求、特定微前端框架完整适配及跨浏览器上下文透明共享不在首期范围。核心实例验收见 AC-21–AC-25/E12，平台验收见 AC-26–AC-30/E13；两组均未完成，不能用工厂存在代替平台验收。

### 0.12 SSR、浏览器与同页多应用（Q8 已决策：方案 B）

本节是平台支持边界的唯一细则来源。SSR（服务端渲染）指服务端先执行页面逻辑并输出 HTML，再由浏览器接管；同页多应用指分别构建/加载的子应用在一个浏览器页面共存，并有独立挂载、卸载过程。**首期以浏览器运行时为主：支持 SSR 宿主的客户端接入和显式实例工厂的多应用协作，暂不提供服务端 SSR 请求或特定微前端框架的完整适配。**这是已确认的目标范围；同alpha.8的[真实SSR客户端双模式与独立bundle本机样例](../verification/dev17-alpha8-platform-20261116.md)已通过；[共享刷新/流消费者卸载和2.0.0拒绝本机样例](../verification/dev17-alpha8-ownership-20261116.md)已补；其他版本/realm、完整E13与目标平台矩阵仍未完成。

#### 0.12.1 支持范围与成本边界

| 场景 | 首期目标 | 宿主与 AE 的分工 |
| --- | --- | --- |
| 浏览器 SPA（单页应用） | 正式范围；默认单实例多 origin，高级显式工厂 | AE 生成/执行接口，宿主提供环境地址、凭据及实例生命周期 |
| SSR 宿主，仅浏览器调用 AE | 正式范围；服务端不创建请求实例、不调用业务 API | AE 提供无初始化副作用的公共/生成入口与客户端接入示例；宿主配置客户端 boot，服务器渲染期间不调用 AE |
| 服务端 SSR 业务请求/预取 | 首期范围外 | 后续另定请求级实例、凭据转发、服务端地址、取消及数据交接契约；不能共享进程级默认实例处理不同用户 |
| 同页多应用 | 正式范围；显式 API 注入或专属 runtime + createGeneratedApi | AE 保障实例绑定与资源隔离，应用装配方确定所有权并对接挂载/卸载 |
| qiankun、single-spa、Module Federation 等具体框架完整适配 | 首期范围外 | 不因通用多应用样例通过，就声称已覆盖各框架沙箱、共享依赖、路由与部署行为 |
| iframe/跨窗口透明共享；移动端、WebView、Electron 等独立宿主 | 首期不作正式支持承诺 | 不按浏览器内核名称自动纳入；有真实需求时按具体版本与宿主另行验收 |

同页协作增加的是装配与本地验证成本，复用 Q7 隔离机制；完整 SSR 则还需解决服务端执行上下文、凭据及页面数据交接，成本与范围均另行评估。Node 22.22.2 的 CLI/构建工具支持与 Node 中的安全导入检查，不构成服务端请求运行时支持。

#### 0.12.2 浏览器兼容目标与能力诊断

首期固定**桌面 Chrome 119+、Edge 119+、Firefox 124+、Safari 17.4+ 为兼容目标**。最低目标版本与验收时的稳定版都须实测；“目标已定”不等于每个版本已经通过。产物语法、AE 运行时代码和锁定版本的 Ky 等实际依赖都须满足该目标；升高最低版本必须更新本契约、修订记录与宿主升级说明，不能由依赖升级静默抬高。

| 已核对的辅助 API | Chrome / Edge | Firefox | Safari |
| --- | --- | --- | --- |
| AbortSignal.any | 116 | 124 | 17.4 |
| Promise.withResolvers | 119 | 121 | 17.4 |

版本依据为 MDN 维护的[AbortSignal 兼容数据](https://github.com/mdn/browser-compat-data/blob/main/api/AbortSignal.json)和[Promise 兼容数据](https://github.com/mdn/browser-compat-data/blob/main/javascript/builtins/Promise.json)，2026-10-25 核对。该表不是完整依赖清单。撤销旧 Q8 将 Chrome 116 作为两者共用原生基线的建议；旧源码的依赖用法也不约束新架构。AE 可用普通 Promise 等内部实现减少不必要依赖，不要求常规宿主自行拼装 polyfill，也不修改全局内建对象。

- **基础 HTTP**：在运行时初始化时检查实际所需的 fetch、Request/Response、Headers、URL、AbortController/Signal 等能力；实际实现若依赖额外 API，纳入同一审计/验证，不只检查 fetch 是否存在。
- **SSE/WS**：在创建对应能力时分别检查流读取/解码或 WebSocket 能力；HTTP-only 宿主不因缺少未使用的长连接能力而初始化失败。缺失时以可定位的 ApiConfigError 说明平台、协议和缺失能力，在读取凭据/发请求/开启重连前失败；字段与细分码已在 A6/§15/errors 声明汇总，不回退轮询或另一个实例。
- **已实现的检查点（alpha.9）**：基础HTTP明确检查fetch、Request、Response、Headers、URL、URLSearchParams、AbortController、AbortSignal、TextEncoder、structuredClone、Blob、FormData、crypto.randomUUID；SSE另检查ReadableStream/getReader、TextDecoder/decode，WS另检查WebSocket。初始化和HTTP预检、对应协议创建在凭据/发网前统一调用内部节点；缺失为API_CAPABILITY_MISSING、config，内存message列出具体API、context定位阶段，toJSON继续脱敏。EventSource/AbortSignal.any/Promise.withResolvers不是当前必需能力。见[同包23场景](../verification/dev17-capabilities-20261116.md)；故障注入不替代最低版本/稳定版实测，alpha.8仍保留已测缺口。
- **语法与运行时分开验收**：宿主构建须采用兼容的输出语法；能力检测无法挽救脚本解析前的语法错误。构建检查不能代替运行时验证，修改 build target 也不会自动补齐所有 Web API。[Vite 浏览器兼容说明](https://vite.dev/guide/build.html#browser-compatibility)
- **Ky 责任边界**：Ky 官方的浏览器承诺为最新 Chrome/Firefox/Safari；上述历史最低版本由 AE 对锁定依赖和实际调用链承担验证责任，未经验证不发布已支持声明。[Ky v2.0.0 支持范围](https://github.com/sindresorhus/ky/tree/v2.0.0#browser-support)

#### 0.12.3 SSR 宿主只在客户端接入

default 模式由 AE 自动登记客户端专用 boot，见 §15.7；以下仅为 manual/宿主自管初始化的例子，不能在自动装配之外再注册一份默认初始化。实际创建业务实例的 boot 必须 client-only，安装/生成也不在服务端偷偷初始化：

```ts
// 宿主 quasar.config.ts；request-api 是宿主实际使用的初始化 boot。
boot: [{ path: 'request-api', server: false }]
```

Quasar 官方支持这类[客户端专用 boot](https://quasar.dev/quasar-cli-vite/developing-ssr/writing-universal-code/#boot-files)。但它不会阻止其他共享代码在服务端调用 AE，宿主还须将生成 API 的业务调用放在客户端生命周期/交互中，不在服务器渲染、setup 的服务端执行路径或服务端预取中调用。

1. 公共核心和生成的 api/factory/source/DTO 入口须可在项目固定 Node 22.22.2 下安全导入；import 阶段不要求 window/document/localStorage，不创建 runtime、读取凭据、发请求或建立连接。所有传递依赖也满足这一约束；安全导入不意味着允许在 Node 里执行业务请求。
2. 服务端尝试执行首期未支持的请求/长连接能力时，在读取凭据和 I/O 前给出可定位的平台配置诊断，不以 ReferenceError 作为接入提示，不补用默认实例。精确诊断导出见 A6/§15/errors 声明。
3. 浏览器接管页面后，才创建/复用该浏览器拥有的实例。实例、已绑定函数、凭据及控制器不写入 SSR 状态/HTML；当前客户端路径不提供服务端数据预取或自动水合缓存。
4. SSE/WS 首期只由浏览器中的所有者显式创建与释放，不随服务器渲染建立后台长连接。若未来增加完整 SSR，服务端须按入站请求创建显式实例，不能改用进程共享默认实例；该后续范围本次不实现。

Vue 与 Quasar 说明了服务端模块状态复用、浏览器全局不可直接访问及服务端清理钩子差异；这些也是不能仅凭 Q7 工厂宣布完整 SSR 支持的原因。[Vue SSR](https://vuejs.org/guide/scaling-up/ssr.html#cross-request-state-pollution)、[Quasar 通用代码](https://quasar.dev/quasar-cli-vite/developing-ssr/writing-universal-code/)

当前候选已验证边界（alpha.10）：[四处独立安装、SSR dev/production与三应用](../verification/dev17-alpha10-platform-20261118.md)在macOS/Node22.22.2/Chrome157.0.8103.79完成。SDK七入口/生成四入口服务端安全导入、平台拒绝零凭据/SDK网络I/O；客户端12HTTP/2WS，三个各自安装/生成/构建的应用9HTTP，借用请求取消/订阅隔离、四个实例ID（共享主实例、私有A/B、重挂载A）及旧门面销毁/重挂载成立，默认实例未初始化且不回退。所有安装逐一核对同归档69客户端模块。首次SSR安装冻结，SSR模式及部署补依赖非冻结，三应用各自冻结安装。共享认证继续可用不等于共享刷新single-flight；本轮SSE是不同连接的订阅隔离，不等于共享物理流消费者释放。[同alpha.10所有权本机样例](../verification/dev17-alpha10-ownership-20261119.md)已补：三个新安装应用、四strict/生产构建，三种刷新卸载各1次宿主回调、共享同一SSE/WS各1条物理连接、六次无效绑定零新增请求；总11HTTP/1WS。A/B释放只结束自身消费者，所有者仍消费；主实例销毁则迟到回调不发布、不重放。受控回调不代表真实刷新HTTP接口通过，保留所有者消费者不代表已验全部消费者释放/重连压力。完整资源/平台仍未验；服务端SSR业务请求在首期范围外。原[alpha.9平台](../verification/dev17-alpha9-platform-20261116.md)及[共享刷新/流](../verification/dev17-alpha9-ownership-20261116.md)证据保留，不能直接升级新候选范围。

#### 0.12.4 同页多应用：装配、所有权与卸载

同页协作只在应用装配处接线，业务仍调用生成函数并保留 Q6 类型/完整响应；不得要求宿主逐 operation 配置或重写 URL/method。子应用使用显式传入的 API，或用显式实例创建门面；不通过默认 api 选择“当前子应用”，不临时切换全局实例。

| 方式 | 谁拥有实例 | 卸载规则 |
| --- | --- | --- |
| 主应用注入已绑定的生成 API（推荐借用方式） | 主应用；可让多个子应用共用一个 runtime | 子应用仅取消自身调用、释放自身订阅/句柄；不得 destroy 借用实例、清空共享认证或直接关闭他人仍在使用的共享连接 |
| 专属 runtime + createGeneratedApi | 明确指定的创建者；可为子应用自身，或主应用为其单独创建 | 所有者在约定的卸载/替换时 destroy 专属实例；重新挂载创建新实例并重新绑定，旧门面永久失效 |

借用方式须使用请求级 signal/取消入口和自身流订阅释放能力管理子应用工作，清理接口见 A6/§15/streams 声明；若某业务无法在共享实例下区分所属工作，应使用专属实例，不能用销毁共享实例代替。专属实例的 pending 调用、迟到结果、幂等销毁和无默认回退遵守 §0.11，不保证后端写操作回滚。HMR（开发时热更新）同样按所有权清理；AE 不接管框架的卸载钩子。

```mermaid
flowchart LR
    H[主应用：确定所有权] --> R[共享 runtime]
    R --> F[已绑定的生成 API]
    F --> A[子应用 A 借用]
    F --> B[子应用 B 借用]
    H --> RC[为 C 创建的专属 runtime]
    RC --> FC[createGeneratedApi]
    FC --> C[子应用 C]
```

- 实例/连接池不挂到 window 的通用全局名称；同名 origin/连接 key 仍按 Q7 归各 runtime，不能按名称跨应用复用可变状态。
- 多应用共用凭据时，由宿主/auth 服务明确提供共享 resolver 及必要的跨实例刷新协调。Cookie 与共享 store 不因创建实例而隔离；卸载任一子应用不擅自取消其他应用仍依赖的共享刷新或登出整个宿主。
- 首期跨应用传递 runtime 并在接收方调用工厂时，使用同一个受测 SDK 模块；不承诺任意 SDK 副本/版本能互相识别实例。独立 bundle 可直接接收主应用已绑定 API，避免跨副本实例校验；各用私有 SDK 的应用只把各自 runtime 交给各自兼容工厂。不兼容实例按 API_INSTANCE_INVALID 失败，禁止断言绕过后回退默认实例。
- 正式样例覆盖两个独立构建的应用及挂载/卸载；这证明 SDK 协作契约，不构成 qiankun/single-spa/Module Federation 全框架适配承诺。框架装配与自身 DOM/订阅清理由宿主完成，符合其生命周期规则。[single-spa 生命周期](https://single-spa.js.org/docs/building-applications/#unmount)

#### 0.12.5 首期放行与本地证据

硬要求见 AC-26–AC-30；[本地 E13](./request-api-ae-open-decisions.md)复用 E11 类型、E12 隔离用例并补平台证据：记录 AE/生成器/依赖锁、宿主构建模式、OS 与实际浏览器版本、步骤/观察结果及失败项。最低版本测试不能用 User-Agent 伪装替代；自动化 WebKit 结果不冒充 Safari 实机/目标版本结果。某目标缺验证环境时写“未验证”，不把文档或旧候选结果标为通过，也不无记录地缩小/抬高已定目标。所有这些是开发者本地验收，不增加 CI 门禁；首期 lazy 若未实现不作为 Q8 前提，实现后仍须保持实例与平台边界。

### 0.13 原始响应与宿主可选响应策略（Q13 已决策）

本节是业务响应扩展的唯一语义来源，**属于待实现目标**。AE 默认返回按声明解码的完整响应体，不推断 `code`、`success`、`message` 或 `data` 的业务含义。宿主可统一注入响应策略，选择局部替换/关闭；分类和数据解包相互独立。准确类型及完整响应仍遵守 §0.10，认证恢复仍遵守 §0.8。

#### 0.13.1 分工与默认行为

| 层级 | 承担什么 | 默认值/边界 |
| --- | --- | --- |
| AE 请求核心 | 路由、认证注入、队列、HTTP/网络/超时/取消错误、按声明解码、错误上下文 | 不要求宿主先声明业务协议；保留 Ky 底层与统一 ApiError 出口 |
| 宿主响应策略 | 读取原始 body/HTTP 元信息，明确判定通过、业务失败、认证失败或协议不符 | 默认关闭；只分类，不改写 body/返回类型，不直接刷新、重试、发请求或操作 UI |
| 可选声明式 helper | 将宿主提供的业务码位置/成功值/认证映射转成同一种策略 | 显式调用才启用，没有内置的“200 一定成功”或“401 一定过期” |
| 显式 unwrap / 宿主业务封装 | 前者按生成规则投影并同步 TData；后者实现更复杂的有类型业务转换/组合 | unwrap 默认空；不因为开启/关闭策略而改变投影或生成模型 |

例如 HTTP 200 返回 `{ code: 500, message: '库存不足', data: null }`：未启用策略时正常返回完整对象；启用宿主判定后才可能 reject 为 ApiBusinessError。HTTP 非 2xx 则仍是核心错误，响应体里写成功不能把它改成成功。`withResponse` 只选择成功结果形态，不是绕过策略的开关；原始 body 是解码值，不新增 `http.raw()` 或原生 Response 字节流接口。

#### 0.13.2 最小策略形状与注入位置

以下字段及最小类型形状为目标契约；A6/§15 与声明附件已汇总正式导出位置/清单，不能据此声称当前候选包已提供它们。策略采用同步分类，跨异步流程的业务编排留给宿主封装。

```ts
type ResponseDecision =
  | { kind: 'pass' }
  | { kind: 'business'; code?: string | number; message?: string }
  | { kind: 'auth'; reason: 'expired' | 'rejected' | 'forbidden';
      code?: string | number; message?: string }
  | { kind: 'invalid'; message?: string };

interface ResponsePolicyContext {
  readonly body: unknown;
  readonly status: number;
  readonly headers: Headers;
  readonly url: string;
  readonly decodedAs: 'json' | 'text' | 'blob' | 'void' | 'unavailable';
  readonly originTag: string;
  readonly sourceId?: string;
  readonly operation?: Readonly<{ method: string; path: string }>;
}

type ResponsePolicy = (context: ResponsePolicyContext) => ResponseDecision;

interface ResponsePolicies {
  readonly default?: ResponsePolicy | false;
  readonly sources?: Readonly<Record<string, {
    readonly default?: ResponsePolicy | false;
    readonly operations?: Readonly<Record<string, ResponsePolicy | false>>;
  }>>;
}
```

- `initNdsRequest` / 显式 NdsAPI 实例配置增加可选 `responsePolicies`；单次生成 API/http 选项增加 `responsePolicy?: ResponsePolicy | false`。两个选项由 AE 消费，不透传 Ky/fetch。
- 不向 `nds-api.config.json` 添加 `business`、策略函数、模块路径或运行时代码加载字段；`sources[].response` 继续只声明生成期 unwrap。不得扩展 Q2 的 operationPolicy v1 白名单来容纳业务策略，也不为此新增 origin 业务规则层。
- 策略的 body 从 unknown 开始，宿主需检查结构或使用 decoder；不能因共用一个策略就把所有 operation 断言成某一种 envelope。context 和其 body/headers 是只读借用，合规策略不得就地修改；只读类型不是任意宿主 JavaScript 的运行时沙箱，不承诺拦截恶意修改。
- operation 身份沿用 `METHOD /path`，由生成的执行上下文传入，不按实际 URL 反向匹配；不改三层 API 命名或公共 `$meta` 既定字段。手写 http 没有生成元数据时仅用实例默认/单次策略，不凭 URL 猜 source；如需特殊规则，显式传入同一个策略函数即可。

#### 0.13.3 统一配置、局部覆盖与实例隔离

优先级固定为：**单次 responsePolicy → source 的 operations["METHOD /path"] → source.default → 实例 default → 关闭**。只选择第一个明确值，整条策略替换，不深合并、不串行叠加。省略/undefined 表示继承；false 表示在该层明确关闭，不能继续回退。关闭只影响业务分类，不关闭 HTTP/认证核心、不取消 unwrap、不改变 withResponse 返回类型。

初始化时校验容器/函数形状及 operation 键语法；绑定生成门面时按已生成元数据校验所绑定 source 的 operation 键，未知键在 I/O 前报 ApiConfigError。拥有完整 source 清单的总入口/工厂还须拒绝未知 source；独立 source 入口只校验自己可见的范围，不为验证其他 source 强制导入总入口或 lazy 模块。

实例初始化时复制并固定策略映射，调用开始时固定所选策略；不得靠修改共享配置对象影响在途请求。Q7 工厂只借用该实例的配置，不改默认实例、不复制 DTO；A/B 可使用不同策略，销毁 A 不影响 B。无策略时所有生成入口/http 仍可用，无逐 operation 配置义务。宿主只需在 boot 中注入一次，业务调用仍使用已生成函数。

#### 0.13.4 执行顺序与错误优先级

```mermaid
flowchart TD
    A[AE 核心执行请求] --> B{收到 HTTP 响应}
    B -->|否| C[网络 / 超时 / 取消等核心错误]
    B -->|是| D[按声明解码一次并保留 body 与 HTTP 元信息]
    D --> E{HTTP 状态}
    E -->|其他非 2xx / 403| F[保留 HTTP / forbidden 核心错误]
    E -->|401| G[可选策略仅显式细化认证原因]
    G --> H[ApiAuthError / 满足 Q3 才有受控恢复]
    E -->|2xx| I{有宿主策略}
    I -->|否 / pass| J[按显式 unwrap 投影或保留 body]
    I -->|有| K[同步分类原始 body]
    K -->|pass| J
    K -->|business / auth / invalid| L[对应错误 / 受限认证恢复]
    J --> M[TData 或完整 HttpResult]
```

| 输入/结果 | AE 行为 |
| --- | --- |
| 2xx + 无策略 / pass | 保留 body 后执行显式投影；无投影即返回原始体；同一响应只解码一次 |
| 2xx + business | ApiBusinessError，保留宿主明确给出的 code/message 和响应上下文；默认不重试 |
| 2xx + auth | ApiAuthError；只有明确 expired 且启用 Q3、上下文及重放条件满足才协调恢复；rejected/forbidden 不自动刷新 |
| 2xx + invalid | ApiParseError，表示宿主明确声明的业务协议不符；无策略时不因缺 code 报这个错 |
| HTTP 401 | 默认 ApiAuthError(rejected)；可选策略只能用 auth.expired/rejected 细化，auth.forbidden 可收紧为不可恢复；pass、business、invalid 均不能使其成功或触发刷新 |
| HTTP 403 / 其他非 2xx | 403 固定 forbidden；其他保留 ApiHttpError；不调用业务策略改判，body 的成功码无效 |
| 2xx 解码失败 | ApiParseError；不调用依赖已解码 body 的策略 |
| 非 2xx 解码失败 | 保留原 HTTP/认证错误，附解码诊断及 unavailable body，不能被次要解析失败覆盖；401 仍可向策略提供 unavailable 上下文，但不得凭不存在的业务码推断过期 |
| 策略抛出/返回 undefined、Promise 或非法 decision | 2xx 为 ApiConfigError（phase: response-policy），保留响应及 cause，不伪装服务端业务失败；401 保留核心认证错误并附策略诊断，不刷新；精确机器码见 §15/errors 声明 |

核心取消/销毁优先，策略不拦截和吞掉这类失败；调用策略前后都检查取消/实例代次，迟到结果不变成功。每个已收到的响应至多执行一次所选策略，不因 withResponse 或多门面重复；Q3 重放若收到第二个响应，按新响应重新分类，但每调用最多一次认证重放。认证原因只在一个受状态约束的分类入口归一，不同时运行另一套会重复刷新的 adapter。onError 是观察/通知入口，不能靠其返回值改变结果；UI 提示、登录跳转仍由宿主处理。

SSE/WS 的每条推送不自动经过此策略；ticket endpoint 保持 §0.7 标准认证错误契约，不被实例通用业务策略覆盖。宿主自己的普通 HTTP ticket 获取调用若接入策略，也不得改变协议/泄露 ticket。Blob/text/void 不默认套 JSON envelope；策略不偷偷切换 decoder 或读取原生 body 第二次，误标媒体需服务端修正或另行明确适配。

响应体读取/解码存在异步等待。该等待结束后，在创建响应/错误副本及进入宿主策略之前，执行链必须重新核对取消、总期限和认证快照；不能仅检查收到响应头和最终返回两个时点。2026-11-15的alpha.7实测发现旧体仍可先进入策略，当前源码已修复并通过45项恢复/639项完整回归，随后alpha.8已完成本轮同包安装/Chrome/templ复验，完整范围见上方新记录。策略只分类、不承担UI/缓存/刷新副作用的既定边界保持。

#### 0.13.5 可选声明式 helper 与类型边界

目标 helper `createBusinessResponsePolicy({ code, success, message?, auth? })` 生成普通 ResponsePolicy，与宿主手写策略二选一进入同一节点，不额外建处理链。最小选项形状如下，当前尚未实现：

```ts
interface BusinessResponsePolicyOptions {
  readonly code: string;
  readonly success: readonly (string | number)[];
  readonly message?: string;
  readonly auth?: Readonly<Partial<Record<
    'expired' | 'rejected' | 'forbidden', readonly (string | number)[]
  >>>;
}

declare function createBusinessResponsePolicy(
  options: BusinessResponsePolicyOptions
): ResponsePolicy;
```

code/message 是 JSON Pointer；success 是非空的 string 或有限 number 值数组，严格区分 200 与 "200"。auth 可显式列 expired/rejected/forbidden 的码数组，分类必须互斥且与 success 不重叠；非法指针/值/重叠在 helper 创建时以配置错误拒绝，不等到发请求。

helper 仅对已解码 JSON 的 2xx 判定；其他成功媒体/无体默认 pass。启用后 code 缺失或不是 number/string 返回 invalid，非成功且非认证码返回 business；message 缺失/非字符串用通用消息。401 只使用显式 auth 映射细化，缺失/未知码保留 rejected；不能仅按数值 401 猜过期。任意自定义策略也可采用其他协议，由宿主自己明确 pass/invalid 的规则。

策略只决定 resolve/reject，不把 OpenAPI 的 code:number 自动缩成 200，也不抹掉 schema 中的 null/可选字段。开关/覆盖策略均不改变生成函数的 TBody/TData、成功状态关联和 withResponse 重载。只有生成期显式 unwrap 才改变 TData，原始模型始终保留；运行期回调返回 data 或任意新结构属于非法 decision，不能悄悄破坏类型。复杂转换在宿主有明确输入/输出类型的业务函数中实现，无规范的 http 仍从 unknown 开始。

#### 0.13.6 原始错误响应与验收归属

有 HTTP 响应的错误提供只读 `error.response`：至少含 `{ body: unknown, bodyState: 'decoded' | 'unavailable' | 'truncated', status, headers, url }`，body 是投影前的值；无 HTTP 响应时 response 缺省。核心错误、策略业务/认证/协议错误及策略异常都保留同一响应上下文，不为了抛错把原始 body 换成 message。若受显式尺寸限制/截断或无法解码，标明 bodyState，不能声称有完整原始体。错误体的受控类型关联复用 §0.10.5；code 或策略通过不等于完整运行时 schema 校验。

ApiError.is 必须作为类型守卫，使 catch 中的 unknown 可收窄到指定 kind 的 AE 错误及其 response；它不把 response.body 直接断言成某个业务 DTO。body 的生成关联/decoder 收窄继续遵守 Q6，截断/不可解码时不伪装为完整模型。A6/§15 已汇总这些公共签名，E15 联合 E11 验证调用处字段提示及非法访问的编译失败。

原始 body/headers/url 供宿主内存中处理，不默认进入日志、toJSON、报告或 manifest；日志摘要与可消费原始响应分开，不能把“日志截断到 2 KB”当作静默删除宿主响应字段的理由。消息、cause 和上下文仍按[提案 §7.4](./request-api-ae-target-architecture-proposal.md)错误脱敏要求输出。Q13 硬验收见 AC-37–AC-44；本地 E15 联合 E8/E11/E12 验证，文档完成不代表实现/联调通过，不引入 CI。

### 0.14 生成请求的编码与发送前错误（当前受控实现）

宿主只传业务值；参数位置、style/explode 和请求体 encoding 来自规范。Orval提供实际输入模型，AE编译运输规则，原始规范与其他媒体模型保留；不要求宿主构造FormData或重写query/path。单一确定的请求编码与响应的多媒体联合分开，不新增RequestOptions.codec等公共字段。

现行矩阵及失败边界唯一见[spec管线§1.3.3](./request-api-ae-spec-pipeline.md)，实际调用与版本证据见[请求编码验证](../verification/rebuild-request-input-20261106.md)。JSON/text/Blob、urlencoded字段与multipart、path/query/header已有局部实测；这不是所有OpenAPI结构或完整E11/安装验收通过。

- 请求生成签名使用选中媒体的准确模型；多请求媒体按确定优先级选择，不能把另一编码的DTO纳入输入后仍统一JSON化。字段默认值不自动注入；0/false、合法nullable与可选undefined按实际编码语义处理。
- 生成query通过私有绑定传入，公共HttpRequestOptions.query保持原类型，不往path塞?/#；认证query追加保留数据转义/结构分隔符，重复认证值有任何冲突均发网前失败。
- 输入不可序列化、参数/字段缺失或类型形状、展开键冲突、multipart Content-Type被覆盖时，ApiConfigError带source/operation/method/模板路径及routing阶段；初始化等原有阶段保留，默认序列化不包含输入值或cause。
- Cookie参数、自定义multipart分部头等超出浏览器能力的声明在生成期明确诊断。浏览器Cookie走已定credentials/auth契约，普通请求头不能伪装成分部头。
- 自由http的使用方法不变；没有规范时不用先补定义。新生成IR不变成宿主必须维护的配置，也不改变运行origin/baseURL、认证/取消/重试和失败响应边界。

## 1. 目标与硬约束

一句话目标：**宿主在调用点就能读出"哪个数据源 · 哪个分组 · 哪个接口"，不需要跳去查文档。**

三条硬约束，缺一条方案就不成立：

| 约束 | 含义 |
| --- | --- |
| 可读 | 三层信息全部体现在调用路径里，而不是注释或文档里 |
| 稳定 | 后端改 tag、改 operationId 编号，不应无故改坏宿主代码 |
| 不越界 | 禁止语义改写 Orval 输出；允许 §7.3 的受控格式化。分组与元数据由生成的 barrel（键映射 + `bind` 包装）承担，不靠文本补丁 |

### 1.1 zy-api 仅作产品参考（Q10 已决策）

zy-api 用于参考产品功能、调用便利性和开发体验；新 AE 按当前已确认的契约独立设计，**不考虑旧项目迁移**。不提供 zy-api 映射表、人工迁移指南、codemod、旧调用兼容层或迁移验收，原 A8 待办撤销而非延期。新宿主无需准备旧项目、旧生成物或先完成迁移才能接入。

此边界不改变新架构自身的稳定命名/别名、规范变化报告、类型提示、实例工厂及受管输出职责；它们解决当前宿主接入与后续接口演进。既有 zy-api/Pont 对照和归档论证继续保留为产品研究资料，历史“迁移”措辞不构成现行工作要求。Q10 是范围决策，不新增运行时能力或迁移验收，E1–E14/AC-1–AC-36 保持既有目标。

## 2. 命名空间：三层，恒定三层

```ts
api.<source>.<group>.<operation>(...)
```

真实形态（RuoYi 为例）：

```ts
await api.ruoyi.system.sysUserAdd(bo);
await api.ruoyi.system.sysUserList({ pageNum: 1, pageSize: 20 });
await api.ruoyi.monitor.onlineList({ ipaddr: '127.0.0.1' });
await api.ruoyi.tool.genCode('sys_user');
await api.report.dashboard.salesTrend({ from, to });
```

| 层 | 语义 | 来源 | 谁决定 | 稳定性 |
| --- | --- | --- | --- | --- |
| `source` | 哪个数据源 | `nds-api.config.json` 的 `sources[].id` | 宿主 | 最高（配置即契约） |
| `group` | 哪个分组 | OpenAPI `tag`（经别名表） | 规范 + 别名 | 高（锁定） |
| `operation` | 哪个接口 | OpenAPI `operationId`（经别名/锁定） | 规范 + 别名 | 中（锁定 + RENAME 检测） |

**恒定三层，不因"只有一个分组"而省略。** 否则新增分组就是破坏性变更——`api.ruoyi.sysUserAdd` 变成 `api.ruoyi.system.sysUserAdd`，所有调用点都要改。层级稳定性优先于书写简短。

```mermaid
flowchart LR
  S[sourceId<br/>nds-api.config.json] --> N1["api.ruoyi"]
  T[operation.tags 0<br/>用户信息] --> A[grouping.aliases<br/>用户信息 → system]
  A --> N2["api.ruoyi.system"]
  O[operationId<br/>add_7] --> B[operationAliases / 锁定<br/>add_7 → sysUserAdd]
  B --> N3["api.ruoyi.system.sysUserAdd"]
  N1 --> N2 --> N3
```

## 3. OpenAPI → 命名的映射规则

先明确 OpenAPI 里各字段的性质（这是设计依据）：

| 字段 | 规范性质 | 对本方案的含义 |
| --- | --- | --- |
| 根 `tags[]` | Tag Object 数组，`name` 是**任意字符串**，无标识符约束 | 不能直接当 JS 键：中文、空格、标点都合法 |
| `operation.tags[]` | 字符串数组，**顺序有意义**（业界惯例首个为主） | 取 `tags[0]` 作主分组 |
| `operationId` | 文档内**必须唯一**，但取值由框架决定 | Java/Python 默认值不稳定（实测 44% 带 `_N`） |
| `paths` | 路径模板 `/system/user/{userId}`，首段常等价于业务域 | 可作分组兜底 |
| `x-tagGroups` | Redoc 扩展，非核心规范 | **不采用**为第四层，避免层级膨胀 |

映射规则（按序执行，前者命中即停）：

**R1 主分组候选** = `operation.tags[0]`。**没有 tag 不等于归 `default`**——它只是让候选为空，继续走 R3 的 path 兜底（详见 §3.1）。

**R2 多 tag 只取第一个。** 其余 tag 写入 `$meta.tags` 供检索，**不进命名空间**。理由：同一函数出现在两条路径下会产生二义性（改哪个？日志记哪个？）。

**R3 分组名解析**：

```text
grouping.aliases[tag]                  // 1. 显式别名（推荐，稳定且可读）
  ?? asciiIdentifier(tag)          // 2. tag 本身已是 ASCII 标识符
  ?? firstPathSegment(path)        // 3. 兜底：/system/user/list → system
  ?? 'default'                     // 4. 最终兜底
```

第 3 条兜底很关键：RuoYi 的 path 前缀天然是业务域（`/system`、`/monitor`、`/tool`），中文 tag 没配别名时也能得到可读分组，不会退化成 `group-1`。

**R4 接口名解析**：

```text
operation = operationAliases['METHOD /path']   // 1. 显式别名（按 method + path 定位，最稳）
  ?? 基线锁定名                                 // 2. 上次 apply 定下来的事实（names.json）
  ?? normalizeIdentifier(operationId)           // 3. operationId 规范化
  ?? derivedFromPath(method, path)              // 4. 无 operationId 时兜底（§3.3）
```

第 2 段不能省：它是"删掉别名后名字不会漂回派生名"的唯一保证，也是 §5 与本节必须一致的原因（本节是 §5 在"名字怎么来"上的展开）。

第 1 条用 `method + path` 而不是 operationId 作键——这是 P1-10 的结论：`method + path` 是规范里唯一稳定的身份。

第 4 条沿用 Pont 的派生规则（§12.3）：先剥掉同组内所有 path 的公共前缀，再按段拼接，路径参数用 `By` 连接。`GET /orders/{orderId}` → `getOrdersByOrderId`（组内无公共前缀时），`GET /orders/{orderId}/items` 在同组公共前缀 `/orders` 下 → `getByOrderIdItems`。

**R5 全部层级过标识符规范化（§4）。**

**R6 冲突即失败，不静默改名（§6）。**

### 3.1 缺省策略：没有 tag、没有 operationId 怎么办

先给结论：**没有 group 时默认走 path 首段，`default` 只作最终兜底。** 不新增特例，仍然走 R3 那条链。

判定表（覆盖规范允许的所有"缺失"形态）：

| 情况 | 结果 | 示例 |
| --- | --- | --- |
| `operation.tags` 字段缺失 | path 首段 | `GET /system/user/list` → `system` |
| `operation.tags: []` | 同缺失（空数组等价） | |
| `tags[0]` 为空串 / 纯空白 | 同缺失 | |
| `tags[0]` 是中文且未配别名 | path 首段 | `用户信息`（无别名）→ `system` |
| `tags[0]` 已配别名 | 用别名 | `用户信息` → `system` |
| path 首段是版本号 / 通用词 | 跳过，取下一段 | `/api/v1/orders` → `orders` |
| path 首段是参数占位符 | 跳过，取下一段 | `/{tenantId}/orders` → `orders` |
| 无可用段（如根路径 `/`） | `default` | |

固定默认跳过词表（本版不增加自定义词表配置字段）：`api`、`rest`、`open`、`internal`、`latest`、`v1`…`v9`。

三条配套约定：

**① 不允许层级塌陷。** 即使整个 source 都没有 tag，调用路径仍是三层，group 为 `default` 或 path 段。塌陷成两层（`api.ruoyi.health`）会让"以后补 tag"变成破坏性变更——所有调用点都要改。层级恒定是硬约束。

**② `grouping.by` 显式声明意图**，避免"默认行为"和"我想要的行为"分不清：

| 值 | 行为 | 适用 |
| --- | --- | --- |
| `"tag"`（默认） | tag → 别名 → path → `default` | 规范的 tag 质量尚可 |
| `"path"` | 忽略 tag，直接用 path 首段 | tag 混乱/中文/无意义 |
| `"single"` | 全部归入 `default` | 接口很少的小服务，避免过度分层 |

**③ 兜底必须被看见。** 以下情况 `check` / `diff` 报告要明确提示，但不阻断生成：

| 触发 | 提示 |
| --- | --- |
| 整个 source 无任何 tag | 建议设置 `grouping.by: 'path'`，或给后端补 tag |
| 任一 group 超过 30 个 operation | 分组过粗，建议配 `grouping.aliases` 或改用 tag 分组 |
| `default` 分组非空 | 列出这些接口，建议补 tag |
| 某 operation 无 `operationId` | 列出接口，建议配 `operationAliases` |

阈值 30 是本项目的提示策略，下面的历史样本仅提供参考，不证明它是通用最优阈值。

**实测校准（RuoYi 313 个 operation）**：

| 指标 | 实测值 |
| --- | --- |
| 无 tag 的 operation | **0**（`ClassTagOperationCustomizer` 用类 Javadoc 兜住了） |
| 根 `tags[]` 项数 / operation tag 并集 | 49 / **52**（差的 3 项是第三方 starter 的注解式 tag，见[历史资料 §12.2](../archive/request-api-ae-generation-research.md)） |
| tag 分组数 / 最大分组 | 52 / 18（`用户信息`） |
| 中文 tag 数 / 含空格或标点 | 49 / **19** |
| 超过 20 字符的 tag | **6**，最长 30 字符，且是整句（`流程 SpEL 表达式定义控制器，负责表达式规则的增删改查。`） |
| path 首段分组数 / 最大分组 | 13 / **97**（`system`） |
| 首段为 `api` 的 operation | **15**（不跳过就会全挤进 `api`） |
| 首段为根路径 | 1 |

三条结论：

1. **tag 优先是对的。** path 兜底会把 97 个接口堆进 `system`、71 个堆进 `demo`，粒度太粗；tag 最大才 18，更接近"业务分组"。
2. **path 兜底仍要保留。** 其他后端（FastAPI、手写规范、内部工具）经常完全没有 tag，这时 path 是唯一可用的语义线索。
3. **跳过词表不是理论洁癖。** 实测有 15 个 operation 的首段是 `api`，不跳过就会得到一个叫 `api` 的巨型分组。

还要注意 tag 名本身的质量：49 个中文 tag 里有 19 个含空格或标点，6 个超过 20 字符，最长的是整句 `流程 SpEL 表达式定义控制器，负责表达式规则的增删改查。`。这说明 `asciiIdentifier(tag)`（R3 第 2 条）在真实中文规范上**命中率很低**，绝大多数分组实际靠 `grouping.aliases` 或 path 兜底落地——所以建议工具提供别名候选；宿主仍可不配置别名，使用 path 兜底，不能变成必须手填。

另外注意首段带连字符的情况：`warm-flow`、`warm-flow-ui`、`snail-ai`。规范化后是 `warmFlow`、`warmFlowUi`、`snailAi`，可用；但 `warm-flow` 与 `warm-flow-ui` 语义相近，报告里应提示"疑似同一业务域，建议明确可读分组；本版禁止将两个不同 tag 别名映射到同一个 group，不能靠此提示绕过冲突检查"。

无 `operationId` 时的名字形态见 §3.3（`GET /orders/{orderId}` → `getByOrderId`）。能跑，但语义依赖 group 层，仍属于"必须提示"的范畴——因为一旦以后后端补上 `operationId`，名字会从派生名切到 operationId，触发 `RENAME`。所以**推荐在基线里把派生名锁定下来**（§5 第 2 条），而不是每次重新派生。

### 3.2 一个真实约束：RuoYi 的 tag 来自类 Javadoc

RuoYi-Vue-Plus 的 `ruoyi-common-doc` 里有一个 `ClassTagOperationCustomizer`，它用**控制器类的 Javadoc 首句**替换 springdoc 自动生成的 tag。所以真实规范里的 tag 是 `用户信息`、`任务管理 控制层` 这类中文。

这带来一个必须知道的事实：**改一行类注释，就可能改掉分组名**。因此 group 的稳定性不能依赖后端自觉，只能靠 §5 的锁定 + 别名。这也解释了为什么分组必须有别名表——它同时解决"中文不可作键"和"注释会漂移"两个问题。

### 3.3 无 operationId 时的兜底命名（R4 第 3 条展开）

规则来自 Pont 的 `getIdentifierFromUrl` + `getMaxSamePath`（源码见 §12.3），比"把 path 直接拼成 `get_orders_id`"可读得多：

```text
derivedFromPath(method, path, groupPaths):
  1. prefix = 该 group 内所有 path 的最长公共路径前缀（按整段比较，不含尾斜杠）
  2. rest   = path 去掉 prefix 后的剩余段
  3. name   = method + rest 各段首字母大写拼接
              · 段内连字符：a-b → AB（Pont 的 `-\\w` 规则）
              · 参数段 {x}  → By + X
```

对照表（同组公共前缀 `/orders`）：

| method + path | 兜底名 |
| --- | --- |
| `GET /orders/{orderId}` | `getByOrderId` |
| `GET /orders/{orderId}/items` | `getByOrderIdItems` |
| `POST /orders/{orderId}/items` | `postByOrderIdItems` |
| `GET /orders/page` | `getPage` |

剥公共前缀是必要的：不剥会得到 `getOrdersByOrderIdItems`，同组内每个名字都重复一遍组名，等于把 group 信息在 operation 层又说了一次。

风险：`getPage` 这种名字离开 group 就没有语义。这不算缺陷——**group 层本来就在调用路径上**（`api.ruoyi.orders.getPage`），信息没有丢，只是不重复。


#### 3.3.1 规范内部 ID 与公开短名（2026-11-06 用户确认）

两者使用同一派生算法、不同上下文。缺失 operationId 的可调用 HTTP path operation，在 canonical 中传空 groupPaths，保留完整路径：GET /orders/page → getOrdersPage，GET /reports/page → getReportsPage。已有 ID 原样保留；先登记规范中已有 ID，再核对派生结果的全局唯一性，真正冲突报错，不自动加编号或哈希后缀。宿主 alias 只解决公开名字，不能修复规范内部重复。

公开 D 继续按真实分组的 groupPaths 剥公共前缀，两个不同 group 可各有 getPage；alias/N/接受建议的优先级不变。AE 记录 x-nds-api-derived-operation-id 与来源位置，后续后端补 ID 时能区别上游事实和 AE 派生；即使 ID 文本相同，也提示来源变化。上游不能伪造被生成 operation 的此来源标记，例子/DTO 中同名数据不受影响。include.operationIds 针对 canonical 中有效 ID 选择；匿名接口也可以选择补全后的 ID，不改现有字段语法。

同一无 ID Path Item 被多个 HTTP 路径复用时，以独立受管引用上下文承载各自 ID，保留 schema/参数/响应/回调引用及原文位置，不直接把分组短名塞进原目标。此补充只细化 R3，不新增公共运行时入口、命令或 CI。[局部实现与真实生成验证](../verification/rebuild-operation-ids-20261106.md)和任务矩阵说明当前覆盖；不代表完整安装/平台/templ 已通过。

## 4. 标识符规范化与禁用键

| 层 | 规则 | 示例 |
| --- | --- | --- |
| `source` | kebab/snake → camelCase；必须匹配 `^[a-z][A-Za-z0-9]*$` | `orders-service` → `ordersService` |
| `group` | 同上；非 ASCII 走 R3 兜底 | `用户信息` → `system`（别名）或 `system`（path 兜底） |
| `operation` | 已是合法标识符则**原样保留**；否则 `-`/`.`/空格 → `_`，数字开头补 `_`；剥掉 springfox 的 `Using…` 后缀 | `add_7` 保留；`get-user` → `get_user`；`addUsingPOST` → `add` |

`Using…` 后缀来自 springfox（Swagger V2 项目常见，`zy-api` 里就有 SwaggerV2 数据源），不剥会得到 `addUsingPOST` 这种名字。这条是从 Pont 的 `getIdentifierFromOperatorId` 学来的（§12.3）。

`add_7` 这类名字虽然难看，但**保留原样**比强行美化安全：美化规则一旦调整，全仓库函数名都会变。

**禁用键（任何层级）**：

```text
then  catch  finally  constructor  prototype  __proto__
toString  valueOf  hasOwnProperty  isPrototypeOf  propertyIsEnumerable
```

两个原因：

- `then`：`api.ruoyi.then` 会让 `await api.ruoyi` 变成 thenable，直接引发运行时怪异行为。
- 原型链键：`__proto__`、`constructor` 会造成原型污染或覆盖。

命中禁用键时**生成期报错并提示配置别名**，不自动加前缀。生成对象统一用 `Object.create(null)` 后再冻结，双重保险。

## 5. 稳定命名、显式 alias 与采用边界（U15-1/C33）

本节为 2026-11-02 用户确认的目标契约；实现和 E20 待执行。这里唯一维护命名选择/锁定/接受语义；候选、输入快照、报告与事务由[spec 管线 §2.13](./request-api-ae-spec-pipeline.md)维护，根字段由配置参考维护。[固定命名样本](./request-api-ae-naming.examples.json)是设计资料，不是已运行的产品测试。

### 5.1 三种名字与唯一事实来源

| 符号 | 内容 | 所有权 |
| --- | --- | --- |
| N：已采用名字 | 每个 source 内 METHOD /path 对应 {group,operation}，上次 apply 确定 | baseline/names.json；只有 apply 更新 |
| G：本次有效名字 | 所选规范、N、当前显式命名声明及本次合法接受选项共同计算 | 预演/正式代码实际导出；manifest.namesSha256 记录实际 G 摘要，不作为下次兜底 |
| D：推导建议 | 根据规范 tag/operationId/path 与 grouping.by 等既定规则计算的候选名字 | 报告中的建议；没有自动采用权 |

稳定身份是 (sourceId, METHOD, path)，不是 operationId、实际 URL 或导出名。RENAME/MOVE 不改变请求路径/参数/认证；method/path/source 身份改变不自动关联旧名字，失配 alias 仍报错。不得从上次代码、manifest 或另建可变 names 文件恢复默认名字来影响下一次选择；相同基线/配置/固定工具环境在不同生成历史下必须得到相同 G。

### 5.2 显式 alias 的解析和删除

普通 generate/preview，以及未接受上游变化的 apply，按每个字段解析：

```text
G.group     = 匹配当前输入的 grouping.aliases
           ?? N.group
           ?? 按 grouping.by/tag/path/default 推导的 group
G.operation = operationAliases['METHOD /path']
           ?? N.operation
           ?? 按 §3 推导的 operation
```

alias 是持续生效的宿主声明：配置存在时优先；缺省时沿用已采用锁，再没有锁才推导。其目标是正式生成时生效，不要求宿主手写全量映射。grouping.aliases 仍按既定 tag/path 分组键匹配，不新增 operation 级 group 配置；当前输入匹配不到的 alias 按既定校验报错，不去旧 tag/相似 URL 猜。

| 场景 | 结果 |
| --- | --- |
| 只修改 alias | 尚不自动改正式文件；下次 preview/generate 计算新 G |
| generate 用过新 alias，尚未 apply | N 不变；删除 alias 后再生成，回到 N |
| apply 已采用新 alias | N 写入最终实际名字；之后删除 alias，再生成仍沿 N |
| 删除 alias 但希望退回服务端推导名 | 不能把删除当解锁；须用现有可表达的显式声明选择目标，或在有对应建议的 apply 中明确接受 |
| 切换 grouping.by | 改变推导建议；已有锁不被全局解锁，MOVE 须显式 alias 或 apply 接受 |

纯命名配置候选的形成及 alias 删除但 G 未变的元信息采用见管线 §2.13。generate 使用当前声明不代表命名锁已采用。

### 5.3 RENAME/MOVE 与接受参数

RENAME 描述同身份的 operation 名变化，MOVE 描述 group 变化，可以同时出现；首次命名是新增，不要求接受改名。报告必须区分“建议改变、尚未采用”与“本次实际导出改变”，不能只见标签就自动执行。

| 变化来源 | 默认行为 | 明确选择 |
| --- | --- | --- |
| 当前显式 operationAliases/grouping.aliases | 优先用于 G；生成后是否锁定取决于命令 | generate 更新产物，apply 更新产物并锁定；无需再传接受参数 |
| 上游 operationId/规则产生的新 operation 建议 | 已有 N 时保持 N，展示建议 | 仅 apply --accept-renames 接受本次候选对应的非显式 alias 建议 |
| 上游 tag/分组策略产生的新 group 建议 | 已有 N 时保持 N，展示建议 | 仅 apply --accept-moves 接受对应建议 |
| 两种建议同时出现 | 两个维度分别保持锁 | 两参数分别授权；需全部采用时同时传入 |

apply 的单字段优先级是：显式 alias → 本次已接受且合法的对应推导建议 → N → 首次推导。两个参数不能盖过显式 alias、不改变身份/参数/响应类型、不为冲突自动改名，也不接受其他未匹配候选或范围外 source。按本次合法操作范围列出全部影响；细粒度显式命名用现有 alias，不为此新增选择器（source 选择见已定 §15.9）。无对应变化的参数可提示无变化，不能制造改名。

generate/generate --preview 不接受 --accept-renames/--accept-moves，在状态/参数校验阶段拒绝，不执行读取凭据/网络或正式写入。显式 alias 本身就是宿主意图，不再要求参数重复确认。旧“写 alias 后 apply 也必须 accept-renames”的例子由本节取代；不建立按 BREAKING 严重度审批或二次确认门禁。

### 5.4 命令边界与完整例子

| 命令 | 名字与读写 |
| --- | --- |
| generate --preview | 仅 synced，按已采用规范/N 和当前配置计算 G；只写忽略的预览，不写正式代码/manifest 或 baseline |
| generate | 同样计算 G，只提交受管代码与实际 manifest；baseline/spec/names/meta 字节不变 |
| pull | 冻结源规范及当前生成/命名输入，形成候选/报告；不替换正式产物，不写 N |
| diff --code | 使用候选，预演默认采用计划；不更新名字或正式产物，不能作为 generate 的候选后门 |
| apply | 使用已冻结候选，显式 alias 优先，其余按 N；接受参数只处理对应建议，最终 G 成为新 N |

empty 无基线不能 generate；首次仍 pull→apply。reviewing 中 generate 和 preview 都拒绝，查看候选用 diff --code。diff 默认未接受建议；apply 带参数时必须重新形成对应计划/预演/类型检查并展示实际影响，不能把无参数 diff 冒充带参数计划。命令行显式选择即授权，不加审批流程。

```mermaid
flowchart TD
    N[已采用规范 S 与锁定名字 N] --> R[确定性命名解析]
    C[当前显式命名配置] --> R
    R --> G[本次有效名字 G]
    G --> P[generate preview：仅预览]
    G --> O[generate：代码与 manifest；N 不变]
    U[pull：规范与命名声明快照] --> K[候选、报告、diff 预演]
    K --> A[apply：显式 alias + 已接受建议]
    A --> T[同一可恢复事务提交代码、manifest、新规范与新 N]
```

假设 N=order.getOrder，宿主把 GET /orders/{id} 的 operationAliases 设为 fetchOrder：

| 步骤 | 正式 operation | 基线 operation |
| --- | --- | --- |
| 改配置，还没生成 | getOrder | getOrder |
| generate --preview | getOrder；预览为 fetchOrder | getOrder |
| generate | fetchOrder | getOrder |
| 采用前删 alias，再 generate | getOrder | getOrder |
| 保留 alias，pull→apply | fetchOrder | fetchOrder |
| 采用后删 alias，再 generate | fetchOrder | fetchOrder |

两个删除场景是不同分支；discard 仅丢候选，不回滚根配置、已执行的 generate 或其他宿主代码。恢复配置后 generate 才重新计算 G，Git 历史不自动由 CLI 回退。

### 5.5 验证、实例与报告

先计算整张最终映射再检查标识符/冲突，不能顺序覆盖；两个接口交换名字按最终映射判断，同组冲突失败且不能丢接口。默认只生成一个正式 AE 路径，不附带旧名兼容入口。静态/source/显式实例工厂及已交付 lazy 复用 G，$meta.group/operation/错误定位反映本次实际导出，operationId 保留规范事实；不改 HTTP 身份、不新增 runtime alias 查表或浏览器 manifest 导入。

当前正式导出与拟提交导出是一条比较线，基线命名与拟采用命名是另一条。已 generate 新名后再 apply 锁定，可能代码字节不变、仅采用事实改变；报告/manifest 不能重复虚报改名或无意义重写。原始体/解包结果/withResponse/错误守卫必须穿过改名后的真实生成门面，不能只验证字符串映射。

输入快照/部分 source/过期预览/事务与技术失败统一按管线 §2.13/§2.2；本地硬验收 AC-81–AC-90/E20 联合 E6/E11/E12/E14/E17–E19。所有规则均待新实现验证，不进入 CI。

## 6. 冲突与校验（生成期必须报错）

| 情况 | 结果 |
| --- | --- |
| 两个 tag 映射到同一 group | 报错，列出两个 tag 与目标 group |
| 同 group 内两个 operation 规范化后同名 | 报错，列出两条 `method + path` |
| `sourceId` 重复 / 非法 / 命中禁用键 | 报错 |
| operation 名命中禁用键 | 报错，提示配 `operationAliases` |
| 无 `tags` 的 operation | 不报错；依 §3.1 取可用 path 段，全部不可用才 default，报告提示 |
| tag 不在根 `tags[]` 中 | 不报错，报告提示。**不是笔误级别的边角情况**：RuoYi 实测 3 个 tag / 32 个 operation（10%）属于这类，来源是第三方 starter 自带的注解式 Controller（`warm-flow-*`、`snail-ai-*`）。报告按"第三方 tag"归类，不当作笔误 |
| 同一 `operationId` 出现在两个 source | 允许（命名空间隔离），报告提示 |

原则：**能推断的不报错但要说，推断不了的一律失败。** 静默改名是这套方案里最不能接受的行为——它会让"看代码就知道接口"这个前提失效。

## 7. 产物结构

```text
src/api/
├── ruoyi/                      # sourceId
│   ├── ruoyi.ts                # Orval 生成（mode: 'single'），函数名 = operationId
│   ├── model/                  # Orval 生成的 schema 类型
│   ├── index.ts                # nds-api 生成：source 构建能力 + 默认 source 门面，稳定键/$meta
│   └── mutator.ts              # AE 适配生成：source/origin 常量及显式实例执行上下文
├── report/
│   └── ...
├── factory.ts                  # nds-api 生成：createGeneratedApi(instance)，不依赖默认总门面
├── bind.ts                     # AE 维护的共用适配模板，工具写入（§7.0）
├── nds-api.manifest.json        # A4：受管文件清单与生成来源，纳入 Git，运行时不导入
└── index.ts                    # nds-api 生成：export const api = { ...各 source } + $sources
```

每个 source 入口是稳定独立导出，同时提供给实例工厂使用的 source 构建能力；默认 source 门面仅在业务调用时解析默认实例。factory 聚合 source 构建函数，不反向导入总 `api`，source 也不能反向导入总 factory。预留可选 lazy.ts 只有实际实现并验收后才输出；模块共享与实例绑定缓存分离，详见 §0.11/§7.2。

**没有 `registry.ts`**（v1.3 简化）：`sourceId → origin` 由 mutator 的两个常量持有，`api` 组装与 `$sources` 由 `src/api/index.ts` 承担。独立的注册表只会多一份可能与 config 漂移的副本。

下面是 barrel 的键映射/元数据示意（生成物禁止手改）；最终适配必须先具备 §0.10 重载和 §0.11 实例执行上下文，不能把只读默认实例的 Orval 函数直接包成独立门面，也不能靠断言增加完整模式：

```ts
// src/api/ruoyi/index.ts
import * as orval from './ruoyi';
import { bind } from '../bind';

export const ruoyi = {
  system: {
    /** 新增用户 · POST /system/user · operationId: add_7 */
    sysUserAdd: bind(orval.add_7, {
      sourceId: 'ruoyi', group: 'system', operation: 'sysUserAdd',
      operationId: 'add_7', method: 'POST', path: '/system/user',
    }),
    /** 分页查询用户 · GET /system/user/list · operationId: list_4 */
    sysUserList: bind(orval.list_4, {
      sourceId: 'ruoyi', group: 'system', operation: 'sysUserList',
      operationId: 'list_4', method: 'GET', path: '/system/user/list',
    }),
  },
  monitor: {
    /** 在线用户 · GET /monitor/online/list · operationId: online_2 */
    onlineList: bind(orval.online_2, {
      sourceId: 'ruoyi', group: 'monitor', operation: 'onlineList',
      operationId: 'online_2', method: 'GET', path: '/monitor/online/list',
    }),
  },
} as const;
```

barrel 负责键映射和元数据绑定；用户可见的 Q6 重载由生成适配层建立，bind 保留其已验证签名，不能语义改写 Orval 文件或用类型断言凭空增加能力。Q9 允许的纯格式化不承担命名、认证或响应适配。

- Orval 侧永远是 `orval.<operationId>`，operationId 漂移只影响右边；
- 宿主侧永远是 `api.ruoyi.system.sysUserAdd`，左边由别名/锁定保证稳定；
- 因此"分组 + 稳定命名"与"不语义改写 Orval 输出"这两个要求**同时成立**，不需要语义后处理器；受控格式化另按 §7.3 执行。

### 7.0 为什么不能只做纯 re-export（v1.1 修正）

v1 版写的是"barrel 只做键映射"，直接 `sysUserAdd: orval.add_7`。这**做不到 §8 的 ③ 和 ④**：

- Orval 生成的是普通 `export const add_7 = (params, options) => ...`，**函数上没有地方挂 `$meta`**，我们也不可能改 Orval 的模板；
- 请求失败时，mutator 只知道 `sourceId + method + url`（P0-6(a)），拿不到 `sysUserAdd` 这个人类可读的名字，错误日志里就退化成"POST /system/user 失败了"。

Pont 之所以能把接口名传进运行时，是因为它**自己控制模板**——生成的叶子函数里硬写了 `dataSourceName` 和 `'changeCode'`（§12.1）。我们没有模板控制权，等价能力只能在 barrel 里补，也就是包一层。

`bind` 由 AE 维护一份公共实现并通过模板写入宿主，所有 source 复用，宿主不手写；下例只示意元数据包装：

```ts
// src/api/bind.ts —— AE 维护共用实现，由工具写入，宿主不改
export function bind<F extends (...args: any[]) => Promise<any>>(fn: F, meta: OpMeta): F {
  const wrapped = (async (...args: any[]) => {
    try {
      return await fn(...(args as Parameters<F>));
    } catch (e) {
      throw ApiError.attach(e, meta); // 幂等：已带 meta 的不重复包装
    }
  }) as unknown as F;
  Object.defineProperty(wrapped, '$meta', { value: Object.freeze(meta) });
  return wrapped;
}
```

三点说明：

1. **类型保留须实测**：F 输入必须已经具备正确业务参数及 Q6 重载；bind 只透传。`as F` 不是类型正确的证明，须用 E11 消费侧正反用例验证默认/完整模式与实际值一致。
2. **成本是一次 async 转发**，相对一次网络请求可忽略；且 `bind` 里不做任何数据加工，不碰 envelope 解包（那是 mutator 的职责）。
3. **仍然不越界**：`bind` 是包装，不是对 Orval 输出文件的重写。Orval 产物逐字节保持原样，`git diff` 里只有 Orval 自己该有的变化。

`ApiError.attach` 的契约必须写死，否则会套两层：**若 `e` 已经是带 `operation` 的 `ApiError`，原样返回；否则包装成 `ApiError` 并把 `meta` 补进 `sourceId / group / operation / method / path`，保留 `cause`。**

如果后续实测发现这层包装有性能或调试栈问题，降级路径是：`bind` 只挂 `$meta` 不包 try/catch，错误名改由 mutator 用 `method + url` 反查注册表得到。§8 ④ 的降级形态保留这个可能。

### 7.1 实现约束：键映射必须可验证

Orval 的导出名来自 operationId，但它的规范化规则（非法字符、重名、大小写）不保证与我们的规则完全一致。**不要靠"猜"**，用只读校验：

1. 生成后扫描 Orval 输出的顶层导出名（`export const X`），建立 `operationId → exportName` 表；
2. barrel 用**真实导出名**生成，而不是用我们算出来的名字；
3. 任一 operation 找不到对应导出 → 生成失败，报出 `method + path`；
4. **校验被引用的导出确实是函数**（`typeof x === 'function'`），不是 `const`/`type`/`enum`——Orval 的 `mode: 'single'` 会把 schema 类型和枚举也放在同一文件里，只按名字匹配可能撞上一个类型别名；
5. barrel 生成后跑一次 `tsc`，`orval.xxx` 不存在、或 `bind` 的参数类型不匹配，都会立刻暴露，不会拖到运行时。

这是"读取"而不是"改写"，不违反 §7 的边界。

**JSDoc 也要能被 IDE 读到**：注释必须写在**对象字面量的属性上**（如 §7 的 `/** 新增用户 ... */ sysUserAdd: bind(...)`），不能只写在 `bind` 调用里。TS 的 hover 取属性节点上的 JSDoc，这一点在生成器里容易写错位置。

### 7.2 静态总入口、source 独立入口与可选显式 lazy（Q5 已决策）

**首期必须提供默认静态 `api` 与 source 独立入口；可选显式 lazy loader 预留契约，不引入 Proxy。**三种方式调用同一份生成 API、使用同一套 runtime、认证、错误和类型；区别是前端模块代码何时加载。Q5架构语义已确定；本轮完整source实测中B满足筛选预算、C未达体积门槛，首期暂缓正式lazy，见[生产入口冷暖复验](../verification/dev16-alpha10-entry-20261122.md)。后续重新评估必须使用真实产物和完整行为证据，不能用旧候选构建或“313个operation约100KB”的估算代替。

#### 7.2.1 三种入口的调用与依赖方向

| 入口 | 目标用法 | 约束 |
| --- | --- | --- |
| 默认静态总入口 `src/api/index.ts` | `import { api } from 'src/api'; await api.ruoyi.system.sysUserList(params)` | `api` 为普通静态对象，各 source 属性可同步读取；不悄悄变成 Promise/Proxy，不在属性 getter 中隐藏加载 |
| 静态 source 入口 `src/api/ruoyi/index.ts` | `import { ruoyi } from 'src/api/ruoyi'; await ruoyi.system.sysUserList(params)` | 与 `api.ruoyi` 使用同一导出；只依赖自身代码和共享轻量 runtime/辅助代码，不能反向导入总 `api` 或无关 source |
| 可选显式 lazy 入口 `src/api/lazy.ts`（预留） | `const ruoyi = await loadSource('ruoyi'); await ruoyi.system.sysUserList(params)` | 异步取得 source 后调用形态不变；loader 不导入静态总入口；不要求静态宿主改写调用 |

独立source入口是首期要求；lazy导出loadSource及其目标类型已由A6/§15汇总，当前首期暂缓、仍为预留。以下示例表达`loadSource`语义，**不是当前候选包可用API**：

```ts
// src/api/lazy.ts 的目标生成形态，目标类型见 A6/§15，实际缓存实现待阶段 B
const loaders = {
  ruoyi: () => import('./ruoyi/index'),
  report: () => import('./report/index')
};
// loadSource('ruoyi') 按 key 返回对应 source 的精确类型；不能退化为 any。
// 模块缓存共享；根据是否显式传 instance 选择默认门面或 source 构建能力。
// 外部调用始终先 await loader，再调用 source.group.operation(...args)。
```

生成的动态 import 使用可被构建工具分析的固定路径；各入口仍由同一 source 配置、已采用基线及 names 映射生成，纳入 Git。不要新增第二份宿主手写 source 注册表。一个 source 一个动态 import 是逻辑边界，不保证构建后恰好一个 JS 文件；共享 chunk、合并与预加载以实际生产产物为准。[Vite 动态导入与异步 chunk 优化](https://vite.dev/guide/features.html#async-chunk-loading-optimization)

```mermaid
flowchart TD
    A[静态根入口 api] --> R[ruoyi source 入口]
    A --> P[report source 入口]
    B[ruoyi 页面直接导入] --> R
    C[可选显式 lazy loader] -.按需动态导入.-> R
    C -.按需动态导入.-> P
    R --> S[共享 bind / runtime 接入]
    P --> S
    S --> T[调用 operation 时解析当前 runtime]
```

静态 import 本身不代表首屏必定加载所有 API：若 source 只被延迟路由引用，可能随路由代码分包；也不能承诺工具一定删除未使用的所有 operation。反过来，若 boot/公共 store 已引用静态总入口，source 可能已进入提前加载的依赖，另加 loader 不会自动消除该引用。E10 必须核对真实 import 图和 chunk 内容。[Vue 代码拆分](https://vuejs.org/guide/best-practices/performance.html#code-splitting)

#### 7.2.2 模块加载、运行时与元信息

- `loadSource` 只取得已生成的前端代码；不在线拉取 Swagger、不运行 `nds-api`、不改变 API 结构、不发送业务请求，也不自动建立 SSE/WS。
- 加载模块不创建另一个 NdsAPI，不读取 token 或固定 baseURL。默认调用检查默认实例 ready，显式绑定调用检查所传实例 ready/未销毁，并按该实例配置请求；允许单纯预加载，不能绕过 §0.11 的状态/禁止回退检查。
- 参数、返回值、JSDoc 和 `$meta` 的语义保持一致；loader 返回具体 source 类型。类型可从静态声明/类型导入取得，不能为 IDE 提示而在 lazy 入口引入 source 的运行时静态 import。TypeScript 的类型声明编译后会擦除。[TypeScript 类型擦除](https://www.typescriptlang.org/docs/handbook/2/basic-types.html#erased-types)
- `api.$sources` 继续表示生成配置登记的 source ID 清单，**不表示“已加载”或“已初始化”**。若 lazy 实现，lazy 入口可独立导出同一语义的轻量清单，从配置生成常量，不能为读清单导入根 `api`。全量 operation 元数据不塞进轻量清单。
- 静态 `api.<source>.$meta` 与独立 source 的 `$meta` 同步可读；lazy source 的 `$meta` 在 `await loadSource(...)` 成功后可读。不得悄悄把既有 `$meta` 改为 Promise，也不提供靠 Proxy 访问即加载的隐式行为。

#### 7.2.3 并发加载、失败与取消

同一生成版本、同一模块 URL 的并发加载可共享模块任务和只读定义；返回的已绑定门面必须遵守 §0.11 的实例维度，不能复用其他实例的绑定结果。这只合并前端模块加载，不合并业务请求，不与 Q3 刷新锁或 Q4 幂等上下文混用。

未知 source 在导入前以 `ApiConfigError` reject；动态 import 失败统一用 `ApiConfigError` 报告“生成 API 模块加载失败”，结构化标记 `phase: 'module-load'`、sourceId、脱敏 cause，并使用可识别机器码 `API_SOURCE_LOAD_FAILED`。不能包装成业务接口的 `401`/刷新错误，也不能在无可观察证据时猜测 chunk 的 HTTP 状态；精确字段类型见 A6/§15/errors 声明，沿用现有错误树。

loader 默认不无限自动重试或强制刷新页面。失败后释放 AE 自己的进行中缓存，宿主可显式重试或提示刷新应用；**不承诺重试能解除浏览器的模块缓存/模块执行错误**。发布导致资源失效时由宿主部署恢复策略处理，不能靠不断加随机 query 重复执行模块。动态 import 的异步加载和执行失败会使 Promise reject。[MDN import()](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/import)

模块下载与业务 `AbortSignal` 是不同阶段；不承诺 `AbortController` 能中止底层 `import()`。页面离开或调用取消时，宿主停止后续业务调用；不能取消其他页面共享的模块加载，也不能在 source 加载成功后无视已取消状态继续发请求。若预加载 source，可显式调用同一 loader，但应计入 E10 的首屏加载统计，不能把启动时全量预加载标作按需收益。

#### 7.2.4 E10：是否首期实现 lazy 的生产构建依据

**本节是待执行的本地验证计划，当前没有性能结论。**新生成器/runtime 及最小 loader 原型具备后，在专用验收宿主用相同 source 快照、相同页面行为、相同依赖锁和生产构建参数比较：

| 对比组 | 入口与页面引用 |
| --- | --- |
| A 静态基线 | 应用入口引用总 `api`，覆盖多 source 与少量 source 的实际使用场景 |
| B source 独立入口 | 延迟路由只静态引用自己的 source，boot 只初始化轻量 runtime，不引用总 `api` |
| C 显式 lazy 原型 | 页面/模块按需 `await loadSource`，与 B 使用相同 source 功能及调用参数 |

验收记录须包括：

1. 仓库 SHA、规范快照 hash、工具/浏览器版本、锁文件、网络/缓存条件及**实际执行的构建命令**；使用项目固定工具链，并说明 AE/宿主配置。只记真实命令，不把开发服务器结果或旧自研生成器产物当作新架构证据。
2. 分别统计 TypeScript 源码、生产 JS 原始大小、gzip/Brotli 传输大小、首屏实际加载量、总产物及异步/共享 chunk；明确 tree shaking、静态根入口残留、预加载和共享依赖的影响。
3. 固定接口服务/响应条件，区分模块加载耗时与业务 HTTP 耗时；在冷缓存、暖缓存下重复测量首屏、进入目标页面及首次接口结果耗时，记录样本与统计口径。不能只展示总包体积而不看首次调用成本。
4. 核对参数/返回类型、JSDoc、`$sources`/`$meta`、初始化/认证、加载失败及重复加载行为；其他 source 未被提前引入。缺少正确性证据，不能以体积较小判通过。

性能预算与宿主场景在实验前登记，不能看到结果后倒推阈值。若 B 已满足预算且 C 收益不足或加载可靠性/首次调用成本不合格，首期交付静态 + source 入口，延后 lazy；若 C 显著改善已登记目标且满足正确性、首次调用及维护成本要求，才把可选 lazy 纳入首期。证据不足时保持排期待验证，不宣称 lazy 已支持或静态方案普遍足够；所有结果以本地报告持久化，不进入 CI。

### 7.3 格式化与差异噪声（Q9 已决策：方案 C）

本节统一定义受控格式化、稳定文本及生成差异分类；A4 文件清单见 §7.4，事务实现见 spec 管线。**宿主格式优先，AE 固定 Oxfmt 兜底；按最终路径在预览区格式化，成功后才提交。**以下均是新架构目标，尚未实现/完成 E14，不将已有格式器探针视为管线验收。

#### 7.3.1 格式器选择与宿主配置

宿主根配置新增可选 `formatting.engine`，精确定义唯一见[配置参考 §3.11](./request-api-ae-config-schema-v1.md)。取值 `auto`（默认）/`oxfmt`/`prettier`/`ae-default`；它是生成工具策略，不进入运行时、source 认证或 Orval 宿主手写配置。

| 选择/环境 | 必须行为 |
| --- | --- |
| auto，宿主项目能唯一识别格式器 | 使用该项目实际安装的 Oxfmt 或 Prettier 及其配置；只看项目声明/配置，不因传递依赖或全局 PATH 多一个工具就换引擎 |
| auto，无宿主格式工具声明或配置 | 使用 AE 自带的固定 Oxfmt 默认 profile；不搜索用户目录的个人配置 |
| auto，有多个或无法识别的格式体系 | 列出依据并要求通过 engine 一次选择；不能悄悄猜测优先级或执行任意 fmt 脚本 |
| oxfmt / prettier | 明确使用宿主本地对应工具；工具缺失、无效配置、未支持插件或声明工具不能运行时，预览失败，不静默切换兜底 |
| ae-default | 显式使用 AE 固定 profile；不冒称继承宿主格式，宿主检查与该 profile 不一致时给出诊断 |

首期内置兜底锁定 **Oxfmt 0.49.0**，目标随 AE Node 开发工具交付，不进入浏览器 bundle。默认打印选项固定为 `printWidth:120`、`tabWidth:2`、`useTabs:false`、`singleQuote:true`、`semi:true`、`trailingComma:'none'`、`arrowParens:'avoid'`、LF/末尾换行、关闭 import 排序和嵌入代码格式化。版本升级作为生成 profile 变化明确报告，不下载 latest、不使用机器全局安装替代。改变 engine 选择规则等配置默认语义，仍按配置参考 §8 版本规则处理。

配置由对应格式器的受测 API/CLI 解析，包括目标路径的 override 和其支持的 EditorConfig 规则；AE 不把一套格式器配置翻译成另一套后声称完全兼容。动态配置/插件无法稳定解析或复现时，明确诊断。项目内配置搜索到宿主根为止，不受仓库外个人配置影响。[Prettier API](https://prettier.io/docs/api)、[Oxfmt 配置](https://oxc.rs/docs/guide/usage/formatter/config)

必须以未来正式路径（如 `src/api/ruoyi/index.ts`）解析配置、忽略及 parser，将打印结果保存到 `.nds-api/preview/` 对应文件；不能因预览目录被忽略而漏格式化。首期适配覆盖最终路径 override/嵌套配置；不能满足的场景报出路径与原因。若真正的正式路径被宿主明确忽略，须报告并要求选择处理策略，不能把跳过当作格式化成功。[Prettier filepath](https://prettier.io/docs/api)、[Oxfmt stdin-filepath](https://oxc.rs/docs/guide/usage/formatter/quickstart.html)

AE 只处理本次计划的受管文件，不执行宿主整仓 fmt 脚本；Orval 与 AE 模板输出由同一最终格式化阶段处理，避免各跑不同格式器。语义改变的 import 组织/删除、改变副作用导入顺序或业务自动修复不属于受控格式化；宿主此类规则需对受管路径明确适配，否则失败，不能通过自动改写业务代码满足检查。格式失败不影响纯规范 `check`/`pull`/L1–L3 diff；需要代码预演的命令才要求格式环境可用。

#### 7.3.2 稳定文件与 Orval 边界

- 生成文本统一 UTF-8 无 BOM、LF、恰好一个末尾换行；源码 import 和元信息项目相对路径用 `/`，不能对任意字符串粗暴替换反斜杠。文件清单按固定、非 locale 排序，具有语义顺序的 tags/enum/声明等不得为去噪重排。
- 宿主要求 CRLF/BOM 或其他与上述约束冲突时，给出针对受管路径的配置建议；不静默修改 `.gitattributes`、EditorConfig 或格式器配置。Git 检出也需 LF 属性，不能只靠生成时转换，更不能修改用户全局 Git 配置。[Git gitattributes](https://git-scm.com/docs/gitattributes)
- 每个生成源码的稳定头为 `Generated by nds-api. Do not edit manually.` 注释；可带稳定 sourceId，但不带 toolVersion、全量 specSha256、时间或机器路径。详细来源集中到 manifest，单个 operation 变化不得仅因文件头哈希更新而波及其他文件。
- 通过 Orval 正式 header/formatter 扩展点及 AE 模板生成受控注释与文本，保留必须的许可归属；禁止靠正则改函数名、签名、请求实现、认证或响应逻辑。允许受控格式化不等于允许语义后处理。[Orval output/header](https://orval.dev/docs/reference/configuration/output/)
- 先完成最终格式化再做生成物完整性/产物检查并计算最终字节 hash；宿主类型影响单列、不阻断，唯一规则见管线 §2.15。提交后不再运行一次可能改变文件的格式化；整批源码字节未变时不替换源码，metadata 单独有真实变化才更新 manifest。无变化生成不自动新增带时间戳的归档报告，避免“代码零差异但 Git 总有新文件”。

2026-11-06 实施细化：代码预演/apply/generate使用可运行的本机Git，先在隔离环境验证宿主根以内可持久化的属性，再核对已有工作树真实最终路径；未初始化Git时不初始化宿主。共享生成物、被选source基线及实际归档报告须有有效eol=lf规则，推荐text eol=lf；ae-default不绕过文本约束。未受控的filter/ident/遗留crlf/编码转换失败，清除转换建议使用!属性重置；Git输出无法区分的字面状态不猜成关闭。

项目属性原始hash及不存在位置进入事务只读约束，相关有效规则/Git版本进入生成profile并在提交前复核；恢复不重新调用Git或格式器。只改属性注释而代码字节不变可为METADATA_ONLY，不能篡改生成语义。缺Git、规则/工作树冲突、警告/超限、环境注入或输入变化均定位失败，不修改宿主配置/索引，也不阻断check/pull/普通diff。具体本机覆盖和外部规则点检边界见[Git文本验证](../verification/rebuild-git-text-20261106.md)，完整跨平台/新包E14仍待验收。

#### 7.3.3 差异展示与工具升级

保留既有 L1–L4。L1–L3 比较规范；L4 代码预演在其上标注变化来源，普通 Git diff 仍保留真实文本，折叠只是报告展示：

| 类别 | 判断与展示 |
| --- | --- |
| 规范变化 | 仍用既有 BREAKING/REVIEW/INFO 规则，不因同时升级工具而隐藏 |
| 生成配置/名字映射变化 | aliases、policy、unwrap、筛选或映射发生变化时明确列出；规范未变也可能改变 API，不能当作格式 |
| CODE_REVIEW | 默认代码差异类别；签名/类型/请求实现/导入顺序或任何无法确认性质的变化保留展开入口，提示复核 |
| FORMAT_ONLY | 仅在固定无排序、无业务插件的纯打印 profile 下，两边重印结果一致且有效注释/编译指令保留时才可折叠；解析失败或不能证明时降为 CODE_REVIEW |
| METADATA_ONLY | 详细生成来源改变但代码字节未变；只报告元信息，不能写“N 个文件重排” |

toolVersion/orvalVersion 变化只说明来源，不证明语义等价；类型检查通过也不构成等价证明。分类比较不得删除类型断言、编译指令或导入顺序以强行判相同；分类使用的归一结果/hash 不可替代最终文件 hash 或事务恢复依据。文案差异沿用既有 DOCS 规则，不以删除 JSDoc 换取格式一致。

生成器/格式器升级或全局格式策略变化时先显示受影响 source 与共享文件范围；推荐从各自已采用 baseline 做一次统一 `generate --preview`，审阅后 `generate`。不读取/采用其他 source 的 candidate，部分生成时 manifest 如实保留未更新 source 的旧记录。真实风格变更允许一次重排，工具不承诺把真实 Git 变化抹掉。参数/返回值/实例链或平台相关变化仍按 E11/E12/E13 复验，E14 格式检查不能替代它们。

### 7.4 A4：生成产物清单与 manifest v1

本节补齐 A4 的**设计契约**，非实现完成。manifest 固定在宿主 **`src/api/nds-api.manifest.json`**，与代码纳入 Git；由 AE 托管，不新增手写注册表、运行时来源查询或浏览器导入。`manifestVersion`、配置 `version`、名字映射协议版本是三个不同版本，不能混用。

#### 7.4.1 完整受管产物与所有权

| 产物 | 范围 / manifest kind |
| --- | --- |
| `src/api/<sourceId>/<sourceId>.ts` | Orval client，`orval-client` |
| `src/api/<sourceId>/model/**`（有模型时） | 原始响应/投影等生成模型，`model`；实际文件逐个登记，不以目录 hash 替代清单 |
| source `mutator.ts` / `index.ts` | `mutator` / `source-entry`，保留 Q7 实例上下文和 Q6 类型 |
| 根 `factory.ts` / `bind.ts` / `index.ts` | `factory` / `binding` / `root-entry`；共享文件记录所有实际贡献 source |
| 根 `lazy.ts` 或已实现的受管加载文件 | `lazy-entry`；仅 E10 决定实现且验收后输出，首期未交付不能列占位文件 |
| `src/api/nds-api.manifest.json` | 唯一清单/来源文档；本身不列入 files，避免自身 hash 循环；其实际字节 hash 仍纳入事务日志 |

所有路径相对宿主根，使用 `/`，禁止绝对路径、`..` 越界、大小写/目标路径碰撞和指向受管范围外的 symlink。manifest 不是清空 `src/api` 的授权：仅能删除旧清单明确拥有、本次计划列出的文件，且须核对旧字节 hash 并纳入备份/恢复；不碰宿主其他文件。首次生成遇到已有目标文件冲突、受管文件被手改或发现未知 hash 时停止并列出路径，不凭注释标记自动认领/覆盖，也不删除 baseline。

#### 7.4.2 manifest 字段（全部由工具生成）

`Sha256` 表示 64 位小写十六进制字符串；版本字符串采用实际锁定值，不写 latest。对象键稳定排序，数组中有顺序含义的值不重排；manifest 按最终 JSON 路径格式化并遵守 LF。字段定义如下，未列字段不写入 v1：

| 位置 | 类型 / 含义 |
| --- | --- |
| `manifestVersion` | 固定数字 `1`；不兼容结构须换版本，未知版本停止写入 |
| `manifestProfileId` | Sha256，指向 profiles 中格式化 manifest 自身所用的 profile |
| `profiles` | `Record<Sha256, GenerationProfile>`；key 是以下 profile 内容的 canonical SHA256，仅保存当前文件/manifest 正在引用的 profile |
| `profiles[id].toolVersion` / `orvalVersion` | 实际 AE 生成工具 / Orval 版本 |
| `profiles[id].templateVersion` / `normalizerVersion` | AE 模板 / 规范化算法的显式版本，变化须报告 |
| `profiles[id].formatter` | `{ provider:'host'或'ae', name:'oxfmt'或'prettier', version:string, configSha256:Sha256, dependenciesSha256:Sha256 }`；配置摘要反映该最终路径的有效选项、相关配置及已解析插件依赖；依赖摘要取实际解析的格式环境版本/锁定信息，不取绝对安装路径 |
| `sources` | `Record<sourceId, SourceInputs>`；只记录本次产物实际对应的已采用规范/本次拟采用规范，不把未采用 candidate 写成已采用 |
| `sources[id].output` / `origin` | 稳定输出目录 / 生成时固化的逻辑 origin；不含环境 baseURL |
| `sources[id].specSha256` | 使用的 canonical 规范 hash，算法沿用 spec 管线，不自行重排语义数组 |
| `sources[id].configSha256` | 实际用于该 source 的生成配置摘要，包括筛选/映射/policy/投影；不含 token、运行时地址或机器路径 |
| `sources[id].namesVersion` / `namesSha256` | 协议数字版本 1 / 本次实际有效映射 G 的摘要（§5）；可能与 baseline/names 的 N 摘要不同，不能据此修补 N 或作为下次选择依据 |
| `files` | `Record<项目相对路径, GeneratedFile>`，覆盖上述所有实际源码/模型/入口，不列目录、manifest 自身或临时文件 |
| `files[path].kind` | §7.4.1 枚举之一，未知 kind 停止覆盖 |
| `files[path].sourceIds` | 唯一、稳定排序的贡献 sourceId 数组，引用 sources；共享文件不能只登记当前操作的 source |
| `files[path].profileId` | 指向此文件实际生成/格式化所用 profile；不同 source/嵌套格式规则可引用不同 profile |
| `files[path].sha256` | 最终文件**实际字节**的 SHA256，格式化完成后计算；不能用忽略换行后的比较 hash |

profile/config 摘要采用确定的 canonical 序列化，保留规则/数组的语义顺序，路径为项目相对路径；相同环境在不同 checkout/OS 不因绝对路径、CRLF 配置文本或安装目录而改变摘要。动态配置无法稳定解析时明确失败，不伪造可靠 fingerprint。profile 是来源记录，不是仅凭 toolVersion/specSha256 跳过实际生成/比较的缓存许可。

不写 `generatedAt`、用户名、OS、事务号、机器路径、凭据或运行时实例信息。执行时间/验证环境只进开发报告。names/config/依赖摘要不是秘密保存位置；不把规范下载头、环境变量值或宿主 token 原文写进 manifest。

#### 7.4.3 基线、部分生成与事务

baseline/meta 的 toolVersion/orvalVersion/appliedAt 表示**采用时**的历史；manifest 表示**当前文件实际生成来源**，两者不要求版本号相同。正式 `generate` 仅替换其声明范围的受管产物及 manifest，不修改 baseline 的 spec/names/meta；`generate --preview` 连正式 manifest 也不替换。已有未完成 apply 的前置恢复仍按原日志处理，恢复完成后固定并记录本次只读基线；这不是 generate 采用新版本。

只重生成 source A 时，B 的 files/sources/profile 和实际 namesSha256 按原值保留；不能按 B 当前但未执行的配置重新标名。共享文件重新生成则独立登记新 profile 与全部贡献 source，不能把 B 也标成新版本生成。所有实际内容/来源变化写入同一项目计划；无变化文件不改写，manifest 内容与格式未变也不重写。正式生成失败、格式配置在预览后变化、输入基线变动或未知文件修改均不提交半套输出。

source、共享根及 manifest 共用项目写锁和逐路径可恢复事务；`apply` 同时提交其拟采用 baseline，`generate` 的事务只提交输出，不能借用 baseline 提交阶段修改历史。manifest 不得比对应源码先单独生效；删除也有旧/新记录及备份。具体恢复协议唯一见[spec 管线 §2.2a–§2.2c](./request-api-ae-spec-pipeline.md)。本地硬验收 AC-31–AC-36/E14 尚待执行，不进入 CI。

## 8. 可发现性：四层保障 + 一层前置体检

用户诉求是"用的时候知道来自哪"，光有路径不够，还要在 IDE 和运行时都能查到。

**返回字段提示先满足 Q6 硬要求**：schema 模型必须连接到真实函数返回值，默认 TData、完整结果 body/data 及嵌套字段均可自动推导。以下路径、JSDoc 和 $meta 用于来源与说明，不能代替类型；以 §0.10、AC-16–AC-20/E11 为验收依据。

**⓿ 配置体检**（不属于运行期生成物）：仅 `pull` 读取选定规范并生成命名、认证声明缺口、下载解析与可选投影建议，写入 suggested/sourceId；`init` 只建模板、`check` 只检查。BLOCKER/REQUIRED/INFO 是配置关注级别，不是采用门禁，不能凭路径推断真实认证或强迫配置 unwrap；Q3 默认关闭，未知 401 不自动刷新，不声称缺配置必然登录死循环。规则及来源摘要唯一见[配置参考 §10](./request-api-ae-config-schema-v1.md)。

**① 调用点自带三层**：`api.ruoyi.system.sysUserAdd` —— 读代码即读语义。

**② IDE hover（JSDoc）**：生成时把来源写进注释，悬停即可见：

```ts
/** 新增用户
 * @source ruoyi
 * @group  system（tag: 用户信息）
 * @operation sysUserAdd（operationId: add_7）
 * @path  POST /system/user
 */
sysUserAdd: bind(orval.add_7, meta),
```

**首行的中文名取 `operation.summary`，不是 `description`**——这条在生成器里最容易写错：

| 字段 | RuoYi 实测 | 处置 |
| --- | --- | --- |
| `summary` | **281/313 有**，干净短句（`批量修改任务办理人。`） | 直接进 JSDoc 首行 |
| `description` | 同样 281 个有，但是**完整类 Javadoc**，含 `<br><h3>访问权限</h3>` 与权限码列表 | **不进 JSDoc**：HTML 会原样显示成一串标签，长度是 summary 的 10 倍以上，hover 面板直接被占满 |
| 两者都缺（32/313） | — | 首行退化为派生名 + path，不留空 |

`description` 保留在基线里（它是后端文档，删了不可逆），但**移出 diff 比较范围**，见 [spec 管线 R9](./request-api-ae-spec-pipeline.md)。

**③ 运行时 `$meta`**：由 §7 的 `bind` 挂上去（纯 re-export 挂不了，见 §7.0），便于日志与断点排查：

```ts
api.ruoyi.system.sysUserAdd.$meta
// { sourceId: 'ruoyi', group: 'system', operation: 'sysUserAdd',
//   operationId: 'add_7', method: 'POST', path: '/system/user',
//   summary: '新增用户' }
```

`summary` 进 `$meta` 的理由和进 JSDoc 一样：断点停在错误处理里时，`$meta.summary` 是唯一不用反查 path 就能看懂的东西。

**④ 错误对象**：`ApiError.context` 携带 `sourceId / group / operation / method / url / requestId`（与评审 P1-3 一致）。`operation` 这个人类可读的名字来自 `bind` 的 catch，不是 mutator——mutator 只有 `method + url`。报错时不需要再问"这是哪个接口"。

调试入口（`$` 前缀，与 operation 名不会冲突）：

```ts
api.$sources              // ['ruoyi', 'report']
api.ruoyi.$meta           // { sourceId, origin: 'ruoyi', groups: ['system', 'monitor', 'tool'] }
```

## 9. 宿主使用

```ts
import { api } from 'src/api';

// 读：数据源 ruoyi · 分组 system · 接口 分页查询用户
const page = await api.ruoyi.system.sysUserList({ pageNum: 1, pageSize: 20 });

// 写：参数仍是 Orval 原生位置参数
await api.ruoyi.system.sysUserAdd({ userName: 'demo', roleIds: [2] });
```

### 9.1 这份配置由谁提供

**由宿主开发者手写，不是 AE 生成的。** 三条证据：

| 事实 | 证据 |
| --- | --- |
| CLI 只在**宿主根目录**找同名文件，找不到直接失败 | `ae/src/cli/openapi.js:12` `const configName = 'nds-api.config.json'`；`:78` `path.join(root, configName)`；`:82` `fail('Missing nds-api.config.json in …')` |
| AE 安装期**不生成任何配置** | `ae/src/install.js` 与 `ae/src/prompts.js` 都是空函数 `export default function () {}` |
| 提案已明确责任边界 | 提案 §3.1：「配置文件由宿主维护，`nds-api init` 可创建模板，其他命令不得静默改写它」；§1：「AE 只创建/更新明确标记为 AE 管理的生成产物，不静默编辑宿主手写文件」 |

所以责任划分是这样（**四类内容、四个来源，不能混**）：

| 内容 | 谁提供 | 载体 | 进 Git |
| --- | --- | --- | --- |
| **L1 意图**：连哪个后端、纳入哪些接口、输出到哪 | 宿主手写 | `nds-api.config.json` | 是 |
| **L2 命名覆盖**：想把某个 tag/接口改成什么名（**少量、可选**） | 宿主按需写，`nds-api pull` 给候选 | `nds-api.config.json` 的 `aliases` | 是 |
| **L2′ 全量锁定名**：313 个接口最终叫什么 | **工具生成**，人只读 | `.nds-api/baseline/<sourceId>/names.json` | 是（只读） |
| **L3 生成物**：mutator、barrel、`index.ts`、`$meta` | 工具生成，禁手改 | `src/api/**` | 是 |
| 凭据 | 环境变量，不落盘 | `headersEnv` 间接引用 | 否 |

关键点：**L2 是可选的少量覆盖，L2′ 才是全量事实**。宿主不需要手写 313 条别名——那是工具的活。

### 9.2 最小配置（能跑）与可选覆盖（想改名时才写）

最小可用配置只要 L1，别名一条都不用写，分组靠 §3 的 R3 链自动落地：

```json
{
  "version": 1,
  "sources": [
    {
      "id": "ruoyi",
      "spec": { "type": "url", "url": "http://127.0.0.1:8080/v3/api-docs" },
      "origin": "ruoyi",
      "grouping": { "by": "tag" },
      "output": "src/api/ruoyi"
    }
  ]
}
```

只有在"自动落地不好看/不稳定"时才补覆盖（RuoYi 里那 49 个中文 tag 就是典型）：

```json
{
  "version": 1,
  "sources": [
    {
      "id": "ruoyi",
      "spec": { "type": "url", "url": "http://127.0.0.1:8080/v3/api-docs" },
      "origin": "ruoyi",
      "grouping": {
        "by": "tag",
        "aliases": {
          "用户信息": "systemUser",
          "角色信息": "systemRole",
          "任务管理 控制层": "job",
          "个人信息 业务处理": "profile"
        }
      },
      "operationAliases": {
        "POST /system/user": "sysUserAdd",
        "GET /system/user/list": "sysUserList"
      },
      "output": "src/api/ruoyi"
    }
  ]
}
```

两段配置的差别就是"要不要人工干预命名"，其余完全一致。**没有 `operationAliases` 的接口照样生成**（走 §3.3 派生名），只是名字不如别名好看。

**构建期不声明 `origins[]`**（v1.3 删除）：`sources[].origin` 已经表达了"这个 source 绑哪个逻辑 origin"，再列一份 `[{ "tag": "ruoyi" }]` 没有任何独立信息；更糟的是运行期 `initNdsRequest({ origins: [{ tag, baseURL }] })` 里也有 `origins`，同名不同义，是主要混淆源。构建期只校验 `sources[].origin` 是非空合法标识符即可。

`nds-api init` 仅创建缺失的开发期 JSON 模板；已有文件原样保留，不下载/读取规范、不读下载凭据、不出接口建议。真实建议只由 pull 产生，完整命令及选择边界见 §15.9。模板须采用独占创建，不因检查后文件刚被宿主创建而覆盖它；并发创建时后到者报告“已存在”。不新增 force/merge/inspect，也不接管 install/invoke 的运行期模块模板。

**仓库里那份旧配置不作为设计输入**：现有的 `nds-api.config.json` 是旧 schema（单数 `source` + `kind`/`location` + `includeTags`），内容也是夹具用的（`id: "p0-sample"`、`location: "tests/fixtures/openapi-p0-base.yaml"`、`output: ".workbuddy/generated"`）。本契约的 `sources[]` + `spec` + `grouping` 是**新 CLI 的目标 schema**，阶段 A 冻结后由新实现直接落地，不需要为旧文件留兼容或迁移路径。

### 9.3 候选建议目录（Q11：既有决策收敛）

`nds-api` 的开发期建议统一写入**宿主根目录下 `.nds-api/suggested/<sourceId>/`**。别名候选保留既有 `nds-api.aliases.suggested.json` 文件名，完整路径为 `.nds-api/suggested/<sourceId>/nds-api.aliases.suggested.json`；operationPolicy/response 等既有建议也在此 source 子目录。sourceId 沿用配置的稳定标识，不以实际 origin 地址或机器目录命名。

建议文件可重建、**不入 Git、不自动生效**；宿主审阅后把所需字段片段采纳到根 `nds-api.config.json`，工具不自动合并或覆盖该手写配置。候选内容与适用规范的校验沿用配置参考 §10，本轮仅收敛位置与台账，不改变已有内容格式或新增命令。

`suggested/` 是配置建议；`candidates/` 是尚未采用的规范版本，二者不能混用。`.gitignore` 精确忽略 `.nds-api/suggested/`，baseline/reports 及 `src/api/**` 仍沿用既有入库规则，不整目录忽略 `.nds-api/`。仓库已存在 suggested 忽略项；宿主接入指南需显式列入该路径。生效配置留在宿主根，正式 API 留在 src/api，此约定不把它们迁入工具目录。

此前命令表已指定 suggested/source 路径，旧 §9.2 仅文件名与“Q11 同批定”是文档残留，不构成重新决策依据。状态收敛不等于新生成器实现验收，既有 E1–E14/AC-1–AC-36 不因此增加范围。

## 10. 历史差异表（仅追溯）

早期 v2.1 提案差异已回填现行文档，原表完整移至[生成工具历史资料 §10](../archive/request-api-ae-generation-research.md)。当前契约以已确认决定及各领域唯一语义来源为准，不再用“旧提案现状”描述当前方案。

## 11. 验收样例

| ID | 场景 | 期望 |
| --- | --- | --- |
| AC-01 | 正常 tag + 别名 | `api.ruoyi.system.sysUserList` 可调用，JSDoc 含四行来源 |
| AC-02 | 中文 tag 无别名 | 走 path 兜底得到 `system`，报告提示"建议补别名" |
| AC-03 | `operation.tags` 缺失 / 为 `[]` | 走 path 首段，不归 `default`；如 `GET /system/user/list` → `system` |
| AC-04 | 两个 tag 映射到同一 group | 生成失败，报错列出两个 tag |
| AC-05 | operation 名命中 `then` | 生成失败，提示配别名 |
| AC-06 | 后端 operationId 从 `add_7` 变为 `add_9` | diff 报 `RENAME`，生成函数名仍为 `sysUserAdd`，宿主零改动 |
| AC-07 | `tags[0]` 换序导致分组变化 | diff 报 `MOVE`，默认不迁移；`--accept-moves` 后迁移 |
| AC-08 | 两个 source 有同名 operation | 互不冲突（`api.a.x.foo` / `api.b.y.foo`） |
| AC-09 | path 带版本前缀 `/api/v1/orders` 且无 tag | 跳过 `api`/`v1`，分组为 `orders` |
| AC-10 | 根路径 `/health` 且无 tag | 分组为 `health`（单段可用） |
| AC-11 | 整个 source 无 tag | 仍为三层；报告提示设置 `grouping.by: 'path'` |
| AC-12 | `grouping.by: 'single'` | 全部归入 `default`，路径仍三层 |
| AC-13 | 无 `operationId` | 用 §3.3 派生名（`GET /orders/{orderId}` → `getByOrderId`），报告列出该接口 |
| AC-14 | 调用失败 | `ApiError` 含 `operation: 'sysUserAdd'`，不只是 `POST /system/user` |
| AC-15 | `api.ruoyi.system.sysUserAdd.$meta` | 返回六个定位字段加既定 summary（共七字段），且已 `Object.freeze` |
| AC-16 | OpenAPI 响应结构传到实际调用点 | 正反类型用例覆盖 nested/required/nullable/enum/array/组合/ref；已定义字段可访问，错误字段/错误赋值编译报错；不能返回 any，不能要求宿主补泛型/断言 |
| AC-17 | 无解包与 path/map 解包 | 同时生成 `TBody`/`TData` 并可导入；默认返回及完整模式的 body/data 与真实解析结果一致，分页 total/rows 不被无意丢失 |
| AC-18 | `withResponse` 在生成 API 与 http 上统一 | 字面量 false/省略返回数据，true 返回 HttpResult，动态 boolean 返回联合；重载经 mutator/bind/source/lazy 不丢失，不透传 Ky |
| AC-19 | 状态/媒体类型、无体、下载与错误响应 | 保留所有声明模型和成功状态关联；204 为 void，Blob/text 类型准确；错误模型有受控收窄路径，缺失/截断体不伪装类型，不把错误变成成功 |
| AC-20 | 两种模式的运行时与失败链一致 | 同一真实响应只请求/解码一次；原始 body 不被解包改写；HTTP/认证/解析错误及宿主策略已判定的业务失败均 reject；无策略不猜业务码，Q3/Q4、取消和响应头可见范围一致 |
| AC-21 | A/B/默认实例并发调用同一生成 operation | 地址、凭据、业务参数、响应和错误上下文各归正确实例；未初始化默认时显式工厂仍可用，不通过可变全局实例路由 |
| AC-22 | 错误实例状态及缺 origin | 无效/未 ready/已销毁实例、缺 origin 在 I/O 前报指定配置错误；默认实例即使健康完整也不能兜底 |
| AC-23 | 相同 origin/连接名与资源销毁 | 两实例队列、取消、私有刷新、重试及 SSE/WS 资源不串用；销毁 A 结束 A 的 pending 调用/连接且 B 继续，重复销毁安全，迟到回调不复活 A |
| AC-24 | 工厂/默认重建与同一实例多门面 | 多门面共享所传实例的资源；默认重建不改变旧显式门面，旧实例永久失效；新实例须重新绑定，销毁不清空共享认证 store |
| AC-25 | 实例工厂、source/lazy 与 Q6 类型 | 同一份生成代码/DTO完整复用，不要求手写路径；原始/投影/完整响应重载与错误保持；source 构建不依赖总默认门面，lazy 实现后模块共享但绑定缓存按实例隔离 |
| AC-26 | 目标浏览器最低版本与稳定版的真实生产产物 | 桌面 Chrome/Edge 119、Firefox 124、Safari 17.4 及验收时稳定版逐项留证；HTTP 认证/错误/分页/下载/Q6 结果、取消及 SSE/WS 实际收发/关闭满足契约；语法与依赖均可运行，未经验证不宣称通过 |
| AC-27 | 能力缺失与无副作用导入 | 缺 HTTP 必需能力初始化明确失败；缺 SSE/WS 仅阻止对应能力且无重连/凭据读取；公共核心和生成入口在 Node 22.22.2 可安全导入，无 DOM/认证/网络/实例副作用，未支持的服务端执行在 I/O 前明确诊断 |
| AC-28 | SSR 宿主的客户端专用接入 | Quasar SSR dev/production 构建及真实响应通过；服务器渲染不初始化业务实例/发 AE 请求，HTML 不序列化实例或凭据；客户端完成初始化后生成 API/HTTP/SSE/WS 正常，服务端预取仍不在范围 |
| AC-29 | 两个独立 bundle 借用主应用生成 API | 默认实例未初始化也可用；子应用卸载只结束自身请求/订阅，另一个继续；共享实例/store/刷新不被销毁，参数/响应/错误类型保持；主应用所有者最终清理资源 |
| AC-30 | 专属实例、多包边界与重新挂载 | A/B 同名 origin/连接隔离，销毁/热更新 A 不影响 B；重新挂载用新实例及新门面，旧绑定失败；共享模块实例与工厂组合可用，不兼容实例明确失败且无默认回退；结果不外推为特定框架/跨 realm 全面支持 |
| AC-31 | 宿主格式选择、最终路径及失败 | Oxfmt/Prettier 各验证最终路径 override/嵌套规则、明确忽略、工具缺失和非法配置；无宿主规范采用 AE 固定 Oxfmt，多体系不猜测，preview 不因临时路径被忽略而漏处理 |
| AC-32 | 跨系统稳定与重复生成 | 同快照/配置/名字映射/锁定工具在 Windows/macOS 输出字节一致；LF/UTF-8/路径符合约定，真实重复生成零源码/manifest diff，无时间/机器头，无变化不新增归档文件；不是只验证 Git 忽略换行后相同 |
| AC-33 | 保守差异分类与 Orval 边界 | toolVersion 变化不隐藏类型/参数/请求实现差异；纯打印相同才 FORMAT_ONLY，有效注释/导入顺序保留，不确定为 CODE_REVIEW；头稳定且无语义文本补丁，元信息只变化时不谎称重排 |
| AC-34 | manifest 完整与部分更新 | 文件/schema/hash/引用校验一致，无自身 hash 循环/秘密/机器信息；A 更新保留 B 的实际 profile，factory/index 等贡献 source 完整；manifest 不进入浏览器 bundle |
| AC-35 | generate 只读基线与预览 | 恢复完成后逐字节记录 baseline spec/names/meta，generate/其 preview 后完全不变且不读 candidate；preview 不替换正式代码/manifest，工具升级与 aliases/投影变化被报告，未支持能力不冒称通过 |
| AC-36 | 输出/manifest 事务及未知文件 | 对 apply/generate 的源码/共享根/manifest 安装边界中断并恢复；只得到可识别旧/新完整输出，generate 无 baseline 写入；格式失败/输入变化不触碰正式产物，未知文件不删除、未知 hash 停止并保留现场 |
| AC-37 | 默认保留原始业务响应 | HTTP 200 + code:500、code:401 或普通同名字段在无策略时正常返回完整 body；无 unwrap 不丢字段，204/text/Blob 按声明返回；核心 HTTP/网络/超时/取消/解析错误不被关闭 |
| AC-38 | 统一策略、局部替换与关闭 | 验证实例默认、source 默认、METHOD/path 例外及单次策略的固定优先级，省略继承/false 停止回退/整条替换；无逐接口配置义务，非法键/函数在对应验证边界诊断；不按 URL 猜 source |
| AC-39 | 状态优先级与 Q3 恢复 | 2xx 显式 business/auth/invalid 各自归类；HTTP 401 未明确映射不刷新、403/其他非 2xx 不能被 pass/成功码覆盖；未知/业务401不猜过期，显式 expired 仍须通过 Q3；认证重放最多一次，无第二条刷新链 |
| AC-40 | 策略与解包类型独立 | 开关/覆盖策略不改 TBody/TData/nullable/成功状态/withResponse 重载；unwrap 才同步改变运行结果及类型且保留 body；策略任意返回 DTO/Promise 编译不通过并有运行期诊断，不以 any/宿主断言掩盖 |
| AC-41 | 原始错误响应与异常策略 | 业务/认证/协议/策略配置错误保留投影前 response.body 与 status/headers/url；截断/解码失败明确 bodyState；非 2xx 不被解析/策略异常覆盖，2xx 非法 decision/throw 为配置错；序列化/日志不包含原始体、凭据或未脱敏 cause |
| AC-42 | 实例、调用与生命周期隔离 | 默认/A/B 同 operation 可用不同策略；局部 false/调用选项不串到其他请求，不修改在途映射；每响应一次分类，Q3 新响应另判；取消/销毁及迟到结果不被策略吞掉，工厂无默认回退 |
| AC-43 | 生成入口与手写 http 一致 | 默认/source/实例工厂及已实现 lazy 共用 evaluator；手写无规范返回 unknown，仅用默认/显式单次策略而不逆向找 source；两种 withResponse 模式不额外请求/解码，不把选项透传 Ky/fetch |
| AC-44 | 可选 helper 与协议边界 | JSON Pointer/严格 number-string 比较/成功码与认证类别互斥按契约验证；启用 helper 才对缺/错 code 判 invalid；text/Blob/void 不套 envelope；JSON 与下载媒体按既有解码契约处理、不猜误标二进制；SSE/WS 推送及标准 ticket 不被全局策略误处理；生成 JSON/快照/manifest 不存函数/业务凭据 |
| AC-45 | 分层 servers 与原文定位 | OpenAPI 3.0/3.1 根/path/operation 覆盖、全部候选/根默认/局部 EMPTY_OVERRIDE 及 Swagger 2 host/basePath/operation schemes 均保留正确事实和原始 Pointer；不选首项、不合并错误层级，不改变源绑定 |
| AC-46 | 集合、筛选与不确定性 | 多环境共享候选仅 info；可完整比较的接口组无共同候选才 warning；等价覆盖不误报；include 排除的业务接口不影响本 source；变量/本地相对/外部来源不足保持 partial，不凭示例值/名称/首段路径断言拆分 |
| AC-47 | 挂载路径及代理 | 直连与代理映射用不同公开前缀均可工作；重复完整路径段仅提示原始拼接结果，不改 path/baseURL；/api 与 /apiculture 不误匹配，路径编码/大小写不被粗暴归并；规范 server 解析不误用 operation URL resolution |
| AC-48 | 等级、记录与自主采用 | 七类 server code/level/analysis/来源/接口/建议动作符合 §0.4.2；info/warning 不加采用门禁、确认项或强制映射；只有按对应版本确认的规范错误阻断，3.0 SHOULD 不升级为 3.1 MUST；终端聚合且原文定位可追溯 |
| AC-49 | 命令及纯元数据变化 | check 一次退出、不建候选、不虚构未下载内容的具体变化；pull/diff 能显示仅 server 变化；generate/preview 只读恢复后的 baseline，不取远端/候选；完整规范/事务 hash 与旁路分析摘要不混用，不因 API diff 为空漏报或自动推进基线 |
| AC-50 | Orval 及准确类型隔离 | 真实锁定生成器输出不因 server 值/顺序/局部覆盖/变量变化而改变函数路径、模型或实例路由；必要的隔离视图不改 canonical/原文，不文本修补生成代码、不全树删 key；DTO 的 servers 字段及 Q6/实例/source 入口类型完整保留 |
| AC-51 | 无探测与凭据/来源保护 | 拉取/引用解析仍受原 allowlist；不向声明 server 发 API 探测或转发下载凭据；执行仅去所选 origin/auth，不自动建 origin 或回退 server；报告 URL/路径/描述无凭据和机器信息，旧基址不足标 partial，不以脱敏地址伪造原来源 |
| AC-52 | 新管线/宿主本地证据 | 用协议服务统计网络去向、次数及直连/真实代理映射，验证纯 server 变化的代码字节/manifest 元信息、非法规范失败后的正式产物保持及 Q6/E11/E12 兼容；只有实际验证才标通过，不以 URL 探针/文档/类型片段或旧候选替代，不进入 CI |
| AC-53 | 请求/响应方向与规则样本 | 按管线 §2.8 的 F01–F38 用真实新比较链验证成对预期；既有接口新增必填与全新接口分开，default 不抵消 required，nullable/enum/数值约束方向正确；规则/引擎版本固定并可追溯 |
| AC-54 | 引用、方言与分析覆盖 | Swagger2/OAS3.0/3.1 原文定位和有效使用位置正确，共享双向 ref 分别判断、递归有界；组合/对象/读写语义不足输出 REVIEW/partial，有效变化不静默遗漏；非法规范/必要 ref/生成不支持错误不因 partial 放行 |
| AC-55 | 有效 security 与宿主覆盖 | 按根/operation、AND/OR、匿名 []/{}、scope 和 scheme 注入信息比较整个表达式；收紧与放宽等级符合管线规则，单独呈现生成 policy，不能以 host 覆盖证明服务端兼容；不读凭据/刷新/探测服务 |
| AC-56 | 生成客户端及复现输入 | 区分 API/client/metadata；真实预演和宿主类型正反例验证导出、签名、TBody/TData/status/error 模型，配置 include 不冒充上游删除；缺历史非敏感输入明确 partial，不用当前配置伪造旧产物，联合 E11/E14 |
| AC-57 | 报告结构与跨字段校验 | reportVersion=1、schema 与结构正反例有效，summary/最高标签/去重数量、分项状态、初始化/纯生成、稳定 ID、增删文件 hash 与未知编号/版本读取语义符合管线 §2.9；schema 通过不代替语义校验 |
| AC-58 | 可操作提示与信息边界 | L1–L4 说明接口/符号、变化、影响前提、建议及原文位置；完整 JSON 不因终端折叠丢条目，无基线不称兼容、未预演不称宿主已检查；report 不泄露来源凭据/绝对缓存路径，server 诊断独立统计 |
| AC-59 | 本地引擎和分发 | 优先候选 oasdiff 经 Node22/macOS/Windows、离线/版本摘要及失败验证后锁定；AE 管工具分发，不要求普通宿主配 Go/Docker/全局工具，不进入浏览器；既有受控快照之外无额外文件/网络访问，失败不变成零问题成功 |
| AC-60 | 自主采用和既有工作流 | 新 CLI 本地验证 pull/diff/--code/apply/discard/generate/preview/check；BREAKING/REVIEW/partial 不新增严重度门禁或确认环节；技术错误照实处理，只有 apply 推基线，generate 不补写 meta；Q9/R9、事务与 servers/运行路由隔离保持，未执行不标验收，无 CI |
| AC-61 | A6 导出及声明 | 新 tarball 按 §15.2 逐符号核对 JS/类型/平台及禁止入口；root/core 复用实现、核心无 Quasar/Node 副作用，未实现不冒充导出；声明正反例只作契约检查 |
| AC-62 | 初始化及实例状态 | createNdsAPI 返回 ready Promise；同配置对象复用/并发、不同配置拒绝、初始化取消/失败清理/重建及旧引用失效；工厂/HTTP 的同步抛错与 reject 边界正确，无默认回退 |
| AC-63 | provider/scheme 首期范围 | 验证 Bearer、header/query key、Basic 编码、浏览器 cookie、已有 OAuth/OIDC access token 与 scopes；未支持协议/mTLS 明确诊断，OR 完整分支与 AND 冲突均在 I/O 前处理 |
| AC-64 | 两条认证链与 Q3 协作 | 验证要求/provider 独立、匿名/关闭继承、命名与 origin 许可、单次手工覆盖、fallback；一致快照、上下文订阅/epoch/version 条件发布及释放符合 Q3，不猜 JWT/scope/Cookie、不串用默认恢复上下文 |
| AC-65 | 返回/错误及高级辅助 | 验证 withResponse 状态关联、operation.isError 的身份/status/decoded 条件、机器 errorCode 与业务 code 分开；真实 helper 的固定输入/去重取消/batch 类型与行为一致，复用 E9/E11/E15 |
| AC-66 | 流式公共接口 | 新 SSE/WS 验证 connect/迭代/发送/关闭/错误与 unsubscribe，unknown 消息/decoder 不虚构类型；生成 .stream 非普通请求；ticket/握手/4401/4403 和资源归属符合协议，不产生未消费的额外 rejected Promise |
| AC-67 | install/invoke 幂等与首次准备 | Node22 干净 JS/TS 宿主在真实包下验证首次 prepare 无 jiti/tsconfig 循环、不依赖生成 API；仅建缺失模板、重复 invoke 保留已编辑文件，双后缀/缺失配置诊断正确，不拉取/采用规范或改手写 quasar.config |
| AC-68 | boot 顺序与 SSR | 标准字符串/对象入口去重、显式位置保留、默认追加/client-only 与冲突检查；configure 使用实际 context，必须 await ready，早调用明确失败；SSR 服务端零初始化/凭据读取/I/O，客户端接管及无源导入验证 |
| AC-69 | HMR/manual/多应用/卸载 | 初始化期间/ready 后 HMR 与迟到结果测试，仅释放 owned 实例；manual 不建默认实例，借用不销毁共享资源，uninvoke/remove 保留配置/API/基线，未处理宿主 import 不声称可直接卸包构建 |
| AC-70 | 跨平台与真实宿主证据 | Node22/macOS/Windows、含空格路径、干净 TS/JS 宿主、真实 tarball 和 templ 验证入口来源/默认+显式实例/认证与错误，复用 E8–E17；无环境保持未验证，不以声明或配置探针替代新实现，不进入 CI |
| AC-71 | 自定义 v1 入口与结构 | 本地/远端、format auto/显式、严格 JSON/重复键、版本标记/schema 闭合及编辑器定位隔离；D01–D08 与结构反例按原文正确诊断；不执行 TS/JS、不隐式加载外部引用 |
| AC-72 | 语义与引用 | N09–N20/I08 的跨字段检查、required/nullable/enum/约束、参数占位符、内联/共享/递归 ref 有界；语义反例结构通过但生成前拒绝，明确超限/unsupported，不删约束/降级 any |
| AC-73 | 转换等价与定位 | 同一 custom/native OAS3.1 样本的参数/认证/原始模型/响应行为等价，METHOD/path/引用保留；标准规范校验有效、位置映射指向原文件，补充字段标 derived，不改 examples/default 中的 ref 字符串 |
| AC-74 | 参数/媒体真实请求 | D02/D03/D04/D06/D08 验证 false/0/数组/空数组、GET/HEAD/204/205/304、JSON/text/binary/empty 与错误媒体；实际请求和生成类型一致，不仅校验规范结构 |
| AC-75 | Q6/Q13 精确消费类型 | 真实生成/宿主正反例验证必填/可选/nullable、分页/原始 envelope/显式 unwrap、下载 Blob/204、多状态、withResponse 和错误守卫；默认不判业务码、不要求宿主补泛型或断言 |
| AC-76 | 认证/路由/实例复用 | D05 与显式工厂验证 security 缺省/匿名/AND/OR、首期 scheme 矩阵与 resolver，CLI 不读 token；source→origin→宿主 baseURL/代理，输入 URL 不设运行路由，无实例/凭据串用 |
| AC-77 | 主动采用和来源/版本 | 本地编辑与远端变化经 pull/diff/--code/apply/discard/check；generate/preview 只用 adopted；inputAdapter/hash/位置/名字及转换器升级/格式切换可追溯，不重置基线；事务恢复和非敏感入库复用既有契约 |
| AC-78 | 失败诊断与产物保护 | N01–N21 的具体码/阶段/位置/建议与脱敏正确；非法输入/转换失败/预算超限保留旧候选及 baseline/names/meta/正式文件，不输出部分成功，不额外访问外部 ref，不把技术失败当 REVIEW 放行 |
| AC-79 | 混合 source 与自主采用 | 原生/自定义可共用 origin；同 source 等价路径拒绝，跨 source 重叠 REVIEW 且列双方，不隐式合并覆盖/反写配置/自动拆分/改认证，warning 不新增采用或 CI 门禁 |
| AC-80 | 新生成链/跨平台/templ | 锁实际 schema/converter/Orval/模板版本，在 Node22/macOS/Windows、离线/含空格路径、真实新包和 templ 验证 I01–I08；只有文档/schema/旧候选通过不计 E19 完成，未具环境保持未验证，无 CI |
| AC-81 | N/G/D 与确定性 | 固定基线/配置/工具、不同生成历史或干净 checkout 得相同 G；manifest/旧产物不能成为命名选择兜底，source+METHOD/path 身份和稳定锁不变 |
| AC-82 | alias 采用前后删除 | 显式 alias 在 preview/generate/apply 优先且无需重复接受；采用前删除回 N、采用后删除仍沿新 N；首次命名不要求接受参数，默认无旧名兼容入口 |
| AC-83 | 接受参数与两种事件 | 上游 RENAME/MOVE 默认保持，apply 两参数独立、组合、显式 alias 胜出及范围正确；generate/preview 带接受参数、reviewing/empty 生成均在安全校验阶段拒绝 |
| AC-84 | 纯命名候选与 noop | 规范不变但命名声明变化经 pull→diff→apply 锁定；删除已采用 alias 可为无代码变化配置候选；已采用上游规范却保留名字后不重复建议候选；只升级格式/生成器不强迫命名采用 |
| AC-85 | 最终映射与冲突 | alias 失配/非法标识/同组冲突均失败不丢接口，交换名字按最终全量映射检查；method/path/source 改变不猜迁移，显式 alias 和分组策略遵守现有字段范围 |
| AC-86 | 双视角报告与 manifest | N→拟采用名字与当前正式导出→拟提交导出分开；已生成新名后再锁定不重复虚报改码；manifest.namesSha256 记实际 G、未知历史明确 partial，不把 RENAME/MOVE 当后端路由变化或 FORMAT_ONLY |
| AC-87 | 输入快照与过期计划 | pull 冻结 generationInputs 与命名投影，apply 配置变更需重建候选；preview 后输入/基线/格式变动重新预演，不提交过期结果；缺历史不伪造，运行期模块/凭据不参与 |
| AC-88 | 类型/工厂/唯一导出 | 改名实际生成后 default/source/显式工厂与已交付 lazy 的参数/TBody/TData/withResponse/isError/meta 一致；真实宿主调用改名和非法访问正反例，不能以手写 DTO/别名表代替，复用 Q6/Q7 |
| AC-89 | 状态/失败/部分生成/恢复 | discard 不回滚配置或先前生成；部分 source 不误标他人名字；generate baseline/spec/names/meta 字节不变；生成物完整性失败/未知文件/中断按既定整套事务恢复，包含已生成后仅采用元信息；宿主调用错误按 C36 不阻断 |
| AC-90 | 新链本地证据 | 固定命名样本 NM01–NM24 用实际 CLI/Orval/宿主执行，Node22/macOS/Windows、真实 tarball/templ 和协议去向可追溯；记录未具环境，不以 JSON/schema/声明检查计 E20 完成，无 CI |
| AC-91 | 完整默认不要求解包 | 不配 response/unwrap 及空数组直接生成整个响应体、分页、数组/标量的准确类型；无需手工 DTO/泛型/断言；status 与 body.code 分开，默认不按业务码 reject，完整模式保留 body/data |
| AC-92 | 精确语法和严格解析 | UP/UN/strictJson 验证封闭字段、AND、always 最后、path/map 互斥、有限 glob/原名来源、Pointer 转义；重复 JSON 键拒绝，不把 schema 检查当语义检查 |
| AC-93 | 生成期匹配与原样返回 | US 固定样本验证 ref/inline/别名链/转换原名、大小写/字面 glob、可选属性、字典、顺序/遮蔽/未使用；不确定前序诊断，未命中原样是正常情况，不动态按 body 匹配 |
| AC-94 | optional/null/数组/未知 | 真实生成函数与响应验证合法 missing/null 传播、根 null、整数组/数字对象键及 unknown 叶子；不声明的路径/数组内部访问诊断，不丢 null/undefined、不伪造类型 |
| AC-95 | map 与组合关联 | map 创建自身键（含值 undefined）、不改 body、不读写原型；证明 allOf 约束，oneOf/anyOf 逐完整结果联合保留相关性，异形/复杂不支持明确失败，不据结构删字段 |
| AC-96 | 同源类型和运行时计划 | 实际 Orval+AE 类型关联/包装与运行计划来自同一中间表示；原始/投影模型/默认/full/工厂/source 及已交付 lazy 一致，无运行时全规范/glob或 URL 反查，不文本修补 Orval |
| AC-97 | 错误/策略/一次解码 | 默认/full 同失败；先解码保留 body→核心检查/可选业务策略→投影，API_RESPONSE_PROJECTION_INVALID 为 parse，原始体可读取且日志脱敏，无额外请求/重复读取；不宣称完整 DTO 校验 |
| AC-98 | 媒体和协议边界 | 逐成功 status/media 与原始模型关联，Blob/text/无 body/HEAD204、错误模型、SSE/WS 不误套 JSON 解包；自由 http 无规范不套 source 规则，范围/default 不假定精确状态 |
| AC-99 | 报告/只读基线/产物保护 | 实际报告 identity/选中/未匹配/跳过/遮蔽/失败及计数单位，保留原文和配置位置；投影差异不作 FORMAT_ONLY，generate/preview 不写基线，候选/失败/事务和 C33 命名边界保持 |
| AC-100 | 新链与宿主本地证据 | UI 样本用新 CLI/Orval/类型正反例/协议服务/真实 tarball 和 templ，在 Node22/macOS/Windows 留版本/命令/结果；缺环境明确未验证，不以结构 schema/文档/旧候选计 E21 完成，无 CI |
| AC-101 | init 只建模板 | 缺根配置只建模板且无来源读取/凭据/建议/生成；已有或并发创建的配置不覆盖，不接收 --source，不干预运行期模块；CL01–CL04 |
| AC-102 | 统一精确选择 | 六命令重复 --source/等号单值、去重/稳定顺序；未知/空/缺值/逗号/glob/位置选择在凭据/联网前拒绝，不用 origin/tag 或 lastSource 回退；CL05–CL12 |
| AC-103 | 默认范围与状态 | 默认 check/pull 全配置、diff/apply/discard 只待审项；无候选文本 noop；显式错状态整批失败，generate 默认全项 synced、显式局部只验选中项；CL13–CL18/CL26–CL28 |
| AC-104 | 读取与凭据隔离 | 只有 check/pull 读选定当前来源及必要受限引用；A 不读 B 来源/凭据；diff/apply 离线候选、generate 离线 adopted、不执行 runtime/provider/boot、不探测 server；CL19–CL22 |
| AC-105 | 一次性检查事实 | 本地/远端同口径、首次未采用、变化/未变/失败和本地配置变化分开；无常驻任务/候选/建议/代码发布，失败不伪未变；CL13/CL19–CL21/CL35 |
| AC-106 | 建议生产与有效性 | 仅 pull 产别名/policy/可选投影建议；摘要关联实际分析候选或基线，首次可用、过期提示、noop 可重建；不自动改根配置/猜匿名或强迫 unwrap；CL23/CL24/CL39 |
| AC-107 | 批次准备和保护 | 多 source pull/apply/discard/generate 先全部校验/暂存，任一失败不发布半批状态/正式代码；diff/check 可展示可用结果但失败退出，输入过期和候选保护不绕过；CL25/CL29/CL38 |
| AC-108 | 共享输出实际来源 | 只改 A 保留 B 的源码/真实 G/配置/profile/hash，不读 B 候选或未执行 alias；共享 root/manifest 计划唯一、类型检查完整、不误删未知或孤立产物；CL26/CL30/CL37/CL40 |
| AC-109 | 多 source 中断恢复 | 同项目锁＋有序 source 锁，批次参与/路径/旧新hash/暂存备份和提交状态；中断恢复整旧/整新、未知停止，不独立恢复参与项或跳过 B 遗留共享事务；CL31–CL34 |
| AC-110 | 报告与退出 | 0/1/2、严重度不阻断、单 source JSON 原 v1、零/多 JSON拒绝、stdout 不混日志；text/markdown 多项汇总、共享路径去重，无擅自 batch 协议；CL15/CL21/CL28/CL35/CL36 |
| AC-111 | 既定基线和生命周期 | apply 唯一推进选中基线；generate/preview baseline 字节不变，discard 不回滚配置/生成/清建议；删除配置 source 不自动删除历史；命名/类型/实例/事务保持；CL27/CL30/CL37 |
| AC-112 | 真实本地交付 | CL01–CL40 用实际参数解析/planner、CLI/Orval/文件/网络/中断故障注入和新 tarball/templ，在 Node22/macOS/Windows 留证；设计 JSON 检查不计 E22 通过，无 CI |
| AC-113 | 生成物强制校验 | 拟提交 source/DTO/包装/factory/共享入口与未选真实入口、实际 runtime 依赖一并校验；生成代码错误、缺导出/依赖或校验无法完成均退出 1，候选与正式输出/manifest/baseline 不被替换；不以桩/any/跳过声明校验掩盖；TV01/TV02/TV08 |
| AC-114 | 宿主可自主采用 | 生成物合法但旧调用引用已删除/改名接口或缺新必填参数时，报告影响；普通 apply 仍可完成、退出 0，无额外确认/绕过参数，不自动修改业务调用或伪造兼容 API；TV03/TV04 |
| AC-115 | 诊断归因 | 用同一宿主源码关联当前与拟提交 G，区分新增影响、宿主原有错误及无法归因；不只按报错文件位置判断，不把原有业务错误算 API BREAKING；输出相对路径/可用位置及建议，日志不含秘密/完整源码；TV05 |
| AC-116 | 未检查不等于兼容 | 宿主检查缺工具/配置不支持或未完成时明确 partial 和原因，不声称调用已验证、不单独阻断；生成物自身校验不可用仍硬失败，必要分析失败不借此放行；TV06/TV07/TV08 |
| AC-117 | 真实计划与只读预演 | diff --code 和 generate --preview 使用实际 alias/接受参数对应的新产物按最终路径检查；宿主错误不使预演失败，候选/正式输出/manifest/baseline 不被改写，不执行宿主模块/任意 scripts；TV07，联合 NM/CL |
| AC-118 | 批次和命令一致 | apply/generate 同一检查边界：仅宿主影响不剔除 source、不拆半批；任一生成物硬失败整批停止；generate 仍不写基线。报告 v1、0/1/2、格式/所有权/输入过期及恢复保护保持；真实新包/templ 验证后才计 E23 通过；TV09/TV10 |
| AC-119 | HTTP 留存接纳 | origin/实例双额度，含认证/join/退避/恢复等待；原在途 8 保持，容量不足拒绝新调用，不挤旧调用、不另建等待容量队列；RL01–RL04 |
| AC-120 | 计时与释放 | 累计排队预算与原总时钟不重置；重试释放在途但保留留存，取消/超时/销毁/迟到终止仅释放一次，未知副作用不变成未发送；RL05–RL08 |
| AC-121 | 控制及长连接移交 | 控制请求有限接纳、不突破在途；刷新无循环等待；SSE 建立后移交长连接额度、ticket HTTP 结束释放；RL09/RL10 |
| AC-122 | 配置和实例 | 统一默认→origin→句柄逐字段覆盖，总预算始终约束；有限正安全整数/关联校验，错误在凭据/I/O 前；多实例/连接/消费者计数与所有权隔离；RL03/RL11/RL28 |
| AC-123 | SSE 增量上限 | 跨 chunk、多事件 chunk、UTF-8、注释/id/retry/未结束行均有计量，单行/事件超限明确失败，无无界拼接或预解析副本；RL12–RL15 |
| AC-124 | SSE 背压与恢复 | 暂停读取、有限留存、停滞终止；空闲不误判，资源终止不自动重连，明确 gapPossible；Last-Event-ID 不作业务 ACK，显式 checkpoint/快照恢复；RL16/RL17/RL29 |
| AC-125 | WS 消费隔离 | 有界消费者/队列/待 next、延后解码；慢消费者终止不误伤健康者，连接级失败仅作用该连接；未订阅无隐式历史，async 回调不形成 SDK 任务池；RL18–RL21 |
| AC-126 | WS 发送额度 | UTF-8/view/Blob 大小与 bufferedAmount 同步检查；超限不调用原生 send，无 SDK 等待/离线队列；成功不等于 ACK，close 不撤回已有数据；RL22/RL23 |
| AC-127 | 心跳和恢复 | 心跳受预算，本地容量不报认证过期/服务端超时，不复用 4401/4403、不传非法关闭码；资源失败不走网络/认证自动重试重连；RL24/RL25 |
| AC-128 | 错误与日志 | 八类/业务 code/HTTP 原始体语义保持；资源码与 context.resource 准确，未发/可能已执行区分；toJSON 白名单无 consumerId/消息/凭据，宿主先识别机器码再忽略普通取消；RL26/RL27 |
| AC-129 | 有界留存观测 | 实例原始接收预算包含未处理片段和解析/共享引用，限消费者及监听；释放后自有计数回收；不声称宿主回调/浏览器内部及任意解码对象有精确堆保证；RL20/RL28/RL30 |
| AC-130 | 真实本地验收 | RL01–RL30 用新 runtime/.stream/实际新包/templ 与既定浏览器执行，记录有效 profile、资源/错误/请求/原生 send 次数与缺环境；仅类型/资料检查不计 E24 通过，无 CI；RL30 |
| AC-131 | SSE 留存与输入量分离 | 完整注释/未知字段处理即释放；重复 ID/类型替换不留历史，长期心跳不累计成超大事件；单行与组装 data 分别限制；RL31/RL32 |
| AC-132 | 底层存储记账 | 小切片仍持有大块则继续计完整存储，共享只计一次、最后引用才归还；复制核对新旧同时占用，不声称精确 JS 堆；RL33 |
| AC-133 | 分层终止 | 发送超限只拒绝本次，消费者失败只结束相应迭代/订阅，健康消费者继续；句柄级失败才 closed；RL34/RL35 |
| AC-134 | 连接所有权 | 首期每句柄独立连接；最后数据消费者退出才按规则关闭，初始未订阅与 error 监听区别；关闭后迟到 open/data/登记不复活；RL36 |
| AC-135 | 共享工作独立占额 | 取消单个或最后等待者只释放调用许可，已有工作及期限不重置；再加入复用原任务，未结束工作数量不超限；RL37 |
| AC-136 | 超时与物理完成 | 逻辑超时先失效发布权限、解除等待/期限并发取消；实际回调未 settle 继续占额，不用超时 race 结果冒充实际完成；RL38/RL39 |
| AC-137 | 失败记录有界保留 | 有效上下文记录有限且不 LRU/普通 TTL 淘汰失败版本；满额拒绝新登记，不清空后让旧 401 重启刷新；每上下文固定大小，无无限版本/body历史；RL40/RL44 |
| AC-138 | 版本与任务防迟到 | 同会话版本单调、失效 epoch 不复用，独立任务标识防旧结果进入新登记；当前版本已失败不盲目重放，运行中加入已有任务；RL41/RL42 |
| AC-139 | 销毁与 draining | 立即拒绝新工作并清活动资源/发布权限，未结束回调保留最小 draining 记账直到 settle；不虚报所有后台计数为零、不自动重建绕过；RL43 |
| AC-140 | 宿主与错误协作 | 无需逐接口登记；回调 Promise 覆盖真实生命周期、发布前同步核对；工作/上下文受限明确本地错误，保留本次真实失败上下文、可能已执行事实，不借缓存原始 body；RL44 |
| AC-141 | 可复现模型证据 | 仓库内有限模型/原生 SSE 探针和版本化结果可按 Node22 命令复现；记录规模/深度/变异反例、源摘要和范围，不依赖 /tmp 或宣称运行验收通过 |
| AC-142 | 真实收敛验收 | RL31–RL44 联合原 RL 与新 runtime/新包/既定浏览器/templ，注入取消/超时/迟到/登记竞争与不合作回调，验证计量/终止/恢复；未执行则 E25/AC 不计通过，无 CI |
| AC-143 | 浏览器统一阻断 | 生成 API/http/匿名 POST/下载在 301/302/303/307/308 的同源/跨源响应均不发第二跳；RD01/RD02/RD07 |
| AC-144 | Ky 最终适配 | 在 Ky HTTPError/解析前识别，Request 或选项 follow 不绕过，隐式重试关闭；RD04/RD05 |
| AC-145 | 准确错误和类型 | abort/API_REDIRECT_BLOCKED，无假 status/response；CORS 不可识别保持 network，default/full 同错误、已知返回类型不退化；RD06/RD10 |
| AC-146 | 恢复和生命周期 | 已识别阻断不刷新/重试/重连；SSE/ticket/WS 区别、批次及多实例资源归还/迟到不复活、写请求结果未知；RD08/RD09/RD26 |
| AC-147 | 下载默认与配置 | 默认 deny、显式 same-origin、固定 3 跳；非法字段/值/连接控制头发网前失败，不改运行期路由；RD11/RD12/RD23 |
| AC-148 | 逐跳授权和凭据 | 跨源/降级/端口变化/协议相对/userinfo/越权目标发出前拒绝；不借 source B、不随 ref 重绑 A 凭据；RD13–RD15/RD17/RD27 |
| AC-149 | 引用和离线生成 | 最终 URL 加版本化基址规则解析，冻结非敏感资源图；转换器/Orval 不独立联网，不把读取策略加入生成指纹；RD16 |
| AC-150 | 循环及总预算 | fragment 不绕过循环检查，最多 4 请求，链共 deadline、引用图共预算；响应取消/慢体/取消清理有界；RD18/RD19 |
| AC-151 | CLI 失败与状态 | 仅 check/pull 读取，技术失败退出 1、诊断脱敏；无半候选/基线/正式代码变化，批次复用安全发布；RD20/RD21 |
| AC-152 | 宿主和服务端 | 最终 baseURL/代理独立，401/403 非登录跳转、最终 SSE/WS/ticket 与下载显式授权，代理映射实测；RD22/RD24 |
| AC-153 | 敏感来源不落盘 | query/API key/headers/Location/userinfo 在错误日志、报告、候选、基线/manifest 均不泄露；无法无密冻结则失败；RD25 |
| AC-154 | 真实新包本地验收 | RD01–RD28 用同一新 tarball/既定现代及最低浏览器/真实协议与 templ 完成；缺环境列未验证，原始 22/17 探针不代替 E26，无 CI；RD28 |


## 12. Pont 对比（历史调研入口）

原 §12.1–§12.5 完整移至[生成工具历史资料](../archive/request-api-ae-generation-research.md)，仅用于追溯。新主线为 nds-api/Orval/Ky，不新增 Pont 生成器、兼容、迁移或验收要求；原文中的函数签名/旧决定不能覆盖 Q6/Q7/Q10/U14。

## 13. 一句话

**三层路径负责"读得懂"，barrel 的键映射 + `bind` 负责"改不坏、查得到"，`method + path` 身份负责"比得准"** —— 三者合起来，才让"知道接口来自哪个数据源、哪个分组、哪个接口"这件事既方便又不脆弱。

## 14. 变更记录

| 版本 | 变更 | 触发 |
| --- | --- | --- |
| v2.83 | SSE 物理握手和重连固定 no-store，普通HTTP保持原策略；alpha.12十一轮基础同页与共享所有权证据单列，不升级旧矩阵，无公共签名变更。 | 2026-11-26；专项实施 |
| v2.82 | 2026-11-22 | alpha.10 三种生产入口共 360 次导航、732 次请求。静态和 source 达标，实验 lazy 的绝对节省量差 197 B，full 首载超 2960 B，继续延期。 |
| v2.81 | 2026-11-22 | 同alpha.10两组各三轮512/8/64及32MiB/默认30秒通过，316HTTP/12WS、各7类型负例与8堆快照留证；所跟踪对象清理而有限窗堆仍增，长时平台期未验证。 |
| v2.80 | 2026-11-19 | 同alpha.10三个新安装/生成应用及四bundle严格类型/生产通过；Chrome11HTTP/1WS，三种single-flight卸载、共享物理SSE/WS与六次无效绑定隔离通过。原证据保留，完整资源/平台未验。 |
| v2.79 | 2026-11-19 | 同alpha.10四处独立安装/生成/严格类型与构建通过；SSR双模式12HTTP/2WS、独立三应用9HTTP/四实例隔离通过。原证据保留，共享刷新/物理流及完整资源/平台未验。 |
| v2.78 | 2026-11-17 | 同alpha.9四生成HTTP入口各12项行为及160突发接纳/取消/复用通过；69HTTP/2WS、无未捕获异常，7个共享类型负例通过。动态模块已静态引用，不算冷lazy；共享流缩小限额单列，完整跨协议组合/平台仍未验。 |
| v2.77 | 2026-11-17 | 同alpha.9重新生成313+3接口、四生产构建/360冷暖样本和732夹具请求通过；最终磁盘字节复核后静态/source达预算，lazy节省7999字节、full首载35724字节，两项未达，继续延期。保留首轮钩子计量失败，完整行为/平台仍未验。 |
| v2.76 | 2026-11-16 | 同alpha.9两独立Chrome进程完成180秒暖场/720秒观察，原600/720秒固定窗口：开启：本次JS/backing双窗口达标；从未开启：本次JS/backing双窗口达标；原生记录开启 21749→56400→104272；从未开启 0→0→0。保留沙箱首轮失败；完整长时/平台未验，SDK/归档/templ不改。 |
| v2.75 | 2026-11-16 | 同alpha.9重新生成四组探针、30快照与28类型负例通过；SSE/WS关闭后清队列、helper原ID/Map/Set释放、五轮混合190HTTP/130WS留证。堆仍增长，完整长时/平台未验，保留工具失败，不改SDK/归档/templ。 |
| v2.74 | 2026-11-16 | 补齐六个alpha.9探针各自的参数/原体/full/状态/错误模型类型正反例：每组7个负例严格通过，产物SHA不变；类型覆盖不再从刷新组外推，保留原始快照与门槛。 |
| v2.73 | 2026-11-16 | 同alpha.9六组真实生成/严格生产与Chrome调用、34快照及14图测试通过；旧体策略/交付0，原ID与Map保留链释放；512/8/64及32MiB/默认30秒各三轮通过。堆仍增长，资源窗口主要可见code浅大小增量，长期未验。 |
| v2.72 | 2026-11-16 | 同alpha.9三应用独立安装/生成、四bundle类型/生产与Chrome11HTTP/1WS通过；三种刷新卸载各single-flight，物理SSE/WS借用者释放与六次无效绑定零发网留证。完整平台/资源未验。 |
| v2.71 | 2026-11-16 | 同alpha.9新SSR dev/production服务端零凭据/I/O、客户端12HTTP/2WS通过；三个应用各自冻结安装/CLI生成/严格生产及浏览器9HTTP通过。保留404/缺LF失败及无锁恢复，完整平台和资源未验。 |
| v2.70 | 2026-11-16 | 同alpha.9新JS/TS安装、自动HMR/manual/销毁与卸载通过16GET/各21文件保护；templ双UI类型/生产/各8UI及各4请求、6生成器通过，6基线不变。完整资源/平台及同包SSR/多应用待验。 |
| v2.69 | 2026-11-16 | 保留alpha.8能力缺口，修复源码17项单测/656项回归通过；新alpha.9同包独立TS安装/类型/生产及Chrome23场景通过，Safari自动化阻塞，完整平台及新候选templ/生命周期未验。 |
| v2.68 | 2026-11-16 | 同alpha.8独立bundle补齐三种刷新卸载、共享SSE/WS消费者及真实2.0.0实例拒绝：四strict/生产构建、11HTTP/1WS通过，六次无效绑定零发网，最终连接归零。归档/SDK不改，完整平台仍未完成。 |
| v2.67 | 2026-11-16 | 同alpha.8新SSR宿主dev/production服务端零初始化/零协议调用，客户端12HTTP/2WS通过；独立三bundle借用取消/订阅、私有实例销毁/重新挂载通过9HTTP。保留安装/CSP/认证夹具失败，完整平台与E/AC未完成。 |
| v2.66 | 2026-11-16 | 同alpha.8开启Network组完成295轮暖场/1085轮720秒观察，52440HTTP/35880握手；双JS/backing窗口达标，但原生记录21691→101448持续增加，不宣称浏览器整体稳定。两组同输入/生成/dist/浏览器已核对，完整E/AC仍未完成。 |
| v2.65 | 2026-11-16 | 同alpha.8重新生成313+3接口并完成四生产构建、360冷暖样本/732协议请求；静态/source达本轮预算，实验lazy仅省8009字节且full首载35687字节，继续延期。SDK/归档不变，完整平台/资源验收未完成。 |
| v2.64 | 同alpha.8不开Network单组完成287轮暖场/1119轮720秒观察，53428HTTP/36556WS握手；600/720秒原门槛均达标。汇总本机矩阵，开启组/整夜/RSS及alpha.8入口冷暖仍未验。 | 2026-11-16；部分实施 |
| v2.63 | 同alpha.8全新JS/TS宿主均通过HMR/慢配置替换/manual所有权/默认销毁及真实卸载，16GET、各21个文件保护和迁移后构建留证；原资源宿主保留，完整平台/长期仍未验。 | 2026-11-16；部分实施 |
| v2.62 | 同alpha.8三轮32MiB/默认30秒通过：精确预算接纳、追加256KiB局部终止并复用，停滞约30002–30003ms且空闲不误判；18HTTP/12WS握手。消费者显式放宽，堆正增量/完整平台仍未验。 | 2026-11-16；部分实施 |
| v2.61 | 同alpha.8五轮流资源关联通过：190HTTP/130WS握手，16连接、16/64消费者、接收/发送边界与跨协议single-flight留证。堆仍正增长，32MiB/默认30秒及完整平台继续未验。 | 2026-11-16；部分实施 |
| v2.60 | 同alpha.8五source真实生成调用三轮512/8/64关联验证通过，293次HTTP；取消/逻辑超时不提前归还共享工作，认证失败记录满额不淘汰、失效后复用。完整流profile/长期/平台仍未验。 | 2026-11-16；部分实施 |
| v2.59 | 同alpha.8 HTTP2不同query三轮默认8/128/15000ms边界通过：24个超额拒绝、360个排队超时、24个在途取消，27次实际HTTP2请求；保留相同URL未达标及检查器失败，完整profile/平台仍未完成。 | 2026-11-16；部分实施 |
| v2.58 | 同alpha.8真实生成调用及16阶段堆阳性已分析：去重单个/全部取消、上下文释放和unknown显式同key重试通过原ID/Map/Set/网络对照；首轮失败12快照保留，完整资源/平台仍未验。 | 2026-11-16；部分实施 |
| v2.57 | alpha.8同SHA完成独立JS/TS安装/生成/Chrome自动boot、20份迟到响应快照和templ双UI类型/生产/UI/请求；旧体进入策略与最终交付均为0。alpha.7冻结，DEV-16/完整平台及资源矩阵仍未完成。 | 2026-11-15；部分实施 |
| v2.56 | 同alpha.7/Chrome十阶段迟到响应拒绝最终交付，但半响应旧体曾进入宿主策略；源码已补解码后会话/取消校验，45项恢复及639项完整回归通过。旧归档不变，修复后新候选/Chrome/templ仍待验。 | 2026-11-15；部分实施 |
| v2.55 | 同alpha.7/Chrome157.0.8103.52完成成功刷新与同实例上下文失效十阶段堆对照：成功Task释放，有效Record保留至失效；迟到回调阻断后Task/失效Record释放，同实例新会话调用成功。13项单测及旧HTTP/WS/SSE只读回归通过；幂等/去重、长期和平台仍未验。 | 2026-11-15；部分实施 |
| v2.54 | 同alpha.7/Chrome157.0.8103.52完成HTTP与刷新八阶段阳性：排队取消不发网，销毁调用终止与宿主回调实际结束分开，Task/Record原ID按阶段释放；10项单测及WS/SSE只读回归通过。成功刷新/上下文/整夜/平台仍未验。 | 2026-11-15；部分实施 |
| v2.53 | 整理11月12日SSE四阶段快照：state/hub/直接队列帧为0/0/0→1/1/3→1/1/0→0/0/0；原始弱候选0/10/1/1独立保留，模板不冒充消息，实际ID释放已核对。9项单测和WS只读复核通过；其他对象/平台仍未验。 | 2026-11-15；部分实施 |
| v2.52 | Chrome157同alpha.7完成WS堆指纹阳性/关闭/宿主释放四阶段：state/hub/frame为0/0/0→1/1/3→1/1/0→0/0/0，按实际ID验证；其他协议/平台仍未验。 | 2026-11-12；部分实施 |
| v2.51 | 延长暖场至至少180秒、观察至720秒，原门槛分别复核两个固定窗口；enabled：两个固定窗均达标（600秒=observed-window-plateau，720秒=observed-window-plateau）；never-enabled：两个固定窗均达标（600秒=observed-window-plateau，720秒=observed-window-plateau）。整夜/平台矩阵及完整验收仍未验证。 | 2026-11-12；部分实施 |
| v2.50 | 同alpha.7直接CDP三组各10分钟持续压力，开启组本窗未稳定、同页关闭组本窗JS/backing达标、从未开启组本窗未稳定；owner关闭Network回收记录、异会话关闭无效，整夜/平台/完整验收仍未验证。 | 2026-11-09；部分实施 |
| v2.49 | 同alpha.7实际三快照及非weak路径定位本批主要增长为浏览器Network记录和V8代码/分配元数据；六轮228HTTP/156握手归零，长期/平台与无泄漏证明继续未验。 | 2026-11-09；部分实施 |
| v2.48 | 同alpha.7实际Chrome补32MiB精确边界和默认30秒停滞/空闲对照；堆快照因自动审批额度限制未执行，保留链与完整校准待验。 | 2026-11-09；部分实施 |
| v2.47 | 同包真实Chrome两批各5轮流默认边界/原生发送/跨协议刷新及重复堆，Timing清理未消除增长；保留链/完整校准待验。 | 2026-11-09；部分实施 |
| v2.46 | 默认512/8/64、取消/超时/实际完成/失效的同包浏览器证据及离散堆补验；公开符号和容量不变，完整校准待补。 | 2026-11-09；部分实施 |
| v2.45 | 同包生产Chrome四入口/认证/错误及HTTP/SSE/WS局部资源边界补证；原有认证优先级和生命周期不变，不提前完整校准。 | 2026-11-09；部分实施 |
| v2.44 | 完整source实际生产/双顺序冷暖未支持纳入lazy，首期暂缓；保留目标签名和重新评估门槛，不改变SDK公共面或提前完整验收。 | 2026-11-09；部分实施 |
| v2.43 | 嵌套相关map与严格可选类型、range/default及非JSON/无体/错误/http边界补实测；不新增公共API或宣称新包/平台已验。 | 2026-11-08；部分实施 |
| v2.42 | DEV-14可选投影生成与运行、配置/原文定位和只读基线进入源码验证；补parse机器码附件，不改变默认完整响应或业务策略边界。 | 2026-11-08；部分实施 |
| v2.41 | DEV-13既定helpers/去重及幂等注入槽进入真实生成与HTTP源码验证；只记录局部证据，不改服务端持久化责任或A6签名。 | 2026-11-08；部分实施 |
| v2.40 | 既定/ws与标准ticket控制协议进入源码/Chrome验证；错误敏感字段与原生日志边界写明，无新增公共参数。 | 2026-11-08；部分实施 |
| v2.39 | 已知HTTP/SSE客户端类型比较、真实旧调用及TEvent分面补证；unknown不猜模型，无公共运行期ABI变更。 | 2026-11-08；部分实施 |
| v2.38 | 生成.stream三入口/参数/身份与实际宿主/CLI新增证据；消息unknown，SSE比较partial，完整流/新包/平台待验。 | 2026-11-08；部分实施 |
| v2.37 | DEV-12直接SSE入口与有界消费者新增源码证据；不改变冻结ABI，生成.stream/WS/安装/平台/templ仍待补齐。 | 2026-11-07；本机部分实施 |
| v2.36 | DEV-11安装钩子/自动客户端boot、manual、HMR/租约与文件保护补本机同tarball证据；boot使用宿主@别名，未实现流入口不挂空壳；完整E18/平台/templ待验。 | 2026-11-07；本机实施 |
| v2.35 | DEV-10 HTTP single-flight、会话/版本、实际工作占额及安全重放补实际源码/生成宿主证据；不新增公共签名，跨流/新包/平台待验。 | 2026-11-07；本机实施 |
| v2.34 | DEV-09要求/材料分链、完整分支/adapter、真实scheme来源及宿主调用追加本机证据；无新公开类型/配置，恢复/平台/安装未验收。 | 2026-11-07；源码阶段真实验证 |
| v2.33 | E17本地F样例、真实三方言生成/宿主及故障/禁网证据；历史成对缺输入仍可比较API并提示未知，无新参数或门禁。 | 2026-11-07；跨平台/新包与全部E/AC仍待验收 |
| v2.32 | 关联已知HTTP生成ABI完整客户端比较：四入口、参数/返回/错误及DTO消费的本机证据，原文/生成位置与分析状态分开，不改运行时ABI或采用门禁。 | 2026-11-07；本机源码/类型/协议验证，整轮验收未完成 |
| v2.31 | 关联方向性报告/准确类型与真实生成调用的本机证据；原文位置与canonical字段证据分开，未完成完整E17/新包/templ，不改公共ABI。 | 2026-11-06；本机部分验证，完整验收未完成 |
| v2.30 | 生成请求的参数/字段编码进入本机实现：准确类型、私有预编码查询、认证追加、参数/表单错误定位；明确Cookie/分部头等浏览器限制，关联真实验证。 | 2026-11-06；无新公共选项/符号，安装/平台仍未验收 |
| v2.29 | Q6/R1多媒体响应的本机实现：逐媒体联合、状态/无体、真实解码和错误守卫同源检查；明确参数化声明失败与新包/平台未验范围。 | 2026-11-06；既定准确类型边界，无新公共符号/配置 |
| v2.28 | Git LF目标进入本机生成/采用实现：项目持久化与实际工作树双检查、基线/报告路径、快照/profile/事务及无Git恢复边界，新增诊断与证据；完整E14/安装/平台仍待验。 | 2026-11-06；Q9既定边界的实施细化，无新命令/JSON字段 |
| v2.27 | 用户确认缺省规范内部ID按完整路径派生、公开API继续分组短名；补来源/全局冲突/共享Path Item和只读生成边界，关联本机真实生成证据；不计完整交付。 | 2026-11-06 用户确认；规范化R3细化，不是红队R3-3 |
| v2.26 | 用户采纳 R3-3/C39：浏览器统一阻断、Node 默认拒绝及显式同源逐跳读取；同步错误/宿主/服务端与 RD01–RD28、AC-143–AC-154/E26，持久化协议探针并区分待验收，不开始 SDK 实现或 CI。 | 2026-11-05 用户确认；声明/协议证据不计新实现验收 |
| v2.25 | 用户采纳 C38，认证恢复与销毁精确区分调用/实际工作/失败记录；首期独立句柄连接、分层终止、预算及错误声明同步，新增 AC-131–AC-142/E25/RL31–RL44。证据是有限模型而非实现验收，无 CI。 | 2026-11-04 用户采纳三项收敛规则；新 runtime/templ 未验收 |
| v2.24 | C37 有界资源扩展：公共面引用独立资源契约，core/streams/errors 可选配置、机器码/脱敏上下文和符号清单同步，新增 AC-119–AC-130/E24/RL01–RL30；八类错误/响应与旧决策保持，无实现或 CI。 | 2026-11-04 用户采纳 R3-2；新 runtime/templ 尚未验收 |
| v1 | 三层命名空间、R1~R6、锁定 + RENAME/MOVE、可发现性四层 | 用户要求"调用点读出数据源/分组/接口" |
| v1.1 | ① §7 改为"键映射 + `bind` 元数据绑定"，新增 §7.0 说明纯 re-export 为什么做不到 `$meta` / 错误名；② §3 新增 §3.3 无 operationId 的派生命名（吸收 Pont `getIdentifierFromUrl`）；③ 新增 §12 与 Pont 的实证对照，含 RuoYi 快照上"丢 32 个接口""mod 名退化成长 Javadoc"两处实测；④ AC-13 改判据，新增 AC-14 / AC-15 | 用户要求"先调研 pont 如何做的，再看当前是否合适" |
| v1.2 | ① 新增 §9.1「这份配置由谁提供」：宿主手写、AE 安装不生成（附 `ae/src/cli/openapi.js` / `ae/src/install.js` 证据），给出 L1/L2/L2′/L3 四类内容的归属表；② §9.2 拆成"最小配置"与"可选覆盖"两段，别名表明确为可选；③ §5 补解析优先级 `别名 > 基线锁定 > 派生`；④ `nds-api init` 行为边界（只建模板 + 出候选，不改写已有配置） | 用户提问"`nds-api.config.json` 这个是由谁提供的" |
| v1.3 | ① 新增 §0「端到端流程」：两份配置的分工表、四步流程（写配置 → 生成 → boot 初始化 → 调用）、`initNdsRequest` 的准确定位、`{ origins, auth }` 释义、时序图、五个常见误解；② **删除构建期 `origins[]`**（与运行期同名不同义且无独立信息）；③ 提案 §4.2 的 `configureNdsRequest` 统一为 `initNdsRequest`，示例改为三层位置参数；④ 新增 §0.4.1「`baseURL` 怎么填」：拼接公式与三条规则（含 `new URL` 陷阱）、四种可填形态、dev-proxy 用法与 rewrite 一致性要求、不能填的四类值、与 `servers` 的关系、多环境三方案、运行期校验 | 用户要求核对流程；随后追问 `baseURL` 如何填写、能否用 dev-proxy |
| v1.4 | ① **`apply` 定为默认推荐路径**（Q1 决策 B）：Step 2 改为 `pull → apply` 两行，`diff` 保留为"想看细节时插入"、`generate` 保留为"按基线重生成"；② 新增 §0.2「命令一览」七命令表（读什么 / 写什么 / 是否推进基线）；③ 明确两条分工：`apply` 走"远端 → 代码"、`generate` 走"基线 → 代码"（**`generate` 永不读候选**）、`discard` 是 `apply` 的反向操作；④ §0.1 表与 §0.5 时序图同步 | 用户采纳 Q1 选项 B |
| v1.5 | §0.4 补认证优先级链的指向：单请求 > `operationPolicy` > operation.security > root security > origin 默认 > 未声明 fail closed；说明 **origin 级是默认值不是覆盖**，在"规范零 security 声明"的后端上效果等于"全部按此默认值"。完整论证见新建的[《`operationPolicy` 设计阐述》](../archive/request-api-ae-operation-policy.md) | 用户采纳 Q2 选项 A |
| v1.6 | §0.4.1 修正 `baseURL` 的"不含业务路径"表述：改为"不含**单个 operation 的路径段**，但**可以含所有 operation 共享的前缀**"，并给出两类来源（规范 `servers[].url` 的挂载前缀 / 部署侧反代前缀）与 RuoYi vs Petstore 的对照；可填形态表新增"含规范挂载前缀"一行。原因：Petstore 的 `servers = [{ url: '/api/v3' }]` 且 paths 是 `/pet`，漏掉这层会全部 404 | 用 Petstore 做第二个实例时发现 |
| v1.7 | ① §0.4 **内联认证七层优先级链**（原来只有一个指向 `operationPolicy` 文档的链接）：单请求 > policy > operation.security > root security > origin 默认 > 未声明 fail closed；补"policy 在 spec 之上、origin 在 spec 之下"两条、`{ auth: 'none' }` 在零 security 后端上等于"全部匿名"的原因、`auth` 必须生成期固化（禁止运行时按 url 反查）。② 因 `operationPolicy` 文档已归档（结论全部吸收进本文与配置参考），上游链接改指归档路径 | 文档收敛：11 份架构文档 → 6 份 |
| v1.8 | §8 ② 补齐 JSDoc 首行名的**来源与依据**：取 `operation.summary` 而非 `description`（RuoYi 实测 281/313 有干净短句，`description` 是含 `<br><h3>访问权限</h3>` 的完整 Javadoc，进 hover 会变成一串标签）；补 32/313 无 summary 时的降级（派生名 + path）。§8 ③ 的 `$meta` 增加 `summary` 字段——断点里不用反查 path 就能看懂是哪个接口 | 用户澄清"本意是接口返回的结构体在生成 API 时能有便捷提示"：当时强调 JSDoc/$meta；其中将返回字段提示归因于它们的说法，已由 v2.5/Q6 更正为 TypeScript 模型与函数签名的完整传递 |
| v1.9 | 构建期 CLI 限定为开发者本地操作，删除 CI 执行路径；将待决策引用范围同步为 Q3–Q13。 | 用户确认变化治理不进入 CI |
| v2.0 | `apply` 改为事务日志 + 备份 + 自动恢复协议；不宣称生成目录与 baseline 是跨目录原子操作。 | 评审指出进程在替换输出后、写入 baseline 前崩溃会留下不一致状态 |
| v2.1 | §0.7 冻结 WebSocket ticket HTTP 错误码、握手前不可判定失败、`4401` 过期认证、`4403` 无权限和有界重连的错误语义，并指向服务端契约；明确 `401` 需通过 `AUTH_EXPIRED`/`AUTH_INVALID` 区分原因。 | 用户要求给出可行方案并完成服务端契约 |
| v2.2 | §0.8 冻结 Q3 受控认证恢复：默认关闭、上下文隔离、会话/凭据版本、single-flight 回调及失败处理、安全重放与请求体约束；同步 HTTP/SSE/WS 协调及一次性 ticket 独立获取边界。 | 用户采纳 Q3 漏洞审查后的完整方案并要求整理入文档 |
| v2.3 | §0.9 冻结 Q4 操作上下文/helper、跨调用复用与重试限制；明确服务端 key 作用域、并发原子处理、内容冲突、结果重放、故障恢复和过期协议；新增本地验收 E9。 | 用户要求补齐 Q4、同步文档并明确服务端幂等契约 |
| v2.4 | §7.2 冻结 Q5 静态 API、source 独立入口与无 Proxy 的显式 lazy 预留，明确依赖方向、类型/元数据、缓存/错误与运行时边界；首期 lazy 依据 E10 生产构建比较，撤销未经测量的 100 KB 性能推断。 | 用户确认 Q5 方案并要求同步文档及修订记录 |
| v2.5 | §0.10 冻结 Q6：生成 API/http 默认准确数据、可选 HttpResult（body 原始体/data 投影/status/headers/url）；保留双类型视图和重载，新增 AC-16–AC-20/E11 硬验收，纠正完整响应只在 http 的旧限制。 | 用户要求原始响应/解包结果准确提示并同步 Q6 及修订记录 |
| v2.6 | §0.11 冻结 Q7：默认单实例多 origin，高级正式 createGeneratedApi(instance)；明确实例贯穿执行链、禁止默认回退、资源归属、销毁/重建、Q5/Q6 兼容，共享工厂/适配由工具托管并纳入恢复，新增 AC-21–AC-25/E12。 | 用户要求按 Q7 修订版同步文档、验收和修订记录 |
| v2.7 | §0.12 冻结 Q8 方案 B：现代桌面浏览器兼容目标、SSR 宿主仅客户端接入、显式工厂的同页多应用；明确借用/专属实例所有权、卸载重建与版本边界，暂不支持服务端 SSR 请求及特定微前端框架完整适配；新增 AC-26–AC-30/E13。 | 2026-10-25 用户要求补齐 Q8，并同步文档、本地验收和修订记录 |
| v2.8 | §7.3 冻结 Q9 方案 C，§7.4 补齐 A4：宿主优先/固定 Oxfmt 兜底、最终路径预览格式化、稳定头/LF、受管清单及 manifest v1；允许受控格式化、禁止语义改写，保守分类，generate/preview 不修改基线，新增 AC-31–AC-36/E14，无 CI。 | 2026-10-25 用户确认 Q9 方案 C，并要求补齐 A4、契约、本地验收与修订记录 |
| v2.9 | §1.1 固定 Q10：zy-api 仅作产品参考，不提供映射/迁移指南/codemod/旧调用兼容及迁移验收；A8 撤销，§12 对照保留研究定位，新架构本身的稳定性/类型/变化治理不变。 | 2026-10-25 用户明确“仅做产品参考，不用考虑迁移问题” |
| v2.10 | §9.3 收敛 Q11：沿用 .nds-api/suggested/sourceId/nds-api.aliases.suggested.json，不入 Git、不自动生效；修正旧 §9.2 文件名示例，生效配置/规范候选/基线与生成产物边界不变，不新增实现范围。 | 2026-10-25 用户指出 .nds-api 路径已有决策，不应重复征求选择 |
| v2.11 | §0.13 冻结 Q13：默认原始响应、宿主运行期可选策略、统一/局部替换与关闭、分类/解包独立、错误上下文及类型边界；修正 HTTP 错误优先级，新增 AC-37–AC-44/E15 本地验收，无 CI。 | 2026-10-26 用户确认该边界，要求同步契约、宿主示例、验收和修订记录；实现待执行 |
| v2.12 | §0.2 冻结 Q12：首期只做手动一次性 check，不提供 --watch/后台轮询/周期提示；明确检查失败、错误参数和退出/不改基线的本地验证，Q1–Q13 决策完成但 A6/A11 与实现验收未完成。 | 2026-10-26 用户确认先不做周期检查；不引入 CI |
| v2.13 | 同步 A11 已完成的四项结论/依据入口与 U14-1–U14-4 未明确细节，A 待补文档仅 A6；不新增公共 API、source 自动路由或旧评审分类规则，不改变已定 Q/C 及验收语义。 | 2026-10-26 用户要求按最新决策补齐 A11，未明确细节单列；新实现未验收 |
| v2.14 | §0.4.2 冻结 U14-1 分层/集合 server 诊断、七类 code/等级/最小记录、条件前缀提示和生成/路由隔离；修正 §0.4.1 绝对前缀推断，新增 AC-45–AC-52/E16 本地验收，不新增运行时映射或 CI。 | 2026-11-01 用户采纳并要求补齐；仅目标契约，未实现/联调 |
| v2.15 | U14-2/C30 已由用户确认，完整方向性规则/报告 v1/schema/样本集中 spec 管线 §2.7–§2.11，ServerDiagnostic 外壳引用同步；新增 AC-53–AC-60/E17，保留 Q9/R9/自主采用与只读基线，无 CI。 | 2026-11-02 用户要求补齐并同步文档；本地引擎/生成器/templ 新实现尚未验收 |
| v2.16 | 用户确认 U14-3，§15 与八份声明附件冻结 A6 符号/类型、双认证链与首期矩阵、自动客户端 boot/default/manual/所有权及 CLI 参数；清理旧 provider/六字段/待冻结表述，新增 C31/AC-61–AC-70/E18，A6 文档完成、仅余 U14-4，无 CI。 | 2026-11-02 用户要求固化方案；新实现/安装/templ 联调尚未验收 |
| v2.17 | 用户确认 U14-4，§16 链接精确 JSON v1/schema/映射/范围/诊断与样本，复用 Q6/Q7/认证/采用主线；新增 C32/AC-71–AC-80/E19，A/U 待补归零，无新 runtime 导出和 CI。 | 2026-11-02 用户要求仅补契约/样例；转换/生成/宿主未验收 |
| v2.18 | 全量整理阅读/语义归属与历史边界，旧差异/Pont 调研移归档；修正两 tag 同别名样例、无 tag 兜底、自由请求 origin 无需虚构 source、字段术语及旧实现物理假设；U15 命名/投影/CLI 缺口单列而不擅自冻结，不改 C/AC 或开始实现。 | 2026-11-02 用户要求完整梳理重构文档；本地实现验收仍待执行 |
| v2.19 | 用户确认 U15-1/C33：§5 冻结锁定/有效/建议名字、显式 alias 与接受参数边界、采用前后删除行为；只读 generate、纯命名候选及双视角报告由管线接入，manifest 只记实际 G；新增 AC-81–AC-90/E20，U 仅余 U15-2/U15-3，无 CI，未开始实现。 | 2026-11-02 用户确认方案；新命名/生成/采用与 templ 未验收 |
| v2.20 | U15-2/C34 按用户确认收敛：默认完整响应自动提示、unwrap 仅为可选高级投影；§0.10.2 优先无配置例子，§0.10.7 指向唯一语法/编译及机器附件，登记 AC-91–AC-100/E21。仅 U15-3 未明确，无 CI，未开始实现。 | 2026-11-03 用户确认；新生成链/runtime/templ 未验收 |
| v2.21 | 用户确认 U15-3/C35：§15.9 冻结模板 init、pull 建议、六命令 --source/默认与状态、读取/单 source JSON 和退出码；批次/恢复由管线 §2.14，新增 CL01–CL40/AC-101–AC-112/E22；A/U 为 0，新实现未验收，无 CI。 | 2026-11-03 用户确认；尚未实现新 CLI/恢复/templ |
| v2.22 | 再次一致性核对并接入全新 architecture-proposal v3.0：以 C31/A6 纠正旧主稿流接口残留，明确 SSE 标准游标/终止、消息/ACK 与安全重试边界，声明/API/验收编号不变；v2.28 已归档，无新增产品决策/实现或 CI。 | 2026-11-03 用户要求核对并重写架构稿；产品 E/AC 仍待验 |
| v2.23 | 用户采纳红队第一项，登记 C36/AC-113–AC-118/E23；生成物完整性硬阻断、宿主类型影响仅报告，统一 CLI 成功/失败和预演边界，算法指向管线 §2.15；report/manifest v1、runtime ABI 和原验收编号保持，无 CI。 | 2026-11-03 用户确认；新 CLI/Orval/templ 尚未实现验收 |

## 15. A6：公共符号、认证范围与 Quasar 装配（U14-3/C31）

本节是 **2026-11-02 用户确认的目标契约**。A6 文档清单完成，U14-3 转入实现/验收；不代表 ae/package.json、现有候选包或 boot 已提供这些导出。已确认的 Q3–Q9/Q13、U14-1/U14-2 保持。用户继续通过 nds-api 生成 API，Orval 提供内部生成，Ky 承担底层 HTTP；本节不引入 CI。

### 15.1 如何读符号清单与声明附件

FROZEN 表示本轮已确定名称、类型或语义，仍须新实现验证；TBD-A 只表示明确交给实验确定的交付排期/物理装配证据，不允许实现者自行改变已定签名；OUT 表示不提供的公共面。lazy 的契约可 FROZEN、首期交付同时 TBD-A/E10；U14-4 自定义输入已在 §16/独立契约明确，仍不属于 A6 运行时类型；E19 待执行。

AR-03 职责评估：Q6 响应/错误、Q7 实例工厂与 U14-3 的认证/boot 都依赖同一执行上下文。完整语义只在本契约维护，可编译声明附件维护唯一精确类型；提案留结论、指南给接入步骤、配置参考只讲生成字段、spec 管线只讲绑定/比较输入、台账统一状态。声明附件按 core/auth/errors/policies/helpers/streams/generated/quasar 拆分，核心不引入 Quasar，关联均为 type-only；不是八个新产品包，不复制八份实现。旧节中的类型片段为说明摘录，正式签名以附件为准，检查须验证摘录未改变既有语义。

| 声明附件（设计 v1.0） | 唯一职责 |
| --- | --- |
| [core](./request-api-ae-public-core.d.ts) | 默认/显式实例、配置、HTTP 与 withResponse 重载 |
| [auth](./request-api-ae-public-auth.d.ts) | scheme/凭据/provider、双层策略、Q3 上下文与恢复 |
| [errors](./request-api-ae-public-errors.d.ts) | 八类错误、机器码/业务码、响应、守卫与序列化 |
| [policies](./request-api-ae-public-policies.d.ts) | Q13 已定策略及 createBusinessResponsePolicy |
| [helpers](./request-api-ae-public-helpers.d.ts) | Q4 上下文、显式去重与 batch 保序结果/重载 |
| [streams](./request-api-ae-public-streams.d.ts) | SSE/WS 连接、消息、ticket、取消和监听释放 |
| [generated](./request-api-ae-public-generated.d.ts) | 生成 operation/流/元数据和类型关联支持契约 |
| [quasar](./request-api-ae-public-quasar.d.ts) | 宿主配置工厂与 default/manual 装配 |

这些 .d.ts 是设计资料，不编译进当前发布包；不能从 docs 反向导入产品。声明检查只验证类型形状，真正 exports、运行时实现和 tarball 装配另按 E18 验证。没有导出的内部队列/执行器不构成宿主 API；正式发布时声明应从对应实现生成并与此契约核对。 类型正反例见[可编译样本](./request-api-ae-public-api.examples.ts)。核心按 NodeNext/strict/skipLibCheck=false 检查；Quasar 配置按实际宿主 Bundler 解析和锁定 BootCallback 检查，不能将一种模块解析环境的结果外推到另一种。

在本仓库根目录，先按 README 使用 Node 22/固定依赖，再执行以下声明样本检查；预期退出 0，全部 @ts-expect-error 反例都必须产生相应类型错误，否则 TypeScript 会报未使用指令：

```sh
node node_modules/typescript/bin/tsc --ignoreConfig --strict --noEmit --skipLibCheck false --target ES2022 --module NodeNext --moduleResolution NodeNext --lib ES2022,DOM,DOM.Iterable docs/development/request-api-ae-public-api.examples.ts
```

该命令不运行示例，不调用 API、不连接服务，也不执行安装。Quasar 配置消费另按实际 Bundler 上下文检查，真实安装/SSR/HMR 仍须 E18。

### 15.2 包入口逐符号清单（P = quasar-app-extension-nds-request-api）

| 入口 | FROZEN 的值符号 | 类型/约束与平台 |
| --- | --- | --- |
| P | initNdsRequest、getNdsRequest、getNdsRequestState、destroyNdsRequest、createNdsAPI、createHttp、http | core 附件；HTTP 执行限 Q8 浏览器，导入无初始化副作用；NdsAPI 为实例类型，不增加公共 new/initialize/ready 三套路径 |
| P/core | createNdsAPI、八类错误及 ApiError | 显式实例的精简入口；重导出相同实现，不创建第二个默认实例；不导出默认 init/get/destroy/http |
| P | ApiError、ApiConfigError、ApiAuthError、ApiHttpError、ApiBusinessError、ApiNetworkError、ApiTimeoutError、ApiAbortError、ApiParseError | errors 附件，含 RedirectFailureDetails 类型；纯构造/守卫可在导入安全环境使用，网络行为仍限客户端 |
| P | createBusinessResponsePolicy | policies 附件；可选、同步、无默认业务码，不修改返回类型 |
| P | createOperationContext、allSettledLimited | helpers 附件；上下文绑定实例/目标/主体/输入；batch 不承担服务端事务 |
| P/auth | createBearerAuthProvider | auth 附件；创建 helper 不读取 token，真正读取在请求/显式上下文协作节点；不触发登录/刷新 |
| P/sse | createSseClient | 仅重导出 streams 中 SSE 相关类型；客户端创建，connect/迭代才连接，不因 import 初始化 |
| P/ws | createWsClient | 仅重导出 streams 中 WS 相关类型；每次连接取新 ticket，不能注入握手任意 header |
| P/generated | operationTarget | 生成支持协议的唯一 symbol；同时导出 generated 附件类型，不导出宿主 DTO 或 raw Orval 函数，不新增 source 注册表 |
| P/quasar | defineNdsRequestConfig | quasar 附件；只有该子入口引用 Quasar 类型，core 不依赖它；helper 不执行 configure |
| P/quasar/boot | default boot | Quasar 集成入口，不是普通业务门面；唯一默认自动初始化实现，server:false |
| Node 集成路径 | src/index.js、src/install.js、src/uninstall.js、src/prompts.js 的 default | 保留 JS 脚本与对应可解析 package 子路径，供 Quasar 发现；不是浏览器根 exports，不能执行宿主 TS/认证模块 |
| bin | nds-api | 七命令，无 browser import；报告 v1/schema 由 spec 管线定义，不另许诺 Node 编程式生成 API |

完整导出类型也按附件逐个登记：P/P/core 导出 core 的 HttpMethod、Decoder、Unsubscribe、InitializationState、InitializationOptions、HttpQueueLimits、ReceiveBufferLimits、SseResourceLimits、WsResourceLimits、OriginStreamLimits、StreamResourceLimits、HttpResourceLimits、SharedWorkLimits、AuthContextLimits、ResourceLimits、OriginConfig、RetryPolicy、NdsRequestConfig、HttpResult、RequestOptions、QueryValue、QueryParams、HttpRequestOptions、HttpRequest、HttpShortcutOptions、HttpShortcut、HttpClient、NdsAPI，以及 errors 类型（含新增 ResourceFailureDetails/ResourceFailureJson）；P/core 不重导出 helpers/policies 的值。P 根另导出 policies/helpers 的类型和值。P/auth 导出 auth 全部声明；P/sse 只导出 StreamState/ReconnectPolicy/SseEvent/SseOptions/SseCallOptions/SseClient，P/ws 只导出 StreamState/ReconnectPolicy/WsData/WsTicketConfig/WsOptions/WsClient；P/generated 导出其全部类型与 symbol；P/quasar 导出 QuasarRequestContext/QuasarNdsRequestSetup。不得用无约束 export * 扩大正式入口。

OUT：KyInstance/Ky 错误、队列/池内部状态、公共 new NdsAPI、全局 setCurrentInstance/api.with、通用 http.raw、逐接口 group().define 作为主调用方式、从包根导出宿主 GeneratedApi/DTO、服务端 SSR 请求、自动 OAuth/OIDC 登录/PKCE/discovery、任意认证协议自动实现、迁移兼容/codemod、CI/周期检查。第三方生成器可显式绑定 createHttp/实例接入，AE 不要求或保证其拥有自有生成治理/类型投影。

### 15.3 实例、请求与生成门面签名的行为

- createNdsAPI(config, options?) 异步返回 ready 的独立 NdsAPI；initNdsRequest 同样返回 Promise，普通宿主由 AE boot 代为 await。initialize/ready 不再成为第二套宿主 API。工厂的未 ready 检查仍保留，拒绝不支持/伪造/未就绪对象。
- 默认状态为 uninitialized/initializing/ready/failed/destroyed；配置在初始化时复制并固定，后续改原对象不会重配；同一配置对象的并发初始化共用准备结果，后续同对象返回同一实例；不同配置对象在 initializing/ready 时拒绝 API_ALREADY_INITIALIZED，不比较 JSON 字符串来合并带函数的配置，不静默重配。failed 清理后可重试，destroyed 后可创建新实例；旧引用不复活。
- 初始化 options.signal 取消须阻止迟到发布并释放本次拥有的资源；共用初始化的借用等待取消只停止自身等待，不能取消创建者的准备任务。创建者取消则本次准备整体失效。无平台能力在凭据/I/O 前拒绝。
- getNdsRequest 同步只返回 ready 实例，否则 ApiConfigError/API_DEFAULT_NOT_READY；http/HTTP operation 在调用开始固定实例，未就绪以 Promise reject，而非无限等待后续 boot。显式工厂仍同步检查，不能回退默认实例。
- NdsAPI.id 为非敏感关联 ID，runtimeProtocol=1 用于版本/能力协作，不以 instanceof 作为跨 bundle 的唯一检查，也不将结构标记当安全鉴权。state 在 destroy 开始即为 destroyed；destroy():void 幂等地立即禁止新任务、取消所属工作，不等待 close 事件才失效。默认销毁函数只管理默认实例。
- http.request(path, options) 要求 origin；method 默认 GET，快捷方法固定 method。json/body 互斥；只允许登记 origin 下的 operation path，不用绝对 URL 或请求选项偷换 baseURL/实例。自由请求默认 TBody=TData=unknown，显式 decoder 才作相应解析；手填泛型仅表达声明，不等于 runtime 验证。无生成元数据时不按 URL 反查 source/policy。
- 生成 RequestOptions 不允许填写 origin/method/path/body/responseType；业务输入由生成参数承载。withResponse 三个重载、所有 TBody/TData/status/media/error 模型按 Q6 保留，成功结果必须是保持 status 关联的 HttpResult 联合，而非三个无关联联合。
- 总 GeneratedApi、各 source 类型、DTO/响应/错误映射是宿主生成物。src/api/factory.ts 导出 createGeneratedApi(instance):GeneratedApi；各 source/index.ts 导出默认 source 门面与 createSourceApi(instance):该 source 类型；总入口导出 api/$sources。构建函数不依赖总默认门面，不要求实例具备未调用 source 的 origin。
- GeneratedOperation.isError(error,status) 必须检查 AE 错误、稳定 operation 身份、该状态已声明、bodyState=decoded 及相应解码可用；缺失/截断不收窄。它是按规范声明的类型关联，不证明完整 body schema 校验；不声明的错误模型仍 unknown。不得用该守卫吞掉 HTTP/业务失败。
- $meta 保留六个定位字段及既定 summary（共七字段），只读冻结；修正早期“六字段”计数，不新增凭据、实例、认证或服务器字段。操作上下文需要的完整身份通过 operationTarget symbol 的只读描述关联，不污染 $meta，也不建立运行时 source 路由注册表。
- lazy 的 loadSource 名称及默认/显式实例语义保持；仅 E10 达标后输出 lazy.ts，无实现不生成占位成功 loader。不是 A6 的未决符号或第八条 CLI。

以下是**宿主生成模块**的精确签名模板。GeneratedApi/SourceApiMap/OrdersApi 由已登记 source 生成，不由包预先导出或由宿主手写；代码块不是当前包已经提供的声明：

```ts
// src/api/factory.ts
export declare function createGeneratedApi(instance: NdsAPI): GeneratedApi;
// src/api/orders/index.ts；每个 source 的模块都用同一个构建函数名。
export declare const orders: OrdersApi;
export declare function createSourceApi(instance: NdsAPI): OrdersApi;
// src/api/lazy.ts，仅 E10 决定交付且已实现后输出。
export declare function loadSource<K extends keyof SourceApiMap>(
  sourceId: K, options?: LoadSourceOptions
): Promise<SourceApiMap[K]>;
```

LoadSourceOptions 的 instance/signal 类型见 generated 声明。signal 只取消本调用方等待，不撤销其他调用共享的模块下载；显式实例须在导入前/绑定时验证，完成后再查未销毁，模块缓存不等于实例门面缓存。未知动态 source 必须先校验，不能用字符串断言绕过；无 instance 时仍走默认门面的调用时实例选择。它不创建 runtime，也不读取 manifest 注册路由。

### 15.4 错误、操作上下文、batch 与流式公共面

实施状态：alpha.7源码新增真实`/sse`与24项专项，[证据与示例](../verification/rebuild-sse-20261107.md)保留准确边界；alpha.6不含此入口，alpha.7未打包。[生成`.stream`](../verification/rebuild-stream-generated-20261108.md)已接通同一实例/参数链及本地宿主/CLI验证；消息unknown；[客户端类型比较](../verification/rebuild-stream-types-20261108.md)已识别SSE，未知ABI/预算不足仍partial。[WS/ticket](../verification/rebuild-ws-20261108.md)已新增实际源码与Chrome部分证据；标准ticket错误只暴露分类/状态/关联信息，原体/头/URL/cause脱敏。新包/templ/完整平台仍未完成，不据此宣称整项验收。

| 能力 | 精确行为 |
| --- | --- |
| 错误 | errorCode 是 AE 机器码；code 保留业务/显式认证协议码。errors 附件列首批机器码，开放字符串容许未来编号；kind/response/bodyState 及 Q13 语义不变，不把新的机器码塞进业务 code |
| 守卫 | ApiError.is(error) 或 is(error,kind) 收窄 unknown；核对 errorVersion/公共形状与 kind，不只看字符串。from(error,context) 幂等归一；SDK 请求不外泄 Ky 类，cause 保留内存、不默认序列化 |
| 原始响应 | error.response 保留 body:unknown/status/headers/url/bodyState；toJSON 仍只输出脱敏白名单并增加 errorCode，不输出原始响应、凭据或 cause。消息/路径也须脱敏 |
| Q4 helper | createOperationContext(instance,{operation,input,subject,target,key?,expiresAt?})；operation 可为生成函数或自由请求的明确身份，普通生成场景不用再写路径。input 固定快照、实例/主体/目标/operation 匹配后方可附到 RequestOptions.idempotency；输入变化或跨上下文复用在发送前拒绝 |
| Q4 复用/释放 | context.requestOptions 可重复用于同一意图；release():void 阻止新复用并释放客户端资源，不取消服务器操作、不自动换 key。超时/取消不自动把状态变成未执行；跨页面恢复由宿主保存必要信息并重新显式验证，不自动持久化 |
| 显式去重 | dedupe={key,mode:join/reject}，默认关闭；实例、origin、稳定 operation、认证会话、确定输入及响应模式/策略必须一致才可共享。相同 key 不同输入/模式不得错误 join，明确冲突或不支持；不靠 body 猜用户意图。join 的一个等待者取消不能中止其他等待者，结果按调用者独立交付 |
| batch | allSettledLimited(tasks,{concurrency?,signal?,failFast?})；任务接收 signal。默认保序 BatchSettled，reason:unknown；true 返回成功值元组，首失败 reject 并取消其余；动态 boolean 返回联合。helper 不重试，不替忽略 signal 的任意宿主函数保证撤销服务器效果，origin 队列上限仍有效 |
| SSE | createSseClient(instance,options) 与生成 .stream 返回同一 SseClient<T>，可异步迭代并 close；connect 首次连接失败以 Promise reject，迭代终止抛错误，onError 返回释放函数。生成 .stream 创建句柄时同步校验所选实例，不发请求；connect 或首次迭代才建立连接；同句柄重复 connect 不重复连接 |
| SSE 类型 | SseEvent 同时保留 rawData 文本与解码 data；无消息 schema/decoder 为 unknown，不把任意 event-stream 假装 JSON DTO。decoder 接收 SSE data 文本后明确解码；事件 payload 只有可靠声明/decoder 才类型化，HTTP schema 不自动等于推送消息 schema |
| WS | createWsClient 创建未连接句柄；connect 显式取票/连接，send Promise 仅代表客户端发送步骤成功，不代表服务端 ack；消息默认 unknown，需明确 decoder/encoder；缺 encoder 仅支持原生 WsData。onMessage/onError 返回 unsubscribe，close 幂等。按已确认的 ticket/4401/4403/握手不可见状态规则处理 |
| 长连接所有权 | C38 首期每句柄独立连接，不实现跨句柄透明池；未来池化属另行验证的内部优化，不额外开放池类型；请求 signal/句柄关闭/监听释放只管理自身工作，销毁实例统一释放所属资源。error 事件不产生未被消费的额外 rejected Promise；closed 句柄不复活，须显式新建；手工 close/abort 不重连，流策略不套 Q13 普通 body 分类 |

SSE 每个物理握手和重连在最终 Fetch Request 固定使用 `cache: 'no-store'`，同址独立句柄不依赖缓存中的长流响应；普通 HTTP 保持原有缓存策略。[alpha.12 实测](../verification/dev17-alpha12-sse-cache-20261126.md)覆盖同址双连接和显式卸载，完整候选协议矩阵仍待验。本项不新增公共配置或更改生成 API 签名。

SSE 解析/恢复遵守当前主稿 §8.2 与 SSE 标准：空 id 可清除恢复游标、含 NUL 的 id 忽略，204 协议终止不重连，resumeFrom 不得含非法头字符。WS 消息/ACK 由明确 codec/服务端协议承接；不从旧主稿恢复 sendRaw、send(type,data) 或自动未 ACK 队列公共入口。网络失败自动重试同样须满足 Q3/Q4 的语义安全和体可重建，不能无条件重发写请求。浏览器不可发送的 method/header 由平台能力检查明确诊断，HttpMethod 的类型枚举不等于平台发送保证；不修改本轮已冻结声明。规范与协议上下文见[架构稿 §8/§14.4](./request-api-ae-target-architecture-proposal.md)。

ReconnectPolicy 的 limit 在显式配置时为非负有限整数；缺省仍沿既有协议默认退避/重连规则，具体运行参数由新实现/本地协议验收记录，不借 A6 改动重试资格。配置 retry.limit 也不自动授权写请求重试；authReplay/recovery.replay 仅能表达显式安全依据，还须通过 Q3 的输入重建、key/主体/版本和最多一次重放检查。

### 15.5 首期 resolver/scheme 矩阵与安全失败

| scheme | 首期 FROZEN 范围 | OUT / 条件 |
| --- | --- | --- |
| http bearer | 内置，将类型化 bearer token 注入 Authorization | bearerFormat 只是提示，不解析 JWT 猜 scope/有效性 |
| apiKey/header | 内置，键名由规范决定 | 空/非法值、重复冲突在请求前失败 |
| apiKey/query | 内置但由目标 origin.auth.allowQueryApiKey=true 显式允许 | 对上下文/日志/toJSON/报告中所有实际注入 query 键脱敏，不只依赖 token/key 正则；无权限不发送 |
| http basic | 内置 ascii/显式 utf-8 编码，username 不含冒号且字段不含非法控制字符 | 不猜服务端旧字符集；非 ASCII 不得在 ascii 模式静默替换 |
| apiKey/cookie | browser-cookie 形态，选择 same-origin/include，由浏览器发送 | 不接收任意 Cookie 字符串，不写 Cookie header，不读取 HttpOnly 或证明 cookie 存在；真实授权由服务端判定 |
| oauth2 | 宿主已有 Bearer access token 的使用与 scopes 检查 | 不获取 token/运行授权流程；非 Bearer token 类型需显式 adapter 或不支持 |
| openIdConnect | 宿主提供适用的 access token，遵守声明 scopes | 不拿 ID token 代替 access token，不自动 discovery/PKCE/登录 |
| 其他 http scheme | 显式 adapter 能完整满足时使用 | 不自动实现 Digest/NTLM/Negotiate/任意签名握手 |
| mutualTLS | 保留识别/诊断 | JS 不配置客户端证书，运行环境管理；仅此能力不足以宣称运行时满足该 requirement |
| SSE/WS | SSE 共用 HTTP 认证；WS 的 ticket HTTP 共用认证 | 原生 WS 不能加任意 header，不将 bearer 支持说成握手 header 支持 |

标准依据：已调研 [OpenAPI Security Scheme](https://spec.openapis.org/oas/v3.0.4.html#security-scheme-object)、[RFC 7617 编码](https://www.rfc-editor.org/rfc/rfc7617.html#section-2.1)、[Fetch forbidden headers](https://fetch.spec.whatwg.org/#forbidden-request-header)；本表是 AE 支持范围决定，不声称实现已通过。

provider 是唯一配置入口，其 resolve 返回类型化 AuthResolution；AuthResolverContext 给出 originTag/sourceId/operationId/稳定 method/path/有效 AND-OR 候选/scopes/signal。scheme.key 由 source、原文档和 scheme 身份稳定生成，名字相同不构成跨 source 共用凭据的理由。一次返回一致凭据和版本快照；resolver 不决定注入位置、不写 URL/headers，也不由 CLI 执行。

内置 helper createBearerAuthProvider({readSnapshot,subscribe?}) 不在创建时读取 token；按 scheme.key 为可满足的 bearer/OAuth/OIDC 要求提供同一宿主快照，不为 Basic/API key 伪造凭据，不解析 JWT。当 subscribe 与上下文快照齐备时提供 AuthContextSource；登录前 null/登出导致 context 不可用并通知失效。未启用 Q3 可只实现 resolve；启用恢复的默认 provider 必须具备可读/可订阅上下文，缺失时初始化配置诊断。单次/专用覆盖未给可识别上下文时按既定 Q3 不自动刷新，不借默认上下文代替。

发送前按完整分支选择凭据：同对象 AND 全满足，列表 OR 在发送前选一个完整可满足分支，缺省按声明顺序；显式空分支可匿名，不因缺凭据发明匿名。不能满足一个分支时可分析其他声明分支，但任何 HTTP 401/握手失败后不靠切另一分支来重试。必要 scope 未有宿主明确授权信息时 AUTH_SCOPE_INSUFFICIENT；无可用分支、缺 provider、缺凭据、scheme 不支持在 I/O 前 ApiAuthError，列 schemeKeys/来源，不泄露材料。

AuthSchemeAdapter 只做 supports/encode，输出 header/query/credentials；宿主传 custom.value:unknown 时 adapter 自行验证类型，不承诺自动签名完整请求。编码后统一检查非法/禁止头、query 权限、与其他 scheme 的写入冲突；不允许改 origin/path/body/实例、发隐藏登录请求或执行刷新。adapter 的非法输出为配置错误，resolver 执行异常为 AUTH_PROVIDER_FAILED，均保留脱敏诊断。手工 headers 仍优先于同名注入字段；一旦覆盖实际认证材料，不得继续用旧 provider 的上下文自动刷新/重放。需要受控恢复时改用单次 provider 提供真实上下文，不从手工字符串反推 scopes 或会话。

Q3 的 refresh(ctx) 返回 published/failed；published 前宿主必须检查 signal/isCurrent 并用捕获的 epoch/credentialVersion 对当前宿主状态做同步条件提交，中间不能 await。isCurrent 表示实例/任务/会话仍有效，不替代宿主版本比较；提交一次性写新凭据和递增版本，AE 重新读 provider/context 验证。context 通知的 epoch 变化使旧任务和结果失效；同 epoch 版本前进不能把自己刚发布的刷新误判成登出，也不能让迟到旧响应再发一次刷新。超时为有限正数，失败通知每刷新任务最多一次，默认关闭、写请求默认不重放保持。

实现接续（2026-11-07）：[认证验证记录](../verification/rebuild-auth-20261107.md)覆盖当前首期HTTP范围。只换provider不删除operationPolicy的匿名要求；只换requirement不丢失更低层的命名provider。显式custom凭据由匹配adapter校验其value及所需scope，允许适配已识别scheme的非Bearer材料，但不以JS header冒认mTLS。supports必须同步；非法Promise仍保留实际工作占额，encode允许异步，取消不等于回调已结束。adapter输出不做字符串/数组强转，检查头/query/credentials及冲突；没有任何注入不能声称满足要求。错误保留八类和既定机器码。

### 15.6 要求链与凭据来源链（替代旧混合表述）

| 步骤 | 从高到低 | 不可混淆的边界 |
| --- | --- | --- |
| 决定认证要求 | 单次明确 none/requirement → operationPolicy 明确 none → operation.security → root security → origin fallback → 实例显式 fallback → 无法确定 | 单次/operationPolicy 的 inherit 继续解析；单次 requirement 可显式改变生成要求，指定 provider 本身只选材料来源，不删除规范 scheme/scopes；未声明不推断公开 |
| 选择材料来源 | 单次 provider → operationPolicy 的命名 provider → origin 专用 provider → 允许继承的全局 provider → 缺失 | 命名 providers[name] 同时限定 allowOrigins；专用 provider 的显式 origin 绑定授权该目标；global 只用于 inheritOrigins |

单次 auth 可为 inherit、none 或包含 provider/requirement 的对象；requirement 用 RuntimeAuthRequirement 显式覆盖生成默认（例如匿名接口临时需要带认证），只换 provider 不删除现有 scheme/scopes。省略等于继承，空对象非法；此运行期选项不扩展 operationPolicy 的生成 JSON 白名单。

OriginConfig.auth='none' 保留为**匿名默认**，低于规范要求；OriginConfig.auth={provider:false} 是关闭全局/专用默认材料继承，不是修改后端 security。protected operation 无其他显式 provider 时失败，不能静默匿名发送；明确更具体的 provider 仍须自身 origin 许可。origin.auth.fallback 可声明 none 或 RuntimeAuthRequirement，实例 auth.fallback 同理，只在规范未声明时使用。不提供 origin.auth.mode=override，不恢复已过期的 auth.origins 第二套配置容器。

RuntimeAuthRequirement 只补运行期缺失的认证方式（Bearer/Basic/API key），不是 U14-4 自定义接口输入，也不包含 operation 列表/生成配置。operationPolicy 的 provider 字符串由运行期 auth.providers 解析，已固化的 METHOD/path 上下文直接传递，不按实际 URL 模板反查。未知 provider、空 allowlist/非法目标、无法确定要求，均在对应验证边界给出可定位错误，不猜登录路径。

auth:'none' 不调用 provider、不触发 Q3，但不保证浏览器绝不携带 Cookie。credentials 独立按单次→origin→浏览器默认处理；完全排除 Cookie 时显式 omit，接收/发送会话 Cookie 的登录需按服务端协议选择 same-origin/include。Cookie 状态不因 SDK 实例隔离；跨域仍取决于浏览器和后端 CORS/cookie 策略。不得把 credentials 模式当成 Cookie 已存在或认证已成功的证据。

### 15.7 安装/invoke 与客户端 boot 的唯一装配

本机实施证据：[DEV-11安装与自动boot验证](../verification/rebuild-install-20261107.md)。alpha.6已完成下述JS安装钩子、TS/JS模板、首次prepare、自动/manual boot及HMR所有权；20项专项与同包独立宿主/Chrome测试通过。完整E18、SSR客户端宿主和平台矩阵仍待验。

普通宿主只维护 nds-api.config.json（开发期）和 src/nds-request.config.ts 或 .js（运行期）。后者就是原 boot 实参的集中载体，不含 source/分组/Orval 配置。固定模块导出 defineNdsRequestConfig({mode:'default',configure})，mode 缺省为 default；manual 不接 configure、不创建默认实例。configure 可同步/异步并接收实际 Quasar boot context 加 AE 管理的 signal，宿主异步准备可显式使用该 signal；store 在回调内读取，不能顶层读取用户或浏览器状态。

```mermaid
sequenceDiagram
    participant Q as Quasar
    participant B as AE 客户端 boot
    participant H as 宿主配置
    participant R as AE Runtime
    Q->>B: 按 boot 顺序执行
    B->>H: configure(context)
    H-->>B: origins/auth/policies
    B->>R: await initNdsRequest(config, signal)
    R-->>B: ready 的所属实例
    B-->>Q: 允许继续挂载
```

| 阶段 | 必须做什么 | 不做什么 |
| --- | --- | --- |
| install / invoke | 共用幂等处理器；按 TS/JS 创建缺失运行期模板；已有文件保留，两个后缀同时存在时报歧义并保留；输出待填写地址/凭据来源的说明，不伪称可用 | 不覆盖手写配置、不下载规范、不 apply/生成业务 API、不填虚假 token 或猜部署地址；nds-api init 继续是开发期 JSON 的模板入口 |
| 扩展 index | 用 extendQuasarConf 自动登记唯一 {path:'~quasar-app-extension-nds-request-api/quasar/boot',server:false}；规范化字符串/对象路径去重；默认追加，有显式位置保留；显式服务端/禁用客户端的冲突诊断 | 不改写 quasar.config 源文件、不猜某个 auth boot 的业务含义、不执行宿主 TS/运行期模块 |
| prepare | JS index/install 等可加载，生成 Quasar 自身配置；允许模板尚未创建 | 不依赖已生成 API、不读取 token，不因首次安装尚未 invoke 的缺运行期文件进入 jiti/tsconfig 循环 |
| dev/build | 在 beforeDev/beforeBuild 等真实阶段检查运行期模块存在且后缀唯一；boot 经宿主 `@/nds-request.config` 别名导入固定宿主模块；包提供明确的 boot 子路径 exports | 缺失时准确指出文件及 invoke/创建入口，不隐藏失败，不绕过 Q8 的客户端过滤 |
| 客户端 boot | module import 无实例/网络；执行时 resolve configure、校验并 await init；默认模式只拥有自己创建的实例，已有手工默认初始化冲突时诊断并要求选择一种装配 | 不提前 import 全量生成 API，不逐 source 接线，不重复初始化、不替换别人的默认实例 |
| manual | 不创建默认实例；由宿主显式 init，或 createNdsAPI + createGeneratedApi，或借用父应用实例 | 不为了扩展已安装而强建单例、不自动回退默认实例 |

模板首次创建不等于配置已完成。开发者仍须填有效 origin 和认证来源；缺失/非法配置应有明确初始化错误。AE 不生成能够意外向任意 host 发送默认 token 的示例值。

自动 boot 仍执行既定 await initNdsRequest，普通宿主不必手写 boot；非 Quasar 或复杂启动顺序可以用 manual 和原始初始化入口。若业务 boot 必须调用 API，宿主在 Quasar 标准 boot 数组中显式把 AE boot 放前面；更早调用立即报未 ready，不阻塞等待后面的 boot。configure 可以恢复自己的认证 store，但不能 await 依赖后续 boot 的循环准备。

包 main/Node 脚本和浏览器 exports 保持分离。src/index.js/install.js/uninstall.js/prompts.js 仍 JS；声明/浏览器构建在 tarball 发布前完成，首次宿主 prepare 不承担编译包源码。Quasar 能解析所需脚本与 P/quasar/boot 子路径，不能借深层文件偶然可见当作正式 exports。core 类型不引用 Quasar；只有 P/quasar 使用 BootCallback 的类型上下文。对应机制依据已核对的 [Quasar Install API](https://quasar.dev/app-extensions/development-guide/install-api/)、[Index API](https://quasar.dev/app-extensions/development-guide/index-api/)、[boot 流程和 client-only](https://quasar.dev/quasar-cli-vite/boot-files/)，锁定包本机行为见上方DEV-11记录，其他平台及完整E18仍待验。

### 15.8 HMR、多应用及卸载所有权

实现使用私有初始化租约与代次，清理自身拥有的默认实例；manual借用不进入此路径。配置HMR以编译后直接的`import.meta.hot.accept`登记，模式切换重新执行宿主boot顺序。同模式热更新、迟到configure、独立实例和真实uninvoke/remove本机结果见DEV-11记录；源码测试的应用卸载不冒充实际微前端框架验收。

每次自动 boot 建立自己的初始化 AbortController/代次，HMR dispose 先失效并中止该准备，再销毁自己持有的实例；不使用 signal 的宿主异步工作只能停止等待/拒绝迟到发布，不能保证其 I/O 已撤销。若它仍是当前默认实例才调用默认销毁/清理；若已换成新实例，只销毁旧 owned 引用。检查和清理之间不得插入 await；迟到 configure/init 的结果必须失效并清理，不能重新发布旧默认实例。重复 dispose 安全。

manual/父应用借用路径不取得实例所有权，不自动 destroy 借用实例；页面通过自己的 signal、流 close 和 unsubscribe 清理。owner 销毁统一释放自有队列/连接/刷新/订阅，不清空共享 store 或替宿主登出。

uninvoke 停止自动注册，但保留运行期配置、生成 API、基线/报告；remove 同样不删除宿主业务/手写配置。仍导入包的宿主代码须由宿主处理，不能保证卸包后原代码零改动继续构建，也不为卸载删除当前工作。默认 boot client-only 和配置模块不入服务端执行链；其他共享代码错误地在 SSR 调用 AE，仍须在凭据/I/O 前报平台错误。

### 15.9 CLI 读取、source 选择与退出（U15-3/C35）

2026-11-03 用户确认本节目标；本节是 CLI 公共行为的唯一来源。[spec 管线 §2.14](./request-api-ae-spec-pipeline.md)维护批次输入/写入/恢复，[配置 §10](./request-api-ae-config-schema-v1.md)维护建议语义，[固定 CL01–CL40 样本](./request-api-ae-cli.examples.json)是设计附件，不是已运行新 CLI 的测试结果。七命令仍为 init/check/pull/diff/apply/discard/generate，不增加第八命令、CI、watch 或隐式采用。

#### 15.9.1 参数和项目边界

在宿主根目录执行，开发期根输入固定为 nds-api.config.json；不递归搜索相邻宿主、不按上次目录或选择记忆执行，不为本轮增加 --config/--cwd。运行期模块/provider/boot 不由 CLI 加载执行，Orval/格式环境仍按已定受控工具规则解析。

```sh
nds-api pull --source orders
nds-api pull --source orders --source reports
nds-api diff --source orders --code
nds-api apply --source orders --accept-renames
nds-api generate --source orders --preview
```

| 入口/参数 | 精确首期行为 |
| --- | --- |
| --source <id> | 仅六个 source 命令；同样接受 --source=<id> 的单值写法，重复参数选择多个，按 ID 去重/稳定排序；精确匹配 sources[].id，不是 origin/tag/group |
| 非法选择 | 缺值、空值、未知 ID、逗号列表、通配符及位置参数选择均拒绝；不缩写、不模糊匹配、不退回全量；重复的同一 ID 只处理一次 |
| init | 不接收 --source；缺文件独占创建合法形状模板并提示填写；已有文件只报告保留，不解析来源内容、不出建议，不覆盖、不合并；install/invoke 的运行期模板职责不变 |
| diff | --code 为候选代码预演，--with-docs 展开已定 summary；--format=text/json/markdown 与 --out=项目内报告目标只改变报告输出，不改变采用状态 |
| generate | --preview 仅预演；从选定项的 adopted/N 加当前配置生成，拒绝 --accept-renames/--accept-moves，不读当前 source 文档或候选内容 |
| apply | 两个接受参数按 §5 只处理本批选中候选的非 alias 建议；显式 alias 优先，不因此读取其他候选/来源或新增审批 |
| 其他参数 | 未登记参数明确拒绝，尤其 --watch/--fail-on/绕过状态或未知文件保护类参数；不兼容旧 CLI 历史 flags |

语法/选择错误在读取下载凭据或发网前失败；帮助仅输出参数说明、不读 source 状态。全局校验根结构、唯一 ID 与输出路径/共享职责冲突，但不为 --source A 验证 B 的规范内容、连通性或环境变量值。合法命令读 source 状态前仍统一恢复项目遗留事务；即使只选 A，涉及共享文件的 B 遗留事务无法恢复也须停止，不能以选择器跳过恢复。

#### 15.9.2 默认范围与状态

选择器先形成“请求范围”，恢复后再按下表形成“动作集合”，执行前列出二者及跳过原因。没有持久化的 lastSource/默认服务开关；显示范围不等于增加交互审批。

| 命令 | 不传 --source | 显式选中时 |
| --- | --- | --- |
| check | 全部已配置 source | 仅指定项；无 baseline 报未采用，不伪称未变 |
| pull | 全部已配置 source | 仅指定项；保持既有首次/候选保护/规范＋命名声明 noop 判等 |
| diff / apply / discard | 当前配置范围中全部 reviewing 候选；其他状态列为不适用 | 每个指定项都必须 reviewing；任一不满足即整批状态失败，不能换成其他项 |
| generate / --preview | 全部已配置 source，全部须 synced | 每个指定项都须 synced；未选 B 的 reviewing/empty 不单独阻断 A，除非项目恢复/共享输入有真实冲突 |

默认 diff/apply/discard 没候选则返回“没有待处理候选”，不写 source 状态、正常退出；--format=json 例外须有一个可输出报告，见下节。不传参数的 apply 会采用所有待审项，不能仅采用最近 pull 的 source；pull 摘要提示本次范围及按需使用同一 --source 的后续命令。先前其他候选仍由用户明确决定，不隐式 discard。

显式多选只要一项状态/输入错误，正式提交前整批停止。配置删除/重命名 ID 不等于删除旧基线/产物；本轮不提供隐式 source 清理。孤立受管记录若使共享计划无法成立，保留文件并定位要求恢复一致声明，不自动认领、移名或删数据。

#### 15.9.3 读取能力与建议

| 命令 | 主动读取当前 spec 文件/URL及必要受限引用 | 其他主要输入 / 发布范围 |
| --- | --- | --- |
| init | 否 | 模板目标是否存在；只创建缺失根 JSON |
| check | 是，仅选定项 | 基线/当前声明；只打印检查结果，不发布候选/建议/生成物 |
| pull | 是，仅选定项 | 基线/当前声明；暂存校验后统一发布候选、报告及建议 |
| diff | 否 | 候选与基线；--code 使用冻结输入及必要已生成共享上下文 |
| apply | 否 | 冻结候选、基线和已核对的当前声明；输出/基线按项目计划提交 |
| discard | 否 | 选定候选；只删除该候选，不回滚配置/此前 generate 或清空 suggested |
| generate | 否 | adopted spec/names/meta 加当前生成配置；只提交输出/manifest，preview 不提交 |

“不读候选”对 generate 指不使用候选内容，允许读取候选存在性以检查 synced。读根配置/已有受管入口/manifest 和恢复日志不是主动拉取其他 source；共享构建所需的其他来源上下文复用管线规则，不重拉其文档。check/pull 的下载凭据按选定且实际需要访问的来源读取；不把来源下载认证带到业务 origin 或规范 servers。

check 对 file/url 使用同一规范解析/摘要口径，不运行生成器或完整代码兼容性分析；源不可达/转换失败/必要引用不合法报真实错误，不记为“未变化”。首次无基线显示未采用；规范变化与本地命名声明/生成配置变化分开描述，不把本地编辑说成远端变化；发现变化后仅提示自主 pull/apply。init 无建议，pull 的真实建议仅存 suggested/sourceId，来源及过期规则见配置 §10；不反写根配置、不按业务码默认 reject、不强迫 unwrap。

#### 15.9.4 多 source 报告与退出

现有 reportVersion=1 为单 source 报告，结构/严重度语义保持。多 source 可显示 text/markdown 汇总，各 source 保留自己的报告；diff --out 落合并文本/Markdown时分节标明 source。共享文件计划只执行一次，逐 source 报告可引用它，但总览按路径去重，不把重复引用算成多次修改。

diff --format=json 的有效动作集合必须恰好一个 source，输出一个原有 report v1；零个或多个时明确报 CLI_REPORT_SCOPE_INVALID（退出 2），提示使用 --source，不输出 null/数组/NDJSON 或伪造报告。默认 JSON 在状态恢复/计划后才知道动作数，可先做必要本地状态读取，但不运行预演、不写 --out。JSON 正文只含报告，提示/诊断走 stderr；读取/分析技术失败按报告已有 failed/issue 语义或 CLI 诊断处理，不能用退出 2 掩盖执行失败。除 diff 既有参数外，本轮不为其他命令新增 --format/--out 或 batch report 协议。

| 退出码 | 精确定义 |
| --- | --- |
| 0 | 请求动作完成；包含发现变化、BREAKING/REVIEW/合法 partial、宿主调用不兼容/原有业务类型错误/宿主检查不可用，以及默认无候选的普通文本结果；生成物完整性等硬检查必须通过，不表示宿主可构建 |
| 1 | 来源、根配置/规范校验、状态、生成/格式/生成物完整性、锁或恢复等硬执行失败；任一请求的必要分析技术失败，整命令失败；宿主影响诊断单独按 C36 处理 |
| 2 | 参数语法/命令参数组合、source 选择或 JSON 目标数非法；不能静默缩减请求范围后返回 0 |

CLI 参数错误可使用 CLI_ARGUMENT_INVALID/CLI_SOURCE_UNKNOWN/CLI_REPORT_SCOPE_INVALID 等诊断，状态错误使用 CLI_SOURCE_STATE_INVALID；它们是开发工具诊断，不增加 runtime 的 ApiError kind/业务 code。缺根配置或合法 JSON 形状/必要声明失败属于执行失败 1；init 已存在文件是保留结果 0。进程异常中断不伪造成功退出码，按管线在下次合法命令恢复。

C36 的公开边界：apply 本身表达采用意图，生成物完整性通过后，宿主调用影响不增加审批/修复前置条件或 --force/--allow-type-errors。用户可以先采用再修复、先修复再采用，或保留/丢弃候选；generate 使用同一语义但不写基线，diff --code/generate --preview 只展示。检查、归因、partial 和既有安全失败的精确分工唯一见[管线 §2.15](./request-api-ae-spec-pipeline.md)，TV01–TV10/AC-113–AC-118/E23 待新实现验证。

#### 15.9.5 实现依赖和验收

先做严格参数表/统一 source planner，再做共用读取器与 init/pull 职责拆分，随后部分输出与批次协调，最后真实新包/templ 验证。C35/AC-101–AC-112/E22 使用 CL01–CL40，联合 E6/E14/E17–E21；参数/样本静态检查不计真实 CLI 或恢复通过。A6/认证/安装仍须 E18 的声明、真实新 runtime/tarball、首次 prepare/invoke/HMR/SSR/manual/卸载本地证据。仅开发环境，无 CI；缺环境标未验证，不以旧候选测试替代。

### 15.10 有界资源公共面（R3-2/C37/C38）

2026-11-04 用户采纳；精确计数/容量/溢出/恢复算法及待测 profile 唯一见[运行期资源限制契约](./request-api-ae-resource-limits-contract.md)。core 的 resources/origin.queue/origin.streams、streams 的 limits、errors 的资源机器码与 context.resource/toJSON 安全字段均是可选设计扩展，已在原八份声明的对应文件维护；不新增运行时方法或第九种 kind，不改变生成函数业务参数/TBody/TData。

HTTP 新调用超限 reject，排队超时用 timeout；流 connect/迭代/send/监听按资源契约交付错误。资源终止用 ApiAbortError，宿主先按 errorCode 分辨容量与普通取消；不伪造 HTTP 429/response/业务 code，不自动重试/刷新/重连。仅消费者失败不关闭他人借用连接，物理连接失败才通知该连接所有消费者；同一故障 onError 为观察，不产生额外无消费者拒绝。所有新增符号仍待真实 tarball/实例/平台/templ 验证，P0 参数不能宣称已压测默认。

C38 增加 resources.sharedWork / resources.auth 的可选预算、共享工作/上下文限制机器码及资源诊断枚举；仍不新增手工登记方法、业务返回类型或第九类错误。消费者失败不关闭健康句柄，send 拒绝不关闭连接；只有连接/句柄级失败进入 closed。调用结束不等于共享工作结束，销毁不保证宿主回调物理停止。细节唯一见资源契约 §3.5/§6.1，模型证据与实际实现验收分开。

RL01–RL44/AC-119–AC-142/E24/E25 联合 E8/E9/E11–E13/E18；仅文档/声明/JSON 检查，不计新 runtime 验收，无 CI。

### 15.11 重定向公共面（R3-3/C39）

2026-11-05 用户采纳；唯一算法见[重定向契约](./request-api-ae-redirect-policy-contract.md)。RequestOptions/HttpRequestOptions/生成调用不增加 redirect/fetch/Ky 传输覆盖参数；root/core 重导出同一个 errors 声明，不新增 transport 或实例方法。RedirectFailureDetails 作为 errors 类型导出，精确结构是 policy:'deny'、requestState:'may-have-executed'，ApiErrorContext.redirect 与 ApiErrorJson.redirect 可选引用它。

已观察 opaqueredirect 抛 ApiAbortError/abort、API_REDIRECT_BLOCKED。普通 HTTP 的 phase=request，SSE/ticket 建连为 handshake，transport 保留本次操作；不填 status/response/code，不从 HTTP 0 构造响应，不进入宿主 responsePolicy 或 operation.isError 的 HTTP 模型收窄。toJSON 仅复制明确安全的 redirect 字段，不复制目标/Location/秘密，首跳可能已执行。八类 kind、Q6 成功返回类型及批次协议保持；宿主按 errorCode 分辨普通取消与策略阻断。

SSE/ticket/原生 WS 的差异、终止/不重连和来源下载的 SOURCE_REDIRECT_BLOCKED/reason/退出 1 均按领域契约；Node 诊断不是 runtime ApiError 或业务 code。RD01–RD28/AC-143–AC-154/E26 联合原认证、幂等、实例、生命周期验收。声明样本和协议探针不是新 SDK/新 tarball/templ 通过，不进入 CI。

## 16. 自定义定义的公共边界（U14-4/C32）

宿主自愿维护 JSON v1 后，AE 按[自定义定义契约及机器附件](./request-api-ae-custom-definition-contract.md)严格校验并转换 OAS3.1，复用同一 Orval/门面生成、Q6 类型/完整响应、Q7 工厂、认证双链和 Q13 默认原始响应。入口仅是配置 §3.3 的 spec.format；位置仍 file/url。精确语法/转换/子集/诊断不在这里再维护一份。

不新增 runtime schema builder、业务 code 判断、provider 入口、运行时 source 注册表或第八条 CLI；未定义仍可直接用 http。原文/位置与 inputAdapter 关联、采用/只读生成、转换版本切换和跨 source 重叠按自定义契约 §6/§7 及管线 §1.10。CLI 输入诊断进入既有 analysis.issues 或原文 CLI 输出，不改变公共 ApiError 树/业务 code；跨 source 重叠为 REVIEW 提示，不新增 gate。

自定义模型的准确提示必须由真实生成链落实，不能手写 DTO 骗过测试。以上为文档冻结的目标，AC-71–AC-80/E19 联合 E11/E12/E14/E16–E18 待本地验证；附属 schema 不是当前包已发布子路径，现有八份 runtime 声明/公开符号无需为此改变，不进入 CI。

## 17. 已决策边界与待实现验收

U15-1 命名、U15-2 可选投影、U15-3 CLI 均已由用户确认，分别转 C33–C35/E20–E22；精确入口见 §5、§0.10.7、§15.9 及对应管线。原 A/U14/U15 均成文；C36–C39 已采纳，当前已登记 Q/A/U/R3 待决策为 0（台账 §2.2），真实实现与 E26 等验收继续待执行。默认完整响应、Q1–Q13/U14 与安全/类型/生命周期保持；设计成文不等于实现闭合，不以声明/schema/样本检查替代新包/templ 本地验收。
