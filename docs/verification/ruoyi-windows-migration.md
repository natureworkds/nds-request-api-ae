# RuoYi Windows 私密迁移包与真实联调

2026-12-03更新了external模式和Windows命令，实际本机结果见[前置复核](dev18-alpha12-windows-readiness-20261203.md)。

这份说明用于在原生Windows上继续测试冻结的AE alpha.12和templ双UI。包提供真实RuoYi后端JAR、MySQL逻辑备份、匹配的测试加密配置和恢复工具；不需要运行Soybean前端，也不需要在Windows重新编译Java项目。Windows实际结果仍须在目标机器产生，不能由本机验证推定通过。

## 包的边界

ZIP在AE的 `.workbuddy/windows-migration/` 中生成，不入Git。**它没有加密**，包含数据库账户数据/密码哈希、RSA配置、测试账户配置和内嵌配置的JAR，按私密文件传输、保存；不要放入Git、公开下载地址或回传证据附件。包校验摘要另存为同名 `.sha256`，应与ZIP分开核对。Git中只有脚本、脱敏模板和验证摘要。

| 路径 | 用途 |
| --- | --- |
| `backend/ruoyi-admin.jar` | 本机已验证的同一后端 |
| `database/ry-vue.sql` | 当前测试数据库的逻辑备份，包含结构和数据 |
| `backend/application-windows.properties` | 覆盖数据库/Redis连接与本机日志目录 |
| `secrets/database.env` | 新的隔离MySQL/Redis密码，非源容器密码 |
| `secrets/client.env` | 只提取Clientid、RSA公私钥和加密header配置 |
| `validation.seed.json` | 私密登录参数和路径配置种子，由setup生成local配置 |
| `compose.yaml` | MySQL8.4.9、Redis8.6，绑定127.0.0.1:13306/16379 |
| `manifest.json`、`verify-package.ps1` | 逐文件SHA256核对，不替代对交付来源的信任 |
| `setup-windows.ps1`、`restore-database.mjs` | 创建独立容器并流式恢复，目标库存在时拒绝覆盖 |
| `start-backend.ps1` | 可选手工启动后端，用Ctrl+C停止 |

Redis从新实例开始，不迁移旧会话或旧JWT。Windows重新登录，使用与后端匹配的Clientid和加密参数。测试样例目前断言用户为admin；修改测试密码应只编辑私密local配置。

## Windows准备与恢复

准备Node22.22.2、pnpm10.29.2、JDK21、Git和Docker Desktop的Linux容器环境，安装Chrome。两个Git仓库同级、均检出 `feat/nds-api-rebuild`，使用templ/vendor中的原alpha.12包，不重新打包。使用短目录，例如 `C:\work\nds-request-api-ae`、`C:\work\nds-web-templ`。

在两个仓库按冻结锁文件安装依赖。具体工程验收仍按[Windows总清单](dev18-alpha12-windows-handoff.md)执行；`.tgz`、`node_modules`和平台缓存不能从Mac直接替代Windows安装。

将私密ZIP及sha256文件保存到仓库外，在PowerShell先比较 `Get-FileHash -Algorithm SHA256 <ZIP>` 与交付摘要，再解压到 `C:\work\ruoyi-private`：

```powershell
Expand-Archive -LiteralPath '<私密ZIP路径>' -DestinationPath C:\work\ruoyi-private
Set-Location C:\work\ruoyi-private
java -version
node -v
pnpm --version
docker compose version
& .\verify-package.ps1
& .\setup-windows.ps1 -AeRoot C:\work\nds-request-api-ae
```

若本机执行策略阻止脚本，可用 `powershell -NoProfile -ExecutionPolicy Bypass -File .\setup-windows.ps1 -AeRoot C:\work\nds-request-api-ae` 仅对本次进程运行；不修改全局策略。浏览器不在标准目录时，额外传 `-Browser '实际chrome.exe或msedge.exe绝对路径'`。Edge及全部Windows浏览器组合仍待实测。

setup会创建 `validation.local.json`，按实际Windows位置配置templ。它先校验不可变包文件，再启动独立Compose项目并恢复数据库。SQL通过Node字节流送入容器，不用PowerShell文本管道重编码中文或BLOB数据。

**已有ry-vue库时恢复会拒绝**，包括先前恢复失败留下的部分库。不要删除已有库来强行继续；保留日志，确认对应的独立测试项目/卷，另建空环境再恢复。已成功恢复后不重复运行setup，直接执行测试。不要对不明确归属的Docker卷使用 `down -v`。

## 真实联调命令

先保持8080空闲；在AE仓库根目录执行：

```powershell
pnpm test:ruoyi-live -- --config C:\work\ruoyi-private\validation.local.json
if ($LASTEXITCODE -ne 0) { throw '生成API真实联调失败，保留.workbuddy日志' }
pnpm test:templ-ruoyi-live -- --config C:\work\ruoyi-private\validation.local.json
if ($LASTEXITCODE -ne 0) { throw '双UI真实联调失败，保留.workbuddy日志' }
```

