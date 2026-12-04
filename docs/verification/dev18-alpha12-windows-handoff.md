# Windows 最终验收交接 · alpha.12

2026-12-04补充：431c59c已推送；同alpha.13通过SSR的Chrome/Safari开发生产与templ双UI安装/生成/类型/生产/浏览器，共32HTTP/4WS；六基线九TS不变，失败与CLI partial保留，Windows仍未验证。 [本轮同包实测](dev17-alpha13-client-hosts-20261204.md) 本手册的历史命令仍对应alpha.12，不能将alpha.13工作区与旧归档混用；Windows原生待验，切换候选须另建同包交接。

alpha.13枚举修复专项已验；本手册仍对应alpha.12/f7dbac0，当前工作区版本不能混用历史归档，新候选Windows及完整矩阵未验证。 [新候选记录](dev17-alpha13-enum-values-20261204.md)。

关联E3本机结果与公开枚举值空间比较未达标，新增可复现实验命令；Windows原生执行仍未验证。 [E3证据与复现](dev17-alpha12-enum-extensions-20261204.md)。

2026-12-04：[受控配置SSR复验](dev17-quasar-strict-ssr-20261204.md)已补Chrome/Safari双模式。dist/ssr没有packageManager，须在生产目录核对实际pnpm10.29.2；离线缓存失败与初次10.29.3记录保留，最终显式10.29.2重装及浏览器复验通过。Windows原生继续未验证。

后续已完成[审计配置往返与失败对照](dev17-quasar-profile-guards-20261204.md)：已提交文件重新安装通过，缺补丁、补丁校验变化和重复输出均明确拒绝。Windows原生执行继续未验证。

2026-12-04补充[受控完整声明方案](dev17-quasar-strict-solution-20261204.md)：锁定依赖、Workbox补丁与独立审计配置完成空安装、0正例/11反例及生成调用验证。c61b082已推送；原始无补丁失败和Windows原生未验证状态保留。

2026-12-03后续验收见[Quasar补齐实验与Safari三轮对照](dev17-alpha12-quasar-completion-safari-20261203.md)。3399ee8/fd5c4d0已推送。七项依赖补齐后的完整声明检查仍失败，不能作为宿主接入配置；Safari3/3通过继续保留原反例，Windows原生执行未验证。

2026-12-03已在macOS完成新执行器的SSR双模式、隔离templ双UI及Firefox124/161、Safari27.2回归，见[本轮证据](dev17-alpha12-host-browser-recheck-20261203.md)。Windows原生执行仍未验证，Firefox headers-only历史结果保持原状。

本清单专用于在原生 Windows 10/11（x64 或 arm64）执行 `3.0.0-alpha.12` 的最后收尾验收，接替早期的 [alpha.11交接清单](dev16-alpha11-windows-handoff.md)。当前所有 **Windows** 实测项均保持**未验证**；在 Windows 补齐以下实测前，不得将 `DEV-11`、`DEV-16`、`DEV-17` 或 `DEV-18` 标为 `已验收`。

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
pnpm build:client; CheckExit
node scripts/audit-dev18-alpha12-v3.mjs --output .workbuddy/windows-dev18-audit-01.json; CheckExit

# 全新含空格 JS/TS 宿主安装、prepare/invoke、生成与真实卸载验证
pnpm test:install ..\nds-web-templ\vendor\nds-request-api-3.0.0-alpha.12.tgz; CheckExit
# prepared 阶段先核对需要已安装SDK的用例，finish后状态变为finished
# 现有boot/HMR浏览器执行器的Windows路径适配尚待完成，先记录未验证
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
| **Edge 119** & **Edge 稳定版**         | `node scripts/run-templ-rl30-chromium-v3.mjs edge $edgeVer "$msedgeExe" $run alpha.12`；能力、响应与iframe另做Windows入口适配并实际执行后留证 |
| **Chrome 119** & **Chrome 稳定版**     | `node scripts/run-templ-rl30-chromium-v3.mjs chrome $chromeVer "$chromeExe" $run alpha.12`；响应/能力/iframe按下方待适配清单处理                                                                                                               |
| **Firefox 124.0** & **Firefox 稳定版** | 分别跑 `headers-only` 与 `initial-byte` 两个条件（`node scripts/run-templ-rl30-firefox-v3.mjs "$ffDir" $ffVer headers-only $run alpha.12` 及 `node scripts/run-templ-rl30-firefox-v3.mjs "$ffDir" $ffVer initial-byte $run alpha.12`），记录两条件差异与退出码                                                          |

