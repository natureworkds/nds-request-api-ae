# DEV-16：HTTP排队与认证刷新对象的生命周期阳性校准

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.0 | 2026-11-15 | 同alpha.7实际生成API/严格编译/生产构建及Chrome八阶段快照；核对HTTP取消、刷新single-flight、销毁与实际回调结束的保留链，保留未验边界。 |

这次验证回答两个问题：取消/销毁后HTTP调用和排队对象是否释放；实例销毁后，尚未结束的宿主刷新回调是否仍保留必要对象，以及真正结束后是否释放。阳性校准是先故意保留活动对象，再检查分析器能找到它，不用“未找到”代替没有泄漏的证明。

实际采集与分析日期均为2026-11-15，环境为macOS、Node22.22.2、Chrome157.0.8103.52。继续使用templ已安装的alpha.7，归档SHA256为`bcb193e88e369fad6a0bce87ea2ba466a6c74c7270926b0c5cc521efba0a5328`；没有重打包、重装或修改SDK。上轮SSE是157.0.8103.39，不把不同补丁版本的堆大小差异归因于协议。脱敏路径、原始/筛选候选、哈希及命令结果见[JSON证据](dev16-http-positive-20261115.json)。

## 实际调用与观察方法

[浏览器夹具](../../tests/fixtures/entry-http-positive-browser-v3.ts.txt)从实际生成的`createGeneratedApi(instance).sample.checks`调用`hold`和`denied`，不手写业务endpoint或DTO。准备器通过已安装包的CLI生成规范/API，再对entry/support两个文件及引用的生成模块运行严格TypeScript检查，Vite生产构建完成后才写prepare.json。首次把timeoutMs错放到实例根，被TS2353阻断；按公开类型移入origin后通过，没有放宽类型或修改SDK。重跑时规范已采用，pull确认不变、apply提示没有待处理候选，复用第一次实际生成的产物并验证其哈希。

浏览器以Network agent从未启用的独立CDP会话运行。每阶段清理Performance/console记录、显式GC并获取快照；这是受控回收实验，不等同自然GC、整个进程RSS或长期压力。自有Chrome和协议服务最终都关闭。

分析器复用同一图解析器和属性候选扫描。实例、请求队列、QueueCall（一次请求的排队状态）、Waiting（排队项）、RecoveryTask（一次共享刷新工作）、RecoveryRecord（认证上下文恢复记录）分别由源码字段指纹识别，保留完整候选，再按是否经过AllocationSite分开。字段来源为[状态](../../ae/src/client/core/state.ts)、[队列](../../ae/src/client/core/queue.ts)、[刷新任务](../../ae/src/client/core/recovery-task.ts)和[上下文记录](../../ae/src/client/core/recovery-context.ts)。这些私有字段只用于离线快照分析，没有给宿主添加私有运行时访问。

## HTTP：一条在途、两条排队

显式配置origin并发1、排队/请求期限60秒，以便在超时前采集。第一条hold由服务端挂起，另外两条只在客户端排队；随后取消第二条，销毁实例终止第一、第三条，仍保留宿主引用，最后删除引用。

| 阶段 | RuntimeState | RequestQueue | QueueCall | Waiting | 服务端活动HTTP |
| --- | --- | --- | --- | --- | --- |
| baseline | 0 | 0 | 0 | 0 | 0 |
| http-live | 1 | 1 | 3 | 2 | 1 |
| http-closed | 1 | 1 | 0 | 0 | 0 |
| http-released | 0 | 0 | 0 | 0 | 0 |

状态ID`66197`和队列ID`66425`在关闭前后相同，宿主释放后均从节点集合消失；调用ID`66927/68591/68699`及排队项`66431/66433`在关闭阶段就全部消失。排队项的非weak路径经过heapProbe→instance→状态→origins→queue→waiting Array→元素。调用状态还可由计时器或Promise/Generator路径保持；最短路径不一定经过heapProbe，不能强行把所有根归给宿主。

三个调用最终均得到`API_ABORTED`。协议服务只收到`positive-active`一条hold，没有收到两条排队请求，因此取消/销毁没有意外发出排队请求。本例只验证合成GET取消，不推断已发写请求没有副作用，也不替代默认容量或累计超时验收。

## 认证刷新：逻辑终止与实际回调结束分开

三个生成GET请求收到真实HTTP401，宿主可选策略将其归类为认证过期，AE只启动一次refresh（single-flight，即并发调用共享一次刷新）。宿主refresh故意等待一个可控制的Promise，不立即响应abort，也不发布token。

