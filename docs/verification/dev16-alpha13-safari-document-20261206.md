# alpha.13：真实失败文档归属与稳定托管重复验证

本轮已把三次真实启动失败关联到具体页面：**Naive验收父页里的根iframe**。它的资源记录携带了前一Ant阶段404响应的唯一标识。稳定托管在关闭检查器后、未注入HTML的双顺序重复验证中12次全过。

这里明确两个边界：“失败结果属于哪个文档”已在这三例确认；“浏览器最初发网时使用哪个内部Page/Frame或预取对象”仍未验证，不能把后续文档归属直接说成首次网络调用栈。检查器对照另有一次404未能归属，保留在待办。[机器证据](dev16-alpha13-safari-document-20261206.json)含原始结果、精确关联与未匹配项；[前轮证据](dev16-alpha13-safari-stage-20261206.md)及原JSON不改写。

## 推送与候选身份

先完成AE `8fd5976`、templ `9205ed76` 推送，两仓均exit0、origin引用一致，再开始诊断源码与浏览器工作。使用单次HTTP1.1、40秒上限，没有改全局网络或Git配置。

同一 `3.0.0-alpha.13`，SHA256 `5f6f94854fcb96e8b900cba8f90a78fdca3f5b420dc5e28b1b90155ee1e94cea`。Node22.22.2、Safari27.2、普通进程PID486；未退出Safari或新建WebDriver会话。69个已安装客户端文件、真实生成sample API、templ@8aba5b04双UI冻结生产树、两仓归档继续一致。SDK、宿主源码、依赖和基线不变，没有重打候选。

## 如何确认页面，而不是只看Referer

