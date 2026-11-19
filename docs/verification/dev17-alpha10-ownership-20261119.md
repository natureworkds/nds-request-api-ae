# DEV-17：alpha.10共享刷新与同一物理流所有权

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.0 | 2026-11-19 | 同alpha.10三个新安装/生成应用、四bundle类型与生产构建、Chrome11HTTP/1WS通过；三种刷新卸载、共享SSE/WS消费者及六次无效绑定留证，完整平台/资源未验。 |

**本轮本机固定样例通过，DEV-16/17仍开发中。** single-flight指同一认证上下文内，两个并发调用需要恢复认证时，AE只执行一次宿主refresh回调；多消费者指主应用和子应用各自消费同一条连接，卸载方只释放自己的请求和消费者。

接续[alpha.10 SSR与独立应用](dev17-alpha10-platform-20261118.md)，起点7167057。复用18日的SSR准备信息及依赖锁，在新`ownership-20261119`目录为shell、child-a、child-b重新安装并生成API；本轮没有重新执行SSR或templ联调。SDK、同包归档与既有证据不改，无CI、推送或发布。

[机器记录](dev17-alpha10-ownership-20261119.json)、[命令/安装/类型/协议日志](dev17-alpha10-ownership-20261119.txt)分别保存本轮结果，不能用旧alpha.9通过替代新候选。

## 安装、真实生成API和宿主调用

- 固定`3.0.0-alpha.10`，SHA256 `0f7f1fff3412c83fe524033fd27f680434151b99ff473977f4d6c40c07fe2c40`，源码修复e87b1f9。Node22.22.2、pnpm10.29.2、macOS arm64、实际Chrome157.0.8103.79。
- 三个应用各自用同包执行`install --frozen-lockfile`、`nds-api pull`及`apply`，各有自己的node_modules；每处安装逐一核对归档全部69客户端JS。没有链接到AE源码或复用SSR的node_modules。
- 三套实际生成输入/核心API与SSR组同源、逐字比较；子应用类型正反例含生成完整响应体和非法参数，不手写DTO或给响应补泛型掩盖缺口。三套SDK都打入各自生产bundle，未external共享SDK。
- 第四bundle仅用保存的真实2.0.0归档作负例，模块与原归档逐字一致；借用同版本Ky2.0.0闭包，不冒充新安装2.0.0宿主，也不增加兼容旧SDK的目标。
- 四个严格类型检查、四个生产构建通过。实际浏览器业务协议计数11HTTP/1WS握手、四个实例ID，不含页面/模块下载、控制轮询和OPTIONS；Runtime异常0，主动401是测试输入，不能说浏览器所有错误日志都为0。构建保留已有inlineDynamicImports弃用提示。

## 共享认证恢复：取消谁，谁就停止等待

每个场景在一个独立共享实例上，让A/B各发一次真实生成的`api.denied()`；服务分别看到2条old凭据请求并返回401。宿主refresh回调停在受控Promise门闩，执行卸载/销毁后再放行。**这里的single-flight证据是refresh回调计数，不是某个真实后端刷新HTTP端点的调用次数。** 回调按`signal`和`isCurrent()`协作，成功时发布合成凭据版本1。

| 所有权操作 | 实测结果 | 凭据与重放 |
| --- | --- | --- |
| A卸载，B仍等待 | A为API_ABORTED，B仍等待，refresh仅1次且未中止 | current=true，版本1；B重放1次成功，fresh请求1条 |
| A/B都卸载，主应用仍拥有实例 | 两原请求均API_ABORTED，原等待者不重放；refresh仍仅1次且有效 | current=true，版本1；所有者随后新发的生成调用成功，fresh1条是新调用，不是取消请求复活 |
| 主应用销毁共享实例 | 两请求均API_ABORTED；迟到回调完成时signal.aborted=true、current=false | 版本仍0，fresh发网0，未发布/重放旧上下文 |

每个场景最后销毁所属实例，provider订阅集合归零；三个bundle默认状态前后均为uninitialized。借用者取消其AbortSignal，不销毁所有者；主所有者销毁才能撤销共享上下文。受控合作回调的验证不承诺阻止任意第三方代码写它自己的外部store，也未验并发私有实例之间的刷新及共享旋转refresh token协调。

