# DEV-16：alpha.10 templ、迟到认证与生命周期复验

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.0 | 2026-11-18 | 同一alpha.10完成templ双UI、JS/TS独立生命周期卸载及templ安装包的10阶段迟到响应快照；完整平台/资源仍待验。 |

**本机子项通过，DEV-16/17仍开发中。** 本轮将[已修复票据满额问题的alpha.10](dev16-alpha10-control-20261118.md)接入真正的templ，同时复验认证失效后旧数据是否还能进入业务，以及HMR、手动实例、销毁和卸载的资源归属。

[机器结果](dev16-alpha10-hosts-20261118.json)、[安装/生成/构建/浏览器日志](dev16-alpha10-hosts-20261118.txt)、[迟到响应保留链](dev16-alpha10-templ-late-20261118.json)、[类型正反例](dev16-alpha10-templ-late-types-20261118.json)。templ中另有request-api-alpha10-20261118同批记录；模板UI与隔离探针不能互相替代。

## 候选、工具和范围

- 使用唯一的`3.0.0-alpha.10` tarball，SHA256 `0f7f1fff3412c83fe524033fd27f680434151b99ff473977f4d6c40c07fe2c40`。源码修复e87b1f9，前序候选验证4a40f96，templ验证起点b259f3f1。
- templ本轮交付提交：`98f852f0`；AE机器结果同时保存完整templ提交号，供其他机器核对vendor/锁/文档与候选身份。
- 新归档复制到templ vendor，依赖、锁与生成器默认精确版本切到alpha.10；没有重新打包。templ安装包全部69客户端JS逐一匹配；临时JS/TS宿主卸载前也核对全部69及2个安装入口。
- Node22.22.2、pnpm10.29.2、Chrome157.0.8103.79，macOS arm64。全局Node25不改，未把实测Chrome版本称作完整最低/稳定浏览器矩阵。
- SDK源码、AE包内README和归档不改；工具改为显式候选profile，并共用实际归档枚举。历史alpha.9及更早记录不回写。

## templ双UI：真实页面与生成调用

在templ根目录真实安装更新锁，再以冻结锁安装复验。`demo`、`ruoyi`只从已采用基线执行generate，不pull、不自动采用远端变化。6份基线与9个生成API文件均和验证前/Git起点逐字节一致，仅manifest工具元信息改变。

宿主类型、API正反类型、Naive和Antd生产构建通过，现有生成器6项回归通过。两份生产构建分别运行原UI测试，各8项、无跳过；随后在现有请求演示页面各点击四种模式：

| 模式 | 实际请求与页面结果 |
| --- | --- |
| 普通数据 | GET /api/echo，保留业务原体，label为templ |
| withResponse | GET /api/echo，status200、头templ-v3，body与data一致 |
| 错误 | GET /api/failure，422结构化错误与label字段提示 |
| 下载 | GET /api/file，29字节Blob、正确媒体类型和文件名 |

每库4请求、共8请求，均无Authorization。422是主动错误样例，不能写成控制台全部零错误。CLI仍报告Vue影响检查unavailable和ruoyi客户端partial，独立vue-tsc通过不改变这个覆盖边界。

## JS/TS独立宿主：HMR、manual、销毁与卸载

为验证卸载而另建两个含空格路径的全新宿主，安装**现有同tarball**，未重新打包，也未卸载templ。此前alpha.10验证宿主保持原样。

每宿主验证首次prepare、重复invoke保留用户配置、生成/类型/生产；真实Chrome验证自动模式HMR替换并销毁旧实例、页面不刷新、慢configure迟到不覆盖新实例、私有实例继续可用；销毁默认实例后的请求明确失败且不发网。manual重载后由宿主持有实例，配置热更不销毁该实例。总计16个真实GET。

uninvoke保留文件且仍可构建。remove之前，测试明确迁移Home和boot消费者，再验证每宿主21个受保护文件/API/配置/基线不被删除改写；移除请求包后Quasar/Vue等仍在，生产构建通过。**没有承诺卸包后全量类型检查通过**：保留的配置和生成文件仍可能导入已移除SDK，宿主必须处理剩余引用。不能把测试的显式消费者迁移说成AE替宿主自动改业务代码。

