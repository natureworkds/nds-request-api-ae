# DEV-16：alpha.9 迟到响应、资源与堆保留链

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.1 | 2026-11-16 | 六组各7个类型负例独立编译通过，保留产物摘要；纠正仅刷新组有负例却曾按全部组表述的覆盖归属。 |
| v1.0 | 2026-11-16 | 同归档实际生成/严格编译/生产/Chrome调用，30认证快照与4资源快照；资源边界通过、对象ID/根链释放留证，堆仍增长，保留收集器首轮失败。 |

本轮同alpha.9的旧响应交付隔离、资源边界和所跟踪对象释放均通过；有限轮次堆仍增长，未证明长期稳定。接续[alpha.9共享所有权](dev17-alpha9-ownership-20261116.md)，下面分别给出迟到响应及对象保留原因的证据。证据见[综合JSON](dev16-alpha9-retention-20261116.json)、[命令及首轮失败日志](dev16-alpha9-retention-20261116.txt)，刷新对象详见[专用分析](dev16-alpha9-auth-heap-20261116.json)，资源节点类型/根链详见[资源分析](dev16-alpha9-resource-heap-analysis-20261116.json)。

本文的“堆快照”是浏览器某一时刻对象及引用的记录；“保留链”是从垃圾回收根到目标对象的引用路径。本轮使用显式GC（主动请求垃圾回收），并按同一浏览器实例内的对象ID追踪释放，不把相似字段数量直接当成泄漏。

## 版本和实际执行范围

使用同一 `3.0.0-alpha.9` tarball，SHA256 `0f5471891c0ac7cb6e639f99d05a4366911bc6854b3e3bdad5b823479f9c905b`。SDK、归档、templ源码/依赖均不改。实际Node22.22.2、Chrome157.0.8103.52，本机macOS arm64。

从上一阶段真实安装的独立SSR宿主，以及templ各自的node_modules加载SDK，在隔离的生产探针页调用真实CLI/Orval生成API；不是源码link、手写DTO或模拟SDK。六个探针组重新pull/apply、严格类型检查和生产构建，归档内全部 **69个客户端JS模块**与各实际安装目录逐字节摘要一致。两套宿主的构建依赖分别使用其实际Vite入口，不把它们当成严格同构建链性能对照。

此处“templ宿主复验”指使用templ实际安装依赖的隔离生产调用，不是本轮重新打开templ双UI或SSR路由；这些有前轮独立证据。原始heapsnapshot保留在各`.workbuddy/dev16-alpha9-*`目录，脱敏后的ID/属性/路径/摘要随Git管理。

另已逐组执行[独立类型补验](dev16-alpha9-retention-types-20261116.json)：六组各7条@ts-expect-error负例，加参数、默认body、full.body/full.data、状态200和错误422模型正例；均使用实际生成代码和安装声明，不手写DTO或补泛型。该静态函数不发网，编译前后每个dist文件摘要完全相同，34份浏览器快照仍对应原生产字节。此前刷新组有负例、其他组只有严格编译，不能将其覆盖外推；现在已逐组补齐。

## 迟到业务响应：两宿主各十阶段

每组包含“响应头尚未到达就失效”和“响应头已到、body仍在读取时失效”两种情况。使用同一实例，后者是新provider/context的请求级覆盖，并使用withResponse；最后再用新匿名调用确认实例仍可用。

| 两组实际观察 | 结果 |
| --- | --- |
| 真实生成API请求及类型 | 默认原体、完整HTTP响应类型正反例通过 |
| 旧响应进入宿主策略/业务body/调用方 | 每组均0/0/0，refresh也为0 |
| 拒绝信息 | 各2次AUTH_RECOVERY_FAILED:stale，replay=not-attempted，不携带旧response；source/operation仍可定位 |
| 实例寿命 | 失效不销毁实例，后续匿名调用成功，最后显式destroy并释放宿主根 |
| 协议 | 每组3条真实GET，最终活动HTTP/SSE/WS为0 |

