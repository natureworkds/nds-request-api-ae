# alpha.7：同一归档的独立宿主准备与协议补验

## 修订记录

| 版本 | 日期 | 内容 |
| --- | --- | --- |
| v1.0 | 2026-11-08 | 记录首次alpha.7归档、独立JS/TS的prepare/invoke/CLI/类型/构建与安装包协议调用；浏览器、HMR/卸载复验和templ留待下一阶段。 |

本轮在[嵌套投影源码检查点](./rebuild-nested-projection-20261108.md)通过后继续；归档来自AE `feat/nds-api-rebuild@ed21845`，版本 **3.0.0-alpha.7**。归档只生成一次，没有发布、推送或把源码link当成安装包。

- SHA256：`bcb193e88e369fad6a0bce87ea2ba466a6c74c7270926b0c5cc521efba0a5328`。
- 本地文件、逐宿主安装位置、命令日志、归档与源码关键文件摘要见[机器记录](./rebuild-alpha7-install-20261108.json)，脱敏执行日志及探针见[日志](./rebuild-alpha7-install-20261108.txt)。`.workbuddy`是本机忽略目录，跨机器交接仍需后续vendor归档或交接包，不声称Git已携带此tarball。
- Node22.22.2、pnpm10.29.2、macOS/arm64；Orval8.46.0、Ky2.0.0、TypeScript6.0.3。两个宿主路径均含空格，依赖解析指向宿主自己的node_modules。

## 已验证

| 项目 | JS与TS实际结果 |
| --- | --- |
| 首次prepare | 真实file tarball安装、首次Quasar prepare成功；未配置运行期模块时，生产构建按预期给出缺配置诊断 |
| invoke与保护 | 重复invoke创建模板；用户修改运行期配置后再invoke，文件字节保持不变 |
| 包内CLI | 初始sample及新增capabilities均由安装包的nds-api实际pull/apply/Orval生成；重试时对相同已采用配置执行只读基线generate，不重新打包 |
| 准确类型 | 初始生成调用正反例、嵌套map相关性正反例及实际协议探针通过宿主strict检查；新增探针先typecheck再执行 |
| 生产构建 | 两宿主初始工程及新增capabilities后均通过Quasar生产构建；尚未在浏览器打开这些构建 |
| HTTP与投影 | 原始完整模式、联合/缺失/null关联、无元数据http原体；包内batch及操作上下文真实注入幂等header并完成一次写操作 |
| SSE与WS | 生成.stream读到原始事件文本；包内/ws通过独立ticket POST、一次性消费及原生Node22 WebSocket完成echo |

每宿主协议探针断言9次HTTP/SSE请求、1次被接受的WS握手；合计18次请求、2次握手、2个独立ticket。服务器沿用仓库协议夹具，客户端在独立子进程从宿主node_modules导入SDK和生成API。window.location shim明确存在，不能把本轮解释为浏览器、服务端SSR或真实RuoYi认证验收。幂等服务只验证header接入，不宣称持久化或崩溃恢复。

本轮协议补验没有引入SDK代码修改；归档源码仍按ed21845冻结。之后新增的是仓库验证脚本、夹具和文档，不能因为测试修补就覆盖重打alpha.7。

## 本机复现和接续

在AE仓库根目录使用Node22：

```sh
# 仅对尚未存在归档的新版本首次执行；此版本已打包，不能再次无参数重打。
pnpm test:install

# 新建另一轮宿主时，显式复用机器记录中的同一个tarball绝对路径。
pnpm test:install -- /absolute/path/to/recorded-alpha7.tgz

# 当前session必须已prepared；实际读取同包、包内CLI和真实宿主，不触发打包。
pnpm test:installed-capabilities
```

第二个命令的路径是占位说明；本机准确文件见机器记录。每次新建宿主产生新的run目录；只保留一个当前session指针，上一轮alpha.6指针已先备份，旧归档和历史证据未删除。本轮当前session保持prepared并增加capabilities结果，不冒充已通过浏览器和卸载阶段。

脚本职责：`verify-install-v3.mjs`负责归档及初次工程装配；`verify-installed-capabilities-v3.mjs`复用已准备宿主和协议夹具，执行包内CLI/真实编译/子进程调用；`installed-capabilities-probe.ts.txt`使用公开API。服务器与客户端来源明确分开，不复制运行时，不修改SDK权限或回退到源码link。

## 失败与修正

1. 首次直接node运行补验脚本被既有进程工具拒绝：它要求pnpm run提供npm_execpath。新增 `test:installed-capabilities` 正式入口；此失败发生在宿主写入和网络前，MEM-0097留证。
2. 协议override未声明JSON Content-Type，生成调用仍有规范元数据，但free http按实际头得到文本。补服务器JSON头，不让SDK猜响应，MEM-0098留证。
3. 初版探针的.ts扩展导入、argv未收窄及把WS AsyncIterable当迭代器，被真实宿主编译发现。改用正确入口、显式参数校验和Symbol.asyncIterator、可选return；探针写入提前到编译前，MEM-0099留证。未降严格选项，未改公共类型。
4. 暂存后检查发现归档日志末尾多一空行；采集器现同时去除行尾空白及全文末尾空白，再只写一个换行，MEM-0081第二次事件留证。未跳过暂存检查。

预期“缺配置构建失败”和上述夹具/入口失败保留在日志，最终两宿主通过记录单列，不以失败次数代替验收覆盖。

## 待完成

alpha.7真实浏览器调用、自动/manual、HMR/迟到准备/销毁与卸载复验；同包templ双UI及生产浏览器联调；完整E/AC、UI01–UI08与交叉矩阵；Windows、最低/稳定浏览器、SSR客户端和同页多应用生产宿主；资源预算校准及真实后端认证/持久化幂等。

这些事项不再标为“alpha.7未打包”，而应标为“已有同一归档，后续验收待执行”。DEV-14/E21、DEV-17及整轮保持未完成；无CI、发布、推送或自动采用。
