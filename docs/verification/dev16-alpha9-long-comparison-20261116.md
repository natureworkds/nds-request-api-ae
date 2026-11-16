# DEV-16：alpha.9 Network双组有限长时对照

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.0 | 2026-11-16 | 同冻结候选完成两组180秒暖场/720秒压力与原双窗口判定，留存六快照/完整CSV/原失败；分开JS/backing、原生记录及未验证范围。 |

开启 Network：**本次JS/backing双窗口达标**；从未开启 Network：**本次JS/backing双窗口达标**。这是本次headless Chrome、显式GC的有限窗口结论，不等于浏览器整体无泄漏或整夜稳定。下面给出原门槛及实际结果，不将未达标写成缺环境。

证据：[综合JSON](dev16-alpha9-long-comparison-20261116.json)、[原始命令及失败TXT](dev16-alpha9-long-comparison-20261116.txt)、[开启组JSON](dev16-alpha9-network-20261116.json)/[CSV](dev16-alpha9-network-20261116.csv)、[从未开启组JSON](dev16-alpha9-long-20261116.json)/[CSV](dev16-alpha9-long-20261116.csv)。执行前[预登记](dev16-alpha9-long-budget-20261116.md)的窗口和门槛保持不变；v1.1仅勘误GC阶段范围，v1.0原稿另存并留摘要。

## 同包与调用前提

- 固定 **3.0.0-alpha.9**，SHA256 `0f5471891c0ac7cb6e639f99d05a4366911bc6854b3e3bdad5b823479f9c905b`；未重打包、未改SDK、未改templ。使用已有实际安装的含空格SSR宿主依赖，两个隔离探针各重新执行包内CLI pull/apply、严格类型和Vite生产构建；不是本轮新安装或templ/SSR导航验收。
- 两组全部69个客户端JS模块与同一归档匹配；规范、夹具、真实生成代码、所有dist文件及浏览器元数据完全相等。Node22.22.2，Chrome/157.0.8103.52（headless原生Chrome）；未改变全局Node25或浏览器设置。
- 两组分别编译参数、原始响应体、full.body/full.data、状态200、错误422模型正例和各7个负例，共14负例；生产字节不变。[类型记录](dev16-alpha9-long-types-20261116.json)使用真实生成声明，不补DTO/业务泛型或any。
- 21项窗口/堆图/Map/队列路径测试通过，旧alpha.8两组CSV只读复核通过；新增run记录审计仍通过旧10个profile回归。旧数据不计入本候选新验收。

## 分组、工作量与隔离

两组串行执行，每组新的独立Chrome profile、进程和target。开启组owner会话在导航前Network.enable且保持；从未开启组全程不调用Network.enable。后者不是在开启后再disable。两窗重叠，不是独立复现；两组未随机化，组间差异不能直接证明SDK因果。

| 组 | 暖场轮次 / 毫秒 | 观察轮次 / 毫秒 | 总HTTP / WS握手（含暖场） | 正式观察Network事件 | start/middle/end原生ResourceData数 |
| --- | --- | --- | --- | --- | --- |
| 开启 Network | 295 / 180485.2 | 1120 / 720406.4 | 53770 / 36790 | 785165 | 21749 → 56400 → 104272 |
| 从未开启 Network | 287 / 180455.4 | 1112 / 720559.9 | 53162 / 36374 | 0 | 0 → 0 → 0 |

合计 106932 HTTP、73164 WS握手。每个暖场/观察循环沿用相同协议断言；38HTTP/26WS与实际累计计数核对，最终活动HTTP/SSE/WS均为零。实际生成HTTP/SSE恢复成功，WS使用显式SDK ticket/连接；不声称OpenAPI生成WS消息模型。

每轮覆盖16物理连接、每连接16/实例64消费者、慢消费者128条/1MiB局部终止、256KiB消息与64KiB SSE行、10000注释、1MiB发送预算、健康消费者继续及跨协议一次single-flight（并发请求共用一次认证刷新）。发送超限未调用原生send，服务端帧数与接纳数核对；原生send接纳不等于业务ACK。

