# Mac 接续实施与验收清单

更新：2026-10-21。用途：在 Mac 接续本仓库并完成 V1 交付。Node 22 下原 Windows 候选包的 AE 分发验收已通过；当前候选的宿主生成器验收另见配套 Templ 记录。完整治理情景、成功托管 CI 与公开发行仍未闭合。逐项结果见下方状态列及 [macOS 记录](../verification/macos-20261020.md)。

## 版本修订记录

| 版本 | 日期       | 修订内容                                                         |
| ---- | ---------- | ---------------------------------------------------------------- |
| v1.1 | 2026-10-21 | 记录 Node 22 下原 Windows 候选包 macOS 分发验收结果及 API 边界。 |
| v1.0 | 2026-10-20 | 建立 Mac 接续实施与验收清单。                                    |

先读根 AGENTS.md、README、memory/knowledge 索引、[当前任务](./current.md) 和 [范围说明](../development/v1-v2-scope-and-status.md)。V1 请求核心及 Windows/Linux 主要本地验收完成；Mac 同包验收、完整治理情景、成功托管 CI 与发行尚未闭合。V2 认证/业务接入未实施；Pont 已进入 P1 评估和接入设计，不表示生成工作流已完成。

## 1. Windows 迁出清单

2026-10-20 进展：已获授权的 main/dev 基线已推送，远端 SHA 与本地核对一致；此项只覆盖已提交基线。本次工作树还有未提交修改，尚未进入该远端基线。最新 Quality run 的 pack job 成功，但 Windows/Ubuntu job 在 `check:commits` 处因无法读取新提交范围而失败，不能记作 CI 通过。首次上传检查点见 [当前任务](./current.md)。

- [x] **H-01 成果提交**：AE 改动已提交并推送 `dev`；验证基线为 `8a1b9533f9fd8b7c58f624a6a7c447c738c41e1e`。新文档修改仍需按当前任务提交流程处理。
- [x] **H-02 远端确认与上传**：`https://github.com/natureworkds/nds-request-api-ae` 的 `dev` 已推送并与本机提交一致；发行/可见性审查仍单独进行。
- [x] **H-03 迁移标识**：原 Windows/Linux 包 SHA256 `eb2aca03decfe8ddddc006e6afaa566588c70ef340fa357d363deb51ff0b817d`；当前 AE dev 候选 SHA256 `15dc8cca287873ae4ecbe17062b736b5015e34a6f76f0d0f458bca0329d8efc1`。两者均为版本 2.0.0，但内容不同；原包 macOS 验收通过，当前候选另用于 Templ 生成器验收。
- [~] **H-04 额外资料（部分准备）**：工作区已收到并校验仅含原 tgz 与 SHA256SUMS 的私下迁移 zip；需要的历史原始日志/备份仍须单独确认并安全保存。不要把 node_modules、.quasar、dist、工具二进制、个人设置或凭据复制成源码。
- [x] **H-05 共同候选包**：原 Windows/Linux tarball 已迁移至两个仓库共同父目录 `.workbuddy/nds-execution/artifacts/acceptance-formatted/`，SHA256SUMS 校验通过；AE 同包分发验收结果见 [macOS 记录](../verification/macos-20261020.md)。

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

状态说明：`[x]` 已完成，`[~]` 部分完成，`[ ]` 未完成。完成是指满足本行标准，不代表其他阶段也通过。

