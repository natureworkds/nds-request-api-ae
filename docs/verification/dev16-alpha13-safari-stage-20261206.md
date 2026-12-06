# alpha.13：跨阶段404来源链与稳定静态资源托管

本记录给维护者一个可执行的处理办法：同一测试 origin 轮流托管两套 UI 时，保留两套构建的完整 assets，避免下一阶段缺少上一套模块。**本机稳定托管已通过6次真实双 UI 验证；原目录切换模式仍失败，真实故障的具体发起页面尚未完全归属。** 本轮不改 SDK、不重打 alpha.13，也不删除原失败。

[机器证据](dev16-alpha13-safari-stage-20261206.json)包含20次UI结果、已知页面发起链、首次校准断言失败和重测；[上一轮模块图](dev16-alpha13-safari-graph-20261206.md)及原JSON保持原字节。

## 推送与不变的候选

先推送 AE `b2437a4`、templ `542b8a00`。两仓前两次分别出现低速超时、45秒上限终止/接收超时；用户明确选择等待推送成功，期间未执行浏览器诊断或修改诊断源码。随后单次 `http.version=HTTP/1.1` 的有界推送均exit0，origin分支指向指定提交；这不能证明之前由HTTP/2导致，未修改全局Git或DNS配置。公共DNS查询/单次HTTPS解析探测与Git成功分开记录，不将查询地址称为Git实际使用地址。

仍为 `3.0.0-alpha.13`，SHA256 `5f6f94854fcb96e8b900cba8f90a78fdca3f5b420dc5e28b1b90155ee1e94cea`。Node22.22.2、Safari27.2、普通进程PID486。没有退出Safari或新建WebDriver会话，没有消耗新的重启授权。69个已安装客户端文件、真实生成API、templ@8aba5b04的两套冻结生产树及两仓归档一致；宿主源码、依赖、基线未变。

## 真实生成 API：同地址反向对照

origin 固定 `http://127.0.0.1:9560`，每轮 Ant→Naive。未带标识的组保持原父页和iframe导航URL；带标识组为显式独立诊断，不代替原模式。15秒入口/100秒回传门槛不变。

| 顺序 | 条件 | UI通过/失败 | HTTP/WS |
| --- | --- | --- | --- |
| 1 | 目录切换，导航带唯一标识，两轮 | 4/0 | 144/100 |
| 2 | 目录切换，原导航URL，两轮 | 2/2 | 72/50 |
| 3 | 目录切换，原导航URL加请求上下文记录，两轮 | 2/2 | 72/50 |
| 4 | 稳定assets，原导航URL，两轮 | 4/0 | 144/100 |
| 5 | 再恢复目录切换，原导航URL，一轮 | 1/1 | 36/25 |
| 6 | 再恢复稳定assets，原导航URL，一轮 | 2/0 | 72/50 |

合计20UI、15通过/5失败、540HTTP/375WS。稳定组6UI全部通过，同地址原模式10UI为5通过/5失败，带标识4UI单列。五次失败均为Naive入口未挂载、事后import拒绝，协议0；不是已发送AE请求报业务错误。全部夹具结束后HTTP/SSE/WS活动连接为0。

成功UI继续核对32MiB联合接收、额外256KiB拒绝、16连接/64消费者、底层共享64B、卸载前16B及卸载后六项资源归零。最后的“切回原模式失败→恢复稳定模式通过”控制了导航URL和UI顺序，不把一次成功或暖缓存直接当作修复。

## 真实现场能确认到哪一步

每次原模式失败前，Ant阶段都收到Naive入口 `/assets/index-DVXiga1L.js` 请求并返回404。带上下文的三轮记录为：

- stage=antd，request sequence=4，目的script、模式cors、same-origin；Referer为同源 `/`。
- 当轮 `/` 实际响应的HTML摘要是冻结Ant入口；其构建模块图没有Naive入口依赖。
- 切回Naive后，入口独立fetch为200、360805B且SHA正确，但import仍拒绝，七个直接静态依赖可导入。
- 稳定组中的同一路径可在Ant阶段返回正确Naive字节，随后两套UI均完成真实生成API调用；未出现静态非200。

因此已定位到“同源根文档上下文在Ant托管时请求Naive模块→当前树缺文件”，但Referer `/`被多个页面共享，**不能辨认具体哪个现存标签/iframe，也不能仅靠这些头区分原生预加载器与脚本加载器**。本轮没有直接把它称为旧标签请求或已证实的浏览器缓存损坏。带唯一导航标识的成功组能关联父页→iframe→入口；它没有出现跨阶段404，不能倒用为失败时的身份。

请求记录只保留阶段、递增序号、进程内毫秒时间、白名单Referer路径/验收标识和Fetch元信息，不保存Cookie、认证头或任意查询。每阶段最多256条，与原静态摘要上限一致；序号按请求开始分配，数组按完成写入，跨进程时间不能当统一时钟。

## 已知发起页面：无SDK校准与预加载对照

独立夹具不含AE或UI框架。先创建带 `old-...` 标识的iframe，再把服务器切到Ant目录，明确在这个旧iframe中插入模块脚本。请求日志与标识逐一对应；模块源码明确 import `chain-dep.js`，而非凭Referer猜测依赖关系。

```mermaid
flowchart LR
  D[已知old标识的iframe文档] --> E[chain-entry.js]
  E --> P[chain-dep.js]
  D -. 可选modulepreload .-> P
  S[Ant阶段目录] --> R[入口或依赖404]
  U[稳定assets联合目录] --> OK[相同模块返回原始正确字节]
```

