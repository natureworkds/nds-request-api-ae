# alpha.13：Safari 启动模式与固定 origin 模块失败

AE `6102ace`、templ `babe37bc` 已推送。会话创建问题已在本机验证出处理路径：用户授权退出普通Safari后，由驱动启动Safari，共享、每UI新建和保留旧标签的反序对照均通过。普通进程下的固定origin模块失败仍未闭合，旧失败不覆盖。[本轮机器证据](dev16-alpha13-safari-modules-20261205.json)及[驱动启动后的独立验收记录](dev16-alpha13-safari-launch-20261205.json)分开记账，Windows原生留到最后。

## 不变的候选与检查条件

继续使用 `3.0.0-alpha.13`，SHA256 `5f6f94854fcb96e8b900cba8f90a78fdca3f5b420dc5e28b1b90155ee1e94cea`，Node22.22.2、Safari27.2、官方驱动21625.2.8.18.4。69个已安装客户端文件、真实生成sample API及templ@8aba5b04的双UI生产文件树保持冻结身份；没有重打包、改SDK、宿主业务或基线。

原15秒入口等待、100秒回传和资源门槛不变。WebDriver创建命令45秒观察上限沿用上一轮，不是AE请求超时。原生打开指open命令打开普通Safari页面；WebDriver会话是工具与自动化Safari之间的控制连接，二者不能混算。

## 会话拒绝：确认原因并完成真实复验

此前只读取驱动日志，本轮同时读取已知Safari PID97268的自动化日志。19:20:16.611，Safari对与驱动请求相同的跟踪ID明确记录：

> Safari was not launched for automation.

驱动随后约30秒返回HTTP500并回到Disconnected。机器证据只发布匹配结果、跟踪ID哈希和脱敏片段；原始系统日志留在忽略目录，不提交用户浏览信息。普通Safari拒绝自动化会话是本次超时的直接原因，不再把图形服务bootstrap错误直接当根因。

用户明确授权再退出Safari一次。UI发出退出后，一次界面检查出现起始页，因此没有据此声称退出成功；继续完成同一退出流程，最终用pgrep确认没有Safari进程，再仅发送WebDriver创建请求，没有用open或应用观察接口手动重开普通窗口。总共两次Cmd-Q动作及未捕获瞬间isRunning=false的边界留在precondition中；最终进程查询为空。驱动启动了新进程79255。

| 驱动启动后，同一固定origin | UI尝试 | 会话身份 | 清理与结果 |
| --- | --- | --- | --- |
| 共享会话，两轮Naive→Ant | 4通过 | 四次导航同一个ID哈希，窗口计数1 | 生成调用、资源断言及DELETE通过 |
| 每UI新建，两轮Naive→Ant | 4通过 | 四个不同ID哈希，各自窗口计数1 | 每个自有会话DELETE通过 |
| 共享并保留旧测试标签，两轮Ant→Naive | 4通过 | 同一ID，窗口计数2、3、4、5 | 反序同址仍通过，最后DELETE整个自有会话 |

本机12次UI均通过，共432HTTP/300WS。六个独立会话ID与官方日志中的DELETE逐一哈希关联，每个恰好删除一次；外部Terminal驱动最终仍ready，未被工具停止。不是把“没有会话可删除”写成释放成功。

通过UI继续核对32MiB、额外256KiB拒绝、16连接、64消费者、共享底层64B、卸载前16B，以及卸载后六项归零。此处理路径只在当前Safari27.2环境完成验证，不是SDK修复，也不代表任何HTTP500都应退出浏览器。未来存在用户普通Safari窗口时，工具不能自动退出，须遵守所有权及用户授权。

## 普通进程下：收窄到模块加载失败

退出前增加显式 `--module-diagnostics`。观察在原结果和原iframe快照之后执行，不再次调用runChecks，也不将晚到就绪改成通过。它在iframe自己的JavaScript环境（realm）中对相同入口URL执行动态import，区分成功、拒绝和3秒仍等待；记录有界ResourceTiming与样式表状态。导入被拒时再独立fetch入口，保存状态、长度和SHA256，不存脚本正文。若CSP禁止该诊断，记录observer-error，不修改CSP；观察器不属于宿主SDK。

首版消息桥观察器未通过校准，把已成功模块也判为pending；原结果和失败log保留，该版从未用于产品结论，且未冻结其源码字节。替换为目标realm观察器后，两次校准均正确区分成功、抛错和持续等待，模块执行次数均保持1。校准是测量工具验证，不计SDK请求或资源验收。

