# Windows 最终验收交接 · alpha.12

本清单专用于在原生 Windows 10/11（x64 或 arm64）执行 `3.0.0-alpha.12` 的最后收尾验收，接替早期的 [alpha.11交接清单](dev16-alpha11-windows-handoff.md)。2026-12-02已按本清单完成部分原生Windows实测，见[结果与剩余门禁](windows-alpha12-20261202.md)。并发锁、Firefox headers-only失败及Edge119/完整资源/长期性能仍未关闭；在补齐剩余验收前，不得将 `DEV-11`、`DEV-16`、`DEV-17` 或 `DEV-18` 标为 `已验收`。

## RuoYi真实联调的额外交接

数据库/JAR/匹配测试配置不随Git拉取。先按[私密迁移手册](ruoyi-windows-migration.md)恢复新数据库并配置真实联调入口；[本机制包与恢复记录](ruoyi-windows-migration-20261201.md)只证明macOS恢复/请求通过，Windows仍未验证。私密ZIP、SQL、RSA和账户配置不可提交Git。

## 1. 环境准备与同包摘要校验

在 Windows PowerShell 中准备全新、同级的短工作目录（避免触发 MAX_PATH），预装 Git（检出按 `.gitattributes` 保持 LF）、系统 `tar`、Node `v22.22.2`、pnpm `10.29.2`，并预留本地回环端口 `9560`、`9561`。

```powershell
$ErrorActionPreference = 'Stop'
function CheckExit { if ($LASTEXITCODE -ne 0) { throw "上一步退出码 $LASTEXITCODE" } }
$branch = 'feat/nds-api-rebuild'
# 若已克隆两个同级仓，请确保工作区干净后执行 git pull --ff-only
git -C nds-request-api-ae rev-parse HEAD; CheckExit
git -C nds-web-templ rev-parse HEAD; CheckExit
if ((node -v) -ne 'v22.22.2' -or (pnpm --version) -ne '10.29.2') { throw '工具链版本不符，需 Node v22.22.2 / pnpm 10.29.2' }

$pkg = 'nds-web-templ\vendor\nds-request-api-3.0.0-alpha.12.tgz'
$expectedSha = 'F612F3387FC3EC71E0F019D378A65E4EB35A06CA20F58908B4354FD931826590'
if ((Get-FileHash -Algorithm SHA256 $pkg).Hash -ne $expectedSha) { throw '候选包 SHA256 与冻结 alpha.12 不符' }

Push-Location nds-web-templ
try { pnpm install --frozen-lockfile --ignore-scripts; CheckExit } finally { Pop-Location }
Set-Location nds-request-api-ae
pnpm install --frozen-lockfile --ignore-scripts; CheckExit
```

## 2. 源码回归、一致性审计与安装包生命周期（含空格路径）

```powershell
pnpm check:governance; CheckExit
pnpm test:governance; CheckExit
pnpm test:rebuild; CheckExit
node scripts/audit-dev18-alpha12-v3.mjs .workbuddy/windows-audit.json; CheckExit

# 全新含空格 JS/TS 宿主安装、prepare/invoke、生成与真实卸载验证
pnpm test:install ..\nds-web-templ\vendor\nds-request-api-3.0.0-alpha.12.tgz; CheckExit
pnpm finish:install; CheckExit
```

核对：

1. Windows 下 `Git LF` 与跨系统字节一致性（连续生成两次对比摘要，验证不写只读基线、不改未知宿主文件、锁等待与中断恢复正常）。
2. `test:install` 与 `finish:install` 在含空格 Windows 路径下各保护文件哈希与 `postRemoveBuild` 完整通过。

## 3. Windows 原生浏览器矩阵（Edge / Chrome / Firefox）

先准备 `RL30` 双 UI 生产构建产物：

```powershell
$run = 'win-alpha12-01'
node scripts/run-templ-rl30-v3.mjs ..\nds-web-templ $run build-only alpha.12; CheckExit
```

依次在原生浏览器运行以下真实二进制（逐项保留 `.workbuddy/` 下日志与 `summary.json`，不得只跑 `--version`）：

| 浏览器与版本                           | 执行命令与重点核对项                                                                                                                                                                                                                  |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Edge 119** & **Edge 稳定版**         | `node scripts/run-templ-rl30-chromium-v3.mjs edge $edgeVer "$msedgeExe" $run alpha.12`；复用 `verify-alpha12-native-capabilities-v3.mjs` / `verify-platform-responses-v3.mjs` / `verify-alpha12-iframe-realm-v3.mjs` 补齐能力、响应与 `iframe` |
| **Chrome 119** & **Chrome 稳定版**     | `node scripts/run-templ-rl30-chromium-v3.mjs chrome $chromeVer "$chromeExe" $run alpha.12`；同步核对 `RL30` 与响应/能力/`iframe`                                                                                                               |
| **Firefox 124.0** & **Firefox 稳定版** | 分别跑 `headers-only` 与 `initial-byte` 两个条件（`node scripts/run-templ-rl30-firefox-v3.mjs "$ffDir" $ffVer headers-only $run alpha.12` 及 `initial-byte`），记录两条件差异与退出码                                                          |

每个 `RL30` 批次须逐 UI 核对：36 次 HTTP、25 次 WS 握手、32 MiB 接收上限、共享底层 64 B `[64, 0]`、卸载前保留 16 B、显式卸载后实例 `destroyed`、服务端活动 HTTP/SSE/WS 全归 0。

## 4. 生产预算、长期资源与回传交接要求

- 如需补齐 Windows 平台性能与长期对比，按既有固定门槛串行执行生产入口冷暖构建与 720 秒观察窗，分别记录是否开启 DevTools Network。
- 回传证据时仅提交仓库脱敏摘要与修订记录，包含：双仓库 `HEAD` SHA、Windows 版本与架构、Node/pnpm/各浏览器实际版本号与 exe 产物版本、`tarball` SHA256、逐 UI 通过与失败轮原始结果；用户个人目录、浏览器 profile 与 `node_modules` 保留在本地不入库。

## 修订记录

| 版本 | 日期       | 修订内容                                                                                                                                 |
| ---- | ---------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| v1.2 | 2026-12-02 | 链接Windows实测与失败门禁；RL30显式选择alpha.12，审计输出新文件保留历史证据。 |
| v1.1 | 2026-12-01 | 增加RuoYi私密迁移/恢复/跨平台联调说明与本机证据；安装测试明确复用冻结tarball，不触发重新打包。 |
| v1.0 | 2026-12-01 | 升级至冻结 `3.0.0-alpha.12`（SHA256 `f612f338…6590`），整合一致性审计、含空格安装/卸载、Git LF 复现与 Edge/Chrome/Firefox 原生矩阵指令。 |
