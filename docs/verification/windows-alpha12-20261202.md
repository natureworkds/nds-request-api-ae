# alpha.12 Windows 实测报告

本报告用于判断冻结 `3.0.0-alpha.12` 在原生 Windows 上哪些验收已经完成、哪些仍阻止最终交付。2026-12-02 复用提交 `5d83780` 的私密迁移入口、`5702317` 的交接标准，以及既有安装、浏览器和协议夹具。**本轮部分通过，不能将 DEV-11/16/17/18 或完整 E18 标为已验收。** [机器证据](windows-alpha12-20261202.json)包含逐场景结果及 40 份本地原始证据的 SHA256；原始文件在 AE 的 `.workbuddy/` 中，保留首次失败，未上传私密文件。

## 前提与候选身份

两个仓库同级。AE 起点 `5d83780487b9d90942fb9bdf2cc1cd6753ab56c5`；templ 起点 `2c6cb43a6dd69ccab10fc3b8ee3fb7fe0d7d249d`。AE 工作分支为 `feat/windows-verification`，templ 工作区保持干净。

- Windows x64；注册表 ProductName 为 Windows 10 Pro for Workstations，DisplayVersion 26H2，build 26300（记录原值，不据兼容名称推断产品营销名称）。
- 实际验收使用 Node 22.22.2、pnpm 10.29.2；JDK Corretto 21.0.12.1，Docker 29.10.1。系统原 Node 22.23.3 未用于正式结果；固定工具链仅下载至工作区，没有修改全局工具配置。
- 两仓分别执行冻结依赖安装并忽略生命周期脚本；templ 再执行 `quasar prepare`，为 workspace 链接依赖生成 `.quasar` 类型文件。
- 原归档 `nds-web-templ/vendor/nds-request-api-3.0.0-alpha.12.tgz` 的 SHA256 为 `f612f3387fc3ec71e0f019d378a65e4eb35a06ca20f58908b4354fd931826590`。没有重打包或修改 SDK。

## 源码、归档与安装

| 检查 | 实测结果与范围 |
| --- | --- |
| 治理门禁、治理测试 | 硬门禁通过，10/10 测试通过。首次沙箱临时 Git 所有者错误单列，不改全局 safe.directory。 |
| 源码完整回归 | 首轮 638 通过、17 失败、3 跳过；修正验证夹具后第二轮 654 通过、1 失败、3 跳过，共 658 项。剩余失败为 Windows 多进程并发项目锁。 |
| 中断恢复补验 | 第二轮后移除两项 POSIX-only 跳过，改为子进程到指定边界后用 IPC（进程间通信）通知父进程强杀；双源实际 Orval 生成/事务恢复共 6/6 通过。该独立结果不重写第二轮 TAP 统计。POSIX FIFO（命名管道）仍未验。 |
| 迁移入口单测 | 3/3 通过。 |
| 同包一致性 | 25 项导出/入口、8 份公开声明、71 个客户端模块通过；当次台账证据零缺失。 |
| Windows 连续生成 | 安装的冻结 CLI 连续生成两次，产物字节一致、TS 文件保持 LF；只读 baseline 和未知宿主文件哈希不变。 |
| JS/TS 含空格宿主 | 两宿主均安装、prepare/invoke、生成与生产构建通过；自动 boot 共 4HTTP，HMR/manual/销毁生命周期共 16HTTP；真实卸载后各 21 个文件受保护、生产构建通过，session 为 finished。 |

并发锁在首轮出现 `EPERM rename`，定向复验与第二轮出现并发锁读取/`CLI_LOCK_UNKNOWN`；清理时等待全部 worker，避免次生 ENOTEMPTY 掩盖原错误。**这项没有通过，不通过放宽断言或修改冻结包隐藏。** 原始日志为 `.workbuddy/windows-rebuild-01.log`、`windows-focused-02.log`、`windows-rebuild-02.log`。需要单独修复锁并以新候选重新验收。

原生比较引擎的缺包/缺二进制/不可执行以及真实二进制正向验证通过；四个 POSIX shebang 合成程序无法代表 Windows PE 可执行文件，明确登记未验证。未执行 Windows 操作系统级断网负对照。

## 原生浏览器

能力诊断是屏蔽特定平台能力后核对 SDK 的失败阶段和零发网保护；响应验证是真实生成 HTTP/Blob/分页/错误模型；iframe 验证覆盖同源共享、显式销毁、DOM 移除以及重连/ticket 在途销毁。各浏览器使用独立 profile。

| 原生 Windows 二进制 | 能力 | 生成响应 | iframe 四组 | SSR 开发/生产 | RL30 双 UI |
| --- | --- | --- | --- | --- | --- |
| Chrome 119.0.6045.105 | 23/23 | 11HTTP | 通过 | 各6HTTP，均通过 | 通过 |
| Chrome 158.0.8127.88 | 23/23 | 11HTTP | 通过 | 各6HTTP，均通过 | 通过 |
| Edge 158.0.4370.45 | 23/23 | 11HTTP | 通过 | 各6HTTP，均通过 | 通过 |
| Firefox 124.0 | 23/23 | 11HTTP | 通过 | 各6HTTP，均通过 | initial-byte 通过；headers-only 失败 |
| Firefox 161.0 | 23/23 | 11HTTP | 通过 | 各6HTTP，均通过 | initial-byte 通过；headers-only 失败 |
| Edge 119 | 未验证 | 未验证 | 未验证 | 未验证 | 未验证 |

