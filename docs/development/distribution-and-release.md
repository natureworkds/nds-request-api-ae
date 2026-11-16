# 分发验收与发布手册

本页说明维护者如何把新AE打成一个固定的试用包，再在独立宿主验证。宿主使用者先读[包内README](../../ae/README.md)；本页的脚本在AE仓库根目录执行。固定Node22.22.2、pnpm10.29.2；目前只做本地验收，不发布npm、不推送、不设计CI流程。

## 文档修订记录

| 版本 | 日期 | 修订内容 |
| --- | --- | --- |
| v1.5 | 2026-11-16 | 增加同alpha.8的自动生命周期复验入口及可丢弃宿主/卸载前提，保留手动步骤。 |
| v1.4 | 2026-11-15 | 当前候选更新alpha.8同SHA，说明显式候选/关键文件核对、独立宿主与Chrome/templ复验；历史alpha.6保留来源，不重打旧版本。 |
| v1.3 | 2026-11-07 | 重写为3.0本地候选分阶段验收；记录alpha.6同包/自动boot/HMR/真实卸载及未验边界，旧2.0/CI/发布步骤退出当前指引。 |
| v1.1 | 2026-10-21 | 补充 AE 自有 OpenAPI CLI/生成 client 的分发定位，并区分原验收包与当前开发候选的验证证据。 |
| v1.2 | 2026-10-21 | 补充宿主新手指南入口，便于包消费者按场景选择接入方式。 |

## 1. 先冻结候选版本和内容

当前已验的部分功能候选是`3.0.0-alpha.8`，同包结果见[本轮复验](../verification/dev16-alpha8-20261115.md)。以下alpha.6的DEV-11链接保留历史来源。它的文件位置、SHA256（内容摘要，用于确认两次拿到的是同一个包）及此前撤回候选见[DEV-11验证记录](../verification/rebuild-install-20261107.md)和[机器证据](../verification/rebuild-install-20261107.json)。不要在同一alpha版本上修改包内容后重新打包。需要改SDK或包内README时递增alpha，再完成同包验收。仓库文档和本地测试工具独立于tarball。

```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm test:rebuild
pnpm test:integration
pnpm check:governance
```

这些命令依次运行。两个测试入口都重建并清空共享`ae/dist/client`，不能在同一个工作树并行执行。源码测试通过不等于可安装包已经通过。新包仍须独立安装和实际调用，不能用源码检查替代；旧2.0接口用例不是重构兼容目标。

## 2. 安装准备：打包或复用已有包

新版本第一次打包：

```sh
pnpm test:install
```

复验已经冻结的包（替换绝对路径）：

```sh
pnpm test:install -- /absolute/path/quasar-app-extension-nds-request-api-3.0.0-alpha.8.tgz
```

`test:distribution`委托同一准备入口。二者都只做准备阶段：检查实际exports目标、建立含空格路径的JS和TS独立宿主、真实tarball安装、首次prepare、缺配置诊断、重复invoke/已有配置保护、真实CLI拉取/采用/Orval生成、宿主类型正反例与生产构建。不会自动把后续浏览器/卸载标为通过。安装来源是宿主自己的vendor归档和node_modules，不使用源码link。首次prepare允许缺配置；dev/build必须指出缺失文件。模板的空origins需宿主填写，不能直接作为可用业务配置。

宿主夹具使用锁定的Quasar2.35.0/Vue3.5.34/@quasar/app-vite3.10.2及既有补丁策略，HTML包含Quasar入口标记，Git配置LF规则。上游框架声明有缺失可选依赖和类型关系问题，夹具使用`skipLibCheck:true`；宿主/生成源文件仍strict检查，负例必须真正报错。不能宣称整个依赖声明树无错误。

## 3. 启动并在真实浏览器验证

已prepared的**全新可丢弃独立宿主**可执行`pnpm test:installed-lifecycle`，自动完成JS/TS HMR/manual/销毁，并真实uninvoke/remove及显式迁移入口消费者后的构建。此命令会卸载这两个验收宿主的SDK；先备份session，不能用于日常宿主或仍需资源探针的旧宿主。[同alpha.8实测与边界](../verification/dev16-alpha8-lifecycle-20261116.md)。以下手动步骤仍可逐项执行。

```sh
pnpm dev:install
```

脚本启动自己拥有的本地协议服务和两个宿主，打印URL，并把端口/PID记入`.workbuddy/install-v3/session.json`。用实际浏览器打开打印的TS宿主URL，依次点击读取、创建并读取独立实例，检查v1和isolated结果。保持页面存活，再在另一终端执行：

```sh
pnpm configure:install ts v2
```

点击读取，应出现v2、新默认实例、旧实例destroyed，独立实例仍可用。运行`pnpm configure:install ts slow`，等待页面显示slow准备；再运行`pnpm configure:install ts v3`，等待v3就绪，点击释放迟到准备及读取，仍应是v3。点击销毁所属实例后默认调用应报`API_DEFAULT_NOT_READY`，独立实例仍能读取。不要只检查页面刷新后能用：整页刷新会掩盖资源泄漏和错误销毁。

JS宿主先验证默认自动模式，再执行：

```sh
pnpm configure:install js manual
```

模式改变会重载，宿主显式boot初始化后读取manual。记录实例ID，再执行`pnpm configure:install js manual-touch`，读取应仍为manual且ID不变，证明AE未销毁借用实例。浏览器保存DOM值、真实版本/UA和控制台错误；操作步骤和实际按钮以测试夹具页面为准。自动化可用Playwright CLI，不用伪造User-Agent替代目标浏览器。

本轮实际HeadlessChrome156/macOS验证结果见DEV-11记录；最低Chrome/Edge119、Firefox124、Safari17.4及验收稳定版都尚未完成，SSR客户端宿主也尚未实际执行。

## 4. 真实卸载和保存证据

浏览器验证完成后：

```sh
pnpm finish:install
```

脚本停止自己创建的服务，真实执行uninvoke，核对用户文件不变且包仍在；随后显式迁移夹具业务消费者，再remove，核对配置、生成API、baseline、reports和用户文件摘要不变，共享Quasar/Vue依赖仍在，最后生产构建。AE卸载钩子不会替宿主改import。保留的配置/生成文件还引用SDK，因此不声称卸包后这些源文件仍通过类型检查。

本轮专用采集器`node scripts/verify-install-evidence-v3.mjs`核对已完成alpha.6会话、已保存的浏览器观察、归档摘要及测试日志，再输出带日期的JSON/日志；它不会补跑或凭空生成浏览器证据。下一轮须登记新日期/候选及自己的观察文件，不能拿本轮采集器直接覆盖历史验收。

## 5. 当前交付边界

alpha.6具备HTTP、生成工具、认证恢复和安装装配的本地部分验证。SSE/WS/ticket及相应公开入口尚未实现，不以空文件宣称支持；后续DEV-12完成后重新发候选。批量/幂等helper、高级投影、templ、SSR客户端宿主和完整平台矩阵仍需继续。E/AC台账不因本页更新而全部验收。

旧2.0的分发、CI和发布操作见其历史提交中的本页及[历史macOS验收](../verification/macos-20261020.md)，不能用于3.0新包。现存旧发布工具/工作流未在本轮执行或作为新架构要求；真正发布需另行规划、实际验收并获得明确授权。