## templ安装依赖：迟到认证和保留链

这里使用templ真正安装的alpha.10，重新CLI生成、strict和Vite生产构建，在隔离生产探针中执行10阶段。没有给templ产品增加实验页面；这组结果不等于产品登录/刷新全流程已验收。

服务端先持有完整响应头，再在另一请求中发出响应头和部分JSON。宿主分别使认证上下文失效，随后服务端才补完响应。fetch包装只观察同一真实Response的头到达次数，不读/克隆/替换body，不制造延迟结果。

| 阶段 | state ID | queue ID | 当前请求ID |
| --- | --- | --- | --- |
| headers-live / revoked | 66631 | 67297 | 68183保持 |
| headers-settled | 66631 | 67297 | 原ID在后续快照消失 |
| body-live / revoked | 66631 | 67297 | 新请求107033保持 |
| body-settled / instance-alive | 66631 | 67297 | 原ID消失，匿名请求可成功 |
| destroyed-held | 66631 | 67297 | 宿主仍持有实例，保留合理 |
| released | 原ID消失 | 原ID消失 | 无请求对象 |

ID只属于本次强制GC快照，不是公共API。state强保留路径可定位为GC roots → window.heapProbe → instance → 私有Symbol状态；queue由该state中的origin持有。请求等待时的强路径包含原生Fetch管理器和待决异步工作，真实结算后消失。分析没有把AllocationSite弱候选当强保留。

两个旧响应均以AUTH_RECOVERY_FAILED/stale结束，不重放；进入宿主策略0、进入最终调用方0、隐式refresh0。同一实例保持可用，随后显式销毁、宿主释放；10张快照的原ID和路径逐项核对。共3次HTTP，7个共享HTTP类型负例及原体/full/状态/错误模型正例通过，生产摘要不变。

这是两个固定迟到响应及其资源归属的证据，**不是自然GC、整个浏览器堆稳定、长时压力或任意竞态无泄漏的证明**。快照在本机.workbuddy保留，入库JSON保存摘要/对象ID/强路径；未提交大体积原始快照。

## 工具复用、边界与复核

本轮复用原有安装/协议/CDP/堆图算法；新增只读生命周期校验帮助函数和收集器。`auditClientTarball`共用实际归档枚举，提取后与已完成templ审计结果逐项一致；不靠“至少100模块”之类数量猜测。templ验证工具补齐readdir导入并接收profile；没有把静态工具修补登记为实际执行的SDK失败。本轮未发生新的SDK失败，旧失败照原记录保留。

在AE根目录/Node22，有本机原始目录时运行`node scripts/record-alpha10-hosts-v3.mjs`可只读复核并生成两仓记录。它不安装、不卸载、不发网、不运行浏览器；重采集须使用新目录和新的prepared安装会话。卸载会改变临时宿主，不能对已finished会话直接重跑。生成新验证宿主必须向`pnpm test:install <现有tarball>`传原归档，不能再次无参打包alpha.10。

RuoYi8080本轮探测ECONNREFUSED；未pull/采用最新文档，无有效token，不声称真实后端认证、ticket或幂等成功。所有自有Chrome/服务收尾，5个生命周期/协议端口重新短暂绑定并释放成功。

收尾复核207项证据输入摘要、69客户端模块、6份基线/9个API与Git起点相等、4个旧vendor归档不变、5个工具语法、文档角色版本和180项完整状态未变；两仓治理硬检查通过。旧规模提示保留，不作为本次新增失败。

新包SSR仅客户端、独立多应用、流/高级投影完整UI、全部资源联合与生产校准、自然GC/整夜/RSS、Windows和其他最低/稳定浏览器仍未验证。旧alpha.9已测结论不能自动继承到alpha.10；下一步优先同alpha.10补SSR客户端/多应用，再核对资源与外部环境。DEV-16/17、180项完整E/AC状态保持，不引入CI、不推送、不发布npm。
