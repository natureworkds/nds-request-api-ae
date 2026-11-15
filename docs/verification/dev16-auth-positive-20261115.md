# DEV-16：成功刷新与同实例上下文失效的堆保留链

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.0 | 2026-11-15 | 同alpha.7真实生成API、严格类型/生产构建及Chrome十阶段快照；核对成功刷新、有效Record保留、同实例失效与迟到清理，补13项分析测试和历史回归。 |

本轮验证同一个SDK实例在两种情况下如何保留和释放认证对象：刷新成功后，以及会话失效后。Task是一次刷新工作，Record是一个认证上下文的恢复记录；工作完成不等于会话结束，不能要求两者同时消失。上下文失效也不必销毁整个实例。

实际环境为2026-11-15、macOS、Node22.22.2、Chrome157.0.8103.52。使用templ已安装的同一alpha.7归档，SHA256为`bcb193e88e369fad6a0bce87ea2ba466a6c74c7270926b0c5cc521efba0a5328`，没有改SDK、重打包或重装。脱敏对象路径、Map成员核对、原始候选、协议记录与输入哈希见[JSON证据](dev16-auth-positive-20261115.json)。本轮与上一HTTP对照浏览器补丁版本相同，早期SSE使用157.0.8103.39，不能混同为相同环境。

## 真实生成API与宿主调用

[宿主夹具](../../tests/fixtures/entry-auth-positive-browser-v3.ts.txt)通过已安装包的CLI `pull/apply`从规范生成API，用`createGeneratedApi(instance).sample.checks.denied()`及`anonymous()`实际调用协议服务。三个命令记录均退出0，独立严格TypeScript检查和Vite生产构建通过。CLI内置宿主影响检查缺少tsconfig，明确保留`HOST_TYPECHECK_UNAVAILABLE`，不将它称为通过；后续独立`tsc --noEmit --strict`实际检查本夹具及引用的生成模块。

三个并发GET先分别收到401，再共享一次宿主refresh（single-flight，即多调用共享一次刷新）。宿主发布同会话版本0→1的新凭据后，每个GET只重放一次。两条默认调用验证完整业务响应体，另一条`withResponse:true`验证HTTP200、原始body及data。服务返回业务code=500仍原样交付，SDK默认不据此判业务失败。类型正反例同时覆盖声明的boolean/string字段及不存在字段；没有手写DTO、补泛型或any来掩盖缺口。

第二轮沿用原instance及原provider，只更换会话epoch为新值，避免复用已失效会话。三个GET等待第二次refresh时，宿主将上下文设为null并同步通知订阅。生成API得到带类型的401错误，三个结果均为`AUTH_EXPIRED`，恢复结果为stale/not-attempted，原始错误模型code仍为REJECTED。宿主回调稍后结束，发布前检查`isCurrent()`、会话和版本，旧回调被拦截；随后在同实例、同provider中切入另一个新epoch，用新凭据成功调用生成API。

整个流程没有创建替代实例或默认实例，没有使用真实后端token。刷新由宿主Promise控制，不伪装成真实刷新接口或新安装/templ双UI验收。

## 十阶段堆对照

Network agent从未启用。每阶段清理Performance/console记录、显式GC并取快照。候选由状态、队列、QueueCall、Task及Record字段识别；完整候选与经过AllocationSite的路径分开保存，按实际ID核对，不能仅靠某个阶段数量相同判断是同一对象。

| 阶段 | 状态/队列 | 活动QueueCall | Task | Record对象 | 宿主订阅 | 实例状态 |
| --- | --- | --- | --- | --- | --- | --- |
| baseline | 0/0 | 0 | 0 | 0 | 0 | 未创建 |
| refresh-live | 1/1 | 3 | 1 | 1，有效 | 1 | ready |
| refresh-completed | 1/1 | 0 | 0 | 1，有效 | 1 | ready |
| context-invalidated | 1/1 | 0 | 0 | 0 | 0 | ready |
| new-context-live | 1/1 | 3 | 1 | 1，新epoch | 1 | ready |
| context-expired | 1/1 | 0 | 1 | 1，已失效 | 0 | ready |
| late-settled | 1/1 | 0 | 0 | 0 | 0 | ready |
| instance-alive | 1/1 | 0 | 0 | 0 | 0 | ready |
| destroyed-held | 1/1 | 0 | 0 | 0 | 0 | destroyed |
| released | 0/0 | 0 | 0 | 0 | 0 | 宿主引用删除 |

状态ID始终为`66907`，队列为`67215`；直到宿主最后释放，二者才从快照节点集合消失。宿主记录的instance.id在所有创建后阶段也保持相同，验证不是换实例规避清理。

第一轮Task为`67249`，三条QueueCall为`68131/68323/68423`，刷新/重放完成后的快照中四个原ID全部消失。Record `67245`仍然valid=true、仍在state.recovery的Map表中，保留路径为heapProbe→instance→state→recovery→Map table→Record。这是有效上下文的固定恢复记录，不把成功后仍有一个Record报告成泄漏；记录寿命规则见[恢复上下文源码](../../ae/src/client/core/recovery-context.ts)和[资源契约](../development/request-api-ae-resource-limits-contract.md)。本例不是64个上下文容量压力，也不证明所有失败记录没有历史载荷。

