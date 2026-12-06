# alpha.13：Safari 推测加载校准与历史404归属边界

本轮确认了**本机 Safari 存在可复现的推测加载失败链**，尚未确认历史检查器组那条404的首次发网对象。无SDK最小页面三次复现：B文档只声明B模块，Safari却先请求此前A模块；稍后A文档使用了该404的唯一响应ID，A模块未执行。原生采样与慢缓存日志为该机制补齐了运行证据。

真实SDK本轮17UI全部通过，612HTTP/425WS、静态404为0。这是“本轮未复现”，不能写成“已修复”。RL30继续未达标，DEV-16/17/18开发中。[机器证据](dev16-alpha13-safari-initiator-20261206.json)保存脱敏结果、断言和私有原日志摘要；[前轮精确文档关联](dev16-alpha13-safari-document-20261206.md)及原始失败不改写。

## 版本与推送

先推送AE `5fd10b5` 和templ `4bc997a9`，两仓exit0、origin引用一致，然后做诊断。候选仍为`3.0.0-alpha.13`，SHA256 `5f6f94854fcb96e8b900cba8f90a78fdca3f5b420dc5e28b1b90155ee1e94cea`。Node22.22.2、Safari27.2/WebKit21625.2.8.18.4，普通Safari进程486和Networking进程492。本轮未退出Safari、未创建WebDriver会话、未改全局配置。

复用69个客户端文件、既有真实生成API及templ@8aba5b04双生产树。未重打候选、未改SDK或宿主业务代码；本轮只修改诊断工具和记录。

## 三次无SDK阳性校准

“推测加载”指浏览器利用此前页面资源历史，提前获取它预测后续会用到的资源。不能仅凭Referer、服务端托管阶段或缺少Purpose头判定首次请求来自哪个文档。本轮使用新回环origin、独立最小模块和唯一响应ID，不加载AE、Orval、Quasar或templ。

1. 在同一`/frame.html`连续加载四次A，每次等6秒后释放iframe，明确建立资源历史。
2. 服务端切到B，HTML只引用`/assets/b.js`。真实收到一次不属于该HTML的`/assets/a.js`请求，返回404。
3. 在该请求仍在途时切回A。A iframe的资源记录携带前述404的同一Server-Timing ID，没有新的A模块200，`window.loaded`为空。
4. 服务端关闭，校准用的缓慢404响应归零。正文固定4MiB、约2.7秒，仅用于让原生采样看见在途加载，不是SDK负载或容量验收。

| 独立组 | HTML/正常JS缓存头 | B阶段A模块404 | 后续A消费同ID | A模块执行 | 清理 |
| --- | --- | --- | --- | --- | --- |
| 第1组 | no-store | 1 | 是 | 否 | 响应0、服务关闭 |
| 第2组 | max-age=0, must-revalidate | 1 | 是 | 否 | 响应0、服务关闭 |
| 最终断言组 | no-store | 1 | 是 | 否 | 响应0、服务关闭 |

前两组原始结果保留；最终执行器新增后续不执行和响应ID精确匹配断言，并用第三个新目录实跑，不把新断言追补为早期脚本行为。

```mermaid
sequenceDiagram
  participant H as 资源历史A
  participant S as 切换树服务器
  participant W as WebKit推测加载
  participant B as 当前B iframe
  participant A as 后续A iframe
  H->>S: 四次A HTML及模块
  B->>S: B HTML仅声明b.js
  W->>S: 请求历史a.js
  S-->>W: 404，响应ID R
  A->>W: 获取a.js
  W-->>A: 返回R对应结果
  A-->>A: 模块不执行
```

图中的推测加载由下述本机运行证据支撑；不把这张最小复现图当成历史每个404的已证调用图。

## 本机原生证据与证据上限

在切B前由同一执行器启动4秒`sample`，150ms后释放切B控制请求。三组均采到`SpeculativeLoad::didFinishLoading`、`didComplete`、`SpeculativeLoadManager::revalidateSubresource`和`satisfyPendingRequests`。前两组各有一条`NetworkResourceLoader::logSlowCacheRetrieveIfNeeded: Was speculative load`，与后续A等待慢响应的窗口一致。最终组只声明完成了采样，未另做原生日志计数。

这确认最小校准中本机推测加载及其结果复用路径，不只是照抄公开源码。在同一进程的真实SDK成功组，也采到了`SpeculativeLoadManager::retrieve`，但它没有URL或响应ID，不能据此把旧404绑定到该对象。

统一日志有page/frame/resource数字标记，但缺少目标URL和响应ID桥梁。按历史失败/检查器窗口分别查询得到1242/1250条网络记录，普通loader的404状态日志均为0；后台已记录404，故“没找到loader404”不能解释成“没发出404”。最小阳性同时证明了这种日志盲区可能存在。原始系统日志和采样含内部指针及环境字段，全部留在被Git忽略的.workbuddy；只提交摘要、符号名和SHA256。

