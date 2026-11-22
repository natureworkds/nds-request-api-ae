# DEV-16：alpha.10资源边界与清理后堆观察

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.0 | 2026-11-22 | 同alpha.10两组各三轮、真实生成及各7类型负例通过，316HTTP/12WS；保存8堆快照，资源边界通过而有限窗堆仍增长，长时平台期未验证。 |

**本轮固定资源样例通过；长期堆稳定仍未验证，DEV-16/17保持开发中。** 接续[共享所有权](dev17-alpha10-ownership-20261119.md)，使用同一alpha.10归档，没有改SDK、重打包或回写历史结果。证据见[综合JSON](dev16-alpha10-resources-20261122.json)、[生成/类型/浏览器命令与首轮失败](dev16-alpha10-resources-20261122.txt)。

## 实际版本与宿主

固定`3.0.0-alpha.10`，SHA256 `0f7f1fff3412c83fe524033fd27f680434151b99ff473977f4d6c40c07fe2c40`，源码修复e87b1f9，本轮起点a50bbd0。实际Node22.22.2、pnpm10.29.2、macOS arm64、Chrome157.0.8103.80。它与前轮Chrome构建不同，不把前后差值当作严格同浏览器因果对照。

复用先前真实SSR含空格宿主的安装依赖，在两个全新隔离目录分别执行CLI pull/apply、严格编译与生产构建，然后运行实际生成API。每组核对同归档全部69客户端JS及真实安装路径。探针目录的node_modules指向该真实宿主安装，这是依赖复用，不是SDK源码link，也不是本轮又完成一次独立安装、SSR渲染或templ双UI验收。

另以实际生成代码执行[核心组类型正反例](dev16-alpha10-resource-heap-types-20261122.json)和[流预算组类型正反例](dev16-alpha10-stream-budget-types-20261122.json)：每组7条负例及参数、原体、full.body/full.data、200状态和422错误模型正例通过。编译前后生产产物逐文件摘要不变，未用手写DTO或补泛型掩盖缺口。

## 资源边界：每组各三轮

| 场景 | 实际结果 | 范围限制 |
| --- | --- | --- |
| 实例留存512 | 五逻辑origin各110次，共550次尝试；接纳512、拒绝38，取消/释放后可复用，其他实例继续 | 逻辑留存不等于同时发网；五origin共用本地HTTP地址 |
| 共享刷新工作8 | 宿主回调峰值8；取消等待者、逻辑超时后仍占额，实际settle一项后才能接纳新工作，最终9次回调完成 | 恢复deadline显式1/2/3秒，未校准默认刷新超时；受控宿主回调不是实际刷新HTTP服务 |
| 失败上下文64 | 64条失败记录保留，第65条拒绝；不会因普通请求淘汰旧失败，显式失效后复用，销毁后订阅归零 | 固定版本/上下文样例，非全部会话竞争 |
| 同上下文与销毁 | 两等待者合并一次refresh，取消一个不误伤另一重放；销毁后迟到回调不发布，真实settle后结束 | 有限协作回调样例，不证明任意第三方代码不能写自己的store |
| 总接收32 MiB | 128×256KiB恰达33554432字节仍open，再追加256KiB局部终止；同实例健康连接、其他实例及额度复用正常 | 消费者显式64MiB/256条，隔离实例总预算，不能称全默认工作负载 |
| 默认停滞30秒 | 未配置limits覆盖，三轮30002.6/30002.7/30001.2ms终止；空闲对照保持open且能交付，错误保留gapPossible | 前台实测，不外推后台、休眠及所有计时环境 |

核心组三轮业务协议请求100/97/101，共298HTTP；流组三轮各6HTTP/4WS，共18HTTP/12WS，总316HTTP/12WS。控制轮询、页面/模块下载与OPTIONS不计入上述业务协议数。两组最终活动HTTP/SSE/WS均0，服务及Chrome停止，9560/9561自有端口已重绑确认释放；运行器捕获的Runtime未处理异常均为空。

## 堆观察：对象候选为零，不能推导整个堆已稳定

堆快照记录某一时刻对象和引用。每组baseline及三次清理后各采一份，共8份；请求显式GC（主动垃圾回收）后读取usedSize。原始heapsnapshot留在各.workbuddy目录，摘要、脱敏字段/对象ID/代表根链随Git管理。详细分析见[核心组](dev16-alpha10-resource-heap-analysis-20261122.json)、[流预算组](dev16-alpha10-stream-budget-analysis-20261122.json)。

