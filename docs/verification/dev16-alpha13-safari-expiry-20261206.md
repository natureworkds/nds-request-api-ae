# alpha.13：时间间隔、推测加载过期与历史传输候选

本轮取得两项进展：本机最小对照重复验证了短等待复用404、长等待重新发网的边界；历史检查器组404补到了底层传输候选`Task2514 / C3658`。**上层Page/Frame与首次创建加载对象仍未确认，不能把候选传输任务写成已经定位的历史SpeculativeLoad对象。**

同包双UI在0/15/40秒间隔下六次全通过，共216HTTP/150WS。40秒组另有两个不属于当前Naive资源集的静态404，没有阻止当前UI运行，观察中均未归属；不能把UI通过解释为没有404。[机器证据](dev16-alpha13-safari-expiry-20261206.json)保留全部结果及摘要，[前轮证据](dev16-alpha13-safari-initiator-20261206.md)不覆盖。

## 推送、版本与变更边界

先完成AE `d055d6c`、templ `73e96855`推送，两仓exit0、origin跟踪引用一致，再开始诊断。命令级HTTP1.1，没有改全局设置。

仍使用`3.0.0-alpha.13`，SHA256 `5f6f94854fcb96e8b900cba8f90a78fdca3f5b420dc5e28b1b90155ee1e94cea`。Node22.22.2、Safari27.2/WebKit21625.2.8.18.4，普通Safari486、Networking492，本轮未退出Safari或创建WebDriver会话。既有69个安装文件、真实生成API、templ@8aba5b04两生产树由执行器重新核验；没有重打包或改宿主业务代码/依赖/基线。

## 404响应结束后的时间对照

沿用无SDK最小页面，每次使用一个新的回环origin，四次A页面各停留6秒建立历史，再加载只声明B模块的B页面。五组在B阶段均提前请求历史A模块，收到唯一404。对照均为no-store，不切换检查器、导航方式或缓存设置。

这次先等服务端确认404正文写完，再计时0、15秒或40秒，随后切回A。用同一服务进程的单调时钟记录HTTP finish和切A控制点，并以响应ID区分“使用原404”和“重新请求200”。服务端finish不等于WebKit内部条目已经完成或开始过期，故不能据此宣称测出精确寿命。

| 串行顺序 | 配置等待 | 实测结束至切A | 后续A结果 | 关联 |
| --- | --- | --- | --- | --- |
| 1 | 0 | 6.999ms | 不执行 | 原404响应ID |
| 2 | 15s | 15026.217ms | 执行 | 新请求200响应ID |
| 3 | 0 | 35.245ms | 不执行 | 原404响应ID |
| 4 | 15s | 15035.728ms | 执行 | 新请求200响应ID |
| 5 | 40s | 40010.120ms | 执行 | 新请求200响应ID |

五组都清理到活动错误响应0、服务关闭。正文固定4MiB缓慢发送，供采样观察，不是SDK容量负载。短/长组使用相同历史构造、不同新origin，属于重复校准，不冒充同origin随机因果试验。默认原“在途立即消费”模式保持可复现，受控延迟模式新增有界参数；记录中不再强制所有延迟都必须失败。