每个 `RL30` 批次须逐 UI 核对：36 次 HTTP、25 次 WS 握手、32 MiB 接收上限、共享底层 64 B `[64, 0]`、卸载前保留 16 B、显式卸载后实例 `destroyed`、服务端活动 HTTP/SSE/WS 全归 0。

## Windows浏览器入口与准备顺序

浏览器共用节点现在支持Windows的Chrome/Edge exe以及Firefox安装目录或firefox.exe。显式参数优先于NDS_BROWSER_EXE，找不到指定文件立即失败。未指定时在Windows常见安装目录查找Chrome/Edge；正式版本矩阵始终传入实际exe，记录报告中的浏览器版本和UA。Safari入口只在macOS执行。

下面命令均在AE根目录执行。每条原生命令后运行CheckExit。浏览器路径示例需替换为实际位置。

```powershell
$env:NDS_BROWSER_EXE = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
# Edge可改为实际msedge.exe路径
# Firefox参数可使用 C:\Program Files\Mozilla Firefox 或其firefox.exe完整路径
```

### 自动boot与HMR/manual/卸载

安装器每次创建全新JS/TS含空格宿主。boot使用prepared会话并停止为stopped，随后finish完成卸载。HMR/manual套件须另建一次prepared会话，且会自动执行finish，结束为finished。

将以下内容保存为 `.workbuddy/windows-boot-profile.json`。JSON路径使用正斜杠；PowerShell UTF-8 BOM配置可读。日期改为实际执行日期，重跑换新的output。

```json
{
  "version": "3.0.0-alpha.12",
  "sha256": "f612f3387fc3ec71e0f019d378a65e4eb35a06ca20f58908b4354fd931826590",
  "date": "2026-12-03",
  "output": ".workbuddy/windows-boot-01",
  "browser": "C:/Program Files/Google/Chrome/Application/chrome.exe"
}
```

```powershell
pnpm test:install ..\nds-web-templ\vendor\nds-request-api-3.0.0-alpha.12.tgz; CheckExit
pnpm test:installed-boot .workbuddy/windows-boot-profile.json; CheckExit
pnpm finish:install; CheckExit

# 新宿主验证HMR/manual及自动卸载，结束后无需重复finish
pnpm test:install ..\nds-web-templ\vendor\nds-request-api-3.0.0-alpha.12.tgz; CheckExit
pnpm test:installed-lifecycle .workbuddy/windows-boot-profile.json; CheckExit
```

核对boot两宿主共4次生成HTTP、隔离工厂、默认实例不变；生命周期两宿主共16次生成HTTP、配置HMR、认证配置更新、manual显式装配与uninvoke/remove文件保护。夹具通过IPC请求正常结束，待进程退出和session终态写完后再继续，Windows按本次子PID树停止浏览器/开发服务器。

### 能力、响应与iframe

先用同一候选准备SSR仅客户端宿主。把冻结vendor包复制为 `artifacts/quasar-app-extension-nds-request-api-3.0.0-alpha.12.tgz`，校验摘要。另建 `.workbuddy/windows-platform-profile.json`，填写下列配置。artifact相对AE根目录，output需为新目录。首次安装需要可访问宿主依赖注册源。

```json
{
  "version": "3.0.0-alpha.12",
  "sha256": "f612f3387fc3ec71e0f019d378a65e4eb35a06ca20f58908b4354fd931826590",
  "date": "2026-12-03",
  "artifact": "artifacts/quasar-app-extension-nds-request-api-3.0.0-alpha.12.tgz",
  "output": ".workbuddy/windows-platform-01",
  "separateBundleInstalls": true,
  "installOffline": false
}
```

