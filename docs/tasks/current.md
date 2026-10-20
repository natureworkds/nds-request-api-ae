# 当前实施状态

## 提交署名更正：2026-10-20

- 用户指定 natureworkds <natureworkds@gmail.com>；本仓 12 个实施提交（含初始化）已更正作者/提交者，保留内容、说明、时间与历史关系。main 初始化 SHA 随之改变；旧、新映射及内容核对见 [署名记录](../verification/author-attribution-20261020.md)。
- 仅设置本仓本地 Git 身份并写入 AGENTS.md，Mac 克隆后按交接清单设置。远端以明确旧 SHA 的 --force-with-lease 同步，不覆盖别人新增提交；后文首次上传 SHA 为更正前历史，不表示协议或发行重验。

## GitHub 首次上传完成：2026-10-20

- main/dev 已成功非强制推送，远端完整 SHA 已重新核对一致。首次核对点：main=89a48f69a18afea92c549df247c5b973338b217f，dev=fd57a9e8f1d7d873dc4301639368ae37c0d99c2d；本记录随后形成新提交，最新 dev 以远端为准。已跟踪 origin 对应分支，当前工作分支 dev。
- Mac 克隆命令为 git clone --branch dev https://github.com/natureworkds/nds-request-api-ae.git。实际托管 CI 结果、Mac 验收和 npm/OIDC 发行仍未验证；下方未建仓/未推送是历史记录。

## GitHub 连接恢复：2026-10-20

- Git 直连仍失败，但本机系统代理 127.0.0.1:7890 可用；单次 Git 指定该代理后，本仓库明确目标的 ls-remote 退出 0 且无 refs，确认当时为空。网络阻塞解除，未修改个人/Git 全局设置。
- 按既有授权上传 main/dev；dev 包含最新成果。实际 push 后须比对远端完整 SHA，GitHub CI 结果单独判断，不包含 npm 发布、可见性变更或所有历史 refs 的上传。

## GitHub 推送授权与网络阻塞：2026-10-20

- 用户明确目标 https://github.com/natureworkds/nds-request-api-ae，已完成本机 Git Credential Manager 设备授权，并已授权 main/dev 推送；同范围无需重复授权，不包含 npm 发布或改变可见性。
- 本轮 GitHub 查询连接重置/443 超时，HTTP/1.1 重试仍失败，尚未执行 push。不能确认远端内容/默认分支、写权限或 CI 结果。接续时先重验 ls-remote 和远端历史，再非强制推送并比对完整 SHA；认证使用单次 manager 助手，不修改个人全局配置。

## 分批本地提交：2026-10-20

- 用户明确要求分批本地提交，明确远端地址提供后再推送；按目录治理/补丁说明、上游核验、跨平台与工具证据、范围及 Mac 交接四批整理。提交标识以 git log 为准，保留 dev，不改 main 或远端配置。
- 提交前全仓格式、治理硬门禁及 9 项治理/提交范围/目录回归通过；本轮没有重跑协议、浏览器、Linux 或 Mac 产品验收。
- 提交不代表已上传 GitHub，外部验收候选 zip 也不随 Git 提交；按交接清单另行迁移。较早“未提交成果”为本轮提交前快照。

## Mac 迁移交接：2026-10-20

- 用户将创建 GitHub 仓库后在 Mac 继续；已持久化 [Mac 交接清单](./mac-handoff.md)，记录 H/R 待办、Mac 命令、同包分发验证、真实 CI/发行和 V2 条件。未提交成果须复核提交/上传，当前 Mac 全部待验证。
- 原验收 tgz 已另存私下迁移资料并注明 SHA256；克隆源码或重新 pack 不等于拿到相同候选。无新远端创建、push、发布或 Mac 测试。

## 范围与状态复核：2026-10-20

- 本轮范围说明及导航完成格式化，本仓库治理硬门禁通过；以上为文档/治理检查，不代表协议、分发或产品测试重跑。

- 已整理本仓库独立的 [V1 / V2 范围与实施状态](../development/v1-v2-scope-and-status.md)：请求核心、宿主基础集成、同包 Windows/Linux 本地验收已完成；完整治理情景、全项目用户验收、真实托管 CI、registry 消费和发行仍待完成。V2 认证/业务接入未实施，页面/权限归业务宿主，不进入请求包。
- 当前 V1 不含 PontCore/旧生成模板或 pont-config；基础协议通过不代表 Pont 业务链通过。后续 Pont 支持需单列设计/验收，不自动算作已批准的 V2 必做项。本轮只核对既有证据，未重跑产品测试或执行公开动作。