| 编号 | 状态 | 优先级/性质        | 要做什么                                                                              | 证据与剩余工作                                                                                                                                                                                                                                                                                                                  |
| ---- | ---- | ------------------ | ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R-01 | [~]  | P0 Mac 验证        | 完成固定工具链检查、安装、类型/格式/治理、运行时、构建及原候选完整分发生命周期        | Node 22.22.2 / pnpm 10.29.2 下 AE 回归和 SHA256 为 `eb2aca03…0b817d` 的原 tarball 分发验收通过；根目录 frozen install 的 prepare 最后因既有 Git hook 保护检查退出 1，待按 hook 管理契约解决后补验。详见 [macOS 记录](../verification/macos-20261020.md)。真实业务认证、托管 CI 和发行仍是独立待办。                             |
| R-02 | [x]  | P0 基础集成        | 宿主运行时配置、显式初始化、反馈、卸载/HMR；根/core/sse/ws 消费                       | 配套宿主 boot 明确初始化并注入错误反馈，unmount/HMR 调用 destroy；Windows/Linux 同一候选的独立宿主分发及 HTTP/SSE/WS/HMR 通过。证据见 [Windows](../verification/acceptance-windows.json) 与 [Linux](../verification/acceptance-linux.json)。Mac 本轮只复核两个开发服务 HTTP 200，没有重跑协议验收；不代表真实业务/Pont 链通过。 |
| R-03 | [~]  | P1 治理情景        | 完整三工具修改/约束/错误升级/跨会话矩阵                                               | 基础只读规则和记忆检索情景已完成；完整修改/情景矩阵仍未完成。见 [原生工具记录](../verification/native-tools-20261018.md)。                                                                                                                                                                                                      |
| R-04 | [~]  | P1 托管 CI         | 真实运行 quality，单次 pack 后 Windows/Linux 下载同一 archive、校验 SHA256 再分发验收 | [最新 run 39379836513](https://github.com/natureworkds/nds-request-api-ae/actions/runs/39379836513)：pack 成功，Windows/Ubuntu job 在 `pnpm check:commits` 因 `verify-ci-commits.mjs` 无法读取新提交范围而失败；双平台分发步骤被跳过。修复原因后须重跑至整体成功。工作流没有 macOS matrix。                                     |
| R-05 | [ ]  | P1 候选收口        | 最终提交/版本/tag、README/兼容/更新日志一致；公开清单、权属/许可证及历史审查          | 当前改动尚未提交；最终候选、公开审查和对应 main/tag 尚未闭合。                                                                                                                                                                                                                                                                  |
| R-06 | [ ]  | 发行门             | 首次 npm 发布及全新 registry 消费验收                                                 | 未发布；账号/2FA/明确发行授权和 registry 验收仍待完成。                                                                                                                                                                                                                                                                         |
| R-07 | [ ]  | 发行验证           | 宿主/生成器切换公开精确版本，验证干净安装和使用                                       | 未执行；本地 file 包不能代替 registry 验收。                                                                                                                                                                                                                                                                                    |
| R-08 | [ ]  | 后续发行验证       | OIDC Trusted Publisher 配置及后续真实发版/provenance                                  | 未实施；模板存在不等于发行通过。                                                                                                                                                                                                                                                                                                |
| R-09 | [~]  | V2 接入            | 按登录/刷新/登出/401、分页/下载/加密/header/token 契约验证通用 hook/scheme            | 通用 generated-client 注入节点和 P0 合成样本已添加；认证流程及真实业务契约/页面仍未实施。业务宿主需提供接口、角色和数据。                                                                                                                                                                                                       |
| R-10 | [~]  | P1 Pont 评估与接入 | 用 Pont 生成并经 custom template 接入 AE，形成 pull/diff/review/generate 工作流       | 用户已确认 Pont 优先评估；P1 对比已完成，AE generated-client 已实现。Pont custom template、生产配置、差异报告/友好提示和真实宿主链路仍未完成。见[架构评审](../development/zy-api-migration-architecture-review.md)。                                                                                                            |

## 4. GitHub / npm 接续注意

GitHub 远端已存在，origin 为 `https://github.com/natureworkds/nds-request-api-ae`。新增工作须先完成审查和提交，再按已有授权范围核对远端并决定是否推送；不直接 force push。远端基线不包含未提交工作树，GitHub 也不是工作树备份。

quality 工作流只负责质量与候选，OIDC 仍是未启用模板。先审查 fork/仓库权限、分支/提交范围、Action 及依赖访问，再运行真实 CI；是否公开与何时 npm 发布分别按已确认节奏和授权处理。私有仓库的跨仓消费必须配置实际可用的最小读取方式，不能假设另一个仓库自动可读。

正式发布按 [分发手册](../development/distribution-and-release.md)：真实质量门、最终候选内容/权属确认、main/tag、维护者登录/2FA、已验收包发布、registry 安装；后续再验证 OIDC。Mac 本地通过不替代 Windows/Linux 门禁，也不自动表明发布 tag/公开资料合格。

## 5. 接手代理如何记结果

在 docs/verification 写入真实日期的 macOS 记录：机器架构、工具/浏览器版本、提交与未提交修改、包 SHA256、命令/退出码、日志、失败修复与未验证边界。2026-10-21 原包验收结果已补入 [macOS 记录](../verification/macos-20261020.md)；完整运行日志与私有备份另行保留，原 Windows/Linux 记录仍保留其平台日期。

更新本页 H 状态、R 台账和 current.md。任何不能执行的项写清原因、所需条件与下一步；不要把历史成功或服务 HTTP 200 当成本次协议验收。本次只读复核了本地状态、已有验收记录及 GitHub Actions 结果，并确认开发服务；没有执行 Mac 产品测试、npm 发布或真实业务联调。
