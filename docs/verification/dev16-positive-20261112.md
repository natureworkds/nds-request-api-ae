# DEV-16：SDK堆对象指纹的WS阳性校准

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.0 | 2026-11-12 | 同alpha.7真实生成/严格编译/生产构建，四阶段快照识别实例、Hub与帧，按ID核对关闭和宿主释放；只覆盖本夹具，不证明全局无泄漏。 |

本实验验证“分析器能看见故意保留的SDK对象”，补充此前只观察未命中的不足。使用既有属性指纹和图解析器，不新增SDK调试接口，不修改SDK代码。实例状态字段来自core/state.ts；Hub字段来自streams/consumers.ts；帧字段来自streams/resources.ts。首次只覆盖一个WS迭代消费者，不把它扩展成全部协议/浏览器的证明。

同一alpha.7归档SHA256为`bcb193e88e369fad6a0bce87ea2ba466a6c74c7270926b0c5cc521efba0a5328`。本轮用templ已安装包的真实CLI重新生成，严格TypeScript和Vite生产构建通过；实际Chrome157.0.8103.39/Node22.22.2/macOS运行，Network追踪没有启用。结果和脱敏路径见[JSON](dev16-positive-20261112.json)，四份原始堆仅在忽略目录。

宿主把公开instance、WS句柄和迭代器放入window.heapProbe。发送4帧后，第一帧交给宿主，另外3帧留在慢消费者队列；故意保留这个根用于阳性。关闭句柄、return迭代器和destroy实例后仍保留宿主引用，再删除该引用，逐阶段显式GC/取快照。

| 阶段 | 实例状态指纹 | ReceiveHub指纹 | StreamFrame候选 | 活动WS |
| --- | --- | --- | --- | --- |
| baseline：创建前 | 0 | 0 | 0 | 0 |
| live：宿主持有活动对象 | 1 | 1 | 3 | 1 |
| closed-held：关闭但宿主持有 | 1 | 1 | 0 | 0 |
| released：删除宿主根 | 0 | 0 | 0 | 0 |

实际状态ID为64079、Hub为64737、三帧为65127/65129/65131。前两ID在关闭后保持相同，三个帧ID已从关闭快照消失；宿主释放后五个ID均不在图中。阳性路径均为非weak路径，未经过AllocationSite。它们与模板路径不同，JSON保留筛选后的实际路径供复核。浅大小不冒充retained size或唯一支配关系。

这说明：destroy/close结束资源和队列，并不会使宿主仍持有的所有JS对象立刻消失。仅看实例/Hub仍存在不能判泄漏；宿主释放后按ID检查才有完整所有权对照。本夹具对state/Hub和3个实际排队帧给出了正例，但value/release弱指纹仍可能在其他产物命中非帧对象；本校准不消除所有假阳性/假阴性，也不能反推此前批量快照没有未识别对象。

实际1次ticket HTTP、1次WS握手，peer发送4帧，结束HTTP/SSE/WS为0，自有Chrome和服务已关闭。普通OpenAPI不推导WS协议，生成/类型检查证明宿主装配可用，WS调用仍按正式公开入口。

复现（AE目录、Node22）：`node scripts/prepare-entry-runtime-v3.mjs ../nds-web-templ tests/fixtures/entry-positive-profile-v3.json`，随后`node scripts/run-positive-profile-v3.mjs`和`node scripts/analyze-positive-profile-v3.mjs`。不得覆盖已冻结快照，重跑须同时调整profile和分析器输出日期。原始堆可能含环境信息，不入Git。

AR-03职责复盘：准备器、协议服务、CDP和图解析均复用现有模块；新页面只控制公开对象的宿主所有权，运行器只采四阶段，分析器只验证本实验ID与路径。没有复制第三套请求内核或把私有SDK字段暴露给宿主。已有图解析单测验证元数据/weak/循环等；本轮真实阳性校准独立留证。

未验证：SSE及HTTP/认证恢复/幂等上下文等其他对象的阳性控制、其他编译优化和浏览器版本、Chrome156同条件对照、Windows/SSR、后台/自然GC/整夜及全进程RSS。SDK不因本结果调整默认值；DEV-16/E/AC仍开发中，无CI、推送或发布。
