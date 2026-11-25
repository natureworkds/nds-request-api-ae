# Windows 最终验收交接 · alpha.11

Windows 的执行人从同级的 AE 和 templ 重构分支取代码。本清单由 Windows 原生宿主在最后阶段执行。当前 Windows 实测为 **未验证**。RL30 是 RL01–RL44 中剩余的一项；整个 DEV-16/17 另有生产预算、长期压力和独立宿主等验收范围。[资源矩阵](dev16-alpha11-rl-matrix-20261124.md) · [开发及验收台账](../tasks/nds-api-rebuild-acceptance.json)

## 1. 取两个分支并核对同一候选

在 Windows PowerShell 中运行。使用全新、同级的短目录，预装 Git、系统 tar、Node 22.22.2、pnpm 10.29.2，预留回环端口 9560、9561。已有这两个工作副本时，在各自干净的重构分支执行 `git pull --ff-only`。保留首次失败输出；重跑选新批次名。

```powershell
$ErrorActionPreference = 'Stop'
function CheckExit { if ($LASTEXITCODE -ne 0) { throw "上一步退出码 $LASTEXITCODE" } }
$branch = 'feat/nds-api-rebuild'
git clone --branch $branch --single-branch https://github.com/natureworkds/nds-request-api-ae.git
CheckExit
git clone --branch $branch --single-branch https://github.com/natureworkds/nds-web-templ.git
CheckExit
git -C nds-request-api-ae rev-parse HEAD
CheckExit
git -C nds-web-templ rev-parse HEAD
CheckExit
if ((node -v) -ne 'v22.22.2' -or (pnpm --version) -ne '10.29.2') { throw '工具链版本不符' }
$pkg = 'nds-web-templ/vendor/nds-request-api-3.0.0-alpha.11.tgz'
if ((Get-FileHash -Algorithm SHA256 $pkg).Hash -ne '55dbee45ed2f32efcbd19243aa26128ec3373c5431adc9c3f76e4a83dcf1e850') { throw '候选包摘要不符' }
Push-Location nds-web-templ
try { pnpm install --frozen-lockfile; CheckExit } finally { Pop-Location }
Set-Location nds-request-api-ae
pnpm install --frozen-lockfile
CheckExit
$run = 'win-01'
node scripts/run-templ-rl30-v3.mjs ../nds-web-templ $run build-only
CheckExit
```

准备命令从 templ 当前提交创建隔离宿主，核对归档和实际安装的 69 个客户端模块，生成 sample API，运行 vue-tsc 和两套 UI 的生产构建。结果在 `.workbuddy/dev16-alpha11-rl30-<批次>/`，含 candidate.json、prepare/pull/apply/typecheck/build 日志及每个 UI 的 build.json。两次浏览器测试可以复用这一批构建。使用浏览器的真实可执行文件；最低版测试请在独立测试环境仅访问本地夹具。

## 2. Windows RL30 浏览器执行顺序

1. Edge 119 和执行当天的 Edge 稳定版分别跑一轮，再对 Chrome 119 和 Chrome 稳定版各跑一轮。指定各自实际安装路径及独立测试版本。运行器同时核对可执行文件的产品版本与页面 UA。稳定版记录渠道来源、完整版本及日期。
2. Firefox 124 和执行当天的 Firefox 稳定版分别跑仅响应头与初始 SSE 字节两个条件。每次只启动一组，保留四组结果。macOS 曾在仅响应头条件超时，Windows 需独立观察。Safari 17.4 留给 macOS 原生环境。
3. 每个浏览器批次均自动跑 Naive、Ant Design 两套页面。记录任一 UI 的异常、失败步骤和退出码。缺版本、依赖安装失败或页面未运行时记“未验证”，保留环境故障。成功执行且断言不成立时登记具体样例“未达标”。

