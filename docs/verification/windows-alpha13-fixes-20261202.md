# Windows 锁与 SSE 修复验收 · alpha.13

本报告接续[alpha.12 Windows失败记录](windows-alpha12-20261202.md)。用途是核对两个已定位问题的正式修复及同一新安装包实测。**本次修复专项通过；完整平台验收没有关闭。** [机器证据](windows-alpha13-fixes-20261202.json)记录28份原始文件摘要，原始运行目录留在AE的`.workbuddy/`。

## 候选与环境

2026-12-02，原生Windows x64，Node22.22.2、pnpm10.29.2。新候选为 `3.0.0-alpha.13`，本地归档：`.workbuddy/ci-artifacts/quasar-app-extension-nds-request-api-3.0.0-alpha.13.tgz`。

SHA256：`0bcf777d42a9f67596969454a161f8c599068bf412b97b5889f05851f1b34aff`。

已核对归档、实际安装文件与当前源码的CLI/客户端字节一致。旧alpha.12归档SHA256仍为 `f612f3387fc3ec71e0f019d378a65e4eb35a06ca20f58908b4354fd931826590`，没有覆盖、重打或把其失败改成通过。没有推送、发布或运行托管CI。同级templ工作区保持不变。

## 1. Windows项目锁修复

[project-lock-io.js](../../ae/src/cli/project-lock-io.js)统一处理Windows `EPERM/EACCES/EBUSY` 的瞬时锁文件冲突：最多8次短等待，每次不超过10ms，获取锁时计入同一原始截止时间并响应取消。[project-lock.js](../../ae/src/cli/project-lock.js)对读取、状态发布和自有锁清理使用该策略；[local-files.js](../../ae/src/cli/local-files.js)只提供显式发布包装入口，普通事务写入不会自动重试。

每次发布重试重新检查路径；异常锁内容、符号链接、版本或所有权不匹配仍拒绝。原始读取错误保留为cause，公开诊断不回显私密内容。取消/超时后仍用独立短预算清理自有记录，不抢占或删除其他活跃进程的锁。

| 验证 | 结果 |
| --- | --- |
| 全量源码回归 | 668项：667通过、0失败、1跳过；唯一跳过是POSIX FIFO，未冒充Windows命名管道验收。原先失败的四进程互斥项通过。 |
| 锁策略与SSE服务定向测试 | 5/5通过，覆盖瞬时恢复、持续拒绝有界退出、非法记录不重试、统一期限、取消、实际HTTP首帧及精确LF计量。 |
| 实际alpha.13安装包压力 | 32轮×4进程×8次获取，共1,024次临界区成对互斥检查全部通过，轮末锁目录为空。 |
| 安装包所有权与恢复 | 活跃持有者保留、等待超时、取消等待者、损坏锁字节保留、强杀持有者后恢复全部通过。 |
| 治理与元数据 | 治理测试10/10；包/运行时版本预检通过；Git/tag/发布检查未执行。 |

上轮隔离原型的4轮/16轮/32轮结果仅用于定位，本轮正式结果来自新tarball实际安装目录，没有用原型替代候选验收。

## 2. SSE首帧契约

本仓SDK为客户端，不能替服务端发送响应体。正式修复在验证服务落实后端契约：压力模式默认立即发送并刷新首帧，正常流使用 `: ready\n\n` 注释；两个精确字节边界样例使用原有预发送LF，并在后续控制指令中确认已发送，避免重复数据污染32MiB/共享底层计量。

`initialSseByte:false`明确保留headers-only条件，不取消SDK超时或提前伪报连接成功。[可复用契约说明](../knowledge/windows-lock-and-sse.md)列出真实后端首帧、心跳及代理刷新要求。RuoYi真实联调验证的是HTTP鉴权，并未声称已给仓库之外的生产SSE服务部署配置。

新增 `test:sse-handshake` 直接审计并消费实际安装包，严格编译浏览器探针，分别验证：仅响应头、立即注释首帧、延迟300ms首帧；正常流仅交付后续business业务事件，注释不会成为业务事件，结束活动SSE为0。

