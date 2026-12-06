# alpha.13：历史任务上层归属核对与JS/CSS失败文档

本轮新增的可靠结论是：**新复现的一对JS/CSS404，已经按唯一响应ID精确关联到随后失败的Ant根iframe。** 历史Task2514/C3658，以及前轮另外两个静态404，取得了资源URL和父页URL上下文的更多佐证，仍没有上层原生加载对象与Page/Frame的精确桥梁。

还需更正前轮范围：旧观察器只接受`.js`，所以旧CSS404应是“未覆盖、无法归属”，不能说“已观察但未匹配”。旧机器记录和失败保留，不追补数据。[本轮机器证据](dev16-alpha13-safari-ownership-20261206.json)包含新旧范围、校准被拒记录及完整结果；[前轮报告](dev16-alpha13-safari-expiry-20261206.md)保持原样。

## 推送与候选

先完成AE `6afa3f7`、templ `fc696e2f`推送，两仓exit0，然后开始本轮调查。命令级HTTP1.1，未改全局Git/网络设置。

仍为`3.0.0-alpha.13`，SHA256 `5f6f94854fcb96e8b900cba8f90a78fdca3f5b420dc5e28b1b90155ee1e94cea`，Node22.22.2、Safari27.2/WebKit21625.2.8.18.4，普通Safari486/Networking492。本轮未退出Safari或创建WebDriver会话。复用templ@8aba5b04生产树，执行器逐次检查69个已安装客户端文件与真实生成API；没有重打包或改SDK、宿主业务代码/依赖/基线。

## 历史上层对象能否恢复

先核对已有原生日志的全部类别及其结构，使用完整URLSession任务标识（会话和任务尾号），不能只按尾号、线程、相近时间或traceID找Page。

| 历史事件 | 资源路径佐证 | main-document URL上下文佐证 | 任务记录 |
| --- | --- | --- | --- |
| Task2514 / C3658 | Naive入口index-DVXiga1L.js | /rl30-naive.html | 3条，活动ID为0，回溯各1帧 |
| Task6750 / C9730 | Ant入口index-Dq5UrK7z.js | /rl30-antd.html | 同上 |
| Task6751 / C9731 | Ant样式locales-C2fTIFp5.css | /rl30-antd.html | 同上 |

本轮校准先对三资源各请求三次，加根路径控制；首次首个请求的候选相差仅5ms，被要求大于5ms的规则拒绝，整组不能用于归属。保留拒绝输出，随后将导航和首个请求隔开300ms再跑；不放宽80ms窗口或5ms差距阈值。两者是后验诊断规则，不是已冻结验收预算。

为区分父页，再加`/home`和两个`/rl30-*.html`，共13次受控请求、7种不同URL；三资源各三次、四上下文各一次。每种URL散列稳定且相互不同，目标与main-document字段分别比较。校准均返回带唯一ID的诊断JSON，浏览器回传一致并关闭服务；不加载SDK，不是冻结JS文件或真实API调用。原生/服务端时钟本轮差约23～24ms，不能当成统一时钟。

结果支持上表URL上下文。**上下文不是Page身份：同名父页可以有多个标签，也尚未确认该字段是否保留了历史请求信息。** 不据此声称Naive/Ant页面的JavaScript直接发网，更不能把原生窗口里恰好出现的pageProxyID/frameID填到任务上。

三条任务都没有完整标识对应的`NetworkResourceLoader::startNetworkLoad`引用。活动ID及父活动ID为零，无法做父子活动连接；每条backtrace只有一个日志记录点，不是创建调用栈。相同traceID在其他任务也出现，不能作为唯一关联键。单元正例确认：完整会话+任务引用存在时可解析Page/Frame；相同尾号、不同会话和相同traceID均不得匹配。**上层SpeculativeLoad对象、具体原生Page/Frame继续未验证。**

这里只提交散列相等关系、脱敏计数与SHA256。32位散列仍可能碰撞，URL与响应ID也未直接出现在对应原生记录中；资料不足的历史事件不能通过后续成功复跑补出身份。未启用全局debug、未附加调试器、未改系统保护。

## 补上CSS观察并校准

原`fixture-document-v3.mjs`在浏览器采集和服务端接收两处只接受`.js`。前轮CSS的“unattributed”因而没有完整覆盖依据；这是验证工具范围，不是SDK缺陷。现在两处均限定为同源`/assets/*.js|css`，CLI同样接受CSS，查询、凭据、外域及其他路径仍不入记录。观察器摘要写入version2、assetKinds；旧记录按已核对的源版本显式标为JS-only，不把缺失元信息猜成支持。

归属结果增加观察范围；只有已知所有输入都不支持该类型且无精确匹配时为`uncovered`。有CSS支持但没匹配仍为`unattributed`，两者都不能算通过。

Safari实际校准覆盖200模块、404模块、404预加载、200样式和404样式五项。五个唯一响应ID均对应同一文档；模块执行1次，200样式的计算属性为ready，404样式有LINK/stylesheet错误。0丢弃、0拒绝、0上报失败，服务关闭。前两次校准原件保留，最终带计算属性断言的记录单独保存。

## 本轮新失败的精确文档归属

在原切换树、反序Naive→Ant的第一轮中：

