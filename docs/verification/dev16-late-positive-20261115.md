# DEV-16：会话失效后的迟到响应与解码隔离修复

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.0 | 2026-11-15 | 同alpha.7生成API/Chrome十阶段迟到响应对照，保留旧包策略观察到旧体的反例；源码补解码后校验与有读阶段证明的回归，区分源码和候选验收。 |

本轮验证已发出的请求在会话失效后返回成功响应时，SDK会不会把旧数据交给宿主，以及内部请求对象何时释放。覆盖两个时点：服务端还没返回响应头，以及响应头已返回但JSON响应体尚未读完。结果发现：alpha.7最终都拒绝数据交付，但第二种情况下仍先把旧响应体传给宿主响应策略。这是本轮确认并修复的源码缺口，不能把旧包写成已修复。

实际环境：2026-11-15、macOS、Node22.22.2、Chrome157.0.8103.52。浏览器使用templ已安装的同一alpha.7，归档SHA256为`bcb193e88e369fad6a0bce87ea2ba466a6c74c7270926b0c5cc521efba0a5328`。归档没有修改或重打包。源码修复尚未进入新候选，修复后同tarball/Chrome/templ验收仍未验证；工作区包版本标签不代表旧归档内容改变。完整路径、计数、日志摘要/哈希及源码摘要见[JSON证据](dev16-late-positive-20261115.json)。

## 已安装alpha.7：真实生成调用与十阶段堆

[宿主页](../../tests/fixtures/entry-late-positive-browser-v3.ts.txt)通过实际生成的`createGeneratedApi(instance).sample.checks.hold`调用本地协议服务：第一组默认数据返回，第二组`withResponse:true`，后者在同实例内显式覆盖新的provider/context。共享准备器运行已安装包CLI pull/apply、独立严格TypeScript与Vite生产构建，三个命令均退出0。CLI内置宿主影响检查缺tsconfig的提示保留，独立编译通过不能反过来把该提示称为通过。

第一组请求到达后，会话设为null，再放行HTTP200。第二组服务端先写JSON前缀并flush响应头，保留未完成响应体；浏览器确认已见响应头、生成调用仍未结算后，使本请求的上下文失效，再发送JSON剩余部分。请求并未因会话设null自动取消物理传输，仍保留到响应实际结束；这是本组观察到的生命周期，不承诺立即中断网络。

为确认响应头到达，页面透明包装原生Fetch：传入相同Request，返回相同Response，只计/recovery/hold的响应头，不读取/clone/替换响应体，不模拟结果。控制请求使用保存的原生Fetch。Network agent从未启用，最后清理观察器并关闭自有Chrome/服务。这个观察器本身是实验条件，不能把结果扩大到所有宿主插件或全进程内存。

| 阶段 | 状态/队列 | QueueCall | 服务端挂起HTTP | 已观察响应头 | 已结算调用 | 策略看见旧体 | 最终成功交付 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| baseline | 0/0 | 0 | 0 | 0 | 0 | 0 | 0 |
| headers-live | 1/1 | 1 | 1 | 0 | 0 | 0 | 0 |
| headers-revoked | 1/1 | 1 | 1 | 0 | 0 | 0 | 0 |
| headers-settled | 1/1 | 0 | 0 | 1 | 1 | 0 | 0 |
| body-live | 1/1 | 1 | 1 | 2 | 1 | 0 | 0 |
| body-revoked | 1/1 | 1 | 1 | 2 | 1 | 0 | 0 |
| body-settled | 1/1 | 0 | 0 | 2 | 2 | 1 | 0 |
| instance-alive | 1/1 | 0 | 0 | 2 | 2 | 1 | 0 |
| destroyed-held | 1/1 | 0 | 0 | 2 | 2 | 1 | 0 |
| released | 0/0 | 0 | 0 | 2 | 2 | 1 | 0 |

状态/队列原ID为`66509/66815`，持续到宿主最后释放才消失。两组QueueCall原ID为`67759/109267`，分别跨失效阶段保持相同，响应结算后从后续快照节点集合消失。其非weak路径经过Promise反应链、Generator的活动寄存器；最短路径不一定经过heapProbe，不能将全部保留归给宿主或称为唯一支配关系。本组没有AllocationSite指纹候选；原始候选和筛选结果仍全部保存，不能推断别的产物没有模板或漏识别对象。

