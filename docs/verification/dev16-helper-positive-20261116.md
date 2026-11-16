# DEV-16：同alpha.8幂等与去重上下文堆阳性

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.0 | 2026-11-16 | 分析11月15日实际生成调用和16阶段快照，核对对象ID、Map/Set成员及输入快照释放；保留首轮失败12份快照与两次POST反例，完整验收不提前完成。 |

本报告帮助宿主理解“请求取消”“释放业务上下文”和“释放宿主持有的对象”各自意味着什么。快照于11月15日采集，本轮11月16日完成分析与回归，不冒充重新采集。机器记录见[JSON证据](dev16-helper-positive-20261116.json)。

## 同一个安装包和真实生成调用

复用[alpha.8候选](dev16-alpha8-20261115.md)，SHA256为`64d10ecb4776d363a10308613d741537810850e276d4b5a92689400e597e1499`；源码基线99f864b包含20c8d45修复。未重打alpha.8/alpha.7，未改SDK。安装依赖来自含空格路径的独立TS宿主自己的node_modules；没有导入SDK源码。包内CLI实际pull/apply并经Orval生成sample API，严格类型正反例与生产构建通过；dedupe.js/idempotency.js安装文件与归档摘要一致。

实测macOS/arm64、Node22.22.2、Chrome157.0.8103.52，默认返回完整业务body，withResponse保留准确body/data/status类型。协议夹具的业务code=500仍按原样返回；没有注入业务成功规则。14项堆图/对象/队列路径测试通过，旧HTTP/认证快照只读复核通过；不把这些复核算作新采集或新候选完整回归。

## 十六阶段的阳性与原ID

Flight是多个去重等待者共享的一次物理请求记录。ContextRecord是一个显式业务意图的内部记录；它持有可用于重试的输入快照。计数按`state / queue / Flight / ContextRecord`排列，排除AllocationSite分配模板，但机器记录保留所有原始候选。

| 阶段 | 活动对象数 | 核对结果 |
| --- | --- | --- |
| baseline | 0/0/0/0 | 创建前阴性 |
| dedupe-live | 1/1/1/0 | 三等待者、一次GET，Flight=67283，属于state.dedupe Map |
| dedupe-one-cancelled | 1/1/1/0 | 单个取消不终止共享请求，Flight仍67283；三种冲突均发网前拒绝 |
| dedupe-settled | 1/1/0/0 | 取消者API_ABORTED，另外两人收到独立可修改的body，原Flight ID消失 |
| dedupe-all-live | 1/1/1/0 | 新Flight=113117，与上轮不同 |
| dedupe-all-cancelled | 1/1/0/0 | 最后等待者取消后服务连接关闭，原Flight ID消失 |
| dedupe-reused | 1/1/0/0 | 同key再次调用成功；该轮在采样前结束，未声称取得其活动Flight ID |
| context-ready | 1/1/0/1 | Record=146735，输入快照=149397，在operationContexts Set内 |
| context-live | 1/1/0/1 | Record/快照原ID保持，POST已到服务，状态inflight |
| context-released-live | 1/1/0/1 | release后移出Set，快照原ID消失；在途租约保留session/source到真实结算 |
| context-settled-held | 1/1/0/1 | 已发POST成功，不被release取消；session/source清空，但宿主仍持有句柄 |
| context-dropped | 1/1/0/0 | 宿主丢弃句柄后Record=146735消失 |
| unknown-held | 1/1/0/1 | 正文截断，API_PARSE_FAILED，状态unknown；新Record=205961、快照=208691 |
| unknown-retried | 1/1/0/1 | 宿主显式重试，同key/同内容，服务返回Idempotency-Replayed=true；两个原ID保持 |
| destroyed-held | 1/1/0/1 | destroy移出Set并清快照/session/source，宿主仍持有小记录 |
| released | 0/0/0/0 | 丢弃宿主根后state/queue/第二Record原ID均消失 |

同一state/queue原ID跨所有活动阶段保持。释放后的原ID在后续所有快照都查无，不只依赖字段候选数量为0。第二轮Flight之后持续出现的另一个候选有AllocationSite路径，单列为模板，不算仍运行的共享请求。

