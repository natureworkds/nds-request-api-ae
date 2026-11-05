# 新 Orval 门面阶段验证

本批 HTTP/source/生成组合回归共 18 项通过；原始输出见 [TAP](./rebuild-b-20261105.tap)，版本、检查退出码及源码摘要见 [JSON](./rebuild-b-20261105.json)。

用途：记录 DEV-05 的内部生成与请求闭环，供后续 CLI 事务接管。宿主业务直接调用 api.source.group.operation，参数、返回及 HTTP 错误模型来自真实规范；当前临时宿主不是新 tarball 安装验收。

## 文档修订记录

| 版本 | 日期       | 修订内容                                                                                                     |
| ---- | ---------- | ------------------------------------------------------------------------------------------------------------ |
| v1.0 | 2026-11-05 | 记录真实 Orval 产物、调用类型正反例、静态/source/工厂请求和外部递归模型修复；保留完整媒体/CLI/安装验收边界。 |

在 AE 仓库根目录使用 Node22.22.2，先执行 build-client 再运行：

```sh
node scripts/build-client.mjs
node --import ./node_modules/tsx/dist/loader.mjs --test tests/generator-v3.test.mjs
```

两条命令已退出 0。生成使用 Orval/core8.46.0 的公开 custom client、generateVerbImports、reporter 和 externalRefs.allow=[]；不改写 Orval 输出。AE 生成自己的绑定模板和入口；canonical 不变，生成器只读本地隔离视图。prepareGeneratedTree 目前只是内部暂存函数，不是可直接写正式目录的 CLI 命令。

测试在含空格的临时路径内实际生成自定义订单、原生 P0 和外部递归树三个 source。实际 tsc 对生成调用执行 strict/noEmit/skipLibCheck=false：枚举、optional/nullable、分页 total、Blob、默认/true/false/动态 withResponse、201/204 状态关联、404 错误模型、递归子节点和只读元数据的正例通过，错误参数/字段/状态等反例必须报错。未手写业务 DTO 或在宿主补泛型。

实际网络测试覆盖默认未初始化错误、初始化后默认调用、显式实例及 source 工厂、多个实例不同 baseURL、路径参数编码、分页 query、POST JSON、文件 Blob、下载失败 JSON、默认保留业务 code=500、完整响应 body/data 和销毁后不回退默认实例。工厂允许实例不配置未调用 source 的 origin；只有调用该 source 才明确报缺 origin。root/path/operation servers 被限制在生成隔离视图中，不能改变运行期路由；模型中名为 servers 的字段仍有准确类型提示。

测试发现直接把外部 schema 放在冻结资源扩展下会令 Orval 的递归子节点退化为 {}，生成调用的类型反例/正例因此失败。现仅在 Orval 消费视图将 schema 目标提升为命名 components.schemas，保留非 schema 引用角色、递归关系和 canonical 原文事实，修复后同一实际生成调用通过。此边界保留回归，不能用“生成了文件”代替类型验收。

测试通过内部 package symlink 连接当前源码编译产物，并使用 Node Fetch/browser-location shim。这是计划 B 阶段的内核验证；**不计新 tarball、真实浏览器、SSR、最低版本、Windows、templ 或 E11/E12 全部通过**。SDK 仍有未完成入口，当前不构成 3.0.0-alpha.1 可安装候选。

剩余：全部命名锁/接受参数/筛选边界、完整媒体协商与参数编码、未知 schema、投影、认证恢复/流/helper、格式/manifest/类型归因及正式事务集成；生成诊断和所有权也须在 C 阶段完成。已有显式技术诊断不得被算成已支持能力；旧 CLI/旧 playground 尚未切换，不作为新产品回退。
