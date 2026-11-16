# DEV-16：同alpha.8实例32MiB与默认30秒停滞

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.0 | 2026-11-16 | 同alpha.8三轮32MiB精确边界、局部关闭/复用及默认30秒SSE停滞/空闲对照；保留前台、消费者显式覆盖和堆正增量边界。 |

本轮用于区分两个问题：实例已经保留多少待交付原始数据，以及消费者有积压却长期没有进展。前者触发总接收预算，后者触发停滞期限。真实结果、时间线、请求明细与源码摘要见[JSON证据](dev16-alpha8-retention-20261116.json)。

## 同包与准备

固定`3.0.0-alpha.8` tarball，SHA256为`64d10ecb4776d363a10308613d741537810850e276d4b5a92689400e597e1499`，未重打或改SDK。来源为含空格TS独立宿主自己的node_modules；资源预算/消费者/SSE读取/WS消息四个关键安装模块与归档摘要一致。真实包内CLI pull/apply、Orval生成sample、严格类型和生产构建通过。CLI中宿主配置或类型检查不可用的诊断保持原义，独立tsc通过不代表工具内置宿主影响分析已完成。

环境：macOS/arm64、Node22.22.2、Chrome157.0.8103.52。复用原retention/budget/support夹具与profile驱动，三轮实际调用生成SSE入口及公开WS/ticket能力，不导入SDK源码或私有计数，不改写旧alpha.7记录。

## 32MiB边界和局部清理

| 项目 | 每轮实测 |
| --- | --- |
| 实例总预算 | 默认33554432字节，无实例覆盖 |
| 消费者隔离条件 | 显式64MiB、256条，避免先触发默认1MiB/128条消费者限制 |
| 组成 | 服务发送129个256KiB帧，首帧由等待者接收，慢消费者保留128帧，合计32MiB |
| 精确边界 | 受测句柄保持open，无资源错误 |
| 再增一帧 | 追加262144字节拒绝；API_STREAM_BUFFER_OVERFLOW，scope=instance，limit/current=33554432、attempted=262144、gapPossible=true |
| 终止范围 | 关闭受影响句柄/迭代器，第130帧不交付宿主；没有驱逐同实例健康连接 |
| 后续可用性 | 同实例peer及另一实例继续echo，新建句柄复用释放额度后也能echo |

这是WS原始接收留存的本机边界证据，不是32MiB的JS堆上限，也不是任意SSE/WS混合解析布局的完整计量证明。宿主已经取出的首帧不再属于AE待交付队列；宿主持有结果的内存不由该额度限制。条件中的消费者覆盖必须保留，不能称为所有配置全默认。

## 默认30秒停滞与空闲对照

生成SSE .stream未传limits，使用默认maxConsumerStallMs=30000。受测流读出首条后停止消费，另一个流保持空闲并等待首条事件；reconnect=false为显式条件，避免恢复掩盖终止。

三轮从触发服务发射到错误监听的真实前台耗时分别为30003.2、30002.0、30002.6 ms。每轮在29秒之后仍观察到受测流open；到期得到API_STREAM_CONSUMER_STALLED，limit/current=30000、unit=milliseconds、gapPossible=true，并保留sourceId=sample、operation=events。预先断言区间为29900–40000ms，不宣称精确内部计时器误差。

每轮空闲对照在全部检查点保持open，停滞流关闭后仍能接收marker。空闲不等于停滞；只有积压/消费阻塞且无进展才启动该期限。本次没有后台、休眠或系统时钟跳变实验，不能据此保证所有环境的30秒表现。

## 协议与堆读数

三轮各6次协议HTTP、4次WS握手，合计18/12；每轮服务发送130个预算测试帧并执行2次SSE发射控制。逐轮和最终HTTP/SSE/WS活动数均归零。已有[五轮流资源](dev16-alpha8-stream-20261116.md)与[512/8/64关联](dev16-alpha8-total-20261116.md)保持独立计数。

显式GC后三轮usedSize仍分别比起点高479836、657060、777120字节。记录保留正增长，不判定平台期；没有本轮新堆快照、保留链、精确峰值或整个进程RSS，不能用连接归零证明无泄漏。之前的堆阳性/长期实验仍只证明各自采集范围。

## 复核及任务边界

AE根目录、Node22执行`node scripts/record-alpha8-retention-v3.mjs`，预期cycles=3、http=18、ws=12及上述三组耗时；它仅复核已有结果和文件摘要。重新采集用entry-alpha8-retention-profile-v3.json配合prepare-entry-runtime-v3.mjs，再运行`node scripts/run-alpha8-total-v3.mjs tests/fixtures/entry-alpha8-retention-profile-v3.json 3`。必须更换输出路径，不覆盖冻结数据。

职责复盘：total、流五轮、本轮retention三个样例共用profile/轮数驱动和CDP清理，服务端共用有界压力夹具；场景和纯结果校验各自维护，不新增私有SDK出口或产品页面。正式产物仅脱敏JSON/文档；原始日志和Chrome资料保留忽略目录。

治理硬门禁、变更文件格式/语法和git diff --check通过，保留3项既有拆分提示。本轮子目标完成，180项E/AC状态不提前整项完成；DEV-16仍开发中。本机同包有限边界已补，完整生产profile、长时/自然GC/后台/休眠/RSS、跨平台/其余浏览器/SSR客户端及真实后端协议仍未验证。下一步优先补alpha.8的HMR/manual/卸载生命周期复验，再整理本机资源矩阵与长期压力缺口。不进入CI、不发布、不推送。