| 受控场景 | Ant阶段 | 切回Naive后新iframe |
| --- | --- | --- |
| 切换树，入口缺失 | 入口404，原脚本拒绝 | 成功，值42 |
| 切换树，入口存在/依赖缺失，不预加载 | 入口200、依赖404，原脚本拒绝 | 成功，值42 |
| 切换树，先modulepreload缺失依赖 | 预加载拒绝、原脚本拒绝 | **仍拒绝** |
| 稳定assets，不预加载 | 全200，脚本成功 | 成功，值42 |
| 稳定assets，先modulepreload | 预加载和脚本均成功 | 成功，值42 |

这补足了上轮最小复现之间的一个关键差异：**本次构造中是否先进行modulepreload会改变新iframe恢复结果。** 只对Safari27.2的这些受控样本成立；没有因此宣称已定位浏览器内部缓存实现，也没有证明真实失败当次就是这一精确依赖链。受控旧页面标识链已验证，真实反例的具体页面身份继续未验证。

首次“依赖缺失”校准进程exit1，因为测试错误假设依赖Referer一定是模块URL。实测Safari对该依赖也发送带old标识的文档Referer；原浏览器结果和日志保留。修正断言为实测的已知页面标识，并结合已知源码图后，新目录复验exit0。首次版本源码字节未单独冻结，不将其当作最终工具快照；源码摘要是最终版本。故意404的拒绝是校准预期，测试断言失败另计，两者都不是SDK失败。

五种有效场景外保留这一首次失败，共六份原始结果。全部本机校准服务器关闭；后续三次明确记录framesAfter=0，先前两次没有该计数字段，不追补观察结果。用户Safari进程保留。

## 稳定托管具体如何实现

`--stable-assets`只作用于私有验收夹具：

1. 读取两套冻结dist的assets，先检查所有同名文件摘要一致；不同字节立即失败，不用后者覆盖前者。
2. 把联合64个assets复制到当轮夹具dist，记录每个文件来源、长度和SHA256，并读回核对。
3. HTML、运行配置及其他根文件仍取当前UI原件；未知路径继续404，没有万能成功响应或路径改写。

六次稳定UI使用同一份64文件manifest，SHA256 `2145ac06f104f83e5d6eef8474319b532610bc5ee0cb3f2aa897e0f708cccb45`。原生产目录、SDK归档和生成API不动；这是测试资源托管改进，**不是SDK修复**。它解决本机受控目录切换造成的资源暂时缺失，不代表应把任意历史版本资源混到正式生产中。原默认切换模式仍可复现，未静默改默认或覆盖原失败。

## 本机命令与前提

在AE根目录选择Node22.22.2。依赖现有冻结样本 `.workbuddy/dev16-alpha13-rl30-joint-20261204`，不是Windows新克隆命令。输出目录须不存在，复跑换后缀；所有浏览器组串行执行，不重启用户Safari。

```sh
mkdir -p .workbuddy/safari-stage-next
node scripts/run-templ-rl30-safari-v3.mjs joint-20261204 alpha.13 --antd-first --trace-static --trace-context --module-diagnostics --dependency-diagnostics
node scripts/run-templ-rl30-safari-v3.mjs joint-20261204 alpha.13 --antd-first --trace-static --trace-context --stable-assets --module-diagnostics --dependency-diagnostics
node scripts/verify-static-stage-v3.mjs .workbuddy/safari-stage-next/chain-entry switching-entry
node scripts/verify-static-stage-v3.mjs .workbuddy/safari-stage-next/chain-dependency switching-dependency
node scripts/verify-static-stage-v3.mjs .workbuddy/safari-stage-next/chain-preload switching-preload
node scripts/verify-static-stage-v3.mjs .workbuddy/safari-stage-next/chain-stable stable
node scripts/verify-static-stage-v3.mjs .workbuddy/safari-stage-next/chain-stable-preload stable-preload
```

`--trace-context`要求`--trace-static`，不强制修改导航URL；额外`--unique-navigation`属于单独诊断条件。`--stable-assets`也要求显式静态记录。模块观察仍在原结果后执行，不重跑runChecks或把迟到导入当成原就绪通过。

## 台账与未验证边界

22项Node22回归通过；两仓治理各10/10及硬检查通过；候选25个导出目标、8份公共声明一致，158份唯一证据且缺失0，详见机器记录finalChecks。语法/静态服务测试不替代真实浏览器验收。台账v1.158新增本轮证据，RL01–RL44仍43已达标/1未达标（RL30）；本机稳定托管范围已验证，原模式失败保留，DEV-16/17/18继续开发中。

真实请求具体页面归属、浏览器内部状态机制、其他浏览器的同样发起链、完整平台及Windows原生继续未验证。原Safari iframe、Firefox headers-only、lazy失败保留；有效token鉴权、alpha.13长期堆与入口预算不因本轮通过自动升级，Windows最后。

后续应把稳定托管纳入正式可重复的本机资源验证路径，再在明确所有权的文档起始观察中确认真实反例的具体发起者；不以清缓存、重启Safari或替换候选来抹除当前反例。

## 修订记录

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.0 | 2026-12-06 | 记录指定提交推送、20UI反向对照、已知页面/预加载发起链与64文件稳定托管，保留原失败及身份归属边界。 |