实际保留路径：`GC roots → global object → heapProbe → instance → instance-state → dedupe → Map table → Flight`。ContextRecord的最短路径经过`heapProbe.context`及V8标记的WeakMap key/value条件关联；同时核验operationContexts Set直接成员关系。该关联依赖仍存活的key/map，不能把它解释成WeakMap永久强保留。最短非weak边路径不是唯一所有者或dominator（支配者）证明。

## 取消、释放和显式重试的行为

三种冲突（不同输入、reject模式、不同withResponse语义）均为API_DEDUPE_CONFLICT，不产生额外GET，也不打断合法等待者。两个未取消者的结果和嵌套data互不共享可变对象。全取消后同key新请求读到新批次的结果；已取消请求不被描述为“服务端未执行”。

上下文release立即禁止新调用、清除原输入快照，却不撤销已经发送的写操作。宿主继续持有context句柄时小记录可达符合生命周期；请求结算后认证source/session清空，随后宿主丢弃句柄才回收记录。destroy后的持有对照同理。

受控正文截断表示结果未知，不表示写入失败。unknown期间更改输入被API_IDEMPOTENCY_CONTEXT_INVALID阻断，原unknown未被擦除。宿主显式重试使用相同key和输入摘要，返回完整响应和重放header，状态变succeeded；终态复用再次被阻断。三次POST只执行两次业务意图（held一次、lost一次），lost的第二次POST读取夹具内存缓存。没有证明服务端持久化、跨实例事务或重启恢复。

## 首轮失败证据完整保留

首轮目录`.workbuddy/dev16-helper-positive-20261115`保留12份快照、capture.completed=false/stopped=true、network和错误日志。未取得后四阶段，不能计为16阶段通过。无响应头断连并未稳定形成调用拒绝：服务记录positive-lost两次POST，第二次读取缓存并成功；驱动因此报Expected rejection API_NETWORK_FAILED。重发来源尚未精确验证，不归因SDK自动重试，更不能据此声称写操作一定只发一次。

通过组使用新目录`.workbuddy/dev16-helper-positive-20261115-body-loss`，先发送200头与部分正文再截断，实际出现API_PARSE_FAILED和unknown；宿主随后显式发起第二次调用。首轮快照摘要逐一复核，失败及通过数据不覆盖。初次准备的类型错误也保留：直接反射重载函数ReturnType包含完整响应分支；改从真实默认调用推导类型后严格检查通过，没有手写DTO或any。

## 复核与后续

从AE根目录、Node22执行`node scripts/analyze-helper-positive-profile-v3.mjs --verify-only`，预期16组计数及exactIdsAbsent=true；它只分析已有快照，不重新执行网络。采集入口为prepare-entry-runtime-v3.mjs和run-positive-profile-v3.mjs配合entry-helper-positive-profile-v3.json；重跑须新建输出目录，不能覆盖冻结快照。原始堆与完整日志留在忽略目录，Git保存脱敏摘要和哈希。

职责复盘：WS/SSE、HTTP/认证、此次helpers复用CDP采集、图解析和已有CLI准备器；差异留在独立场景与断言。Map/Set共用受限table成员解析并新增弱边/未知布局反例；helper协议单独处理内存幂等缓存，主协议服务仅按profile启用。未新增私有SDK导出或产品页面。

最终检查：治理硬门禁、变更文件格式与git diff --check通过，保留3项既有源码拆分提示。180项E/AC状态与本轮前一致，未因单一样例提前完成。

本机前台显式GC和真实生成调用已验证；自然GC、整夜/多日、后台/休眠、整个进程RSS、完整默认资源profile、Windows/其他目标浏览器/SSR客户端、新候选HMR/manual/卸载与真实RuoYi服务端持久化幂等仍未验证。DEV-16、E9/E10/E25和完整E/AC/F继续开发中。下一步为默认profile完整校准及上述矩阵；本轮未进入CI、发布或推送。
