# DEV-16：alpha.10 ticket满额结算修复

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.2 | 2026-11-18 | 接续同包templ、JS/TS生命周期及迟到响应记录，原控制/源码证据不重跑、不回写。 |
| v1.1 | 2026-11-18 | 新包JS/TS安装/boot及RL09/10各三轮通过；同Chrome重验旧alpha.9仍未达标，保留首次strict失败和完整边界。 |
| v1.0 | 2026-11-18 | 源码修复、满额回归先失败后通过；31项WS与659项完整回归通过，新候选安装/浏览器待执行。 |

**结论：alpha.10已修复固定满额票据结算样例；完整DEV-16/17仍未完成。** ticket是WS建连前由HTTP换取的短期票据。原来8个ticket已占满共享工作额度时，内部状态判定又申请一个名额，导致成功票据失败；[alpha.9原反例](dev16-alpha9-rl09-10-20261118.md)保持未达标。

[机器结果](dev16-alpha10-control-20261118.json)、[源码/安装/浏览器/首次失败日志](dev16-alpha10-control-20261118.txt)、[RL09类型](dev16-alpha10-rl09-types-20261118.json)、[RL10类型](dev16-alpha10-rl10-types-20261118.json)、[旧包同Chrome类型](dev16-alpha9-control-recheck-types-20261118.json)。

## 修复与候选身份

- 源码提交：`e87b1f9`。候选：`3.0.0-alpha.10`，只打包一次。
- SHA256：`0f7f1fff3412c83fe524033fd27f680434151b99ff473977f4d6c40c07fe2c40`。
- 本机归档：`.workbuddy/install-v3/3.0.0-alpha.10/artifacts/quasar-app-extension-nds-request-api-3.0.0-alpha.10.tgz`。JS/TS宿主vendor归档及全部69客户端JS逐一匹配；没有源码link。
- Node22.22.2、pnpm10.29.2、Chrome157.0.8103.79。全局Node25保持。包内README v1.21记录打包前待验快照，后续验证在本记录维护，不重新打包更新README。

修复没有提高默认共享工作8，也没有提前释放ticket。内部固定401/AUTH_EXPIRED规则进入响应内核；宿主策略仍经过原有独立记账，内部协议标记不能从公开请求选项注入。

```text
HTTP ticket工作接纳一次
  → Ky/最终Fetch与取消/会话校验
  → 响应解码、再次校验会话
  → 内部固定票据分类（不再申请宿主回调许可）
  → 实际请求结束才释放控制许可
  → WS继续持有其连接许可
```

源码见[request.ts](../../ae/src/client/core/request.ts)、[request-input.ts](../../ae/src/client/core/request-input.ts)、[response.ts](../../ae/src/client/core/response.ts)、[ws-ticket.ts](../../ae/src/client/streams/ws-ticket.ts)。宿主policy-decision和共享工作释放实现未放宽；测试见[控制工作专项](../../tests/ws-v3-control-work.test.mjs)。

## 分层结果

| 层级 | 实际验证 | 结论与边界 |
| --- | --- | --- |
| 源码反例 | 同Node22新增3项，修复前2失败/1通过 | 原成功票据和401分类被容量拒绝；原日志保留 |
| 修复回归 | WS专项31通过；完整重构659通过，0失败/0跳过 | 包含满8、401/403/坏票据及宿主异步策略；源码回归不替代宿主 |
| 全新安装 | 含空格路径JS/TS两宿主，同新tarball首次prepare、缺配置构建拒绝、invoke保留用户配置、生成/类型/生产构建 | 首次安装为install --no-frozen-lockfile；实际锁及日志留证，不冒充固定锁跨平台验收 |
| 真实Quasar页面 | 两宿主自动boot后ready，生成read返回v1，工厂独立实例返回isolated，默认实例ID保持 | 共4 HTTP；是基本装配/调用，不是新包HMR/manual/卸载全矩阵 |
| RL09生产探针 | 三轮128业务单刷新、origin控制2、实例控制8全满与复用、宿主异步策略 | 816 HTTP/33 WS；固定样例通过 |
| RL10生产探针 | 三轮活跃流/HTTP槽位移交及取消/销毁/超时/坏媒体/204/坏票据/403/握手失败 | 51 HTTP/6 WS；固定样例通过 |
| 类型 | 每组7个共享HTTP负例及原体/full/状态/错误模型正例，另1个私有选项负例 | 共14+1；严格编译，类型复验前后生产SHA不变 |

新包合计867次协议HTTP/39次WS，另4次Quasar boot页面HTTP。两组Vite生产探针使用同一真实TS宿主安装的依赖与生成器；JS宿主另有真实安装、类型、生产及Quasar调用。不能把TS探针的完整协议场景外推成JS探针也跑了同样867次。

### RL09：128业务、8个控制工作与宿主策略