每组10份快照：state是实例状态，queue是请求队列，call是请求执行记录，task是物理刷新任务，record是认证上下文记录。它们的有效候选数依次为：

```text
baseline          0/0/0/0/0
headers-live      1/1/1/0/0
headers-revoked   1/1/1/0/0
headers-settled   1/1/0/0/0
body-live         1/1/1/0/0
body-revoked      1/1/1/0/0
body-settled      1/1/0/0/0
instance-alive    1/1/0/0/0
destroyed-held    1/1/0/0/0
released          0/0/0/0/0
```

本组在失效时仍保留原Call ID，直到真实响应/解码settle后才消失；不是逻辑拒绝就伪装物理工作结束。独立宿主头阶段Call68177、body阶段109731，templ组body为109747；这些ID只在各自Chrome isolate内追踪，不能跨进程凭相同数字判断同一对象。

实际非weak路径显示：头阶段可经FetchManager/Loader、异步栈/PromiseReaction、Generator寄存器到Call；body阶段经C++ Persistent roots、BodyStreamBuffer/FetchDataLoaderAsString、PromiseReaction和Generator到Call。destroyed-held阶段，state仍可沿`window.heapProbe → instance → symbol nds-api.instance-state/1`找到；释放宿主根后原state/queue ID不再存在。它说明该样例保留的原因，不等于dominator或唯一所有者分析。

## 刷新阳性：先确认对象能被识别，再看释放

另采10份实际快照，覆盖成功刷新及同实例新认证上下文失效。首次3个401只刷新一次，各重放一次，得到raw/full/raw；随后换epoch再发3请求，失效后均AUTH_EXPIRED:stale，不重放，迟到回调的发布被阻断。同实例仍能发新请求。

| 阶段 | 实际对象关系 |
| --- | --- |
| refresh-live | 3个Call、Task67701、有效Record67697；Task在recoveryTasks中 |
| refresh-completed | Call/Task原ID消失；有效Record67697仍在recovery Map中，这是有效上下文缓存 |
| context-invalidated | 旧Record原ID消失，订阅归零，实例继续ready |
| new-context-live / context-expired | 新Task112847、新Record112913；失效后Record.valid=false且移出recovery，但Task仍属于recoveryTasks |
| late-settled | 迟到宿主Promise实际结束后，Task和失效Record原ID都消失，发布数未增加 |
| destroyed-held / released | 宿主持有时state/queue仍可见，释放后原ID消失 |

失效Record的实际路径为`instance state → recoveryTasks → Task.retain闭包 → Context → Record`；不能把它误判成仍留在有效recovery缓存里。这里同时检查了V8 Map成员及valid布尔属性。一个Call属性模板113153仍沿AllocationSite（V8对象创建的模板/反馈节点）可见，单列为模板，不冒充活动请求对象。没有把V8内部数字编码解读成SDK许可计数。

本组共11条GET；加上两组迟到业务响应，认证堆组总计17HTTP。所有Tracked ID释放断言及14项堆图/Map/路径单测通过，共享字段抽取后还只读复核了原有刷新/alpha.8迟到快照（仅分析器回归，不计入alpha.9验收），未修改原有身份/保留门槛来迁就结果。

## 资源边界与有限堆观察

所有组都用同包重新生成API并真实调用；原始样例中的恢复deadline有1/2/3秒显式设置，不宣称验证了默认刷新超时。

| 组 | 通过项与边界 | 协议 |
| --- | --- | --- |
| HTTP/认证资源3轮 | 五逻辑origin各110请求，共550次逻辑尝试：默认接纳512、拒绝38；shared refresh实际回调上限8，取消/逻辑超时不提前归还许可；失败上下文64、65th拒绝且不淘汰已有失败，失效后可复用 | 294HTTP，逻辑接纳不等于同时发网 |
| 32MiB/默认停滞3轮 | 128×256KiB恰到33554432字节时保持open，再加256KiB拒绝并局部关闭；健康同实例/其他实例继续且额度复用。消费者显式64MiB/256条以隔离实例总预算 | 18HTTP/12WS握手 |
| 默认30秒SSE停滞 | 无limits覆盖，三轮30003.7/30001.8/30002.9ms；空闲对照不误判且还能交付，终止错误保留gapPossible | 与上组同轮，不重复计数 |