两个生成调用均得到`AUTH_RECOVERY_FAILED`，recovery为stale/not-attempted，错误没有response/body，sourceId=sample、operation=hold仍保留。没有自动刷新或重放。实例保持ready，随后无认证的生成anonymous调用成功。服务端只有2次带新凭据的hold和1次匿名GET，最终挂起HTTP/SSE/WS和WS升级计数为0。这里的HTTP计数只覆盖夹具挂起工作，不冒充全部网络栈活动。

认证失效错误不等于请求没有发出；本例服务端已收到请求并返回200。SDK拒绝交付旧结果，不意味着能够撤销服务端已执行的业务或写请求副作用。

## 为什么需要源码修复

旧[请求执行链](../../ae/src/client/core/request.ts)在收到响应头后校验会话，也在consumeResponse返回后再次校验。但是consumeResponse内部先等待响应体、再调用宿主策略；会话在这个await期间失效时，后面的校验来得太晚，不能阻止策略读取旧体。即使策略按契约只分类、不操作UI或发起刷新，也不能把最终Promise拒绝当作“所有宿主入口都没有收到旧数据”。

修复仅改变内部节点：consumeResponse在读取/解码结束后，创建响应/错误副本及进入宿主策略之前调用执行链提供的校验，复查取消、总期限和认证快照。原来的响应头/最终交付检查保留；公共参数、生成API、默认原体/withResponse和八类错误不变，宿主无需新增配置。修复范围是解码等待边界，不宣称任意有副作用的宿主策略受到沙箱隔离，也不强制终止不合作网络/回调。

[新增回归](../../tests/recovery-v3-response.test.mjs)使用真实回环HTTP先发送JSON前缀，再等待控制Promise，透明观察原生Response。撤销前明确等到公开的`Response.body.locked=true`，确认SDK已进入读取阶段，覆盖默认/完整响应两种模式的会话撤销/切换，以及读取期间取消的abort优先级。

校准过程保留：首次在沙箱内因listen EPERM失败，没有执行协议，不能计作产品反例；授权回环端口后，首版测试只等到响应头就撤销，被旧有响应头检查拦住，3项假绿。改为等待body.locked后，旧源码为1通过/2失败，两个失败均是策略调用数1而非预期0。修复后`pnpm test:recovery`包含3个新用例，共45项通过，构建和CLI类型检查同时通过；`pnpm check:source`通过。原始日志留在.workbuddy，JSON记录其摘要/哈希，不用预期失败或沙箱错误冒充通过。

## 复现与收尾

在AE根目录、Node22.22.2下执行：

```sh
node scripts/prepare-entry-runtime-v3.mjs ../nds-web-templ tests/fixtures/entry-late-positive-profile-v3.json
node scripts/run-positive-profile-v3.mjs tests/fixtures/entry-late-positive-profile-v3.json
node scripts/analyze-late-positive-profile-v3.mjs
pnpm test:recovery
pnpm check:source
pnpm test:rebuild
```

前三项使用已安装alpha.7，必然保留本轮发现的旧包行为；后三项验证当前工作区源码，不能合并为同一候选验收。分析器还需本机.workbuddy中的原始堆与各轮日志。准备器metadata date仍固定11月9日，本轮实际采集日期以profile/capture为准。新采集须另建输出目录并调整分析器输入输出，禁止覆盖本轮十份冻结快照；原始堆可能含环境数据，不入Git。

收尾结果：完整`pnpm test:rebuild`639项通过（包含本次恢复专项），原有类型/CLI/装配检查通过；13项堆分析单测及四组旧快照只读回归通过。14个采集/源码输入、10份原始堆、5份日志、执行夹具/生成模块与冻结归档SHA逐项匹配。11个源码/JSON格式检查和4个脚本语法检查通过；治理硬门禁通过，115条错误记忆有效，3项既有拆分提示保留。180项E/AC状态与上一提交一致，原报告未改写，不将源码通过变成修复后候选已验收。

AR-03复盘：继续复用生成准备器、协议服务、CDP运行器和图扫描。只为新profile增加可控的响应体前后两段，不复制HTTP服务器；Node回归共享既有session/deferred/until，单独控制原生读阶段，避免把浏览器/宿主请求模拟成假Response。源码会话检查由原执行链回传，解码器不另建认证或刷新引擎；新增测试纳入既有recovery/rebuild/openapi入口。

仍未验证：修复后新候选安装、生成调用的同包Chrome/templ复验、幂等/去重上下文阳性、默认profile完整校准、整夜/自然GC/后台/休眠、整个进程RSS、Chrome156及其余目标浏览器、Windows/SSR客户端、真实后端有效token。DEV-16及相关E/AC继续开发中；本轮未改资源默认值，不进入CI、不推送或发布。