[WebKit的推测管理器](https://raw.githubusercontent.com/WebKit/WebKit/main/Source/WebKit/NetworkProcess/cache/NetworkCacheSpeculativeLoadManager.cpp)包含历史子资源重验证和等待结果复用；[独立加载对象](https://raw.githubusercontent.com/WebKit/WebKit/main/Source/WebKit/NetworkProcess/cache/NetworkCacheSpeculativeLoad.cpp)使用自己的网络加载路径；[普通资源加载器](https://raw.githubusercontent.com/WebKit/WebKit/main/Source/WebKit/NetworkProcess/NetworkResourceLoader.cpp)有慢缓存推测标记。引用的是2026-12-06读取的公开main快照，未映射到本机21625构建；本机符号采样与源码解释分开。xctrace未安装，未安装完整Xcode。首次分工具启动的4秒采样未证明与SDK窗口对齐，不用作阴性证据；之后单时钟编排的采样才作为对齐证据。

## 检查器组为什么仍未归属

旧检查器组404 ID `42f6c10f-9f45-4845-8fd2-39feff5fe4a6-3`没有在文档观察中匹配，Naive成功用的是当前200。这条记录仍是未验证，不因最小复现成功而追补。

还有一个混杂变量：用原profile文件时间加进程内请求耗时粗估，三次失败的404至Naive根请求相隔约2.763/2.733/3.578秒，检查器组约40.397秒。这不是精确跨进程时钟。公开main源码中预加载条目寿命为10秒，但本机实现常量未映射，故“检查器组可能已经过期”只能是待验证假设。检查器状态、导航方式和时间间隔同时变化，不能归因Network agent。

本轮SDK基线没有复现404，因此没有执行缺乏阳性基线的0/15秒延迟比较，也没有保留草拟延迟选项。下一步只有在相同条件再次出现阳性后，才做同origin、同导航的配对延迟实验；首次请求对象的精确桥梁仍需独立证据，不能猜旧标签或把最小复现对象直接套入历史记录。

## 宿主DOMParser假设与真实SDK结果

宿主`src/plugins/app.ts:13`的版本检查会获取index.html并用DOMParser读buildTime。四项最小校准分别含模块及预加载、仅模块、仅预加载、仅meta；每份惰性文档保留300ms。Safari均无请求、无脚本执行，defaultView为空。该测试不支持“宿主版本检查导致本轮404”的归因；不据此修改宿主。标准入口见[WHATWG DOMParser](https://html.spec.whatwg.org/multipage/dynamic-markup-insertion.html#dom-domparser-parsefromstring)，兼容结论来自本机测试而非标准代替。

| 当前SDK组 | UI次数 | 通过 | HTTP/WS |
| --- | --- | --- | --- |
| 文档观察，Ant→Naive两轮 | 4 | 4 | 144/100 |
| 原树未注入，Naive→Ant三轮 | 6 | 6 | 216/150 |
| Naive连续训练三轮 | 3 | 3 | 108/75 |
| 训练后立即Ant→Naive | 2 | 2 | 72/50 |
| 单编排对齐原生采样Ant→Naive | 2 | 2 | 72/50 |

共17UI、612HTTP/425WS。每个UI验证32MiB接收上限、16连接/64消费者、共享64B记账、卸载前16B及卸载后实例资源归零；夹具结束活动HTTP/SSE/WS均0。静态404为0。Naive-only是受控历史训练，不替代双UI正式验证；最小页面和DOMParser请求不计入SDK请求数。

## 复现入口与治理边界

在AE仓库切到Node22.22.2，确认目标Networking进程后执行以下命令。PID492只适用于本次进程，不可照抄到新会话；`ps -p <PID> -o comm=`必须确认是WebKit Networking。执行器拒绝其他进程，输出目录必须不存在。会在普通Safari打开诊断页，不退出现有窗口。

```sh
node scripts/verify-domparser-network-v3.mjs .workbuddy/safari-next/parser-calibration
node scripts/verify-speculative-probe-v3.mjs .workbuddy/safari-next/speculative-no-store no-store <已核对的Networking进程PID>
node scripts/verify-speculative-probe-v3.mjs .workbuddy/safari-next/speculative-revalidate revalidate <已核对的Networking进程PID>
node scripts/run-templ-rl30-safari-v3.mjs joint-20261204 alpha.13 --naive-only --repeat=3 --trace-static --trace-context
```

先创建`.workbuddy/safari-next`父目录。前三项是Safari机制校准，不安装或请求AE。最后一项依赖保留的冻结宿主，只用于单UI历史训练；正式双UI复用既有入口。请求头只记录白名单Purpose/Priority等值，其他值脱敏；缺少Purpose不能排除推测加载。

本次职责评估：原静态上下文入口只扩展脱敏提示头，CLI增加单UI训练选择；复用既有候选选择和native运行器。最小探针的服务端/浏览器逻辑分开，复用native报告器；它刻意不引入宿主/SDK运行时，与实际RL30验证不可合并成第二套请求实现。

26项相关Node回归通过。最终治理/候选审计结果记录在JSON finalChecks中。台账v1.160，RL01–RL44仍43达标/1未达标，DEV-16/17/18开发中。旧Safari iframe、Firefox headers-only、lazy反例及本轮调查工具失败不删除；有效token鉴权、完整平台、alpha.13长期堆/入口预算与Windows原生继续未验证，Windows最后。

## 修订记录

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.0 | 2026-12-06 | 记录17UI未复现、三次无SDK推测加载阳性、原生采样及检查器时间混杂；保留历史首次发网对象未验证边界。 |
