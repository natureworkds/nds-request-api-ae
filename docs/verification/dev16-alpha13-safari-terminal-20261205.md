# alpha.13：Terminal 官方驱动的共享与新建会话对照

后续：6102ace/babe37bc已推送；同alpha.13确认普通Safari因非自动化启动模式拒绝会话。经授权退出后由驱动启动，共享/每UI新建/保留旧标签反序12UI全过（432HTTP/300WS、6会话各DELETE一次）。退出前固定origin7次Naive模块导入失败保留，原生控制9过7败（324HTTP/225WS）；RL30仍未达标，Windows最后。 [新实测](dev16-alpha13-safari-modules-20261205.md) 本页旧机器JSON保持原字节；此前“会话未验证”由本轮本机三模式证据接续，普通进程失败仍保留。

用户已在新 Terminal 窗口启动官方驱动 `127.0.0.1:9588`；本轮实际执行两种入口及复验，8次创建全部由驱动返回HTTP500，未取得可用会话。严格会话的页面调用和释放验收仍未完成；原生控制另外取得3次UI通过、1次启动失败。[机器证据](dev16-alpha13-safari-terminal-20261205.json)分列实际执行和未验证内容。旧失败JSON不覆盖，Windows原生留到最后。

## 保持的验收条件

归档仍为 `3.0.0-alpha.13`，SHA256 `5f6f94854fcb96e8b900cba8f90a78fdca3f5b420dc5e28b1b90155ee1e94cea`。使用 Node 22.22.2、Safari 27.2、官方驱动 `21625.2.8.18.4`，沿用 `.workbuddy/dev16-alpha13-rl30-joint-20261204` 的真实生成 sample API、69 个已安装客户端文件和 templ@8aba5b04 双 UI 生产文件。未重打包、修改 SDK、宿主业务或基线。

共享会话是让多个 UI 复用同一个 WebDriver 控制连接；每 UI 新建会话则应分别创建并释放连接。WebDriver 会话和 AE 请求实例不是同一层。只有实际取得会话 ID、完成页面检查并删除自有会话，才能核对共享 ID 相同、新建 ID 不同及卸载释放，不能用 `/status` ready=true 代替。

## 修正诊断：客户端与驱动的30秒竞争

首次 Terminal 共享入口在客户端30秒时被取消。驱动诊断日志随后显示该请求返回 HTTP500，并记录：

> The following asynchronous operation timed out: Request creation of a new automation session

这是本机官方驱动的实际错误文本；记录见机器证据的原始日志 SHA 和脱敏片段。日志状态由 `AppIsReady` 回到 `Disconnected`。此前只看到客户端超时的描述不完整：客户端取消掩盖了几乎同时返回的驱动错误，不能再把30秒取消当作驱动无限挂起或没有响应的证明。

测试工具仅将 `POST /session` 等待改为45秒，其余 WebDriver 命令仍30秒。修改后共享复验在30014ms收到完整 HTTP500、`session not created`，明确指向连接 Safari 时的创建自动化会话超时。AE HTTP 超时、原15秒UI入口等待、100秒结果回传和SDK资源预算均未改变；延长观察窗口不是SDK修复。

每 UI 新建入口两轮、四次请求均返回同类 HTTP500，耗时30012、30013、30013、30014ms。每次 created=false、deleted=false、driverStopped=false、driverOwnership=external；两轮各自夹具的 AE HTTP、WS及结束活动HTTP/SSE/WS均0。这里的API协议计数不包含访问驱动自身的 `/status` 和 `/session`。

另外进行一次独立共享创建复验，结果在 sharedRecheck 中留存；它的退出码0表示诊断脚本成功核实预期错误，并不表示Safari会话创建或SDK验收成功。不能将该诊断退出码混入产品通过次数。

## 日志与所有权

只读监听检查核对本次9588服务的 HTTPService PID为48705；它与用户启动的官方驱动日志文件匹配。只读取该PID的系统日志，原始系统日志仅留在被Git忽略的 `.workbuddy/alpha13-safari-terminal-20261205`；入库摘要脱敏会话跟踪UUID，不提交其他应用日志或用户浏览资料。

Terminal启动后的日志也存在图形服务 bootstrap / bringForwardRequest 错误，随后识别现有Safari并请求新会话。GUI bootstrap 指进程访问图形服务的启动环境。Terminal启动未消除错误，但这些日志不能单独证明访问错误就是根因；不能声称“换Terminal即可修复”，也不为此扩大权限或再次退出Safari。

确认驱动响应HTTP500并回到Disconnected后，才串行安排下一条创建；没有在未确认的创建请求上叠加新请求，没有查询或删除未知会话。外部驱动始终由用户持有，工具不停止它。未取得ID时没有DELETE，是正确的所有权边界，不能写成“已验证真实DELETE成功”。

