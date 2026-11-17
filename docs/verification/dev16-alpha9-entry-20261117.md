# DEV-16：alpha.9生产入口与冷暖复验

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.0 | 2026-11-17 | 同冻结候选真实生成/生产/浏览器复验，修正最终文件计量；保存首轮统计和失败，按原预算区分未达标与未验证。 |

同alpha.9重新生成313+3接口、四生产构建/360冷暖样本和732夹具请求通过；最终磁盘字节复核后静态/source达预算，lazy节省7999字节、full首载35724字节，两项未达，继续延期。保留首轮钩子计量失败，完整行为/平台仍未验。

[执行前预算](dev16-alpha9-entry-budget-20261117.md)、[完整JSON](dev16-alpha9-entry-20261117.json)、[命令及失败日志](dev16-alpha9-entry-20261117.txt)。默认静态API、source独立入口保持，实验lazy不是SDK公开导出，无Proxy；未改变SDK、候选包或templ。

## 输入、安装与调用边界

- 固定3.0.0-alpha.9，SHA256 `0f5471891c0ac7cb6e639f99d05a4366911bc6854b3e3bdad5b823479f9c905b`。新隔离实验宿主借用templ实际安装依赖，全部69客户端JS模块与同包逐项匹配，不使用SDK源码link，也不算本轮新安装验收。
- 从保留实验仅复制原始OpenAPI与开发JSON，288路径/313操作加demo三接口；包内CLI pull/apply重新生成，未拷贝旧生成树/dist，未重新拉取远端。
- Node22.22.2、Vite8.3.4，darwin/arm64，UA记录为Chrome157。完整生成树strict及选定getCode原体、withResponse状态/body、root/source/dynamic/工厂类型一致性正例和3个参数/字段负例通过；不是全部313接口逐个调用验收。CLI缺宿主tsconfig、CLIENT_TYPE_PROBE_LIMIT/partial原诊断保留，没有被独立strict编译覆盖成“完整宿主兼容已通过”。
- 三方案、两顺序、冷暖各30导航，共360有效样本/720计时调用；暖场额外12次，总732请求，demo/full各366次，均200，参数回显及full.code核对。协议夹具不访问真实验证码/认证服务。Playwright快照ready、控制台0错误/0警告，正常路径浏览器和自有服务已收尾；异常收尾分支未注入验收。

## 真实产物与原预算

baseline仅SDK；static是静态总入口；source静态导入demo、需要时导入full独立入口；lazy是实验页显式独立loader/Promise缓存。相同es2022、依赖、HTML、origin和调用输入。initial为实际静态依赖闭包，total为全部chunks；gzip/Brotli是本机压缩字节，非HTTP传输量。

| 方案 | 初始raw | 初始gzip | 初始Brotli | 总gzip |
| --- | ---: | ---: | ---: | ---: |
| baseline | 69278 | 21356 | 18908 | 28231 |
| static | 303739 | 49540 | 41354 | 56415 |
| source | 97417 | 30029 | 26386 | 56827 |
| lazy | 70450 | 22030 | 19543 | 58334 |

原门槛：相对baseline初始gzip增量≤32768字节；首次source新增gzip≤32768；lazy相对source另须减少≥20%且≥8192字节；每组首结果P95≤500ms，30值升序第29值。
静态初始增量28184、最大首载6875；source增量8673、最大首载26798，均达标。lazy节省7999（26.64%），绝对收益少193；full优先首载35724，超2956。这两项是**已测未达标**，不是缺环境。

| 方案 | 顺序 | 缓存 | 首结果P95 ms | 次结果P95 ms | 首次新增gzip | 第二新增gzip |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| static | demo → ruoyi | cold | 2.2 | 0.9 | 6875 | 0 |
| static | demo → ruoyi | warm | 1.3 | 0.8 | 6875 | 0 |
| static | ruoyi → demo | cold | 2.3 | 0.9 | 6875 | 0 |
| static | ruoyi → demo | warm | 1.2 | 0.9 | 6875 | 0 |
| source | demo → ruoyi | cold | 3.3 | 4.4 | 6875 | 19923 |
| source | demo → ruoyi | warm | 1.2 | 1.6 | 6875 | 19923 |
| source | ruoyi → demo | cold | 5.2 | 0.8 | 26798 | 0 |
| source | ruoyi → demo | warm | 2.0 | 0.8 | 26798 | 0 |
| lazy | demo → ruoyi | cold | 3.3 | 4.0 | 16361 | 19943 |
| lazy | demo → ruoyi | warm | 1.6 | 2.0 | 16361 | 19943 |
| lazy | ruoyi → demo | cold | 5.7 | 1.8 | 35724 | 580 |
| lazy | ruoyi → demo | warm | 1.9 | 1.0 | 35724 | 580 |

最高首结果P95约5.7ms；仅本机夹具参考，不作生产网络性能承诺。暖组全部资源transfer=0且decoded>0；冷组只清浏览器网络缓存，不等于JIT/OS全冷。各阶段Resource Timing路径与真实chunk闭包核对，无full预加载冒充按需加载。

## 首轮计量失败与修正

新增磁盘校验发现原generateBundle钩子值与最终文件不同（如baseline69292/69278字节）；不能把钩子值直接当作实际交付体积。首轮results、失败日志和原预算均保留。profile-entry-v3改为build完成后读取实际文件计算raw/gzip/Brotli/SHA；对重建前后所有HTML/manifest/assets逐项比SHA，全部相同，因此360样本仍对应相同生产字节，未用新产物替代旧采样。最终按磁盘统计重新计算预算。
综合JSON measurementCorrection保存首轮钩子统计及浏览器所用文件SHA，TXT包含首次失败和通过日志。旧alpha.8/alpha.7报告未改；它们的钩子体积口径不能当作本次精确磁盘字节对照，旧未达标只保留历史结论，不作新候选因果判断。另有一次格式化后补丁锚点失效，预校验拒绝后按实际行块修正，非SDK缺陷。收尾只读调试又误按AC-1读取实际AC-01条目，已取消该无关lookup并完整复验，事件按MEM-0146留存；没有改验收编号或状态。

## 复核与剩余事项

在AE仓库根目录、Node22环境，原始.workbuddy资料仍在时可只读重算（会重写本轮分析JSON/TXT，不重跑浏览器）：

```sh
node scripts/record-entry-full-v3.mjs tests/fixtures/profile-entry-alpha9-full-v3.json .workbuddy/dev16-alpha9-entry-host-20261117
```

新采集需选择新的hostOutput/output/session，先准备、再profile-entry构建，最后run-entry-browser；原目录独占创建以保护旧证据。准备和浏览器脚本按profile复用，统计/协议/请求内核不另造一套。

lazy认证、错误、并发、重试、完整行为等价仍**未验证**，继续延期；自然GC/后台/休眠/整夜/RSS、最低/稳定浏览器和Windows及真实后端性能仍未验证。资源/SSR客户端/多应用等有独立同包记录，不从本次性能结果外推；下一步核对同包本机矩阵及剩余DEV-16/17证据。180项E/AC完整状态不变，DEV-16保持开发中。无CI、推送或发布。
