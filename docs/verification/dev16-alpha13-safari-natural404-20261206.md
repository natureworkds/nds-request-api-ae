# alpha.13：带MIME标记的自然404与原生观测缺口

本轮已捕获**19条主样本自然404**，均有预置的唯一MIME标记；其中7条响应ID精确对应5个失败消费文档，包含Naive入口JS及Ant入口JS/CSS配对。未手工请求不存在路径，404来自真实UI切换后自动请求另一侧构建资源。

**原生加载对象、Page/Frame和Task的直接关联仍未建立。** 目标标记没有出现在本轮已采原生日志中，而普通控制的标记可以出现；不能用“普通控制能关联”替代自然失败请求关联，也不能据日志缺失认定某个SpeculativeLoad对象。本轮不回填任何历史任务身份。

## 修订记录

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.0 | 2026-12-06 | 捕获19条标记自然404及7条消费文档归属；记录原生缺口、实时流阳性失败、并发端口事故和租约修复；保留全部排除证据。 |

[机器证据](dev16-alpha13-safari-natural404-20261206.json)分开记录主样本、重叠排除、执行器拒绝、控制及未验证项。[前轮直接关联校准](dev16-alpha13-safari-response-bridge-20261206.md)与旧失败保持原样。

## 推送与候选

先完成AE `a759b73`、templ `2332b71f`推送，两仓exit0，再开始捕获。仅命令级HTTP1.1，无全局Git/网络配置变化。

仍使用`3.0.0-alpha.13`，SHA256 `5f6f94854fcb96e8b900cba8f90a78fdca3f5b420dc5e28b1b90155ee1e94cea`。Node22.22.2、Safari27.2/WebKit21625.2.8.18.4，普通Safari486/Networking492，后续日志核对时再次确认身份。既有69个安装客户端文件、真实生成API及templ@8aba5b04冻结生产树逐次验证；未重打包、改SDK或宿主源码/依赖/基线，未退出Safari。

## 有上限的自然触发序列

预先保存plan：最多20UI，先Naive-only四轮，再Ant→Naive三轮；发现阳性后停止扩展。实际首侧10UI已得到三条JS标记404和三次Naive启动失败。它是受控历史训练，不宣称浏览器未经干预。

随后单独登记CSS方向扩展，最多10UI：Ant-only四轮，再Naive→Ant三轮。整个过程仅运行原生成API及真实UI，不插入缺失路径请求、不替换正常2xx资源。所有阶段预置trace-native-404，服务端记录拟发送的唯一MIME和原Server-Timing响应ID；默认SDK及原构建字节不变。

第一组跨进程目标标记查询为0后，补做最多两个UI的串行实时对照，并加前后普通MIME控制。最后稳定64资源模式两UI作为独立控制，不用于覆盖原切换失败。

## 主要结果与排除口径

| 范围 | UI通过/失败 | SDK HTTP/WS | 验收用途 |
| --- | --- | --- | --- |
| 主样本，含独立稳定控制 | 17/5，共22UI | 612/425 | 采用 |
| 时间重叠整组 | 1/1，共2UI | 另36/25 | 保守排除，原件保留 |
| 第二执行器端口拒绝 | 4个子项无有效夹具记录 | 不并入 | 执行器失败，不算SDK失败 |

主样本22UI包括稳定控制两次通过（72HTTP/50WS）；其余20UI为15过5败（540HTTP/375WS）。五个干净失败都在入口未就绪时结束，协议请求0。通过项继续验证32MiB、16连接/64消费者、共享64B及卸载归零，所有有效阶段结束活动HTTP/SSE/WS均0。静态资源、文档观察和九个普通MIME控制请求不计入SDK HTTP。

共记录21条标记404，其中重叠样本2条仅留作排除证据，主样本为19条。主样本7条归属失败消费文档，另12条文档未匹配；不能称全部资源已经归属。

## 新JS/CSS失败链

| 本轮404响应ID | 路径 | 消费UI | 消费文档ID |
| --- | --- | --- | --- |
| 6b3757f5-6087-4307-bdde-34f05641c66c-5 | /assets/index-DVXiga1L.js | naive | d914ed98-ca0e-4f77-8b68-4400f369f87c |
| 476fe534-22b6-4bd1-8d41-efae86add472-4 | /assets/index-DVXiga1L.js | naive | ee275570-3054-49d0-86a6-d9a51576c4e1 |
| 7a6f518d-f084-4bab-93d8-5efcb68a9a74-4 | /assets/index-DVXiga1L.js | naive | 23bc02d2-5bbe-41b1-b9bc-3ac0d19d0001 |
| 457af85e-074e-4df4-ad92-9d34a4ac4780-3 | /assets/index-Dq5UrK7z.js | antd | 30d1c8bf-673d-41dd-a7f8-aca46388deef |
| f384945e-f38f-4346-bb8a-494828e666e3-6 | /assets/index-Dq5UrK7z.js | antd | fbe29639-ebb3-48a6-9e6b-e35e2bb67ca3 |
| 457af85e-074e-4df4-ad92-9d34a4ac4780-10 | /assets/locales-C2fTIFp5.css | antd | 30d1c8bf-673d-41dd-a7f8-aca46388deef |
| f384945e-f38f-4346-bb8a-494828e666e3-7 | /assets/locales-C2fTIFp5.css | antd | fbe29639-ebb3-48a6-9e6b-e35e2bb67ca3 |