沿用read-docs核对[W3C Server Timing草案](https://w3c.github.io/server-timing/)：响应可通过Server-Timing描述字段携带关联数据，页面资源记录提供serverTiming。草案不作为Safari兼容证明；本机先在新origin用200模块、404模块、404预加载三项校准，均准确对应唯一文档，模块执行次数1。

显式`--trace-documents`诊断做三件事：

1. 每条静态响应加入随机唯一响应ID；服务端保存ID、路径、状态和当前托管阶段。
2. 仅在夹具根HTML的head最前插入观察器，分配文档ID，记录该文档的资源ID及SCRIPT/LINK加载错误。
3. 父页从实际iframe读取文档ID；分析器跨全部阶段按响应ID和路径精确关联，且要求该文档与真实根HTML响应、父页结果一致。不能用同路径、相近时间或服务端stage猜归属；多文档匹配保持ambiguous。

这是显式HTML诊断改动。原HTML摘要与注入后摘要分开保存，冻结文件和JS字节不变。服务端生成过文档ID不等于浏览器执行了它，必须有实际iframe身份和资源观察的对应证据。

## 三次真实失败的对应关系

| 组 | Ant阶段404响应ID | 后续Naive失败文档ID |
| --- | --- | --- |
| 普通原URL，第1轮 | `29a218e4-0ead-49d0-b5ad-86b88cecc85b-5` | `1efd7954-b894-4cbb-bff4-9b8c6510b4a8` |
| 普通原URL，第2轮 | `8666dc10-8d2c-48ae-8e27-cb5e05a5d170-4` | `b0e27923-c179-40eb-a4e4-df37626a4ac9` |
| 仅父页URL唯一，延后iframe组 | `f7dce93c-270d-4f7b-86f3-fcbfdccede3d-3` | `30cf5d1c-d82c-45c5-880b-30335864b1d3` |

三次都针对 `/assets/index-DVXiga1L.js`。对应文档属于 `/rl30-naive.html` 的 `/` iframe；第三组父页有独立导航标识，iframe仍是原根URL。每个文档都记录相同入口的SCRIPT错误，15秒后runChecks未挂载，SDK协议请求0。

```mermaid
sequenceDiagram
  participant A as Ant阶段服务器
  participant N as 后续Naive根iframe
  participant H as Naive验收父页
  A-->>A: Naive入口404，记录响应ID R
  N-->>N: 入口资源记录含serverTiming R
  N-->>N: 同入口SCRIPT加载错误
  H->>N: 读取实际文档ID D
  H-->>H: 15秒入口未就绪
```

这里不是说网络请求直到Naive阶段才发生。关联证明后续失败文档的入口资源记录使用了Ant阶段404的响应标识；它与浏览器预取/跨导航结果复用相符，但缓存内部机制、原始发网对象及是否复用正文仍未直接验证。不能把“当前服务器托管Ant”误写为“当前Ant文档发起”，也不再凭空猜某个旧标签。

## URL、等待窗口及检查器对照

| 条件 | UI通过/失败 | 观察 |
| --- | --- | --- |
| 原URL，文档观察，两轮 | 2/2 | 两个404准确关联到后续Naive失败iframe |
| 仅父页URL唯一，静置750ms后创建iframe，根响应延后500ms | 1/1 | 静置时无根iframe或404；创建后复现，仍关联Naive失败文档 |
| 仅iframe URL唯一 | 2/0 | 该轮通过，不改默认导航；不能替代原URL验收 |
| 原URL，稳定assets并保留文档观察，两轮 | 4/0 | 当前成功入口200可关联，无静态404 |
| 检查器开启，同一任务标签用地址栏串行导航 | 2/0 | Ant后台日志有404，但检查器过滤未显示，跨文档关联未匹配；Naive成功入口为本阶段200 |
| 检查器关闭，不注入HTML，稳定assets，Ant→Naive三轮 | 6/0 | 原URL与门槛，资源断言通过 |
| 检查器关闭，不注入HTML，稳定assets，Naive→Ant三轮 | 6/0 | 反序仍通过 |

整轮26UI、23通过/3失败、828HTTP/575WS。HTTP/WS为SDK协议夹具计数，静态文件、诊断上报和UI图标请求不计在内。检查器组不能称为“没有404”或证明修复；它同时改变了检查器状态和导航方式，不能单独归因Network agent。只操作本轮任务标签，停用缓存复选框保持0，完成后关闭本轮打开的检查器，未关闭其他标签。

延迟组记录了根响应准备写出的bodySentMs=1459与404请求开始=1463（同一夹具进程内毫秒）。前者在调用writeHead/end前采样，不是浏览器收完HTML或内核发完数据的时间；本轮没有证实“404在根HTML交付前发生”的猜测。不得把进程时间直接当跨进程或浏览器统一时钟。

## 稳定托管重复结果

未注入的正式本机重复组共六轮、12UI，实际432HTTP/300WS。使用同一64文件assets联合清单，SHA256 `2145ac06f104f83e5d6eef8474319b532610bc5ee0cb3f2aa897e0f708cccb45`；同名异字节先失败，当前HTML/运行配置保留原件，未知路径仍404。

每个通过UI继续检查32MiB接收、额外256KiB拒绝、16连接/64消费者、底层共享64B、卸载前16B及卸载后六资源归零。整轮所有夹具结束后HTTP/SSE/WS活动连接均为0。未注入组的根HTML与原构建摘要一致，没有文档ID或诊断Server-Timing头。

稳定托管是本机多UI共用origin的夹具处理办法，不是SDK修复，也不建议把任意历史bundle直接混入正式部署。原目录切换模式仍失败，所有失败与此前Safari iframe、Firefox headers-only、lazy反例继续保留。

## 本机复现

在AE根目录先切换Node并确认`node -v`为`v22.22.2`。依赖已保留的 `.workbuddy/dev16-alpha13-rl30-joint-20261204` 冻结样本；不是Windows新克隆安装步骤。下面输出目录须不存在，重复时更换后缀。

```sh
mkdir -p .workbuddy/safari-document-next
node scripts/verify-document-trace-v3.mjs .workbuddy/safari-document-next/calibration
node scripts/run-templ-rl30-safari-v3.mjs joint-20261204 alpha.13 --antd-first --repeat=2 --trace-static --trace-context --trace-documents --module-diagnostics --dependency-diagnostics
node scripts/run-templ-rl30-safari-v3.mjs joint-20261204 alpha.13 --antd-first --repeat=3 --trace-static --trace-context --stable-assets
node scripts/run-templ-rl30-safari-v3.mjs joint-20261204 alpha.13 --repeat=3 --trace-static --trace-context --stable-assets
```

每次运行器会输出新的`.workbuddy/dev16-rl30-safari-...`目录。分析器输入为`{ target, records: [{ name, data: summary }] }`，必须同时包含前后阶段。已有本轮输入可用以下命令再次核对，输出文件也须不存在：

```sh
node scripts/document-attribution-v3.mjs .workbuddy/alpha13-safari-document-20261206/attribution-input-final.json .workbuddy/alpha13-safari-document-20261206/attribution-recheck.json
```

`--trace-documents`要求上下文/静态记录；`--unique-parent-navigation`与`--unique-frame-navigation`只改变指定层，不能与原双层`--unique-navigation`混用。`--defer-frame`要求文档观察和`--diagnostics`；`--delay-root`只允许受控500ms。`--ui-navigation`用于本轮检查器诊断，工具等待任务页的地址栏导航，不是普通自动验收入口。所有诊断模式与未注入组分开计数，15秒入口/100秒回传预算不放宽。

观察器的排队128条、每批32条、服务端512条/阶段、根文档注册32个均有界；不记录Cookie、认证头或任意查询。能力校准和本轮已采集样本未见drop/reject，不宣称捕获了浏览器所有内部请求；检查器组未匹配项继续未验证。

## 台账与剩余边界

26项Node22相关回归通过；两仓治理各10/10及硬检查通过；候选25个导出目标、8份公共声明一致，159份唯一证据路径缺失0，详见机器证据finalChecks。台账v1.159，RL01–RL44仍43达标/1未达标（RL30），DEV-16/17/18开发中。稳定托管本机重复通过，不覆盖原模式失败或全部平台。

仍未验证：原始发网代理/浏览器内部缓存机制、检查器组那一次404的文档归属、其他浏览器同样的页面关联、有效token鉴权、alpha.13长期堆/入口预算及完整平台/Windows原生。Windows最后。工具读取官方资料时Firecrawl传输失败，改用官方W3C页面；一次检查器旧控件ID失效后用完整状态重新定位，均不计作SDK失败。

## 修订记录

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.0 | 2026-12-06 | 关联三次真实失败文档、保留检查器未匹配404，完成12次未注入稳定托管重复及身份分析回归。 |