默认spawn模式由脚本校验JDK21、启动JAR并读取/v3/api-docs，测试后只停止自己创建的Java和浏览器。8080被占用时明确失败，不接管现有进程。自动登录采用仅回环的本地测试配置并关闭验证码。

也可先运行包内 `start-backend.ps1`，再将私密local配置的 `backendMode` 改为 `external`。这种模式仅消费已有服务，无需客户端安装Java或提供jar/springConfig；旧配置中的这些字段会被忽略。结果中的jarSha256为null，远端运行工件身份保持未验证。运行地址只允许127.0.0.1的HTTP服务。

两个测试分别在配置output下创建 `api`、`templ` 目录，不覆盖已有结果。复跑使用新的 `--output .workbuddy/windows-ruoyi-run-02`。输出必须在AE/.workbuddy中；后端日志、浏览器profile、登录配置和数据库保持本地，不提交。

如需手工调试templ开发页面，在运行中的后端之外另开终端，到templ目录设置 `$env:NDS_RUOYI_PROXY_TARGET='http://127.0.0.1:8080'` 后运行 `pnpm exec quasar dev`；生成API继续使用 `/ruoyi/`。生产联调入口已自带同源代理，不依赖开发代理。

真实API入口重新pull/apply并做strict类型检查与浏览器鉴权；templ入口复制干净宿主的受控文件到隔离副本构建双UI，原宿主不被类型生成器改写。Windows使用junction连接已安装依赖，通过Node执行pnpm入口，不依赖shell执行pnpm.cmd。共享登录助手使用本地client.env，不再依赖Mac的Soybean路径。

## Windows复用Mac后端

已有Mac后端时，可通过SSH本地转发使Windows继续使用回环地址。前提为Mac上已经运行后端、SSH允许登录，且测试账户和客户端加密参数与该后端匹配。本轮只在Mac验证external调用，Windows到Mac的网络和SSH转发仍未验证。

Windows另开PowerShell保持以下命令运行，将占位符替换为实际值。先核对SSH主机指纹来源，再连接。

```powershell
ssh -N -o ExitOnForwardFailure=yes -L 127.0.0.1:18080:127.0.0.1:8080 <Mac用户名>@<Mac局域网IP>
```

私密validation.local.json使用 `backendMode: "external"` 和 `baseURL: "http://127.0.0.1:18080"`，删除jar、springConfig、java字段；保留clientEnv、templ、browser、output、login。clientEnv含匹配的Clientid/RSA配置，通过私密渠道提供。只有复用Mac后端时，Windows可以省去JDK、Docker和数据库恢复。结束测试由Windows关闭隧道，由Mac服务所有者停止后端。

先执行 `Invoke-RestMethod http://127.0.0.1:18080/v3/api-docs` 确认文档，再按上面的两条pnpm命令运行。结果应为external、owned=false、jarSha256=null。有效token与登出必须由实际请求证明；记录“Windows客户端→SSH→Mac后端”拓扑，Windows原生JVM/数据库恢复继续未验证。

## 结果回传与停止环境

记录Windows版本/架构、Java/Node/pnpm/浏览器实际版本、两个仓库HEAD、冻结tarball与JAR摘要、逐项通过/失败和未验证边界。只回传脱敏汇总，不回传ZIP、SQL、client.env、validation.local.json、私密后端日志、浏览器profile或JWT。

完成后，在私密包目录执行 `docker compose stop` 停止本包服务并保留卷，以便定位问题；它不影响源MySQL/Redis。Java由测试脚本清理，external模式则由启动者停止。

## 如何重新制作包

本机制作命令（需已有Docker源容器rymb-mysql、当前JAR、匹配的客户端配置和Python3；这些制作条件不要求安装在Windows）：

```sh
pnpm handoff:ruoyi -- --credentials .workbuddy/export-credentials.local.json
```

credentials为本地JSON，结构 `{"login":{"tenantId":"<本地租户>","username":"<本地测试用户>","password":"<本地密码>"}}`，不提交Git。可用 `--jar`、`--mysql`、`--client-env` 指定来源。数据库导出是single-transaction逻辑备份；以实际恢复及真实请求结果验证可用性，不把文件存在当作备份成功。生成目录使用新随机后缀，失败包不覆盖。

完整配置字段见[脱敏模板](../development/ruoyi-live-config.example.json)。路径相对于私密配置文件，output相对于AE根目录；java默认为JAVA_HOME/bin/java.exe或PATH中的java，browser为空时检查Windows常见Chrome目录。支持UTF-8 BOM配置。

## 修订记录

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.1 | 2026-12-03 | external免JAR/JDK与SSH回环复用步骤；远端工件身份和Windows实际运行继续未验证。 |
| v1.0 | 2026-12-01 | 新增私密JAR/数据库/配置交接、隔离恢复保护、跨平台真实联调及Windows待验边界。 |