[前轮读取的WebKit公开main源码](https://raw.githubusercontent.com/WebKit/WebKit/main/Source/WebKit/NetworkProcess/cache/NetworkCacheSpeculativeLoadManager.cpp)包含10秒预加载条目寿命。当前现象与过期恢复相符，但仍未验证本机精确常量、条目创建/过期事件和历史条目寿命。没有把15秒恢复直接写成“Safari寿命就是10秒”。

## 历史404的底层传输候选

目标仍是`42f6c10f-9f45-4845-8fd2-39feff5fe4a6-3`，路径`/assets/index-DVXiga1L.js`。旧Network类别查不到普通loader404，不代表没有物理404。此次补查09:22:32至09:22:47、Networking492全部类别以及已持久化debug，共4334条记录，发现唯一HTTP404事务：

| 项 | 脱敏结果 |
| --- | --- |
| 原生日志时间 | 2026-12-06 09:22:43.294865 +0800 |
| 连接与URLSession任务尾号 | C3658 / 2514 |
| 方法、状态、响应正文 | GET / 404 / 15字节 |
| 目标端口 | 9560 |
| 普通NetworkResourceLoader对该任务的引用 | 未找到 |
| 上层Page/Frame或SpeculativeLoad指针 | 未验证 |

夹具错误正文也是15字节，服务端窗口里只有该目标404。这些条件支持候选，但不足以单凭时间下结论。为补证，在同一进程、原回环origin做五次顺序请求：目标路径三次、另一个入口和JSON控制各一次。服务端返回带唯一ID的诊断JSON、浏览器回传相同记录；校准不加载SDK，临时返回内容不是冻结JS文件，也不计作API验收。

离线解析区分`url hash`与`main document url hash`，使用后验诊断阈值80ms及至少5ms候选间隔找连接（不是预登记验收预算），五次一一匹配，系统日志比服务端时钟约早35～36ms。三次目标URL散列均与历史C3658一致，两种不同URL均不同。这里只公布相等关系，不提交散列、账号字段、指针或系统原日志。

**结论级别：已找到有正反校准佐证的历史传输候选；尚未获得目标响应ID到该原生对象的精确桥梁。** 32位诊断散列可能碰撞，映射还依赖受控时序；不能因此认定上层一定是SpeculativeLoad，也不能恢复它的历史Page/Frame。公开脚本会在控制碰撞、候选歧义或缺记录时拒绝提升校准结论。原普通loader无记录与前轮推测加载机制阳性相符，仍是佐证。

## 检查器组时间间隔如何解释

从原profile写入时间与各夹具进程请求耗时重算，历史404到后续Naive根请求约40397.178ms；它包含两进程启动/调度误差，不是精确浏览器时钟，也没有历史404正文完成时间。旧Naive实际用了本阶段200，仍没有消费目标404的观察。

最小40秒组证明本机受控场景可以在此量级恢复；它使“旧检查器组可能已过期”成为有实验支持的解释方向，但仍未证明该历史条目确实存在或过期。Network agent、导航方法、时间间隔曾同时改变，不能单独归因检查器开关。

下一步若要确认上层首次发网对象，需要新阳性事件同时捕获URL/响应ID与原生加载对象或Page/Frame；当前历史日志没有这些字段。不能用重跑成功、请求头、散列或当前采样追补旧对象。

## 同一alpha.13的双UI间隔复验

显式`--between-ui`只在前一UI夹具已结束后等待，再准备下一UI；原默认不等待。记录这个暂停的实测耗时，它不等同于两个资源请求的端到端时间。入口15秒及回传100秒等原预算不放宽。

| 组 | 阶段间配置/实测 | UI | SDK HTTP/WS | 静态404 |
| --- | --- | --- | --- | --- |
| 立即 | 0 / 1.411ms | 2通过 | 72/50 | 0 |
| 15秒 | 15000 / 15001.872ms | 2通过 | 72/50 | 0 |
| 40秒 | 40000 / 40002.090ms | 2通过 | 72/50 | 2 |

各UI仍检查32MiB总接收、16连接/64消费者、共享64B、卸载前16B和卸载后实例资源归零；结束HTTP/SSE/WS均0。40秒组的Naive阶段提前请求Ant入口`/assets/index-Dq5UrK7z.js`和样式`/assets/locales-C2fTIFp5.css`而404，响应ID尾号4/5；跨三组全部文档观察均未匹配。当前Naive生成API仍通过，两个静态错误原件和窄窗口原生日志单独保存。SDK组没有重新得到“目标入口消费旧404而失败”的阳性，因此不能用它推断SDK等待15秒即可修复。

## 如何复验

在AE根目录使用Node22.22.2，先核对本次WebKit Networking进程，替换下面PID占位符。不能把本轮492用于新进程。输出父目录先创建，叶目录必须不存在；不会退出Safari。下面诊断不需要重新构建包。

```sh
mkdir -p .workbuddy/safari-expiry-next
node scripts/verify-speculative-probe-v3.mjs .workbuddy/safari-expiry-next/speculative-zero no-store <NetworkingPID> --consume-after=0
node scripts/verify-speculative-probe-v3.mjs .workbuddy/safari-expiry-next/speculative-fifteen no-store <NetworkingPID> --consume-after=15000
node scripts/verify-speculative-probe-v3.mjs .workbuddy/safari-expiry-next/speculative-forty no-store <NetworkingPID> --consume-after=40000
node scripts/run-templ-rl30-safari-v3.mjs joint-20261204 alpha.13 --antd-first --trace-static --trace-context --trace-documents --between-ui=15000
```

最小探针的总截止在延迟模式为90秒，单iframe仍8秒；多余、重复、非登记时长在打开浏览器或采样前拒绝。`--between-ui`不接受单UI或手动导航组合；两类等待起点不同，不共用一个“缓存寿命”参数。

`verify-native-url-hash-v3.mjs .workbuddy/safari-expiry-next/native-url-calibration`需要9560空闲，临时在固定路径返回诊断JSON后关闭服务。不要与真实宿主服务器并行。离线`analyzeNativeUrlAttribution(history,calibration,report)`只读日志并返回脱敏佐证，不修改浏览器或把历史候选当成精确身份。

本轮职责复核：复用原native报告器、候选校验和资源执行器；有界等待挂在阶段编排，不进入SDK。原生URL校准的HTTP服务与离线归属分析分离，正反例约束字段选择及歧义。时间与日志解析首轮工具失败保留：Python3.9偏移格式解析失败；初版正则误取主文档散列被反向控制拒绝，随后改为精确字段并加回归。均不计SDK失败。

## 台账与剩余边界

台账v1.161；RL01–RL44仍43达标/1未达标，DEV-16/17/18开发中。31项相关Node回归通过，最终两仓治理及候选审计写入机器证据finalChecks。历史上层发网对象、检查器组过期因果、精确内部寿命继续未验证；旧Safari iframe、Firefox headers-only及lazy反例不覆盖。有效token鉴权、alpha.13长期堆/入口预算、完整平台与Windows原生仍未验证，Windows最后。

## 修订记录

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.0 | 2026-12-06 | 补齐0/15/40秒五组校准、六UI间隔复验与新404留证，记录历史传输候选的URL散列正反佐证及上层未验证边界。 |