| 退出前的对照 | 轮数／UI | 通过／失败 | 观察 |
| --- | --- | --- | --- |
| 固定origin、Ant→Naive、模块观察 | 3／6 | 3／3 | 三次Naive入口import拒绝，Ant通过 |
| 固定origin、加入口字节fetch | 2／4 | 2／2 | Naive仍拒绝，fetch200、360805B、SHA匹配冻结入口 |
| 每UI独立origin、相同观察器 | 1／2 | 2／0 | 两套通过，入口import fulfilled |
| 固定origin、静态响应显式Connection:close | 2／4 | 2／2 | Naive仍拒绝，不能作为修复 |

七次Naive失败都是原15秒内runChecks未挂载，事后相同入口import返回 `TypeError: Importing a module script failed.`，观察后仍undefined。四次直接fetch均200、text/javascript、no-store且入口字节SHA正确；不能把静态200等同于ES模块图加载成功。ResourceTiming中的零字节项也不能单独证明请求未发送或缓存损坏。

两套构建共有27个同路径文件，其中只有预期不同的index.html字节不同，未发现同名JS/CSS不同字节。以上收窄了缺入口文件、直接取回错误字节和简单保持连接修复的猜测，仍未定位具体失败依赖、缓存或浏览器内部机制。静态Connection:close仅是显式实验，默认与流协议不变；真实Node夹具核对了header只影响静态响应。

退出前9次UI通过、7次失败，共324HTTP/225WS；失败UI协议0，结束活动连接均0。加上驱动启动后的12次通过，本轮合计28次UI、21通过/7失败、756HTTP/525WS，校准和驱动前置探针另计。旧失败保持原字节，不能用新进程成功覆盖普通进程失败。

进程重置、启动模式和受控页面生命周期同时发生变化；虽然保留旧标签的反序对照也通过，仍不足以证明两个问题同因或原模块问题已修复。RL01–RL44继续43已达标/1未达标（RL30），本机三种WebDriver模式已验证；普通进程原反例、完整平台及Windows仍留在待办。

## 本机复现与下一步

AE根目录，先选择Node22.22.2。本机冻结生产样本仍需保留；这些不是Windows新克隆安装命令。

```sh
mkdir -p .workbuddy/safari-module-check-20261205-a
node scripts/verify-rl30-module-diagnostics-v3.mjs .workbuddy/safari-module-check-20261205-a/calibration
node scripts/run-templ-rl30-safari-v3.mjs joint-20261204 alpha.13 --antd-first --repeat=3 --trace-static --module-diagnostics
node scripts/run-templ-rl30-safari-v3.mjs joint-20261204 alpha.13 --webdriver-shared --repeat=2 --trace-static --webdriver-endpoint=http://127.0.0.1:9588
node scripts/run-templ-rl30-safari-v3.mjs joint-20261204 alpha.13 --webdriver-fresh --repeat=2 --trace-static --webdriver-endpoint=http://127.0.0.1:9588
node scripts/run-templ-rl30-safari-v3.mjs joint-20261204 alpha.13 --webdriver-shared --webdriver-retain-tabs --antd-first --repeat=2 --trace-static --module-diagnostics --webdriver-endpoint=http://127.0.0.1:9588
```

校准输出必须使用不存在的新目录；重复运行时将示例的`-a`换为新后缀，两条命令保持一致。普通进程故障调查与驱动模式应分开执行，不混用新旧进程结果。需要退出普通Safari时先取得授权，再确认进程确实退出，由已启用的官方驱动启动自动化进程。保留标签只允许共享会话，最终关闭自己创建的整个会话，不停止外部驱动。

下一步可在明确的普通进程复现条件下，继续定位失败模块图或准备最小复现；当前不应通过延长15秒门槛、改写冻结产物或清除失败记录来关闭问题。alpha.13长期堆、入口预算、有效token、本机未覆盖项及Windows原生仍分别未验证，DEV-16/17/18继续开发中。

收口检查：Node22相关回归17/17、两仓治理测试各10/10通过；台账v1.156的156份唯一证据路径无缺失，25个导出目标和8份公共声明与冻结包一致。原JSON和两份tarball摘要不变。这些工程检查不替代未覆盖的浏览器或Windows验收。

templ本轮摘要已保存为本地提交`9cec55dc`，尚未推送；它绑定两份AE机器报告的精确SHA256。用户指定的`6102ace`/`babe37bc`已推送，本轮新增提交与前批分开记录。

## 修订记录

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.0 | 2026-12-05 | 确认普通Safari拒绝自动化的直接原因，完成驱动启动后三种模式与6会话释放；模块失败七次及校准/静态传输负对照单列。 |