## 最新补验：2026-10-18

- 官方 npm 最新 app-vite 3.10.3 已核对发布包完整性、源码差异及六组路径风格用例；扩展 Windows 路径问题仍存在，见 [上游核验](../verification/app-vite-upstream-20261018.md)。撤补丁升级的前提未满足，本次保留 3.10.2、兼容门禁与补丁，未改依赖/锁文件或宣称新版分发通过。

- 已补 [patches 详细说明](../../patches/README.md)：安装注入链、playground 与外部宿主的补丁前提、发布包不自动携带 workspace 政策；本次只读确认当前依赖与既有生成入口含修复，没有重跑分发或构建。

- 目录与编码要求按用户更正独立维护在本仓库；内容覆盖包源码、验证宿主及公开接口/错误/生命周期约束，不要求调用方采用其他仓库的目录结构。

- 已补 [请求工程目录说明](../development/directory-guide.md) 与根目录、ae/src、ae/src/client 边界检查；README、规则和治理入口已接入。治理测试 9/9 通过，见 [目录验收](../verification/directory-policy-20261018.md)；不包含本次协议或分发重验。

- 已完成 [配套架构图解](../knowledge/architecture-reading.md)：插件安装/构建/运行接入时序与 HTTP 内部调用，连同宿主整体/启动图共四图；源码溯源与 Chrome 图表检查通过。本次没有据此重记协议测试或发布验收。

- 已利用现有 Docker Desktop/WSL2 完成 Linux：固定工具链安装、19 项运行时、类型/构建/治理、同一候选 tarball 的真实完整生命周期通过，见 [补验记录](../verification/environment-20261018.md)。
- 用户已明确批准约定内容的模型只读验证；Codex 根/子目录独立会话均完成，AE 子目录正确检索 MEM-0003。OpenCode 根/子目录与新增政策情景完成；Cursor 输入仍受自动化限制，未提交提示。三工具全矩阵尚未完成，见 [原生工具记录](../verification/native-tools-20261018.md)。
- Cursor 宿主根目录手动验证已按用户提供结果复核通过；本工程 ae 子目录第二次新会话尚待结果，不能记作已通过。
- 最新：Cursor ae 子目录第二次结果已提供，父级规则及 MEM-0003 检索复核通过；三工具基础只读根/子目录验证范围完成，前述待验已解除。完整治理/修改情景与桌面自动化修复不包含在此结论中。
- 托管 Actions、registry 安装、账户/权属及公开发布仍待完成；不创建远端、不 push、不发布。以下 10-16 快照保留历史意义，Linux 当前状态以本节为准。

- HTTP/SSE/WS、配置/初始化、取消/销毁/资源池及双入口已实现；19项运行时/配置/生命周期、公开类型和CLI checkJs/playground类型通过。
- 最终2.0.0 archive在Windows独立含空格宿主的实际安装/prepare/exports/types/build、重复invoke、浏览器三协议/destroy/HMR、uninvoke留包、remove文件/依赖保留及构建通过；见../verification/acceptance-windows.json。
- CI一次pack/双平台共享archive/核验SHA256已配置，真实GitHub Actions和Linux未执行。
- main/dev仅本地，未创建GitHub仓库或联系AE远端；未push/npm发布。OIDC只有未启用模板，首版仍需维护者登录与2FA。
- V1不保留PontCore/旧业务模板，直接HTTP不依赖Pont；见ADR-0002。源仓库只读，未给旧仓库修复/回写。
- 下一阶段为Linux、权属/公开内容、账户/2FA、真实CI、首版及registry/后续OIDC；统一用户准备清单在工作区docs。

本地实现提交：76756ea914b1fc8bfedf9a00a19ae8de41b72d17（dev）；main保留初始化种子，未合入本候选/创建发布tag。详见../verification/checkpoints.json。

## 2026-10-16：A 方案历史清理

目标历史已按用户授权完成清理和逐提交核对；原始六仓库只读，不创建远端、不推送、不发布。AR-08 已加入入口/规范/模板，所有新写或修改文档须新手友好。范围、签名限制、复核与后续步骤见 [历史清理记录](../verification/history-cleanup.md)。Linux/托管 CI 等原有门禁仍待完成。