每轮128个生成denied请求均收到401并等待同一次独立refresh。留存128时新普通调用拒绝；2个ticket控制请求仍可加入刷新，第3个按origin限额2拒绝。独立宿主fetch有8秒期限，合成协议放行后发布新凭据；每轮128个安全重放成功，观测SDK在途峰值8。不是RuoYi真实token刷新证明。

另在四个逻辑origin各保留2个ticket，共8个；第9个控制接纳明确拒绝。放行第一个真实200后，这次成功建连，sharedWork由8降7，连接仍为8；再接纳一个ticket，共享工作回8、连接预留9。放行其余工作后，9个WS全部成功，sharedWork归0，关闭后全部自有计数归0。三轮相同结果。票据HTTP分到两个端点，物理WS统一backend；没有把浏览器单HTTP/1端点的实收限制当SDK并发保证。

另外每轮故意给生成匿名API注入非法异步宿主策略：调用以API_RESPONSE_POLICY_INVALID拒绝，但策略Promise未结束时仍占sharedWork1；新ticket拒绝，公开responseProtocol字段在发网前拒绝。销毁实例后仍记账1，宿主真正释放Promise后才归0。这里显式将该实例额度缩小为1，专门隔离宿主策略边界，不是默认8压力实验。只读私有计数是白盒观测，不是公共ABI，也没有改写许可来制造通过。

### RL10：HTTP到流移交

沿用alpha.9同一固定移交模板，origin并发1、普通留存1、HTTP期限500ms。SSE建立后HTTP留存/在途0；WS取票结束后控制/共享工作0、连接合计2。持续650ms后两流仍open且生成HTTP继续成功；这是短时移交对照，不是长时稳定性保证。

每轮5个SSE结束场景和6个ticket/握手失败场景均归还许可。真实403仍为AUTH_FORBIDDEN，浏览器握手拒绝仍只给AE网络错误，不读取原生控制台状态来刷新。HTTP占槽期间ticket正常等待，取消原HTTP后可接管槽位。尚未覆盖任意控制优先级、迟到/销毁竞态的所有排列。

## 同浏览器旧包对照与失败保留

本机Chrome已从旧记录157.0.8103.52更新为157.0.8103.79。因此额外使用冻结alpha.9归档、旧反例模板在当前同一Chrome重验三轮：仍全部not-met，首个成功票据仍为API_SHARED_WORK_LIMIT。该对照813 HTTP/27 WS单独列出，不计入新包867/39。旧归档SHA和原047b8e2报告字节均未改，旧候选不能因新包通过变成通过。

新候选首次生产探针strict失败属于测试指令位置：格式化将外层await fail和内层request分行，@ts-expect-error放在外层导致TS2578，内层私有字段仍被正确拒绝。移动指令到实际调用前后严格通过；只改仓库测试夹具，未改候选或公开类型。记录为MEM-0160，原日志入库。类型工具新增显式profile入口，旧kind入口也通过本轮alpha.9对照验证。

原生Chrome握手错误可能包含合成ticket URL；本机原始证据保留，入库副本脱敏ticket/connectionId。最终新包未捕获运行异常0，390条401、3条403和3条握手网络日志均对应显式故障。自有Chrome/服务已收尾，5个测试端口重新短暂绑定后释放成功。

## 复核与下一步

有本机原始目录时，在AE根目录使用Node22/pnpm10.29.2：

```sh
pnpm test:ws
pnpm test:rebuild
node scripts/verify-retention-types-v3.mjs --profile tests/fixtures/entry-alpha10-rl09-profile-v3.json
node scripts/verify-retention-types-v3.mjs --profile tests/fixtures/entry-alpha10-rl10-profile-v3.json
node scripts/record-control-candidate-v3.mjs
```

预期收集器核对alpha.10 SHA、两新安装/69模块、659回归、867 HTTP/39 WS和旧包仍未达标；它只读已有浏览器捕获，不重跑安装/浏览器。重新采集须创建新profile输出目录，且新安装应传现有alpha.10 tarball给`pnpm test:install <tarball>`，不能再次无参数打包alpha.10。boot执行器要求新prepared安装会话及新Chrome目录，不能直接复用stopped会话。

MEM-0159仅在alpha.10上述本机固定样例中确认修复；alpha.9继续受影响。后续[同alpha.10宿主接续](dev16-alpha10-hosts-20261118.md)已补templ双UI、JS/TS生命周期和迟到响应本机子项；下一优先级为同包SSR仅客户端/独立多应用，再核对剩余资源与平台。旧alpha.9长时/堆、SSR、多应用、HMR/manual/卸载和UI结果不能自动继承。

收尾复核88项证据输入摘要、69模块一致性、4个修改脚本语法、180项完整状态未变、文档角色版本与错误事件计数一致；治理硬检查通过。既有3个规模提示保留，不把它们当新增失败。

完整RL/E/AC、任意迟到竞态、自然GC/堆/RSS/后台/休眠/整夜、最低/稳定浏览器与Windows、真实后端token/ticket仍未验证。DEV-16/17继续开发中，180项完整状态不升级；不做CI、推送或发布。