```powershell
pnpm prepare:platform --platform-profile .workbuddy/windows-platform-profile.json; CheckExit
$prep = '.workbuddy/windows-platform-01/prepare.json'
$ssrHost = (Get-Content -Raw $prep | ConvertFrom-Json).host
$run = 'windows-native-01'
pnpm test:platform-capabilities --prepared $prep --strict --run $run --chrome "$env:NDS_BROWSER_EXE"; CheckExit
$cap = ".workbuddy/platform-alpha12-capabilities-$run"
node scripts/verify-alpha12-native-capabilities-v3.mjs $prep $cap --chromium "$env:NDS_BROWSER_EXE"; CheckExit
node scripts/verify-alpha12-native-capabilities-v3.mjs $prep $cap --firefox "$ffDir"; CheckExit
node scripts/verify-alpha12-iframe-realm-v3.mjs "$ssrHost" --chromium "$env:NDS_BROWSER_EXE"; CheckExit
node scripts/verify-alpha12-iframe-realm-v3.mjs "$ssrHost" --firefox "$ffDir"; CheckExit

pnpm prepare:platform-responses "$ssrHost" alpha.12; CheckExit
# 上条命令打印新的 .workbuddy/platform-responses-<随机后缀>，复制该实际路径
$responsePrep = '.workbuddy/platform-responses-<实际后缀>/prepare.json'
pnpm test:platform-responses $responsePrep --chromium "$env:NDS_BROWSER_EXE"; CheckExit
pnpm test:platform-responses $responsePrep --firefox "$ffDir"; CheckExit
```

Chrome与Edge分别替换实际exe重复执行，Firefox124与稳定版分别使用实际安装目录。能力各23项、响应各11HTTP，iframe核对实例绑定、SSE/WS消费者与重连卸载资源释放。Firefox元信息从本次安装目录的application.ini读取，实际UA须与其主版本一致。所有执行器使用新输出目录并保留失败结果，不能改旧结果来通过。

`ae/dist`由本机build:client生成，随后审计与冻结tarball核对字节。默认审计只向stdout输出；显式--output拒绝覆盖旧证据。Windows构建若与冻结包不同，保留差异并定位。上述Windows命令及taskkill行为仍需目标平台实测，本机适配验证见[本轮报告](dev18-alpha12-browser-entry-adapter-20261203.md)。

## 4. 生产预算、长期资源与回传交接要求

- 如需补齐 Windows 平台性能与长期对比，按既有固定门槛串行执行生产入口冷暖构建与 720 秒观察窗，分别记录是否开启 DevTools Network。
- 回传证据时仅提交仓库脱敏摘要与修订记录，包含：双仓库 `HEAD` SHA、Windows 版本与架构、Node/pnpm/各浏览器实际版本号与 exe 产物版本、`tarball` SHA256、逐 UI 通过与失败轮原始结果；用户个人目录、浏览器 profile 与 `node_modules` 保留在本地不入库。

## 修订记录

| 版本 | 日期       | 修订内容                                                                                                                                 |
| ---- | ---------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| v1.11 | 2026-12-04 | 关联alpha.13客户端宿主后续验收；本手册仍为alpha.12历史交接，Windows未验。 |
| v1.10 | 2026-12-04 | alpha.13枚举修复专项已验；本手册仍对应alpha.12/f7dbac0，当前工作区版本不能混用历史归档，新候选Windows及完整矩阵未验证。 |
| v1.9 | 2026-12-04 | 关联E3本机结果与公开枚举值空间比较未达标，新增可复现实验命令；Windows原生执行仍未验证。 |
| v1.8 | 2026-12-04 | 关联SSR新依赖组合双浏览器复验，强调生产目录实际pnpm版本和缓存前提；Windows保持未验证。 |
| v1.7 | 2026-12-04 | 关联已提交配置的重建和失败检测实测，保留原始失败及Windows边界。 |
| v1.6 | 2026-12-04 | 关联完整声明的受控审计配置及可复现验证，保留原始失败与平台边界。 |
| v1.5 | 2026-12-03 | 同步远端提交状态、Quasar依赖补齐失败与Safari三轮对照，Windows待验。 |
| v1.4 | 2026-12-03 | 关联最新执行器跨浏览器复验；区分initial-byte、Safari单次通过与Windows待验。 |
| v1.3 | 2026-12-03 | 补Windows Chrome/Edge/Firefox路径、IPC清理、BOM及boot/HMR/能力/响应/iframe准备和执行命令，原生待验。 |
| v1.2 | 2026-12-03 | 修正RL30显式alpha.12、审计新文件及构建前置；明确安装状态和待适配Windows浏览器入口。 |
| v1.1 | 2026-12-01 | 增加RuoYi私密迁移/恢复/跨平台联调说明与本机证据；安装测试明确复用冻结tarball，不触发重新打包。 |
| v1.0 | 2026-12-01 | 升级至冻结 `3.0.0-alpha.12`（SHA256 `f612f338…6590`），整合一致性审计、含空格安装/卸载、Git LF 复现与 Edge/Chrome/Firefox 原生矩阵指令。 |
