# DEV-17 · alpha.12 公共符号与配置冲突诊断

本轮回答两个问题：宿主从公开入口能否取得契约声明的名称，以及运行期 `.ts` / `.js` 配置同时存在时是否明确拒绝。两套全新、含空格路径的 JS/TS 宿主均通过本机专项核对。DEV-11/DEV-17 仍为开发中，不由此关闭完整 E18。

[机器记录](dev17-alpha12-public-20261127.json)保存符号清单、类型清单、实际命令退出码及文件摘要；[完整日志](dev17-alpha12-public-20261127.txt)同时保存首次失败和修正后的结果。

## 前提和范围

使用 templ 已保存的同一 `3.0.0-alpha.12` tarball，SHA256 为 `f612f3387fc3ec71e0f019d378a65e4eb35a06ca20f58908b4354fd931826590`。macOS arm64、Node22.22.2、pnpm10.29.2；新宿主真实安装，没有源码 link。归档69份客户端模块审计通过，SDK源码和归档均未修改。

安装准备使用既有执行器，实际完成首次 prepare、缺配置预期拒绝、重复 invoke、pull/apply、生成类型正反例及生产构建。本轮没有浏览器调用；浏览器 boot/生命周期由[此前同包记录](dev17-alpha12-lifecycle-20261127.md)单独计证。

## 公开入口核对

值符号清单取自[公共契约 §15.2](../development/request-api-ae-api-surface-contract.md#152-包入口逐符号清单p--quasar-app-extension-nds-request-api)，不是照抄运行时导出再比较自己。每宿主检查11个入口：root、core、auth、generated、quasar、sse、ws，以及4个扩展钩子入口；符号集合完全一致。root/core 同名函数和错误类引用相同；私有深路径及不存在的 helpers/policies 子入口正确拒绝。

类型名称来自契约附属声明，以真实安装包的 TypeScript 模块解析结果核对。两宿主结果相同：

| 入口 | 期望类型名称数 | 缺失 | 非清单额外名称（扣除允许的值符号） |
| --- | ---: | ---: | ---: |
| root | 63 | 0 | 0 |
| core | 49 | 0 | 0 |
| auth | 24 | 0 | 0 |
| generated | 7 | 0 | 0 |
| quasar | 2 | 0 | 0 |
| sse | 6 | 0 | 0 |
| ws | 6 | 0 | 0 |

跨入口包含重复名称，不能把总和称为独立API数量。消费者在 strict/Bundler 模式下诊断为0，但这里核对的是名称可见性，不是完整泛型、重载或结构赋值兼容性。`skipLibCheck` 未执行声明文件内部完整检查；不能据此声称全部公共函数行为和类型语义都已验收。

导入时 Fetch 调用、凭据读取及 configure 执行次数均为0，默认状态为 uninitialized；Node 中尝试创建浏览器实例得到 `API_PLATFORM_UNSUPPORTED`。`quasar/boot` 在 Node 仅验证可解析，不执行浏览器 boot；本轮零 Fetch 观察也不替代所有潜在 I/O 通道的系统级追踪。

## 配置冲突与文件保护

对每宿主创建另一后缀的运行期配置，并放入一旦执行即抛错的哨兵。真实执行 `pnpm exec quasar build` 和 `pnpm exec quasar ext invoke nds-request-api`：共4次预期非零退出，均提示两份配置“同时存在”，没有执行哨兵，两份文件内容未变。删除测试创建的冲突文件后，两宿主生产构建恢复通过，原配置摘要不变。

另将既有9项钩子用例的模块地址指向各宿主真实安装目录，断言逻辑保持，JS/TS各9项通过。覆盖创建/并发/检测竞态、双后缀及目录/符号链接拒绝、越界路径、缺配置、boot入口规范化、卸载保护和HMR注册。此部分使用模拟Quasar API调用真实包；不能与上面的真实CLI负例混称全部真实框架集成测试。

真实 uninvoke/remove 后重新构建通过，各20个既有受保护文件摘要不变，Quasar框架保留。对上一轮已完成的 alpha.12 会话也重新核对，各21个受保护文件不变。卸载前按既有脚本显式迁移演示消费者；不声称卸载器自动改业务引用，也未执行卸包后保留源码的全工程类型检查。

## 首轮失败与修正

首次安装包钩子复验为8通过、1失败：测试7的 Windows分隔符样例原先使用 `URL.pathname`，映射到真实含空格安装路径后保留了 `%20`，与实际文件路径不一致。这是本轮夹具地址适配错误。保留原始 TAP 和退出栈，改为提供真实解码文件路径，保留原有反斜杠转换及断言；两宿主随后均9/9。SDK使用 `fileURLToPath` 的实现未改，不能把夹具失败当成产品缺陷或删除首次记录。

另有一次收尾检索使用不存在的 shell glob，被 zsh 拒绝；改用已发现路径继续。它是只读工具错误，与安装验收结果分开登记。

历史 alpha.6 的导出探针断言当时 SSE/WS 尚未导出，继续按原版本保留；新增 alpha.12 探针，不覆写旧证据。

## 如何复验及后续边界

在AE根目录使用上述Node/pnpm版本和同SHA归档。先备份 `.workbuddy/install-v3/session.json`，确认没有运行中会话；再运行：

```sh
pnpm test:install ../nds-web-templ/vendor/nds-request-api-3.0.0-alpha.12.tgz
node scripts/verify-alpha12-public-v3.mjs
pnpm finish:install
node scripts/record-alpha12-public-v3.mjs
```

专项脚本固定本轮输出目录；重跑前应分配新的输出目录并备份 previous-session.json，避免覆盖已有失败证据。核对器要求 prepared 状态，收集器要求 finished 状态；不能对已卸包宿主重复运行安装包核对。收集器核对的是实际结果和文件摘要，不执行SDK验收。

完整E18、全公共API行为/类型正反例、其他安装组合及Windows未关闭。本轮未新增SSR、流、templ或浏览器验收；各自已有证据保留原范围。Safari iframe原反例保留，有效token鉴权仍未验证，Windows最后。没有重打包、推送、发布或新增CI流程。

## 修订记录

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.0 | 2026-11-27 | 同alpha.12核对真实JS/TS安装的11值入口、7类型入口和配置冲突；保留夹具首败、真实CLI日志及卸载保护边界。 |