本轮还通过Safari界面的受支持AX Raise动作前置已有RL30窗口，再单独尝试创建；其结果独立记录为 foregroundControl。没有修改认证、远程自动化开关、缓存、全局设置或用户页面内容。

独立共享复验和前置窗口控制均在30014ms收到相同HTTP500，未取得ID。官方HTTP日志共记录8条POST创建及8次HTTP500：原30秒客户端取消1次、45秒共享入口1次、每UI新建4次、独立共享复验1次、前置窗口控制1次。后两种诊断脚本记录成功不能算作会话成功。

## 原生控制：保留本轮新失败

| 原生控制 | 通过／失败 | AE协议与释放 |
| --- | --- | --- |
| 固定origin，Ant→Naive | 1／1 | Ant 36HTTP/25WS，资源断言通过；Naive启动失败，协议0，两套关闭夹具后active均0 |
| 每UI独立origin，Ant→Naive | 2／0 | 两套各36HTTP/25WS，资源断言及卸载归零通过 |

三个通过UI合计108HTTP/75WS，按既有共同断言核对32MiB、共享64B计量、卸载前16B及卸载后六项归零。它们是原生打开控制，不能替代WebDriver会话结果。新建入口四次预检另记为未验证；两个共享CLI入口在生成summary之前失败，独立诊断对象另列，不能混入UI通过数。

固定origin失败的Naive首次保留了失败iframe快照：readyState=complete、visibility=visible、path=/、checks=undefined；script为`/assets/index-DVXiga1L.js`，preload列表与冻结Naive HTML完全一致。服务端记录的静态响应均200，HTML、入口JS及对应资源摘要匹配冻结文件，未见本次返回错误UI入口的证据。该结果不能证明所有模块已经执行或没有运行期阻塞；不能把正确HTML、静态200或独立origin通过直接等同于启动问题已修复。

本轮4个有summary的轮次共8次UI尝试：3通过、1失败、4预检未验证；与8次驱动创建不是同一分母。旧Safari失败和本次失败均保留，MEM-0189/0197达到第三次独立控制后分别建立详细记录，根因继续unknown。

## 可复现入口和未完成项

AE根目录、Node22.22.2，在已准备相同冻结生产样本且用户专用驱动运行时，串行执行：

```sh
node scripts/run-templ-rl30-safari-v3.mjs joint-20261204 alpha.13 --webdriver-shared --repeat=2 --trace-static --webdriver-endpoint=http://127.0.0.1:9588
node scripts/run-templ-rl30-safari-v3.mjs joint-20261204 alpha.13 --webdriver-fresh --repeat=2 --trace-static --webdriver-endpoint=http://127.0.0.1:9588
```

共享入口创建失败会在进入UI前退出；新建入口逐UI保存预检失败、协议0和夹具关闭记录。上述命令依赖本机保留的 `.workbuddy` 样本，不是给Windows新克隆工程的安装命令。

如果出现客户端取消而驱动终态未知，先核对该次驱动日志和状态，不重复堆积请求。若最终需要退出专用驱动，由启动者在该Terminal窗口Ctrl+C；不要终止其他Safari或用户进程。本轮驱动仍保留，没有声称其退出已验证。

原生打开成功的历史证据继续只证明原模式范围；旧Safari固定origin启动失败、DOM-only iframe、Firefox headers-only和lazy预算失败保留。RL01–RL44维持43已达标/1未达标（RL30），其中完整平台、Windows原生以及本轮未能执行的真实共享/新建会话页面行为继续未验证。DEV-16/17/18保持开发中，alpha.13长期堆、入口预算和有效token鉴权本轮不自动补验。

Node22执行器16/16、两仓治理测试各10/10通过；台账v1.155的155份唯一证据路径无缺失，25个导出目标和8份公开声明与冻结归档一致。两仓alpha.13 tarball和历史机器JSON保持原字节。以上工程核对不替代真实Safari会话验收。

收口工具事件：一次git diff误传两仓目录，触发目录内容比较而非仓库状态，exit1且没有修改文件；改为分别在各仓使用明确路径后，AE产品目录、templ源码/vendor/锁文件均无差异。该命令错误另记MEM-0200，不计入SDK或浏览器验收失败。

templ本轮摘要保存为本地提交`babe37bc`，未推送；绑定本页机器证据的精确SHA256。AE与templ本轮都不修改候选或宿主业务，真实会话未验证的结论保持不变。

## 修订记录

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.1 | 2026-12-05 | 关联本机驱动启动模式解决与共享/新建通过，不覆盖普通进程失败和历史JSON。 |
| v1.0 | 2026-12-05 | 实测Terminal共享/新建入口与复验，区分客户端取消、驱动HTTP500及未执行的SDK验收；旧失败保留。 |