## 同一条SSE、同一条WS上的多个消费者

主应用创建一条生成API的SSE流`api.events.stream()`及一条取ticket后建立的WS，自己保留迭代器，再将同一流/连接对象交给A/B。每方有独立消费者，A/B另各有一个WS监听回调。

1. 第一次真实交付：主应用/A/B的SSE与WS迭代器都收到对应数据；A/B回调各1次。
2. A卸载：取消自身请求、释放自身SSE/WS迭代器及监听器；后续`next()`保持done。第二次交付主应用/B继续，A回调停在1，B变2；activeSse1、activeWs1。
3. B也卸载：第三次只有主应用继续消费，B回调停在2；activeSse1、activeWs1。最后一个借用者离开仍不关闭所有者拥有的连接。
4. 最后由主所有者关闭连接、返回自己的消费者并销毁实例。全过程一条SSE请求、一次ticket请求及一次WS握手；最终活动HTTP/SSE/WS均0，Chrome与服务停止。

这是同一物理连接上的消费者隔离，不是每个子应用各自建连接。SSE本例按接口声明匿名，WS票据及后续HTTP使用合成认证，不据此声称真实后端鉴权通过。保留所有者消费者是本组前提；没有覆盖“所有消费者连所有者都释放”、共享流重连/溢出/长期堆保留。

## 无效绑定隔离

shell、A、B三套新工厂各拒绝一个真实2.0.0实例和一个JSON序列化的新实例，共6次API_INSTANCE_INVALID。拒绝期间协议新增请求0，旧实例活动0；之后正常所有者仍能调用生成API。各bundle默认状态始终uninitialized，无默认实例回退。其他旧版本、任意realm、iframe及特定微前端框架未由这6个样例证明。

## 工具失败保留、复核步骤与后续

首次受限环境端口预检为listen EPERM，尚未创建本组目录、未执行安装/协议；取得任务范围内回环执行权限后，本轮真实样例通过。该事件按MEM-0115第三次补详细措施，不计SDK失败。收尾治理首次发现记忆引用了尚未写入的本报告，按MEM-0161记录；原失败日志单独保留，不放宽断链检查。

在AE根目录、Node22.22.2下，先有上述同包和18日SSR准备信息；每次新运行要在场景profile设置一个**新的output**，避免覆盖已有组：

```sh
pnpm test:platform-bundles tests/fixtures/platform-owner-alpha10-profile-v3.json --platform-profile tests/fixtures/platform-alpha10-profile-v3.json
pnpm exec node scripts/record-current-ownership-v3.mjs --platform-profile tests/fixtures/platform-alpha10-profile-v3.json --ownership-profile tests/fixtures/platform-owner-alpha10-profile-v3.json
```

只读收集器检查真实安装、生成/构建、原协议计数与回调诊断，不重新发请求或改基线。新场景日期19日优先于复用的准备日期18日；旧alpha.8/9夹具、结果和固定日期收集器保留原样。

收尾96个证据文件摘要逐一重算相等，同归档与templ vendor摘要一致；前一轮平台记录引用的112个原始.workbuddy文件摘要也全部保持。与7167057相比，原已跟踪验证证据、SDK源码均无修改，templ工作树干净。26个E和154个AC的ID/完整状态与原表相同，只附加局部证据。新收集器252非空行，脚本语法/格式及Node22治理检查通过，保留3项既有拆分提示；SDK未改，不重复整套源码回归冒充新包验收。9560/9561/9570端口在自有服务停止后均已短暂重绑再释放。

下一优先级为同alpha.10剩余资源与长时堆/入口预算复核。本轮未验真实后端刷新/token/ticket、共享物理连接的故障恢复/压力、并发私有实例刷新、Windows及最低/稳定浏览器矩阵、自然GC/整夜/后台/RSS；本轮不连接RuoYi。服务端SSR业务请求仍在首期范围外。180项完整E/AC状态保持，仅补本轮局部证据，不提前宣布DEV-16/17全部交付。
