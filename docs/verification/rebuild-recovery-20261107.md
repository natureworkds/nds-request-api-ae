# DEV-10：HTTP认证刷新协作与安全重放

## 修订记录

| 版本 | 日期       | 内容                                                                                                         |
| ---- | ---------- | ------------------------------------------------------------------------------------------------------------ |
| v1.0 | 2026-11-07 | 完成HTTP恢复协调器、会话/版本与重放保护的源码及真实生成宿主验证；新包、跨流、浏览器/Windows和templ仍待验收。 |

本文让维护者复验：业务继续调用生成API时，AE怎样合并刷新、处理取消/超时，并拒绝危险的自动重发。基于`e2c2e2b`，只使用Node22.22.2/pnpm10.29.2、macOS arm64；不是新tarball或浏览器端交付报告。公共签名、默认关闭及宿主负责实际刷新等已定边界保持不变，精确契约见[§0.8](../development/request-api-ae-api-surface-contract.md#08-受控认证刷新与-single-flightq3-已决策)和[资源§3.5](../development/request-api-ae-resource-limits-contract.md#35-共享工作与认证恢复记录c38)。

## 本轮实现

HTTP默认保留原始业务响应体，宿主可选策略只负责显式分类。未知401、403、手工认证、匿名及没有可识别context的单次覆盖不会借全局会话刷新；启用恢复的默认provider缺可读/可订阅context时，初始化报配置错误。

```mermaid
flowchart TD
  A[生成API返回明确expired错误] --> B[释放业务并发槽位 保留调用许可和原总超时]
  B --> C{同实例 context epoch仍有效?}
  C -->|否| X[返回本调用原始认证错误及stale]
  C -->|是| D{当前版本已有失败或运行任务?}
  D -->|失败| F[返回本调用错误及缓存的安全决定]
  D -->|运行| J[加入同一个任务]
  D -->|没有| E{凭据版本已前进?}
  E -->|是| G[重新读取并校验provider]
  E -->|否| H[同步接纳有界记录与共享工作 宿主执行刷新]
  H --> J
  J --> K{实际发布同会话的新版本?}
  K -->|否或超时| F
  K -->|是| G
  G --> L{操作获准且body可重建?}
  L -->|否| N[返回refreshed和not-allowed 不伪造成功]
  L -->|是| M[用新凭据重新排队 发送前再核会话 最多重放一次]
```

- [恢复入口](../../ae/src/client/core/recovery.ts)：实例/context/epoch隔离；迟到401先检查当前版本失败/运行态，再决定复用新版或刷新。重新读取真实provider，排队期间切换会话不能把旧操作发给新账号。
- [上下文记录](../../ae/src/client/core/recovery-context.ts)：首次恢复自动登记，每记录一个订阅和固定大小的标识/最高版本/最近结果；容量满拒绝新记录，不按LRU或普通TTL删除失败版本。不保存token、原始响应体、stack或无限版本历史。
- [共享任务](../../ae/src/client/core/recovery-task.ts)：每任务独立身份、取消控制器和固定期限；逻辑超时/会话失效先撤销发布权限，再通知等待者和发取消信号。实际refresh Promise以及非法异步子步骤未结束前继续占额，同上下文不能借版本前进启动第二个未结束任务。单个乃至最后等待者取消都不代替物理完成。
- [重放](../../ae/src/client/core/replay.ts)：默认GET/HEAD；POST/PUT/PATCH/DELETE/OPTIONS不因刷新成功而自动重发。显式依据须有非空说明；server-idempotency还须有实际key，服务端保证仍由宿主确认。JSON在首发前序列化，字符串/参数/二进制/表单保留输入快照，Blob共享不可变内容，流不预读缓存且不重放。
- [执行链](../../ae/src/client/core/request.ts)：恢复等待释放槽位，保留原调用许可、累计队列等待及总超时；每调用至多一次认证重放，之后不叠加网络重试，认证字段重新编码。恢复再次认证失败立即结束并登记该版本失败。总期限用单调时钟在发送/处理恢复后复核；长期限分段安排平台计时器，不让超长合法期限被压成1毫秒。最终Fetch前再次同步核对，响应交付前阻断旧会话成功结果。

恢复失败仍是本调用的`ApiAuthError`，保留原始响应/状态/业务code并增加安全`recovery`结果。共享记录只共享决定，不借另一次调用的body；资源不足使用既定abort类机器码，已发生的HTTP失败上下文保留。`onFailure`每任务至多一次，不自动跳登录页面，回调消息/凭据不写入错误JSON。

## 宿主的责任与可复验样例

普通宿主配置共享provider及明确inheritOrigins；不逐接口写刷新锁。[宿主指南](../development/host-usage-guide.md)已补配置形状。宿主仍负责实际刷新协议、非递归且有期限的独立控制路径，以及发布前同步检查signal/isCurrent和当前epoch/version。核对与提交之间不能await；一次提交凭据及递增版本。AE不能替外部store做原子发布，不能终止宿主忽略signal的任意后台工作。

真正的`refresh`必须返回覆盖工作完整生命周期的Promise，成功只返回`{kind:'published'}`。仅token文字改变、版本未增加、结果形状错误或回调抛错都不能当成功。版本是非负安全整数，ID/epoch最多256字符且不含秘密，失效epoch不得复用。不同实例不共用任务；跨标签页共享refresh token由宿主另行协调。

[实际CLI夹具](../../tests/fixtures/recovery-cli-v3.mjs)建立两个source/origin，执行正式pull/apply和真实Orval生成，通过[严格TS正反例](../../tests/fixtures/recovery-usage.ts.txt)检查参数、source模型、完整响应、401错误体和recovery类型，再运行[实际宿主](../../tests/fixtures/recovery-call-v3.mjs.txt)：

1. 两origin旧凭据并发失败，共享一次独立Fetch刷新，各自用新凭据重放。
2. 默认写请求刷新后仍抛原始类型化401，并标记refreshed/not-allowed；没有业务写入。
3. 显式声明服务端认证拒绝前无副作用的写请求，复用输入/key重放，服务端只执行一次写入。
4. 未知401、手工认证不进入默认刷新链；取消一个等待者不影响另一origin。
5. 控制请求已返回而任务尚未发布时切换epoch，旧请求结束、宿主CAS拒绝迟到发布；销毁解除订阅。

机器证据记录**18次业务/刷新HTTP：13次业务请求、5次独立刷新、1次实际授权写入**。刷新请求没有携带业务Authorization，也不调用AE自身恢复路径。用于测试编排的fixture-state读数未计入这18次；它只同步两源请求到达，避免依赖固定sleep证明并发。正式生成目录与基线在调用前后摘要相同，响应DTO全由规范生成，没有手写DTO或any补洞。

## 本地用例与结果

| 用例文件                                                     | 已验证内容                                                                                                                                                        |
| ------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [运行/版本](../../tests/recovery-v3-runtime.test.mjs)        | 同上下文跨origin、不同上下文/实例、迟到旧401加入当前任务/阻断已知失败版本、显式HTTP200认证错误、HEAD、递归路径有界超时、epoch失效、版本回退和未发布               |
| [生命周期/容量](../../tests/recovery-v3-lifecycle.test.mjs)  | 单个/最后等待者取消、原请求总超时、刷新超时后实际占额、版本前进不绕过物理任务、销毁/迟到拒绝、失败记录满额和明确失效回收                                          |
| [重放](../../tests/recovery-v3-replay.test.mjs)              | 写方法默认拒绝、显式全局/单次权限及关闭、原输入/key保留、query重新注入、网络重试不叠加、表单/二进制/Blob快照、真实流上传只发送一次、重新出队前检查会话            |
| [配置/回调边界](../../tests/recovery-v3-boundaries.test.mjs) | 默认关闭/缺context、手工/匿名/单次覆盖、非法回调/返回/权限、错误脱敏、异步误用实际占额、失败通知、context异常不误分网络，首次非法异步读取后禁止重复扩张任务子工作 |
| [最终发网/交付](../../tests/recovery-v3-dispatch.test.mjs)   | 传输准备期间切换会话、在途成功响应与新会话隔离、超长合法截止时间；保留[修复前三个失败反例](./rebuild-recovery-20261107-before.txt)，不把失败日志当当前结果        |
| [真实生成宿主](../../tests/recovery-v3-cli.test.mjs)         | 正式CLI/Orval/严格类型/两源两origin/18次HTTP/一次授权写入                                                                                                         |

在本仓库根目录用固定工具链执行：

```sh
pnpm test:recovery > docs/verification/rebuild-recovery-20261107-focused.txt 2>&1
pnpm test:rebuild > docs/verification/rebuild-recovery-20261107.txt 2>&1
node --import ./node_modules/tsx/dist/loader.mjs scripts/verify-recovery-v3.mjs
pnpm check:governance
```

专项[42/42通过](./rebuild-recovery-20261107-focused.txt)，完整回归[428/428通过](./rebuild-recovery-20261107.txt)。所有源/日志SHA以[机器记录](./rebuild-recovery-20261107.json)为准；收集器会核对通过总数并重新执行真实生成/宿主请求，失败不会生成成功证据。不是按测试声明或旧探针补算。

AR-03评估：当前三个会话读取场景（请求发送前、恢复决策、任务/订阅）共用同一快照验证入口；调用许可、共享任务和固定记录的生命周期不同，分别拥有而不合并为一个Promise缓存。单次helper和响应策略继续使用既有控制工作登记，不再建立第二套HTTP/认证分类链。AR-02评估：runtime测试318非空行，13项独立的隔离/版本用例同组复验，低于500硬限；本轮保留，新增安装/流用例另建文件。产品新模块均小于300非空行，不新增豁免。

本轮首次夹具误从根入口导入auth helper导致ESM启动失败；按实际auth子路径修复，未扩大产品exports。记录MEM-0049，仅计一次。最终复盘实际复现最终发网/交付的会话检查缺口和Node长定时器溢出，分别记录MEM-0050/MEM-0051；修复后新反例进入完整回归。另一个[非法异步context反例](./rebuild-recovery-20261107-context-before.txt)实测同一许可可累积4次读取，修复为首次之后阻断再读且保持原Promise实际占额（MEM-0052）。不存在以导入失败代替网络断言的成功记录。

## 状态与未验证边界

DEV-10的HTTP源码标记**已实现待验收**，不把整个E8/E25或D阶段标为通过。下一步DEV-11安装/自动boot；DEV-12的SSE/WS/ticket应复用该协调器，ticket仍每连接独立获取，其跨流行为尚未实现。

新tarball、首次安装/卸载、真实浏览器Cookie/CORS与最低版本、Windows、SSR客户端和templ未验证；真实RuoYi token/刷新协议未接入。本轮是source link、Node Fetch和location shim，流上传还用了Node专用duplex Request垫片，不能当浏览器或服务端SSR支持证据。P0容量只做语义/缩小限额测试，未完成生产压力校准；幂等helper/后端持久化协议仍属DEV-13，显式安全声明不替代服务端实现。无CI、watch、自动采用、发布或推送。
