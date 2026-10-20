# Mac 接续实施与验收清单

更新：2026-10-20。用途：在 Mac 取得本仓库后恢复开发并继续 V1 交付。前提：最终成果已提交到获授权的 GitHub 远端，Mac 已具备固定 Node/pnpm、Git 和 Chrome。当前没有执行 Mac 测试，以下未勾选项全部待办。

先读根 AGENTS.md、README、memory/knowledge 索引、[当前任务](./current.md) 和 [范围说明](../development/v1-v2-scope-and-status.md)。V1 请求核心及 Windows/Linux 主要本地验收完成，完整治理/用户验收、真实 CI 与发行尚未闭合，V2 未实施，当前不含 Pont。

## 1. Windows 迁出清单

2026-10-20 进展：本仓库 main/dev 已上传用户明确目标并比对远端 SHA；提交/上传部分完成。以下项目用于后续增量复核，不表示 Mac、额外资料迁移、公开审查或 CI/发行已验收。首次上传检查点见 [当前任务](./current.md)。

- [ ] **H-01 成果提交**：检查 git status --short，复核本仓库修改与未跟踪源码/测试/配置/文档，提交需要迁移的完整成果。当前成果在 dev；main 不能假定已包含它，未提交文件不会被 GitHub 克隆带走。
- [ ] **H-02 远端确认与上传**：用户建仓后核对 URL、可见性及上传范围，完成审查和对应授权后推送需要的分支/tag。保留清理后的 Git 历史，不重新初始化或强制覆盖已有远端，不导入未清理参考源历史。
- [ ] **H-03 迁移标识**：记录实际远端、完整提交 SHA、分支、候选包 SHA256；Mac 按这些值核对，不猜 main/latest。
- [ ] **H-04 额外资料**：私下保留需要的原始验收日志/源资产/备份，先审查敏感内容；本仓库摘要中的 Windows 绝对路径并不表示原始日志已上传。不要把 node_modules、.quasar、dist、工具二进制、个人设置或凭据复制成源码。
- [ ] **H-05 共同候选包**：若要在 Mac 复验原 Windows/Linux 相同包，另带原 tgz；仓库克隆和重新构建都不能保证得到原来同一字节内容。

本机原包位于 F:/frameupdate/.workbuddy/nds-execution/artifacts/acceptance-formatted/quasar-app-extension-nds-request-api-2.0.0.tgz，大小 17934 bytes，SHA256：

```text
eb2aca03decfe8ddddc006e6afaa566588c70ef340fa357d363deb51ff0b817d
```

另存的私下迁移副本位于 F:/frameupdate/.workbuddy/nds-execution/mac-handoff-20261020/migration-artifacts.zip，仅含 tgz 与 SHA256SUMS，不在 Git 内。建议解压到两个仓库共同父目录下的 .workbuddy/nds-execution/artifacts/acceptance-formatted/，进入该目录运行 shasum -a 256 -c SHA256SUMS，预期 OK。该相对位置也满足配套宿主当前锁文件。

本仓库安装不需要这个外部 tgz，但“复验同一候选包”与配套宿主安装需要。自己的 pack:candidate 会生成新候选，必须另记 SHA256，不能覆盖旧验收结论。

## 2. Mac 恢复及本地验证顺序

在本仓克隆目录先设置用户指定的本地提交署名；不会修改全局身份，调用方业务工程保留自己的身份：

```sh
git config --local user.name natureworkds
git config --local user.email natureworkds@gmail.com
git var GIT_AUTHOR_IDENT
```

预期为 natureworkds <natureworkds@gmail.com>。克隆不带 Windows 的 .git/config；2026-10-20 已更正旧实施提交身份，历史 SHA 通过 [映射](../verification/author-attribution-20261020.md) 对应，不要合回旧 dev。

前提：Node 22.22.2、pnpm 10.29.2、Git 和 Chrome 可用，依赖源可访问；记录 node --version、pnpm --version、macOS 版本、uname -m 和浏览器版本。Apple Silicon 与 Intel 的结果分别注明；当前两者均未验收。继续使用 app-vite 3.10.2、Quasar 2.35.0、Vue 3.5.34 及已登记路径补丁，不借迁移静默升级工具链。

在 nds-request-api-ae 根目录依次执行：

```sh
pnpm install --frozen-lockfile
pnpm fmt:check
pnpm typecheck
pnpm check:governance
pnpm test:governance
pnpm test:runtime
pnpm build
pnpm test:distribution ../.workbuddy/nds-execution/artifacts/acceptance-formatted/quasar-app-extension-nds-request-api-2.0.0.tgz
```

预期各步退出码 0；prepare 先编译客户端再准备 playground；运行时现有 19 项全部通过；分发脚本核对真实包并验证独立含空格宿主的安装/prepare/types/exports/build、HTTP/SSE/WS、销毁/HMR、重复 invoke、uninvoke 留包及 remove 后用户文件/依赖保留和构建。浏览器使用本机 Chrome，9530/9531 需空闲，与宿主浏览器任务串行运行。