```powershell
# 保持在 AE 根目录。按机器情况设为该份 Edge 119 的实际路径。
$exe = Read-Host '输入 Edge 119 的 msedge.exe 完整路径'
$v = [regex]::Match((Get-Item -LiteralPath $exe).VersionInfo.ProductVersion, '\d+\.\d+\.\d+\.\d+').Value
if ($v -notmatch '^119\.') { throw "期望 119，实际为 $v" }
node scripts/run-templ-rl30-chromium-v3.mjs edge $v "$exe" $run
CheckExit
# 对 Edge 稳定版、Chrome 119、Chrome 稳定版分别读取对应 exe 的版本。
# Chrome 将 family 参数 edge 改为 chrome，稳定版用当天确认的完整版本校验。
$ff = Read-Host '输入 Firefox 124 的安装目录（含 application.ini 和 firefox.exe）'
node scripts/run-templ-rl30-firefox-v3.mjs "$ff" 124.0 headers-only $run
$headersExit = $LASTEXITCODE
node scripts/run-templ-rl30-firefox-v3.mjs "$ff" 124.0 initial-byte $run
$byteExit = $LASTEXITCODE
"Firefox headers-only=$headersExit initial-byte=$byteExit"
# 对稳定版重复两条命令，版本换为该安装的 application.ini 中的精确 Version。
```

每组输出独立的 `.workbuddy/dev16-rl30-<浏览器>-<版本>-*/summary.json`，以及两套 UI 的 network.json。验收时逐 UI 核对 36 次 HTTP、25 次 WS 握手、实例 32 MiB 上限、共享底层 64 B 计量 [64, 0]、卸载前保留 16 B、一次卸载后实例 destroyed、缓冲为零，服务端活动 HTTP/SSE/WS 均为零。失败轮应附 summary 中的 failure 及可用的服务端状态。RuoYi token 不参与这套确定性联合压力测试。[断言入口](../../tests/fixtures/templ-rl30-panel.vue.txt)

## 3. Windows 其余验收

| 范围 | Windows 要执行的场景 | 留证与判定 |
| --- | --- | --- |
| 安装与分发 | 在含空格路径的新 JS、TS 宿主分别从同一 tgz 安装，首次 prepare/invoke，auto/manual 启动，再卸载；验证已修改的宿主文件和非 AE 文件仍在 | 记录包摘要、锁文件、执行顺序、生成调用与卸载前后 diff。离线缓存、私有源分别记录前提与结果 |
| 生成与事务 | 本地样例执行 pull/diff/apply/generate；连续两次生成，复核换行、基线与文件摘要；在一次性副本验证文件占用、大小写冲突、中断恢复、并发锁及未知文件保护 | 附退出码、报告、恢复前后清单。已采用基线可重现，预览和只读生成不写基线 |
| 宿主与生命周期 | 双 UI 的开发启动、HMR、生产、真实生成 HTTP/错误提示；独立多实例与单实例多 origin 隔离；销毁、卸载及 SSR 宿主仅客户端装配 | 分别记录浏览器、模式、实际请求和资源归零。真实 RuoYi 鉴权单列，需要有效测试凭据 |
| 生产预算及长期资源 | 按原台账固定输入、预算、暖场和时长执行；对照静态、source、实验 lazy 与开启/从未开启 Network 的组 | 保存各轮原始测量、失败样本与判定依据；一次 RL30 压力通过只计该平台该样例 |

回传两个 Git SHA、tarball SHA、Windows 版本及架构、Node/pnpm/浏览器实际版本、日期、命令、逐 UI 结果与脱敏日志。提交精简结果及摘要，保留失败轮；个人路径、用户配置、浏览器 profile、真实凭据与 node_modules 留在本机。按平台和浏览器更新 RL30 矩阵，再在 E/AC 台账逐项关联证据。

## 修订记录

| 版本 | 日期 | 变更 |
| --- | --- | --- |
| v1.0 | 2026-11-25 | 首次冻结同包、双仓库、原生浏览器命令与 Windows 最终验收清单。 |