| Naive阶段404响应ID | 路径 | 后续消费文档 |
| --- | --- | --- |
| 59772f3c-3b2b-48d7-a9b1-b7ec94d6f059-3 | /assets/index-Dq5UrK7z.js | 2fb1f4f0-c47f-46da-9bdb-efd1f4971f8c |
| 59772f3c-3b2b-48d7-a9b1-b7ec94d6f059-4 | /assets/locales-C2fTIFp5.css | 同一文档 |

该文档实际绑定`/rl30-antd.html`父页中的`/` iframe，根HTML身份及原摘要可核对。资源记录携带相同响应ID，并分别有SCRIPT和LINK错误；runChecks未挂载、SDK请求0。新原生日志中的传输候选分别为Task7231/C10428、Task7232/C10429；URL与Ant父页上下文得到佐证，但它们仍没有直接loader/Page/Frame连接。

这确认了**本轮一对新响应的消费文档**，不等于历史Task2514的首次发网对象，也不把它追补为早先aa1cfdb6尾号4/5的消费归属。历史JS仍未匹配；历史CSS明确未覆盖。本轮Ant阶段又出现一个Naive入口404（ee00c985尾号4），仍未归属，保留原件。没有证明CSS单独足以导致启动失败。

```mermaid
sequenceDiagram
  participant N as Naive阶段服务器
  participant A as 随后Ant根iframe
  participant P as Ant验收父页
  N-->>N: Ant JS/CSS返回404，记录R1/R2
  A-->>A: 资源观察含R1/R2
  A-->>A: SCRIPT及LINK错误
  P->>A: 核对文档ID与runChecks
  A-->>P: 未挂载，SDK请求0
```

## 同包真实调用及稳定对照

| 条件 | UI通过/失败 | SDK HTTP/WS | 静态404 |
| --- | --- | --- | --- |
| 原树Ant→Naive两轮 | 4/0 | 144/100 | 0 |
| 原树Naive→Ant两轮 | 3/1 | 108/75 | 3 |
| 原64资源稳定托管Ant→Naive | 2/0 | 72/50 | 0 |

总10UI、9通过/1失败，324HTTP/225WS。 本轮SDK复验前执行过同源URL校准，可能影响浏览器历史/缓存；这是诊断序列，不宣称未干预状态的独立正式验收。随后父页上下文校准不能追补先前失败。失败入口的协议请求为0，CLI反序组exit1保留；其后同组第二轮通过不覆盖首轮。稳定托管也只作为独立控制，不能升级RL30。所有通过UI保留32MiB、16连接/64消费者、共享64B及卸载归零断言；各阶段结束活动HTTP/SSE/WS为0。静态/观察/校准请求不计入SDK HTTP。

## 复现与代码职责

在AE根目录使用Node22.22.2，叶目录必须不存在，固定9560校准不可与宿主并行。普通Safari窗口不退出。

```sh
mkdir -p .workbuddy/safari-owner-next
node scripts/verify-document-trace-v3.mjs .workbuddy/safari-owner-next/calibration-css
node scripts/verify-native-url-hash-v3.mjs .workbuddy/safari-owner-next/native-url-calibration --context-paths
node scripts/run-templ-rl30-safari-v3.mjs joint-20261204 alpha.13 --repeat=2 --trace-static --trace-context --trace-documents
```

真实SDK命令依赖本机保留的`.workbuddy/dev16-alpha13-rl30-joint-20261204`；新克隆需按候选准备步骤创建，不能当Windows执行说明。URL校准与浏览器回传结束后，取该窄窗口Networking日志，再调用`analyzeNativeOwnership(history,calibration,report)`；函数只输出佐证，不自动生成缺失Page。旧CSS单独核对时，输入record明确设置`observedAssetKinds:['js']`，CLI target可为css。

本轮第三次职责复核：URL匹配/时钟规范化/Task提取集中在同一离线模块，旧接口保留既有输出；新ownership入口只做上层链接和诊断边界。fixture-document统一JS/CSS白名单和版本；document-attribution只按ID归属并附覆盖范围，不复制SDK。新测试验证精确会话、CSS覆盖、歧义和上下文不等于Page。

## 台账和边界

36项相关Node回归通过，最终两仓治理及候选审计见JSON finalChecks。台账v1.162；RL01–RL44仍43达标/1未达标，DEV-16/17/18开发中。MEM-0189增加本轮第八次独立启动失败，旧反例不清零。校准首次歧义和工具补丁/路径误选分别留证，不计SDK失败。 收尾根摘要断言曾误把正例也与失败Ant比较；限定目标404后两条原根摘要均与冻结Ant一致，工具事件另存，不计SDK失败。

历史上层加载对象与原生Page/Frame、旧两个响应的消费文档、精确内部过期及历史因果继续未验证；旧Safari iframe、Firefox headers-only和lazy失败保留。有效token鉴权、alpha.13长期堆/入口预算、完整平台、Windows原生仍未验证，Windows最后。

## 修订记录

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.0 | 2026-12-06 | 更正旧CSS未覆盖，补历史父页URL上下文与上层链接核对；新JS/CSS响应精确归属失败Ant文档，保留10UI九过一败和稳定控制。 |
