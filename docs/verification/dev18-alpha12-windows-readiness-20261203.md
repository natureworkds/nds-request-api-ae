# alpha.12 Windows执行前置复核

2026-12-03在macOS arm64、Node22.22.2、pnpm10.29.2、Chrome158.0.8127.107完成本轮复核。冻结包SHA256为 `f612f3387fc3ec71e0f019d378a65e4eb35a06ca20f58908b4354fd931826590`。本轮修改验收工具和交接说明，SDK候选继续使用同一alpha.12。[机器摘要](dev18-alpha12-windows-readiness-20261203.json)保存白名单结果及原始证据摘要。

## 已修正并复验

| 事项 | 实际结果 |
| --- | --- |
| 外部后端配置 | external无需JDK/JAR/Spring配置，旧配置的后端文件字段忽略。spawn继续校验启动资料并计算实际JAR摘要。不存在的浏览器或目录在预检拒绝。 |
| 真实生成API | 从实际RuoYi文档pull/apply、strict类型、生产bundle与71模块包审计通过。Chrome8HTTP覆盖有效用户、缺凭据零发网、错误Clientid、登出后AUTH_REJECTED及JWT脱敏。 |
| templ双UI | 隔离源码副本构建，Naive/Antd各5次代理HTTP。有效用户code200，登出后AUTH_REJECTED。原templ工作区干净。 |
| 服务归属 | 两次客户端测试结束后外部服务仍可读取OpenAPI。结果均external、owned=false、jarSha256=null。外部服务工件身份未验证。编排拥有的Java在最终结束时停止。 |
| RL30候选选择 | Windows命令补显式alpha.12，历史默认alpha.11的执行入口保留。实际同包pull/apply、vue-tsc和双UI生产构建通过，69个运行模块逐字节一致。 |
| RL30真实Chrome | 两UI各36HTTP/25WS，活动计数各[0,0,0]；32MiB实例预算、64B共享存储计量[64,0]、卸载前16B和卸载后destroyed/0B通过。 |
| 审计 | 默认只输出结果，--output新文件拒绝覆盖，记录实际时间和环境。25项入口、8份公开声明与冻结归档一致，台账v1.141共141个证据路径零缺失。历史12/01报告摘要保持 `d8d2924836fd97383773464361d77f250d8c0d76d46cb40a36775a124e83725b`。 |
| 定向回归 | `node --test tests/ruoyi-handoff-v3.test.mjs tests/templ-rl30-browser-v3.test.mjs tests/dev18-audit-v3.test.mjs` 七项通过，日志位于 `.workbuddy/dev18-readiness-tests-20261203.log`。 |

真实后端由编排单独持有，客户端配置没有JAR和JDK字段。拓扑是本机客户端到本机回环服务，Windows经SSH连接Mac仍待目标机器实测。复用上次独立Compose卷，仅启动该项目验证，结束后停止该项目服务并保留卷。

治理硬门禁和治理单测通过，保留4项既有拆分提示。代码格式、文档本地链接和git diff --check随本轮提交核对。

## 保留的失败和边界

缺失Firefox可执行文件的合成反例在修前导致未处理拒绝、退出1且没有summary，目录 `.workbuddy/dev16-rl30-firefox-124.0-u7864P` 保留。修后同条件仍退出1，但两UI都记录ENOENT并清理夹具，结果 `.workbuddy/dev16-rl30-firefox-124.0-9bmC7e/summary.json`。这是启动失败留证验证；本轮真实Firefox验收仍未执行。MEM-0179记录根因及修复。

首次定向回环单测受沙箱EPERM限制，获授权后四项通过，本轮合并回归七项通过。原始执行记录保留，环境限制和SDK结果分别记录。

Windows原生PowerShell、JVM/数据库恢复、junction、taskkill进程树及完整浏览器矩阵未验证。部分boot/HMR、能力与iframe执行器仍使用Mac路径，须在Windows入口适配后实测。RL30完整平台维持未验证，矩阵保持43项达标、0项未达标、1项未验证；DEV-11/16/17/18继续开发中。保留Safari DOM-only历史反例、Quasar上游11条TS2307及lazy延期。

## Dot接续入口

按[Windows总手册](dev18-alpha12-windows-handoff.md)执行版本校验、构建审计、安装生命周期与显式alpha.12 RL30。复用Mac后端时按[迁移说明](ruoyi-windows-migration.md#windows复用mac后端)设置external及SSH回环转发。每次使用新结果目录，私密配置、JWT、SQL和后端日志保存在本地。

## 修订记录

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.0 | 2026-12-03 | external、审计防覆盖、RL30启动留证修复及冻结alpha.12本机真实调用与联合压力复验；明确Windows和网络拓扑待验。 |