| 阶段 | 状态/队列 | 活动QueueCall | RecoveryTask | RecoveryRecord对象 | 宿主订阅 | 宿主回调结束 |
| --- | --- | --- | --- | --- | --- | --- |
| recovery-live | 1/1 | 3 | 1 | 1，有效 | 1 | 否 |
| recovery-destroyed | 1/1 | 0 | 1 | 1，已失效 | 0 | 否 |
| recovery-settled | 1/1 | 0 | 0 | 0 | 0 | 是 |
| released | 0/0 | 0 | 0 | 0 | 0 | 是 |

状态ID`105817`、队列ID`106593`保持到宿主释放；Task为`105839`、Record为`105835`。销毁后，原Record的valid字段从true变为false，已不在state.recovery的Map表中，但Task仍在state.recoveryTasks中。同一Record此时的保留路径转为heapProbe→instance→state→recoveryTasks→Task→retain闭包Context→Record；这对应回调尚未结束的清理阶段，不能在这里报告泄漏或后台工作已全部结束。

实例销毁立即令三个调用得到`API_ABORTED`，订阅从1到0；当宿主主动结束等待，回调观察到`signal.aborted=true`且`isCurrent()=false`。回调真正结束后的快照中，Task/Record原ID全部消失；三个活动调用状态ID`109457/110107/111185`在销毁阶段已消失。服务器最终只有3次旧凭据401，没有fresh请求或重放，没有迟到发布。

浏览器此版本把sharedWork等小整数表示为`smi number`，本分析器不解码其数值。因此本轮证明任务对象/有效记录成员/订阅及实际回调生命周期，不声称直接测得许可计数1→0，也不把对象消失当成许可计数断言。默认8份共享工作和64个上下文的先前容量证据保持原范围。

## 原始候选与分配模板

QueueCall原始候选为0→3→0→0→4→1→1→1；其中`110105`从刷新阶段开始存在，路径经过stepProbe/module Context→生成执行函数→FeedbackVector→AllocationSite→transition_info。它在最终宿主释放后仍存在；本轮单列为AllocationSite路径候选，不计作活动调用。其余三条真实调用的原ID已逐项确认消失，不只是换了保留路径。此分类仅适用于本夹具和已保存路径，不保证识别任意编译优化下的所有实例；最短路径也不是支配关系或retained size。

## 复现与收尾

在AE根目录、Node22.22.2下运行：

```sh
node scripts/prepare-entry-runtime-v3.mjs ../nds-web-templ tests/fixtures/entry-http-positive-profile-v3.json
node scripts/run-positive-profile-v3.mjs tests/fixtures/entry-http-positive-profile-v3.json
node scripts/analyze-http-positive-profile-v3.mjs
node --test tests/heap-graph-v3.test.mjs tests/heap-queue-path-v3.test.mjs
node scripts/analyze-positive-profile-v3.mjs tests/fixtures/entry-positive-profile-v3.json --verify-only
node scripts/analyze-positive-profile-v3.mjs tests/fixtures/entry-sse-positive-profile-v3.json --verify-only
```

实际结果：准备/独立严格类型/生产构建通过；八份快照及对象ID、Map成员、协议计数断言通过；10项图/队列测试通过，WS/SSE旧快照只读回归通过，历史报告未覆盖。准备器旧metadata date仍固定11月9日，采集日期以新profile/capture为准。原始快照位于忽略目录`.workbuddy/dev16-http-positive-20261115/`，不随Git发布；仅拉取仓库无法读取本机原始堆。再次采集须使用新profile/目录并调整分析器输入输出，不能覆盖冻结证据。

收尾检查：10个输入文件、8份原始堆、实际执行的两个夹具文件、生成模块与同归档SHA逐项匹配；5个变更源码/测试语法及9个源码/JSON文件Oxfmt检查通过。180项E/AC状态与上一提交一致。治理硬门禁通过，112条错误记忆有效，3项既有测试拆分提示保留。工具读取阶段先猜源码/support文件名导致的只读失败按MEM-0112记录，随后用rg --files发现实际路径；首次配置层级编译失败补入MEM-0065第二次事件，不混同SDK故障。

AR-03复盘：第三类对象仍复用同一个准备器、协议服务、CDP运行器及图模型；属性扫描提取为findHeapCandidates供两个分析器共用，新增单测验证元数据重排、缺字段及非property边不能冒充属性。协议断言单独放HTTP分析器，不把流帧规则强套HTTP。未新建请求内核或正式SDK调试接口。

仍未验证：成功刷新后的堆保留链、同实例认证上下文失效后继续运行的堆对照、幂等/去重上下文阳性、默认profile完整生产校准、整夜/自然GC/后台与休眠、Chrome156及其他目标浏览器、Windows/SSR客户端和整个进程RSS；真实后端有效token未在本轮使用。本轮不是templ双UI、新安装或跨平台验收，不宣称全场景无泄漏。DEV-16/E8/E10/E24/E25及相关AC保持开发中，无CI、推送或发布。