资源完成后的GC读数仍增长：普通资源组相对起点 **+853900/+1003316/+1043540字节**；流预算组 **+491760/+669504/+789888字节**。这是已观察结果，不能把连接归零说成全堆已稳定；也没有在这三轮上声称跑过预登记600/720秒平台期门槛。

为分析该增量，额外开了同包资源快照对照组，重新三轮（292HTTP），采集baseline/cycle1/cycle2/cycle3四份快照。全部所跟踪state/queue/call/task/record有效候选均0，NetworkResourcesData记录均0。

浅大小只算节点自己占的空间，不包含它引用的其他对象。在cycle1→cycle3的快照节点**自身浅大小净变化**中，合计+188416字节，`code`类+158756字节（约84.3%）；object +14896、object shape +7356、array +5080、native +2328字节。新增ID中可见90个InstructionStream（自身102976字节），以及TrustedByteArray、FeedbackVector、AllocationSite；代表Object路径经过FeedbackVector→AllocationSite，是编译反馈/对象模板路径的一部分。

这些观察支持“该有限窗口主要可见增量来自代码/反馈元数据”的解释，没有把Object组所有成员都归给单一样例路径，也不把浅大小与Runtime.usedSize、retained size或进程RSS相加对账。资源对照组GC读数同样约+0.85/+1.00/+1.04MiB，没有证明长期稳定或全局无泄漏。

## 复核、失败证据和后续

执行目录是AE根目录，先完成前轮真实alpha.9安装。例子使用独立宿主，templ组将host换为`../nds-web-templ`并选templ-late profile；每组输出目录固定，原始快照以wx创建，不覆盖已有失败。

```sh
node scripts/prepare-entry-runtime-v3.mjs '.workbuddy/platform-alpha9-ssr-20261116/SSR host with spaces' tests/fixtures/entry-alpha9-late-profile-v3.json
node scripts/run-positive-profile-v3.mjs tests/fixtures/entry-alpha9-late-profile-v3.json
node scripts/analyze-auth-positive-profile-v3.mjs --profile tests/fixtures/entry-alpha9-auth-profile-v3.json
node scripts/run-alpha8-total-v3.mjs tests/fixtures/entry-alpha9-total-profile-v3.json 3
node scripts/record-alpha8-total-v3.mjs tests/fixtures/entry-alpha9-total-profile-v3.json
node scripts/record-alpha8-retention-v3.mjs tests/fixtures/entry-alpha9-stream-budget-profile-v3.json
node scripts/analyze-resource-heap-v3.mjs
node scripts/verify-retention-types-v3.mjs
node scripts/record-alpha9-retention-v3.mjs
```

所有命令须使用Node22.22.2；完整准备/采集/分析顺序见综合JSON与日志。部分脚本保留alpha8历史文件名，但使用显式alpha.9 profile和归档摘要，不读取旧数据冒充新验收。收集器只读复核原始快照，成功不等于重新采集。

首轮综合收集器误写“客户端模块数>100”，实际归档69个，因此失败；日志保留。已改为从tar条目导出完整集合并逐项比较，而不是降低到另一个猜测数字。堆候选数、对象ID/Map关系、策略隔离和资源门槛未放宽；没有SDK协议失败被替换为通过。

本轮子目标完成，DEV-16/17及完整E/AC仍开发中。下一优先级是同alpha.9流/幂等去重对象保留与完整资源profile、按原门槛的长时观察。Windows/最低稳定浏览器、真实后端、自然GC/后台/休眠/整夜/RSS仍未验证；服务端SSR请求仍范围外。不沿用alpha.8长期结果，不重打归档，无CI/推送/发布。