| 原生浏览器 | 安装包SSE对照 | Naive/Ant Design Vue RL30 |
| --- | --- | --- |
| Chrome119.0.6045.105 | 三条件符合预期，注释不交付 | 双UI通过 |
| Chrome158.0.8127.88 | 三条件符合预期，注释不交付 | 双UI通过 |
| Edge158.0.4370.45 | 三条件符合预期，注释不交付 | 双UI通过 |
| Firefox124.0 | 首帧/延迟通过；headers-only在1200ms总期限附近报API_TIMEOUT | 双UI通过 |
| Firefox161.0 | 首帧/延迟通过；headers-only在1200ms总期限附近报API_TIMEOUT | 双UI通过 |

headers-only在Firefox上仍是异常服务条件；这次验证其超时保护符合预期，不把alpha.12原RL30超时反例改写为通过。默认首帧下，5浏览器×2UI共360HTTP/250WS；逐UI均36HTTP/25WS、32MiB边界、共享`[64,0]`、卸载前16B、显式卸载后destroyed及服务端活动连接归零。

## 3. 同包宿主和真实后端

同一alpha.13在新含空格JS/TS宿主完成安装、生成、类型/生产构建和生命周期验收：自动boot、HMR、manual与销毁共16HTTP；真实卸载后各21文件受保护，卸载后的生产构建通过，session为finished。

templ在AE `.workbuddy/t13`隔离副本安装新候选。首次离线重算锁图丢失oxc-parser可选平台二进制；原失败日志保留。随后恢复原完整锁图，仅替换SDK归档身份/摘要，核对1,142个其他registry包条目不变，再按冻结锁安装并prepare通过。未补装无关依赖，也未修改同级templ。

真实联调入口复用原脚本，通过可选 `candidate.version/sha256` 选择冻结候选；不提供时仍为alpha.12，配置回归3/3通过。复用用户提供的JAR和已恢复的独立数据库，新建私密alpha.13配置及新结果目录：

- 生成API：8HTTP，公开/缺凭据零发网、有效登录读取admin与路由、错误Clientid拒绝、logout后raw401及策略AUTH_REJECTED、脱敏检查通过。
- templ双UI：各5HTTP，两个生产页面均通过有效token读取admin及真实登出失效闭环。

只输出脱敏结果。测试结束停止本包专属MySQL/Redis并保留卷；Java、开发服务和浏览器由各执行器清理。私密配置、SQL、密钥、JWT、后端日志和profile不入Git。

## 复跑方法

在AE根目录，固定Node22.22.2/pnpm10.29.2，使用新输出目录。先真实安装已冻结归档；不重新运行pack覆盖本候选。

```powershell
pnpm test:rebuild
pnpm test:install .workbuddy/ci-artifacts/quasar-app-extension-nds-request-api-3.0.0-alpha.13.tgz
pnpm test:installed-lock '<独立TS宿主>' 32
pnpm test:sse-handshake '<独立TS宿主>' firefox '<Firefox目录>'
node scripts/run-templ-rl30-v3.mjs '<隔离templ目录>' win13-next build-only alpha.13
node scripts/run-templ-rl30-firefox-v3.mjs '<Firefox目录>' 124.0 initial-byte win13-next alpha.13
```

`test:sse-handshake`的family也可用chrome/edge，最后参数传exe。`test:installed-lock`要求宿主内有vendor/request.tgz并完成依赖安装。RL30使用准备文件中的真实artifact路径，支持隔离宿主，不再固定从同级vendor读取新包。

## 剩余边界

本次关闭的是Windows锁竞争缺陷与默认SSE首帧问题。Edge119没有资源；alpha.13尚未重跑完整能力/响应/iframe/SSR平台矩阵、RL01–RL44、生产入口预算及两组720秒窗口，自然GC/RSS仍未验。原Quasar11条上游声明、lazy体积延期、Safari历史边界、四项POSIX合成原生程序错误及操作系统断网控制继续保留。DEV-11/16/17/18和完整E18不因本专项自动关闭。

## 修订记录

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.0 | 2026-12-02 | 记录alpha.13锁和SSE修复、同包压力/生命周期/真实RuoYi、失败夹具修正与剩余验收边界。 |
