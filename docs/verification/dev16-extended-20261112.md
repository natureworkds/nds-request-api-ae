# DEV-16延长暖场与持续观察复测

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.0 | 2026-11-12 | 真实两组暖场/观察、两个固定窗及六份快照；原门槛不改，未达标和未验证分开。 |

enabled：两个固定窗均达标（600秒=observed-window-plateau，720秒=observed-window-plateau）；never-enabled：两个固定窗均达标（600秒=observed-window-plateau，720秒=observed-window-plateau）。

组名含义：enabled为首启且开启Network跟踪组；never-enabled为新页面全程未启用Network跟踪组。这里的平台仅指本次JS堆与backing（底层存储）指标窗口，不代表整个进程内存稳定。

输入和门槛见[执行前预登记](dev16-extended-budget-20261112.md)。同alpha.7归档SHA256为`bcb193e88e369fad6a0bce87ea2ba466a6c74c7270926b0c5cc521efba0a5328`，复用原生产dist逐文件核对，Node22.22.2、Chrome/157.0.8103.39、macOS独立Chrome/直接CDP。没有重打包或重跑生成/templ构建。运行2026-11-12T01:09:24.166Z至2026-11-12T01:39:27.147Z，包含暖场累计103018次协议HTTP和70486次WS握手，全部周期原夹具断言通过、活动连接归零，自有浏览器和服务已关闭。

| 组 | 暖场轮数 / 毫秒 | 观察轮数 / 毫秒 | 固定判定秒 | 结果 | 斜率 字节/分钟 | 漂移 字节 | 范围 字节 | backing范围 字节 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| enabled | 293 / 180312.163 | 1100 / 720367.611 | 600 | observed-window-plateau | -592 | -2368 | 2480 | 0 |
| enabled | 293 / 180312.163 | 1100 / 720367.611 | 720 | observed-window-plateau | 28 | 112 | 112 | 0 |
| never-enabled | 280 / 180635.487 | 1038 / 720384.334 | 600 | observed-window-plateau | -613 | -2452 | 2516 | 0 |
| never-enabled | 280 / 180635.487 | 1038 / 720384.334 | 720 | observed-window-plateau | 37 | 148 | 148 | 0 |

第600秒使用[0,600]秒样本，第720秒使用(120,720]秒样本并减去120秒；分别调用原plateau函数，各取五个120秒窗的最后三窗中位数。原门槛：斜率绝对值≤4096字节/分钟、漂移绝对值≤32768、范围≤65536、backing范围≤65536，尾部各窗至少3个样本。两个窗口重叠，不是独立重复；原始判定全保存，不能挑选达标者或将两窗合并降低门槛。

[完整JSON](dev16-extended-20261112.json)和[逐轮CSV](dev16-extended-20261112.csv)保留样本和哈希，六份原始堆只在忽略目录。快照摘要：

| 快照 | 节点数 | 可见浅大小 字节 | Network记录 |
| --- | --- | --- | --- |
| enabled-start | 67036 | 8938974 | 21561 |
| enabled-middle | 101424 | 19132221 | 55877 |
| enabled-end | 148021 | 32924697 | 102483 |
| never-enabled-start | 45401 | 2554418 | 0 |
| never-enabled-middle | 45510 | 2588265 | 0 |
| never-enabled-end | 45501 | 2585097 | 0 |

JS/backing平台不等于开启Network时native记录或整个进程RSS平台。窗口判定只覆盖本次显式GC/清Log/控制台/Timing的有限观察；SDK默认值不因此修改，AE运行时不关闭用户DevTools。SSE仍使用夹具显式150ms停滞及不重连，默认30秒是前轮独立验证。两组为新target、同一个独立Chrome进程的顺序实验，不称随机试验。

**环境差异：本次实测Chrome157.0.8103.39，上轮为Chrome156.0.8078.80。** SDK归档和生产dist相同，但浏览器版本也发生变化；不能将本次达标全部归因于延长暖场。Chrome156在同样180秒暖场/720秒观察下的复测仍未验证，未安装或替换系统浏览器来伪装同版本对照。

复现：在AE仓库Node22运行`node scripts/run-long-profile-v3.mjs tests/fixtures/entry-extended-profile-v3.json`，结束后`node scripts/analyze-extended-profile-v3.mjs`；输出目录已存在时拒绝覆盖，新实验需同步调整profile和分析器日期。`node scripts/verify-long-profile-v3.mjs docs/verification/dev16-extended-20261112.json`只用入库JSON/CSV复核，不重跑压力。13项图/窗口测试通过，含第六窗移位和“前窗通过、后窗失败”反例；不以工具测试代替真实浏览器数据。

仍未验证：整夜/多日、自然GC、后台/休眠、进程RSS/精确峰值、最低/稳定浏览器及Windows/SSR客户端、真实后端协议和SDK指纹阳性校准。上一轮首启10分钟未达门槛的记录保持原样，不被本次结果改写；本轮已测未达标也不得写成缺环境未验证。DEV-16/E10/E24/E25及E/AC/F继续开发中，无CI、发布或推送。