SSE停滞150ms、恢复超时5秒、reconnect=false是显式测试条件；默认30秒/32MiB验证在[独立同包记录](dev16-alpha9-retention-20261116.md)，不重复计入本组。正式观察期每轮清控制台/Log/Resource Timing并显式GC；暖场只连续协议压力，结束时start快照统一清理/GC；本机服务历史有界，累计计数保留。

## 原600/720秒门槛与实际判定

原long-profile-window-v3.mjs与8c92703基线字节相同，SHA256 `62be476c83584754d4f1b3d5824f5f016a830ade8fca524148db137791c9b035`。每个600秒窗口分五个120秒段，用最后三段中位数：各段至少3样本，usedSize斜率绝对值≤4096字节/分钟、首末漂移绝对值≤32768、范围≤65536，backing中位数范围≤65536。600秒用(0,600]，720秒用(120,720]并平移，不挑窗、不加暖场、不降阈值。

| 组 | 固定窗口终点 | 原门槛判定 | usedSize斜率 字节/分钟 | 漂移 字节 | 中位数范围 字节 | backing中位数范围 字节 |
| --- | --- | --- | --- | --- | --- | --- |
| 开启 Network | 600秒 | 达标 | 40 | 160 | 160 | 0 |
| 开启 Network | 720秒 | 达标 | 28 | 112 | 112 | 0 |
| 从未开启 Network | 600秒 | 达标 | -589 | -2356 | 2468 | 0 |
| 从未开启 Network | 720秒 | 达标 | 28 | 112 | 112 | 0 |

每一轮样本及全部五段统计均保留。未达到阈值属于“已测未达标”；没有执行或样本不足才属于“未验证”。完整E/AC状态不因本机子项达标而完成。

## 堆快照与原生记录：分开解释

每组start（暖场之后）、middle（观察约300秒）、end（约720秒）各一份快照，六份原始文件在忽略的.workbuddy目录，字节数和SHA入库；分析器逐份复核。开启 Network ResourceData 为 21749→56400→104272；从未开启 Network ResourceData 为 0→0→0。

本轮开启组的Network原生记录持续增长，JS/backing门槛通过也不能改写为浏览器整体稳定；所见原生记录增长是已测观察，整夜/RSS等缺项才是未验证。从未开启组原生记录为零，只排除了这个调试记录来源，不证明所有内存类别均稳定。各组JSON还保留Runtime usage、类型自身浅大小及新增ID对照；这些口径不等于dominator retained size或进程RSS，不能相加对账，也不直接证明SDK泄漏/无泄漏。

## 首轮失败、复核入口与剩余事项

两组首次在暖场前listen127.0.0.1:9560被沙箱EPERM拒绝，均0阶段/0快照；完整目录另存-sandbox-failed和原日志。获得本地回环监听执行权限后，在新目录重新准备并完整运行；不覆盖首轮，不把环境拒绝算成统计未达标或SDK错误。失败及成功日志一起进入综合TXT/JSON。

在AE仓库根目录使用Node22.22.2：

```sh
node scripts/verify-long-profile-v3.mjs docs/verification/dev16-alpha9-network-20261116.json docs/verification/dev16-alpha9-long-20261116.json
node scripts/verify-long-profile-v3.mjs docs/verification/dev16-alpha9-long-20261116.json
```

预期独立核对两个CSV、SHA、全部样本和原窗口判定，并确认同候选/输入/生成/dist/浏览器元数据相等。仅需Git持久化记录，不重新发请求。原始快照仍在本机时，分别执行analyze-extended-profile-v3.mjs加对应profile可复核图分析；record-alpha9-long-v3.mjs组合全部原始摘要和日志，不负责执行压力。需要重新跑时使用新输出目录，不能覆盖原run或快照。

下一步同alpha.9生产入口/冷暖与本机矩阵核对。自然GC、后台/休眠、整夜/多日、进程RSS、最低/稳定浏览器及Windows、真实后端认证/ticket/持久幂等仍**未验证**。服务端SSR与跨窗口共享仍范围外；DEV-16/17及180项完整E/AC状态保持，所有自有服务/Chrome收尾，无CI、推送或发布。
