# DEV-16：SSE对象指纹阳性校准与宿主释放

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.0 | 2026-11-15 | 整理11月12日实际生成、浏览器四阶段快照及候选保留链；补队列关系筛选、WS复核与9项单测，区分采集和整理日期。 |

这项实验用故意保留的SSE对象检查堆分析器是否能识别目标，以及关闭连接和宿主释放引用分别会发生什么。阳性校准指“先让目标确实存在，再验证工具能找到它”，不能用某次未命中直接推断没有泄漏。本轮没有改SDK，也没有调整资源默认值。

采集发生于2026-11-12；本次2026-11-15完成分析复核、测试和文档整理，没有重新运行浏览器。实际环境是macOS、Node22.22.2、Chrome157.0.8103.39，使用templ已安装的alpha.7和同一归档，SHA256：`bcb193e88e369fad6a0bce87ea2ba466a6c74c7270926b0c5cc521efba0a5328`。本轮不是新装包或templ双UI复验。完整脱敏对象路径、命令结果和文件哈希见[JSON证据](dev16-sse-positive-20261112.json)。

## 真实生成与调用

准备器调用已安装包的CLI `pull/apply`，从本地协议规范生成API，再运行独立严格TypeScript检查和Vite生产构建。三个记录命令均退出0，构建完成后才写prepare.json；原始准备日志末尾为`production:true`。CLI自动宿主影响检查因没有宿主tsconfig报告`HOST_TYPECHECK_UNAVAILABLE`，不把它计成通过；随后独立`tsc --noEmit --strict`实际验证本夹具的生成调用。

[宿主页夹具](../../tests/fixtures/entry-sse-positive-browser-v3.ts.txt)通过真实的`createGeneratedApi(instance).sample.checks.events.stream(...)`发起SSE，不手写业务接口路径或消息DTO。`reconnect:false`隔离重连影响；4次控制端发送中，第一条交给宿主，其余3条保留在慢消费者队列。协议服务记录1次业务HTTP GET `/runtime/events`、0次WS升级和4次SSE控制发送；控制请求不混进业务请求计数。

宿主把instance、stream、iterator和已交付结果放入`window.heapProbe`，依次创建、关闭stream/return迭代器/destroy实例、删除宿主根。每阶段显式GC并取快照，Network agent从未启用。运行器最终关闭自有Chrome和协议服务，HTTP/SSE/WS活动计数全部归零。

## 四阶段结果

“队列帧”先满足`value/release`属性候选，再要求非weak保留路径中的直接父节点是经`queue`属性到达的Array；这是本夹具的关系判据，不是通用类名识别器。实例状态和ReceiveHub使用既有字段指纹，再核对实际对象ID。

| 阶段 | 宿主持有 | 实例状态指纹 | ReceiveHub | 直接队列帧 | 全部value/release候选 | 活动SSE |
| --- | --- | --- | --- | --- | --- | --- |
| baseline：创建前 | 否 | 0 | 0 | 0 | 0 | 0 |
| live：活动且故意保留 | 是 | 1 | 1 | 3 | 10 | 1 |
| closed-held：关闭但宿主持有 | 是 | 1 | 1 | 0 | 1 | 0 |
| released：删除宿主根 | 否 | 0 | 0 | 0 | 1 | 0 |

实例状态ID为`65647`，Hub为`66459`，直接队列帧为`66751/66753/66755`。实例与Hub在closed-held保持相同ID，关闭后的公开状态分别为destroyed/closed；三帧ID已消失。删除宿主根后，这五个ID都不在快照节点集合中。这里检查的是节点是否存在，不只是某条路径是否还能找到。

三个队列帧的非weak路径经过全局对象→heapProbe→iterator→next闭包/Context→consumer→queue Array→帧。实例和Hub的选中路径也经过heapProbe，不经过AllocationSite。关闭并不删除宿主自己仍持有的JS对象，因此closed-held中的实例/Hub不能据此判成SDK泄漏。

## 为什么10个候选不能当作10条队列消息