默认临时目录、大小写敏感路径、权限与子进程清理必须在 Mac 实测。失败时保留日志/退出码并定位，不用 --ignore-scripts、手改 node_modules 或取消补丁绕过。Windows Sass shim 问题仍按 MEM-0003 的“缓解、根因未知”处理，Mac 无警告不能证明 Windows 问题已根治。

后续需要测试当前源码新候选时，在根目录执行 pnpm pack:candidate，再对输出的 .workbuddy/ci-artifacts/quasar-app-extension-nds-request-api-2.0.0.tgz 执行 pnpm test:distribution <新包路径>。pack 目录须符合脚本的单包要求，不盲删旧证据；分别记录旧包重验和新包验收，若切换配套宿主还须审查其锁文件变化。

## 3. 待实施/验证台账

| 编号 | 优先级/性质  | 要做什么                                                                              | 完成标准/依赖                                                                             |
| ---- | ------------ | ------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| R-01 | P0 Mac 验证  | 完成安装、格式、类型、治理、19 项运行时、构建及同一候选全生命周期                     | 新增日期化 macOS 摘要，含平台/架构/提交/脏树说明、包 SHA256、命令、退出码、日志和未覆盖项 |
| R-02 | P0 基础集成  | 配合宿主验证运行时配置、显式初始化、反馈、卸载/HMR；重验根/core/sse/ws 消费           | 宿主启动与隔离协议通过，不扩称真实业务/Pont 链通过                                        |
| R-03 | P1 治理情景  | 完整三工具修改/约束/错误升级/跨会话矩阵                                               | 既有基础只读证据保留；记录 Mac 工具实际版本和任务结果                                     |
| R-04 | P1 托管 CI   | 真实运行 quality，单次 pack 后 Windows/Linux 下载同一 archive、校验 SHA256 再分发验收 | 保存 Actions run URL、提交、两平台结果和候选；当前工作流没有 macOS matrix                 |
| R-05 | P1 候选收口  | 最终提交/版本/tag、README/兼容/更新日志一致；公开清单、权属/许可证及历史审查          | 最终 main/tag 和实际质量结果对应；准备公开内容确认                                        |
| R-06 | 发行门       | 首次 npm 发布及全新 registry 消费验收                                                 | 用户完成账号/2FA与授权；重新核对包名/版本可用性；从 ae/ 按手册发布，不发布根 workspace    |
| R-07 | 发行验证     | 宿主/生成器切换公开精确版本，验证干净安装和使用                                       | 不能用本地 file 包通过代替 registry 验收                                                  |
| R-08 | 后续发行验证 | OIDC Trusted Publisher 配置及后续真实发版/provenance                                  | 不用重复发布同版本制造成功；模板存在不代表发行成功                                        |
| R-09 | V2 未实施    | 按冻结的登录/刷新/登出/401、分页/下载/加密/header/token 契约验证通用 hook/scheme      | 业务宿主提供测试接口/角色/数据；登录/权限/页面不进入请求包，认证中台方向为自研            |
| R-10 | 候选/未立项  | Pont 新生成支持                                                                       | 先决定是否需要，再设计模板、配置/生成目录、公开包路径及生成→构建→真实后端全链验收         |

## 4. GitHub / npm 接续注意

用户建仓后再核对实际 origin；若远端已经初始化内容，先比较历史，不直接 force push。上传需要的最终提交后才能在 Mac 克隆继续，GitHub 空仓库不是工作树备份。

quality 工作流只负责质量与候选，OIDC 仍是未启用模板。先审查 fork/仓库权限、分支/提交范围、Action 及依赖访问，再运行真实 CI；是否公开与何时 npm 发布分别按已确认节奏和授权处理。私有仓库的跨仓消费必须配置实际可用的最小读取方式，不能假设另一个仓库自动可读。

正式发布按 [分发手册](../development/distribution-and-release.md)：真实质量门、最终候选内容/权属确认、main/tag、维护者登录/2FA、已验收包发布、registry 安装；后续再验证 OIDC。Mac 本地通过不替代 Windows/Linux 门禁，也不自动表明发布 tag/公开资料合格。

## 5. 接手代理如何记结果

在 docs/verification 写入真实日期的 macOS 记录：机器架构、工具/浏览器版本、提交与未提交修改、包 SHA256、命令/退出码、日志、失败修复与未验证边界。摘要入 Git，完整日志与私有备份另行保留；原历史 Windows/Linux 记录不改名成 Mac 通过。

更新本页 H 勾选项、R 台账状态/证据和 current.md。任何不能执行的项写清原因、所需条件与下一步；不要把本次文档持久化或历史成功当成新测试。本轮仅检查交接文档格式/治理及迁移候选的复制/解包校验，未执行 Mac、托管 CI、npm 发布或真实业务联调。
