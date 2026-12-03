# alpha.12 Windows浏览器验收入口适配

已把 `269ac1d` 推送到 `origin/feat/nds-api-rebuild`，本地与远端跟踪SHA核对一致。前两次分别遇到HTTP/2 framing错误和HTTP/1.1低速超时，第三次HTTP/1.1推送成功。随后修改验收执行器，继续复用冻结alpha.12，SHA256为 `f612f3387fc3ec71e0f019d378a65e4eb35a06ca20f58908b4354fd931826590`。[机器摘要](dev18-alpha12-browser-entry-adapter-20261203.json)保存结果和原始证据SHA256。

## 已实现的入口

`scripts/native-browser-process-v3.mjs`集中处理浏览器路径和本次子进程。Chrome/Edge支持显式exe、NDS_BROWSER_EXE和Windows常见安装目录，指定文件无效时明确拒绝。Firefox支持Windows目录/firefox.exe以及原macOS app目录，从对应application.ini读取版本和BuildID，处理BOM/CRLF。CDP、iframe和RL30沿用同一节点，Windows关闭只针对本次拥有的PID树。

boot和生命周期套件支持profile.browser及BOM配置。安装夹具与能力协议夹具通过IPC通知结束，等待清理及状态写入后退出，避免Windows直接终止进程跳过清理。启动SSR辅助进程在Windows使用windowsHide，保留平台自有关闭方式。

能力验收增加显式 `--chromium <exe>`，Firefox共用跨平台启动。响应准备命令支持显式alpha.12，响应与iframe的依赖目录在Windows使用junction。报告采用执行日期与平台字段。具体配置、准备顺序、参数和退出码见[Windows手册](dev18-alpha12-windows-handoff.md#windows浏览器入口与准备顺序)。

## 本机实测

环境为macOS arm64、Node22.22.2、pnpm10.29.2、Chrome158.0.8127.107。实际执行使用同一冻结安装包，未重打候选。

| 验证 | 结果 |
| --- | --- |
| 定向回归 | 12/12通过，覆盖Windows含空格目录/exe映射、BOM/CRLF、无效显式路径、缺失浏览器单次拒绝、重复关闭与IPC正常退出。Windows路径测试在macOS执行，不代表原生Windows验证。 |
| 独立安装/boot | 新JS/TS含空格宿主首次prepare/invoke、生成与构建；显式Chrome路径完成4HTTP，状态正常stopped，随后finish完成卸载及保护。 |
| HMR/manual/卸载 | 第二组全新宿主，BOM profile实际可读；16HTTP、两种语言配置更新/迟到配置隔离/manual/隔离实例继续工作，最后自动finish为finished，各21个受保护文件。 |
| 能力 | CDP入口23项、native reporter显式Chromium入口23项通过；后者17HTTP/4WS，活动计数归零，IPC服务正常清理并写network.json。 |
| 响应 | 实际alpha.12生成、strict类型和生产bundle，11HTTP通过，active=0；覆盖分页、Blob、204、多状态和类型化错误。 |
| iframe | 四组真实调用，共19HTTP、10SSE GET、11ticket、9WS，活动SSE/WS和待决ticket归零。保留无额外诊断信号覆盖的正式场景。 |
| RL30 | 共用启动节点后重新跑双UI，各36HTTP/25WS、32MiB、共享存储[64,0]、显式卸载后destroyed/0B通过。 |

初次独立安装的apply被工具注入的Sites Git配置以 `FORMAT_GIT_ENV_UNSUPPORTED` 拒绝，失败会话 `.workbuddy/install-v3/3.0.0-alpha.12/run-1796310460558` 保留。后续仅在验收子进程使用既有 `localGitEnvironment` 核对并隔离已知Sites键，在新会话复验成功。原SDK门禁继续生效，详见[MEM-0162](../memory/errors/MEM-0162.md)。

治理门禁及10项治理单测通过，保留4项既有拆分提示；审计确认台账v1.142的142个证据路径零缺失、25项入口和8份声明与冻结包一致。首轮治理检查指出第三次事件索引缺详细记忆path，补齐后通过，未修改既有门禁。

## 未验证与后续执行

Windows原生Chrome/Edge/Firefox、taskkill、PowerShell、junction、SSR宿主准备和Windows→Mac SSH拓扑尚未实测。本轮真实Firefox二进制未运行，Windows路径和元信息处理仅有本机回归。手册已经提供Dot可执行的准备与命令，结果必须在目标机器独立产生。

本轮完成安装、boot与HMR的本机复验，未重新执行SSR页面服务器或全套Windows平台矩阵。RL30完整平台保持未验证，原矩阵43项达标、0项未达标、1项未验证；DEV-11/16/17/18保持开发中。Safari DOM-only历史反例、Quasar上游11条TS2307与lazy延期继续保留。

## 修订记录

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.0 | 2026-12-03 | 记录前提交推送、Windows浏览器路径与IPC/BOM适配及同alpha.12本机真实生成调用；目标平台仍未验证。 |