| 组 | 相对baseline的三轮usedSize增量（字节） | cycle1→cycle3节点自身浅大小净变化 |
| --- | --- | --- |
| 512/8/64 | +854692 / +1004108 / +1044332 | +180384，其中code +158796，约88.0% |
| 32MiB/30秒 | +490360 / +666480 / +779464 | +289112，其中code +277416，约96.0% |

八份快照中，按既有字段指纹过滤AllocationSite模板后，state/queue/call/task/record有效候选均0；流组额外hub/直接队列frame均0。NetworkResourcesData记录也均0，本轮没有启用Network agent。这里只验证所跟踪指纹和有限清理阶段，不是新的全对象阳性校准、独占所有者分析或全局无泄漏证明。

核心组新增90个InstructionStream，自身102976字节，代表ID97277的非weak路径经过全局runChecks、闭包context及Code/InstructionStream；流组新增131个InstructionStream，自身205536字节，代表ID86705路径经过浏览器模块解析/上下文。TrustedByteArray、FeedbackVector等也在新增分组中。它们支持“本有限窗口可见浅大小增量以代码/反馈元数据为主”的解释，不能把某个代表根链外推给全部节点。

usedSize、节点自身浅大小、retained size和进程RSS是不同口径，不能相加对账。**短窗读数仍增长是已观察结果；原600/720秒门槛未在本轮执行，因此长期平台期是未验证，不是本轮已测未达标。** 未改变原预算、默认限额或首期暂缓lazy决定。

## 首轮失败与环境隔离

第一次资源组pull成功，apply以FORMAT_GIT_ENV_UNSUPPORTED拒绝，类型/浏览器阶段尚未执行。根因是当前终端注入了10条仅针对应用内sites/git地址的credential/http Git配置；SDK按冻结契约拒绝带配置覆盖的环境，没有被改成忽略错误。

原prepare日志与`-first-git-env`失败目录完整保留并计摘要，按MEM-0162记录。重试只在本地验收子进程核对键名作用域后移除这组远端凭据环境变量；不打印值、不改全局配置、不改SDK或归档，不影响其他Git操作。正常隔离环境下两组重新生成/类型/生产/浏览器通过，原失败不覆盖。

## 复核和剩余范围

在AE根目录/Node22.22.2，用交接的同一含空格宿主路径替换`<host>`；宿主须已实际安装同SHA归档，每次重跑须给profile设置新output以保留旧快照：

```sh
node scripts/prepare-entry-runtime-v3.mjs '<host>' tests/fixtures/entry-alpha10-resource-heap-profile-v3.json
node scripts/verify-retention-types-v3.mjs --profile tests/fixtures/entry-alpha10-resource-heap-profile-v3.json
node scripts/run-alpha8-total-v3.mjs tests/fixtures/entry-alpha10-resource-heap-profile-v3.json 3
node scripts/analyze-resource-heap-v3.mjs tests/fixtures/entry-alpha10-resource-heap-profile-v3.json
```

第二组替换为entry-alpha10-stream-budget-profile-v3.json。若终端有Git配置覆盖，应先查其来源；本轮仅为已核对的应用内远端凭据做进程隔离，不建议通用删除未知GIT变量或降低生成门禁。只读归档收集器使用：

```sh
node scripts/record-current-resources-v3.mjs tests/fixtures/entry-alpha10-resource-heap-profile-v3.json tests/fixtures/entry-alpha10-stream-budget-profile-v3.json
```

下一优先级是同alpha.10开启/从未开启Network两组按原暖场及600/720秒门槛的长时观察，再做生产入口预算复验。完整流压力/共享连接恢复、后台/自然GC/整夜/RSS、Windows与最低/稳定浏览器、真实后端协议仍未验证；本轮不连接RuoYi，不将11月18日不可达沿用为今天状态。180项完整E/AC及DEV-16/17状态不升级，无CI/推送/npm发布；服务端SSR业务请求仍范围外。

最终复核：本轮129个证据摘要一致，前两轮193条原始文件引用摘要保持；AE与templ原归档同SHA，原已跟踪验证记录/SDK源码不改，templ工作树干净。脚本语法/格式与Node22治理通过（保留3项既有拆分提示）；运行器79、样例校验96、只读收集173非空行，未扩大SDK公开API。未改SDK，本轮不以重复整套源码回归替代新包运行验收。
