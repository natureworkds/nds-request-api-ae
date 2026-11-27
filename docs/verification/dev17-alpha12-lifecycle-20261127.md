# DEV-17 · alpha.12 安装与生命周期核对

同一冻结alpha.12在本机全新JS/TS宿主完成首次安装、prepare/invoke、生成与构建，以及Chrome自动boot、HMR、manual、销毁和真实卸载复验。[机器证据](dev17-alpha12-lifecycle-20261127.json)保留实际安装目录、全部日志摘要和逐项观察。这里属于本机专项，DEV-11/DEV-17仍不按完整平台验收关闭。

包SHA256为 `f612f3387fc3ec71e0f019d378a65e4eb35a06ca20f58908b4354fd931826590`，直接使用templ保存的alpha.12归档，没有重新打包。Node22.22.2、pnpm10.29.2、macOS arm64、Chrome158.0.8127.88；JS和TS宿主均在全新含空格路径中，分别真实安装本包，没有源码link。

## 本轮核对表

| 项目 | 本机结果 | 证据边界 |
| --- | --- | --- |
| 首次prepare | 两宿主通过，运行期配置尚未创建时安装可结束 | 不依赖已有生成API |
| 缺少运行期配置 | 构建按预期失败，两份失败日志保留 | 预期负例，不计SDK异常 |
| 重复invoke | 首次创建后重复invoke；写入宿主配置后再次invoke摘要不变 | 当前JS/TS路径通过；双后缀冲突未在本轮复验 |
| 实际生成 | pull/apply、strict类型正反例和生产构建通过 | 来自真实安装包生成器；未手写DTO |
| 自动boot | 两宿主ready，默认生成请求及专属工厂调用共4GET | 浏览器未捕获异常0 |
| 自动HMR | v1/v2/v3实例ID不同，旧实例销毁，页面状态保留 | 慢配置被新配置替换，迟到结果未覆盖v3 |
| 销毁与隔离 | 已销毁默认实例不再发网，专属实例继续调用 | 固定HTTP样例，不替代流/多realm完整矩阵 |
| manual HMR | 配置文件热更新后实例ID和宿主哨兵不变 | 实例所有权由宿主掌握 |
| uninvoke | 配置/API/基线等文件摘要不变，SDK保留且构建通过 | 实际Quasar命令 |
| remove | 迁移演示消费者后真实移除SDK，各宿主21个受保护文件不变，框架仍在 | 构建通过；未声称保留源码的全工程类型检查通过 |
| 旧会话保护 | 备份并核对旧alpha.10 finished会话，两宿主各21文件不变 | 已卸载的旧会话按文件检查，不要求SDK仍在 |

生命周期两宿主共16GET，按每宿主 `/v1/read`、`/isolated/read`、`/v2/read`、两次`/v3/read`、`/isolated/read`、两次`/manual/read` 顺序核对。自动boot的4GET独立计数，总计20次。样例采用本地协议响应，未涉及真实token鉴权。

## 卸载后为何仍需宿主处理引用

AE保留宿主的运行期配置、生成API、基线和手写文件。保留下来的代码仍可能import已移除的SDK。测试先执行uninvoke并核对原文件不变；随后在隔离宿主中显式迁移Home和手写boot消费者，再执行remove，验证依赖删除和框架构建。测试没有把这种消费者迁移伪装成卸载器自动完成，也没有执行移除后的全工程类型检查。

## 如何复验

在AE根目录使用Node22.22.2，使用上述同摘要归档。先备份 `.workbuddy/install-v3/session.json`，确认它没有运行中的服务。各次新安装保存在独立run目录；session.json只是当前执行指针，不能覆盖旧证据目录。

```sh
pnpm test:install ../nds-web-templ/vendor/nds-request-api-3.0.0-alpha.12.tgz
pnpm test:installed-boot tests/fixtures/candidate-alpha12-boot-profile-v3.json
```

boot测试关闭其自有服务器后指针为stopped。本轮将该状态另存为stopped-after-boot.json，再仅将测试指针重置为prepared，以便同一安装进入下一轮开发服务器；原boot记录未改。随后执行：

```sh
pnpm test:installed-lifecycle tests/fixtures/candidate-alpha12-boot-profile-v3.json
node scripts/record-alpha12-lifecycle-v3.mjs
```

生命周期执行器会对这两个隔离宿主真实uninvoke/remove。收集器只读核对固定指针和备份，不能用于重新启动测试。Git环境隔离只对子进程中已知Sites条目应用原白名单；没有修改全局Git设置。原始目录由 `.workbuddy/alpha12-lifecycle-result.json` 指向。

## 仍未验证

本轮仅覆盖Chrome158的JS/TS安装与上述生命周期，未新增SSE/WS、SSR、templ或其他浏览器验证；它们已有的同包证据各自保留。完整公共符号、双后缀诊断、其他安装组合和平台仍需分别核对，不能由本轮推导全部E18或AC-67/69已验收。

Safari iframe原反例保留，有效token鉴权未验证，Windows最后。自然GC/RSS和整夜压力未验证；此前alpha.12固定长期窗口已达标的结论维持其原范围。归档README仍为v1.21，没有重打本包。没有推送、发布或进入CI。

## 修订记录

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.0 | 2026-11-27 | 同alpha.12完成新JS/TS安装、Chrome HMR/manual/销毁和真实卸载保护，补齐旧会话检查方式及待验边界。 |