首次直接沿用WS弱指纹的数量假设失败：实际候选为0→10→1→1，而不是0→3→0→0。没有删掉这些反例或改变期望掩盖失败；分析器现在同时保留原始候选和队列关系筛选结果。

| 活动态候选 | ID | 实际路径与处理 |
| --- | --- | --- |
| 直接队列帧3个 | 66751、66753、66755 | queue Array直接元素，计入队列帧 |
| 释放闭包关联帧候选3个 | 68319、68361、68405 | 队列帧→release闭包→Context→候选，不重复计为直接排队项 |
| 解析器持有对象3个 | 68199、68201、68203 | Pending activities→ReadableStream reader/Promise/Generator→解析器data/type/id，不是队列项 |
| 分配模板1个 | 68383 | 模块/原型→replace→FeedbackVector→AllocationSite→transition_info，独立保留 |

9个不经AllocationSite的活动候选在关闭后及宿主释放后均已从节点集合消失。模板`68383`在关闭和释放后仍存在，其路径仍经AllocationSite；不能把它报告为残留SSE消息。释放闭包候选的物理backing buffer归属没有另行测量，不把对象数当作独立缓冲区数。最短非weak路径只证明可达，不等于唯一所有者、dominator（支配所有路径的对象）或retained size（释放对象才能一并回收的大小）。

## 本地复核与复现

在AE根目录使用Node22.22.2：

```sh
node --test tests/heap-graph-v3.test.mjs tests/heap-queue-path-v3.test.mjs
node scripts/analyze-positive-profile-v3.mjs tests/fixtures/entry-positive-profile-v3.json --verify-only
node scripts/analyze-positive-profile-v3.mjs tests/fixtures/entry-sse-positive-profile-v3.json
```

2026-11-15实际结果：9项图/队列关系测试通过；原WS四快照只读复核通过、原报告未覆盖；SSE四份原始快照哈希核对和全部生命周期断言通过。测试覆盖压缩类名、释放闭包后代、模板、解析器以及缺失/非Array父节点，避免把修正仅写成固定期望数量。

收尾检查：Node22下四个变更源码/测试的语法检查通过，8个源码/JSON文件的Oxfmt检查通过；归档、5个分析输入、4份原始堆以及实际执行夹具/生成模块的哈希匹配。180项E/AC状态与上次提交逐项一致，没有提前改成已验收。`pnpm check:governance`硬门禁通过，111条错误记忆有效；3项既有测试文件拆分提示保留，不冒充零提示。

11月12日实际采集命令为：

```sh
node scripts/prepare-entry-runtime-v3.mjs ../nds-web-templ tests/fixtures/entry-sse-positive-profile-v3.json
node scripts/run-positive-profile-v3.mjs tests/fixtures/entry-sse-positive-profile-v3.json
```

准备器历史metadata的date仍为固定2026-11-09，不能当作本轮采集日期；本轮capture标注11月12日。本次没有改写该原始文件。上述采集命令会写profile指定目录；新采集须另建profile/输出目录并调整分析器报告输出，不能覆盖已冻结证据。四份堆快照留在忽略的`.workbuddy/dev16-sse-positive-20261112/`，不随Git提交；拉取仓库后只有脱敏证据，复核原始图需要本机文件。

AR-03复盘：复用准备器、协议服务、CDP和图解析；运行器仅按profile选择SSE/WS计数和公开句柄，分析器共用阶段/ID检查，新增纯队列路径判据及反例测试。没有复制流运行时或增加SDK私有调试导出。工具假设失败记录为MEM-0111，补丁上下文错误第四次独立事件补入MEM-0107；不把两者伪装成SDK缺陷。

仍未验证：HTTP/认证恢复/幂等上下文等其他对象阳性、其他编译优化及浏览器版本、Chrome156同条件、Windows/SSR客户端、后台/休眠/自然GC/整夜和整个进程RSS。不能由本次SSE/此前WS阳性反推所有历史快照不存在未识别对象，也不能宣称全场景无泄漏。DEV-16及E7/E10/E24/E25、相关AC继续开发中；不进入CI、不推送或发布。
