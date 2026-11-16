# DEV-16：alpha.8开启Network的有限长时对照

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.0 | 2026-11-16 | 同归档重新生成/构建，完成开启组295轮暖场及1085轮观察；两个JS窗口达标，原生调试记录增长单列。 |

本轮用于回答：保持相同安装包和协议工作量时，开启Network跟踪的一组是否满足原有JS堆平台门槛。结论是两个固定窗口均满足JS/backing门槛，但Network原生记录及embedder读数持续增加，不能称为浏览器整体内存稳定，也不证明SDK全场景无泄漏。

## 候选与对照一致性

固定3.0.0-alpha.8，SHA256 64d10ecb4776d363a10308613d741537810850e276d4b5a92689400e597e1499；未重打归档、未改SDK或templ。使用保留的含空格独立TS宿主已安装依赖，重新执行包内pull/apply、Orval、严格类型和生产构建，三命令exit0。不是再次全新安装；旧CLI宿主影响分析缺口不因独立strict编译而变为完成。

与[同日never-enabled组](dev16-alpha8-long-20261116.md)核对：原始规范、全部夹具、生成代码、四个生产文件、预算完全一致；浏览器均为Chrome/157.0.8103.52，revision及JS版本也相同。对照JSON的SHA256为7c520463db6d9c4ef6f323fdd502ec382a09deb24d2e85db44850ee7c0484f28。这是两次分别执行的实验，未控制所有系统状态，不是随机化并行因果实验。

[预登记](dev16-alpha8-network-budget-20261116.md)先于本轮运行落盘，复用原窗口函数，不根据结果改门槛或挑窗。新独立Chrome profile/target在导航前由owner会话开启Network，整组保持开启；无其他工具接入本target。SDK不接管宿主DevTools，也不以关闭调试器作为产品修复。

## 实际工作量与收尾

Node22.22.2/macOS；UTC 2026-11-16T05:26:42.504Z至2026-11-16T05:41:43.719Z。暖场295轮/180089.7ms，正式1085轮/720222.1ms。正式41230协议HTTP/28210WS握手；含暖场总计52440HTTP/35880WS握手，均按每轮38/26对账。正式Network事件759715，与never-enabled组的0事件明确不同。

每轮实际生成API执行HTTP/SSE/WS资源与跨协议认证恢复断言：16连接/消费者/接收发送边界、一次共享刷新及恢复等均通过。正式WS发送接受4340、拒绝21700，与实际服务收帧核对。每轮清有限服务历史、控制台/Log/Resource Timing并显式GC；不把清Resource Timing当成关闭Network。

最终activeHttp/activeSse/activeWs均0，自有协议服务和独立Chrome正常关闭。SSE停滞显式150ms、恢复5000ms/reconnect=false，与旧组相同，不替代[默认30秒单独验收](dev16-alpha8-retention-20261116.md)。

## 原窗口判定

五个120秒窗，末三个窗各至少3样本；斜率绝对值≤4096字节/分钟、漂移绝对值≤32768、范围≤65536、backing范围≤65536。600秒为[0,600]，720秒为(120,720]并平移120秒。两窗重叠，不算两个独立重复。

| 结束秒 | 判定 | 斜率 字节/分钟 | 漂移 字节 | 范围 字节 | backing范围 字节 |
| --- | --- | ---: | ---: | ---: | ---: |
| 600 | observed-window-plateau | 616 | 2464 | 2464 | 0 |
| 720 | observed-window-plateau | 28 | 112 | 112 | 0 |

never-enabled组原600/720秒斜率分别-601/28、漂移-2404/112，亦均达原门槛。只说明本次各组的尾窗中位数，没有扩大为整夜、自然GC或整个进程稳定结论。

## 快照与增长边界

| 快照 | 节点数 | 可见浅大小 字节 | Network原生记录 | Runtime usedSize | embedderHeapUsedSize |
| --- | ---: | ---: | ---: | ---: | ---: |
| enabled-start | 67187 | 8978234 | 21691 | 1966764 | 7794032 |
| enabled-middle | 101824 | 19243725 | 56247 | 2003680 | 19071256 |
| enabled-end | 147016 | 32625733 | 101448 | 2006192 | 34547904 |

原生记录指堆快照中的`blink::NetworkResourcesData::ResourceData`。对照组三份快照均为0，本组从21691增到101448。usedSize仅从1966764到2006192，而embedder从7794032到34547904；这些是不同读数，不可相加为总内存或互相替代。快照可见浅大小增加23647499字节，包含原生记录和模板等结构，不能直接当作JS retained size或整个进程RSS。

本轮仅做快照census及前后类别差异，没有新增dominator/SDK对象指纹保留链，也未做同alpha.8 owner关闭Network后的回收对照。原生记录增长是已观察事实；不能把它笼统归因为SDK泄漏，亦不能从JS门槛达标宣称原生或进程内存已平台。

## 复核与职责

[完整JSON](dev16-alpha8-network-20261116.json)保存真实命令摘要、产物/模块hash、三快照摘要、窗口和计数；[1085行CSV](dev16-alpha8-network-20261116.csv)保存全部正式样本。原始快照/运行日志在忽略目录保留。Node22下从AE根目录执行：

```sh
node scripts/analyze-extended-profile-v3.mjs tests/fixtures/entry-alpha8-network-profile-v3.json
node scripts/verify-long-profile-v3.mjs docs/verification/dev16-alpha8-network-20261116.json docs/verification/dev16-alpha8-long-20261116.json
node scripts/verify-long-profile-v3.mjs docs/verification/dev16-alpha8-long-20261116.json
node --test tests/heap-graph-v3.test.mjs tests/long-profile-window-v3.test.mjs
```

本轮分析、CSV/hash/窗口复核及同候选输入/生成/dist/浏览器/预算比较通过；另行复核旧组1119行CSV，14项图/窗口测试通过。这些命令不重新执行压力，比较器只核对元信息，不推断因果或替代另一组CSV验证。

[命令输出](dev16-alpha8-network-20261116.txt)保留采集、分析、对照、14项测试及治理结果。治理硬检查通过（124条错误记忆，3项既有测试文件拆分提示），变更脚本格式/语法及git diff --check通过。180项E/AC的id/status与本轮前提交逐项相同；SDK脚本/归档未改、templ工作树干净，vendor同SHA复核通过。

职责复盘：未改压力运行器/窗口算法，profile只选开启组和独立输出路径；分析器按实际组名描述证据边界，避免开启组完成后仍固定写“开启组未验”。既有只读CSV验证器增加可选对照元信息核验，没有复制采集器或引入测试框架。路径猜测/首个30秒检查点前轮询失误分别记录MEM-0112/MEM-0124，不计压力或SDK失败。

## 尚未验证与后续

本次子项完成，DEV-16及180项E/AC整体保持开发中。下一步优先本机可执行的SSR宿主客户端接入与独立多应用bundle验收；长期资源缺口单列：同alpha.8 owner关闭后的回收、整夜/多日、自然GC、后台/休眠、进程RSS/精确峰值。最低/稳定目标浏览器、Windows及真实后端认证/持久化协议仍未验证；旧失败/未达标证据保留。入口体积/冷暖已有[同alpha.8独立记录](dev16-alpha8-entry-20261116.md)，lazy延期不变。无CI、发布或推送。