共 115 个能力场景、55 次响应调用；SSR 服务端安全导入 7 个 SDK 入口及 4 个生成入口，初始化、凭据读取和 I/O 均为零；客户端共 60HTTP/10WS。各轮协议活动连接归零。详细 iframe 计数见机器证据，不用源代码测试替代浏览器结果。

RL30 为两个 UI 联合压力样例：每个通过批次每个 UI 均 36HTTP/25WS、32MiB 接收边界、共享底层 `[64,0]` 计量、卸载前持有 16B，显式卸载后 destroyed 且 HTTP/SSE/WS 归零。通过的 5 浏览器 × 2 UI 共 360HTTP/250WS。该样例不等于完整 Windows RL01–RL44 资源矩阵。

Firefox 两版 headers-only 均出现 SSE 请求总期限超时；initial-byte（服务端立即发送首字节）通过。两种服务行为分列，不能拿 initial-byte 覆盖原超时。Firefox124 首次运行发生自动升级至127，版本反例保留；重新解压并在**便携目录**设置 DisableAppUpdate 后核对真实124.0二进制再复验，没有改变系统浏览器策略。Firefox124 SSR 曾在定位时被中断，其记录保留，独立复跑通过。

## 私密迁移和真实 RuoYi

用户交付的 ZIP 解压到 AE `.workbuddy/ruoyi-private/`。ZIP 本次实测 SHA256 为 `5a6978cda3d443f4f09e362035e067f29817ae9f8729ff7086d8ba01afd79df4`；未收到独立的预期 ZIP 摘要，不把本次测量宣称为传输来源认证。包内 manifest 逐文件校验通过。

原生 PowerShell setup 创建包专属 MySQL/Redis Docker 项目并恢复空数据库，`sys_user` 为3行；没有覆盖已有数据库。使用原 JAR（SHA256 `a76d16e31e88bd0e38a36f0cc98180dccae47a3c4fa7ce9a09cff6d4a93afd62`）和 JDK21，两个真实联调脚本均通过：

- 生成 API：8HTTP；公开验证码、缺凭据零发网、有效登录读取 admin/getRouters、错误 Clientid 拒绝、真实 logout 后旧 token 在 raw/策略模式分别为401/AUTH_REJECTED，脱敏检查通过。
- templ Naive UI 与 Ant Design Vue：各5HTTP；公开/缺凭据/匿名原始401/策略拦截、有效 token 读取 admin、登出失效闭环。原宿主不改写，隔离副本完成双生产构建。

本轮测试创建的 Java、浏览器和开发进程已清理；包专属数据库服务在收尾停止，保留卷。ZIP、SQL、RSA、账户配置、JWT、浏览器 profile 和私密后端日志不入 Git。

## 验证入口修订与复用方法

本次修改集中在 scripts/tests：Windows ESM（模块加载）绝对路径先转 file URL；含空格测试目录缩短；原生 Firefox 支持 Windows 目录；CDP 默认发现 Windows Chrome；Windows 服务使用 IPC 优雅退出以保存证据，并清理拥有的浏览器进程树。响应准备入口接受已有 prepare.json 和新输出目录，拒绝覆盖历史结果；审计支持单独输出文件和实际日期。没有修改 ae 源码或冻结归档。

在 AE 根目录、固定版本 Node/pnpm 的普通 PowerShell 中执行命令。隔离 SSR 准备的 profile 结构沿用 `tests/fixtures/platform-alpha12-profile-v3.json`，指向同一个冻结包，output 使用新的短 `.workbuddy/` 路径；每次重跑保留新目录，不复制旧通过记录。

```powershell
pnpm check:governance
pnpm test:governance
pnpm test:rebuild
node scripts/audit-dev18-alpha12-v3.mjs .workbuddy/windows-audit-new.json
pnpm test:install ../nds-web-templ/vendor/nds-request-api-3.0.0-alpha.12.tgz
# 准备、浏览器和生命周期入口要求 pnpm 上下文，按 package.json 的 test/prepare 命令调用。
# RL30 必须显式指定最后的 alpha.12 参数：
node scripts/run-templ-rl30-v3.mjs ../nds-web-templ win-new build-only alpha.12
node scripts/run-templ-rl30-chromium-v3.mjs chrome <真实版本> <chrome.exe路径> win-new alpha.12
node scripts/run-templ-rl30-firefox-v3.mjs <Firefox目录> 124.0 initial-byte win-new alpha.12
```

响应准备：`pnpm exec node scripts/prepare-alpha12-responses-v3.mjs <SSR准备目录/prepare.json> .workbuddy/response-new`；SSR原生入口须先通过标准 `test:platform` 生成 server-probe，再用 `pnpm exec node scripts/verify-native-ssr-v3.mjs <prepare.json> --chrome <exe>` 或 `--firefox <目录>`。真实后端命令仍按[迁移说明](ruoyi-windows-migration.md)，复跑必须使用新的 `--output`。

## 尚未关闭的门禁

并发项目锁失败；Firefox headers-only 超时；Edge119未提供（用户同意继续使用现有资源）；Windows 完整资源矩阵、生产入口预算和两组720秒长期窗口本轮未执行。自然 GC/RSS、POSIX FIFO、四项合成原生引擎错误与操作系统断网控制仍未验证。既有 Quasar 上游11条声明错误、lazy体积延期及Safari历史边界不因本次Windows结果自动关闭。

## 修订记录

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.0 | 2026-12-02 | 记录冻结alpha.12原生Windows源码/安装/五版浏览器/真实RuoYi实测、验证工具修正、原失败及未验门禁。 |
