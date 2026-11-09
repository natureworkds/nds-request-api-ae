# alpha.7：浏览器生命周期、卸载与templ同包接入

## 修订记录

| 版本 | 日期 | 内容 |
| --- | --- | --- |
| v1.0 | 2026-11-09 | 同一alpha.7归档完成Chrome生命周期、真实卸载保护及templ双UI生产接入；保留未验的协议/平台/资源和真实后端边界。 |

本轮接续AE `1ebd3f5`、templ `8d07015e`，双方均在 `feat/nds-api-rebuild`。候选仍来自AE `ed21845`，SHA256为 `bcb193e88e369fad6a0bce87ea2ba466a6c74c7270926b0c5cc521efba0a5328`，没有重打、发布或推送。此前[源码检查](./rebuild-nested-projection-20261108.md)与[同归档安装/Node协议](./rebuild-alpha7-install-20261108.md)保留原范围，不把89专项/636回归重新计作本轮浏览器测试。

[机器记录](./rebuild-alpha7-browser-templ-20261109.json)保存实际DOM、请求序列、卸载文件hash和候选关联；[脱敏日志](./rebuild-alpha7-browser-templ-20261109.txt)保存CLI动作、宿主开发/卸载输出及失败记录。templ的完整记录在其仓库 `docs/verification/request-api-alpha7-20261109.md/json/txt`，由本机明确指定的templ根目录读取，不假定另一个仓库随AE发布。

## 真实浏览器和卸载结果

macOS/arm64、Node22.22.2、pnpm10.29.2；实际浏览器UA为HeadlessChrome156.0.0.0。这里只证明该实际环境，不能据UA中的Mac/Intel文字推导宿主架构，也不称其为最低或当前稳定版矩阵。

| 样例 | 实际观察 |
| --- | --- |
| TS默认/独立调用 | 读取v2与isolated；再将配置HMR切至v1，旧实例状态destroyed，独立页面状态保留 |
| 慢准备与替换 | 浏览器实际进入slow，再采用v3；释放slow后再次请求仍为v3，实例ID不变；v1与v3的ID不同 |
| 销毁 | 默认实例销毁后生成调用报API_DEFAULT_NOT_READY且未新增请求；独立实例仍能请求isolated |
| JS自动/manual | 自动返回v1；显式切manual并重跑boot后返回manual；仅热更新manual声明后ID不变且仍可调用 |
| HMR证据 | manual浏览器确实再次加载带t参数的配置模块；不是仅改文件后立即读取旧ID。TS保留独立实例的页面状态，并在最终实际请求验证其存活 |
| 控制台 | 两独立宿主均Errors=0、Warnings=0 |
| uninvoke/remove | 两宿主真实执行：uninvoke保留包和受保护文件，构建通过；显式迁移Home/boot消费者后remove，保留配置/API/基线/报告/框架依赖，构建通过 |

实际9个GET按顺序为：`/v2/read`、`/isolated/read`、`/v1/read`、`/v3/read`两次、`/isolated/read`、JS的`/v1/read`及`/manual/read`两次。v2→v1是本轮实际顺序，不照抄alpha.6的顺序。慢准备、默认销毁和HMR之外没有凭空计入请求。

卸载后不再运行保留源码的全量类型检查：这些用户保留文件仍可能import已删除的包。构建通过以明确迁移了入口消费者为前提，不代表卸载可以自动重写业务或原源码零修改构建。当前session为finished；初次安装和Node协议数据仍保留历史记录。

## templ接入

同一归档复制至templ `vendor/nds-request-api-3.0.0-alpha.7.tgz`，依赖、锁文件、受管生成物随其Git保存，本轮实现检查点为 `899a42df`。使用安装包的generate从既有demo/ruoyi基线重新生成；基线字节不变，没有读取或采用远端变化。

- 宿主和真实生成调用类型正反例通过；Naive、Ant生产构建通过，各自原有UI套件8项通过。
- 两生产UI各实际调用数据、完整响应、声明422错误和Blob下载，共8次请求；默认业务envelope保留，完整模式的状态/头可读，错误由生成守卫识别。
- 控制台各出现一次主动错误样例的HTTP422资源记录，与成功捕获的结构化SDK错误对应；不能把它记成零控制台错误，也不把预期422当应用未处理异常。
- 包内generate仍报告Vue宿主影响检查不可用及ruoyi客户端比较partial；独立vue-tsc检查通过不改变这些报告事实。文件样例正文沿用旧的alpha.6文本，它是协议载荷，不是SDK版本证据。
- 本轮8080连接失败，真实RuoYi不重新计通过；保留2026-11-07真实补验历史，不覆盖为“从未验证”。
- templ生成器的真实overlay回归另发现导出指南复制模板验收/固定版本；已分离为按本工程参数生成的指南，6项回归通过，不修改SDK归档或继承模板验收结论。

## 复现和接续

AE根目录使用Node22，以 `pnpm test:install -- <已记录归档的绝对路径>` 新建验收宿主，再运行 `pnpm dev:install`，不要无参数重打alpha.7。真实Chrome分别验证两页面，用 `pnpm configure:install ts v1/v2/slow/v3` 和 `pnpm configure:install js manual/manual-touch` 切配置；斜杠表示从这些值中选择一个，不是传入整个字符串。准确复用命令见[同包记录](./rebuild-alpha7-install-20261108.md)。结束前先保存浏览器观察，再运行 `pnpm finish:install`。`node scripts/verify-alpha7-browser-evidence-v3.mjs`仅核验本轮已完成记录；显式传入templ JSON的绝对路径可同步核对同包SHA，工具不扫描相邻仓库、不代跑浏览器或卸载。

本轮使用Playwright技能的CLI实际打开Chrome。首次run-code按旧示例直接传语句被CLI拒绝，未执行页面动作；改为async(page)函数，并return结果保存DOM，不能依赖console.log自动进入CLI结果。记录MEM-0100；一次只读快照审批超时后按工具提示重试一次成功，未把超时解释为安全拒绝或SDK缺陷。

文档更新曾因现行正文和历史修订含相同状态短句，被唯一性检查在写入前拦截；限定现行完整状态后更新，历史行不改。MEM-0101记录该前置检查结果，不把它计为SDK或生成失败。

职责评估：旧alpha.6及真实后端采集器冻结了不同输入/断言，本轮不导入会执行的旧采集器或用新环境重写历史证据。新采集器仅负责固定归档的只读核验/归档；服务器、浏览器动作、安装与卸载仍由已有工具分别拥有，不再造SDK或浏览器测试框架。

## 尚未验收

本轮Chrome仅验证已列HTTP与生命周期；上一轮安装包SSE/WS/helpers的Node协议结果不能冒充本轮新增浏览器协议覆盖。最低/稳定浏览器、Windows、SSR客户端及两个独立bundle、多协议压力与资源profile、完整E21交叉矩阵、真实认证/ticket/持久化幂等仍待验证。DEV-14/E21和完整E/AC保持开发中，DEV-15仍已实现待验收。

下一优先级是DEV-16生产构建的静态/source入口与可选lazy对照、资源profile校准，再补本机可执行的平台/多应用/协议验收；缺环境继续列未验证。测试服务已收尾，未进入CI、发布或推送。