三条Naive JS对应三个不同失败文档。两组Ant JS/CSS分别落在同一组失败Ant根iframe中，伴随SCRIPT/LINK错误。每个owner都核对实际父页、根iframe身份和冻结原HTML摘要；不是按服务端当前stage、路径相同或时间相近猜测。

JS/CSS配对确认的是“该文档消费了这些失败响应”。本轮没有隔离证明CSS单独足以导致启动失败。所有响应ID和文档ID均为本轮新值，旧Task2514/C3658等没有被回填。

## 原生日志：目标缺口与阳性控制

本轮去重的Networking归档证据共98749条记录；对21个本轮标记另做跨进程精确字符串查询，未匹配。直接解析器对19个主响应均返回missing、owners为空。归档窗口、日志摘要和输入源SHA保存在机器证据；日志原件只在.workbuddy。

在同一阶段取普通MIME控制：前后两组三响应在归档中均可直接关联原生Page/Frame及完整Task；另一个前缀控制的三个MIME也在归档出现。它们的预期404是合成控制，不是主样本自然404。

实时PID流及仅匹配本工具MIME前缀的流却都没有捕获阳性事件。前后控制HTTP成功、事后归档共9条MIME可见，实时事件数为0。因此**实时流未通过阳性校准，不能用于阴性推断**。当前根因未知，不写成Safari缺陷、全局日志关闭或权限已解决。读取log帮助时的沙箱拒绝已通过只读提权核对语法处理，没有更改日志配置。

这些证据说明：归档关联方法对普通响应可用，但本轮自然失败请求没有可直接连接的记录。可能涉及不同加载/缓存路径或观测覆盖，但未经验证。不能根据缺事件推断SpeculativeLoad，也不能把URL散列/父页上下文升级为精确Page/Frame或首次Task。

```mermaid
flowchart LR
  A[本轮标记自然404] -->|响应ID精确| B[7条失败JS/CSS文档归属]
  A -. 目标标记未在原生日志出现 .-> C[原生对象与Page/Frame未验证]
  D[普通MIME阳性控制] -->|归档精确| E[控制自己的原生Page/Frame与Task]
  E -. 不可借用给目标响应 .-> C
```

## 执行器冲突及修复

我在CSS批次尚未结束时误启动第二批实时对照，固定端口9560被占用。第二执行器产生EADDRINUSE，随后因network.json缺失，收集脚本KeyError退出。这组四个子项没有形成有效fixture网络记录，全部保留，不算SDK失败。

原CSS批次的hvYqG6整组时间与误启动重叠，保守排除两个UI；其中Ant100秒超时在第二次启动前已等待，**不把超时根因直接归咎并发bind失败**。原超时及Naive成功记录都不删除。其他干净失败的时间窗不重叠。

统一runNativeRl30现在先取得协作租约：在当前用户标准临时根中原子mkdir，记录PID和随机所有权token；只按相同owner释放，不强制抢旧租约、不终止其他进程。跨进程拒绝、释放后接纳、旧release不能删除新owner、token变化与不完整租约均有测试。真实CLI持锁对照以NATIVE_FIXTURE_LANE_BUSY在创建运行目录/启动浏览器前退出，随后租约释放。

这是协作执行器的互斥，不是对外部服务的端口保留；不同临时根或不使用该执行器的程序不受保护。崩溃留下的租约会失败关闭，需要先核对owner及端口后再人工处理，不能自动杀进程。Windows原生行为仍未验证。

## 本机复验

在AE根目录使用Node22.22.2，先等待任何当前native批次完成。保留的冻结样本为.workbuddy/dev16-alpha13-rl30-joint-20261204；以下不是Windows新克隆安装步骤。

```sh
node scripts/run-templ-rl30-safari-v3.mjs joint-20261204 alpha.13 --naive-only --repeat=4 --trace-static --trace-context --trace-documents --trace-native-404
node scripts/run-templ-rl30-safari-v3.mjs joint-20261204 alpha.13 --antd-first --repeat=3 --trace-static --trace-context --trace-documents --trace-native-404
```

CSS方向将第一项换成antd-only，第二项去掉antd-first。每个输出目录新建，不覆盖原件；历史训练、探测、稳定控制和无效执行器分开计数。采集对应窄窗口原生日志后，以bridgeNativeResponses解析标记、correlateDocumentResponses核对消费文档。missing必须保持未验证，不用时间或路径兜底。

本轮职责复核：互斥放在统一native执行器入口，覆盖使用它的本机native浏览器运行；端口与浏览器验证不复制到SDK。旧运行函数仅改为受租约保护调用，真实生成API/资源断言不变。新增租约测试及真实CLI拒绝控制，本轮相关回归44项通过。

## 台账与未验证项

台账v1.164；RL01–RL44仍43达标/1未达标，DEV-16/17/18开发中。两仓治理及同候选审计写入JSON finalChecks。MEM-0189登记本轮第九次独立复验，五个干净失败归同轮事件，不按重复日志膨胀次数；端口执行器错误和实时流观测故障另列。

**已验证：**标记自然404的捕获、7条失败消费文档、普通归档MIME关联、协作租约与真实CLI拒绝。**未验证：**目标自然404的原生加载对象/Page/Frame/Task直接关联、实时流缺事件根因、12条其他主404的消费文档、历史首次发网身份及过期因果。

旧启动失败、Safari iframe、Firefox headers-only、lazy反例保留。Windows原生、完整平台、有效token鉴权及alpha.13长期堆/入口预算仍未验证，Windows最后。