第一轮上下文失效后，Record `67245`原ID消失，订阅从1到0；实例仍为ready，并完成一次无认证的生成anonymous调用。此处清理不依赖destroy。

第二轮Task/Record为`109775/109771`，三条QueueCall为`109695/109919/113099`。上下文失效后，三条调用原ID消失，Record valid变为false且不再是state.recovery成员；Task仍是state.recoveryTasks成员。Record保留链转为heapProbe→instance→state→recoveryTasks→Task→retain闭包Context→Record，对应尚未结束的宿主回调。回调结束后，两个原ID均消失；同一实例仍ready。整个过程中只发布一次凭据，第二次回调观察到abort并被拦截，没有旧会话重放或迟到发布。

这些是最短非weak可达路径和对象节点/Map成员证据，不是唯一所有者、dominator或retained size。小整数计数仍表示为`smi number`，没有直接解码共享工作许可，不把Task数当作许可数实测。

## 请求与候选对账

服务端共11次GET，顺序为：第一轮3次old401、3次fresh成功；1次anonymous无凭据；第二轮3次old401；最后1次fresh成功。总refresh回调2次，成功发布1次，迟到阻断1次，两个“实例仍可调用”检查通过。HTTP/SSE/WS活动计数与WS升级数最终为0，自有Chrome和服务已关闭。这里的HTTP活动计数只覆盖夹具挂起请求，不冒充所有浏览器网络栈工作计数。

原始QueueCall候选数为0→3→0→0→4→1→1→1→1→1；候选`109955`经过stepProbe/module Context→执行函数FeedbackVector→AllocationSite→transition_info，最终仍在。分析器保留它及全部路径，单列AllocationSite候选；其余两轮各3个实际调用ID已按阶段消失。该分类只适用于本次产物和所保存路径，不宣称任意编译优化下都不会假阳性/假阴性。

## 复现和范围

在AE根目录、Node22.22.2下运行：

```sh
node scripts/prepare-entry-runtime-v3.mjs ../nds-web-templ tests/fixtures/entry-auth-positive-profile-v3.json
node scripts/run-positive-profile-v3.mjs tests/fixtures/entry-auth-positive-profile-v3.json
node scripts/analyze-auth-positive-profile-v3.mjs
node --test tests/heap-graph-v3.test.mjs tests/heap-queue-path-v3.test.mjs tests/heap-object-v3.test.mjs
node scripts/analyze-http-positive-profile-v3.mjs --verify-only
node scripts/analyze-positive-profile-v3.mjs tests/fixtures/entry-positive-profile-v3.json --verify-only
node scripts/analyze-positive-profile-v3.mjs tests/fixtures/entry-sse-positive-profile-v3.json --verify-only
```

实际结果：生成/独立严格类型/生产构建、十阶段快照和对象ID/Map成员/请求对账通过；13项图/队列/成员分析单测通过；旧HTTP/WS/SSE快照只读回归通过，原报告不覆盖。共享Map检查对非Map、未知布局、缺失ID和非property边失败，不把“不能解析”伪装成“没有成员”；weak或间接可达节点不计直接Map成员。范围限定为本版本V8的Map→internal table布局。

收尾检查：10个输入文件、10份原始堆、实际执行的两个夹具文件、生成模块与同归档SHA逐项匹配；5个变更源码/测试语法及9个源码/JSON文件Oxfmt检查通过。180项E/AC状态与上一提交逐项一致，SDK源码和历史报告没有改写。治理硬门禁通过，112条错误记忆有效；3项既有测试文件拆分提示保留。

准备器原始metadata date仍为固定11月9日，本轮实际采集日期以profile/capture为准。十份原始堆保存在忽略目录`.workbuddy/dev16-auth-positive-20261115/`，可能包含环境数据，不入Git；仅拉取仓库不包含原始图。新采集必须另建输出目录/profile并调整分析器输入输出，不能覆盖冻结证据。

AR-03复盘：继续复用同一准备器、协议服务、CDP运行器及属性扫描；第三类认证分析需要同样的属性/Map成员检查，提取到既有图模块并让旧HTTP分析器复用，补3项含反例的单测，不复制第三套解析。运行器允许profile指定有限、唯一且合法的阶段名；没有向SDK增加调试导出。宿主store只扩展本夹具所需的新epoch切换，复用check/equal/until/gate，不改已冻结共享session夹具或SDK。源码路径误写.js的只读失败补入MEM-0112第二次事件，读取实际.ts后修正，不混为SDK故障。

仍未验证：幂等/去重上下文对象阳性、普通已发业务成功响应在会话撤销后迟到的堆对照、默认profile完整生产校准、整夜/自然GC/后台/休眠、整个进程RSS、Chrome156及其余目标浏览器、Windows/SSR客户端和真实后端有效token。DEV-16/E8/E10/E24/E25及相关AC继续开发中；本轮不改资源默认值、不宣称全局无泄漏、不进入CI、不推送或发布。
