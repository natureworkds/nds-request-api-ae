# NDS Request API AE

独立 Quasar App Extension：HTTP、SSE、WebSocket 和显式初始化。当前为 2.0.0 本地候选，未发布 npm；Windows 与本机 Linux 容器的真实 tarball/浏览器协议/HMR 已验收，托管 CI 及发行门禁尚未完成。

阶段边界和完成清单见 [V1 / V2 范围与实施状态](docs/development/v1-v2-scope-and-status.md)：区分请求核心、基础宿主集成、业务联调与公开发行；当前 V1 没有 Pont，后续支持须单独设计和验收。

迁往 Mac 后按 [接续实施与验收清单](docs/tasks/mac-handoff.md) 恢复固定工具链、复验候选包并推进剩余交付；清单区分原包复验、新候选、托管 CI 与公开发行。

2026-10-18 更新：Linux 固定工具链、运行时与同一 tarball 完整生命周期已利用现有 Docker Desktop/WSL2 实测通过。OpenCode 子目录只读新会话已测试，三工具全矩阵、真实托管 CI 和公开发行仍待完成。下文旧 Linux 状态以 [本轮记录](docs/verification/environment-20261018.md) 为准。

## 开发

先看 [本仓库目录与功能编码要求](docs/development/directory-guide.md)，区分 ae 发布源码、playground 调试宿主和工程工具，并按公开接口、错误与生命周期契约扩展能力。

固定 Node 22.22.2、pnpm 10.29.2、create-quasar 5.0.32、app-vite 3.10.2 + 补丁、Quasar 2.35.0、Vue 3.5.34。pnpm 11 是待验证升级目标。

补丁解决的问题、在本仓库的安装链以及外部宿主的显式接入要求见 [patches 说明](patches/README.md)。发布 ae 包不会自动把根 workspace 的补丁配置写进调用方项目。

```sh
pnpm install --frozen-lockfile
pnpm test:runtime
pnpm typecheck
pnpm test:governance
pnpm check:governance
pnpm build
pnpm dev
```

根 prepare 先编译客户端，再准备 playground，避免干净工作树先访问不存在的 dist。playground 单独准备命令为 pnpm --filter playground quasar:prepare。此顺序已在新 workspace frozen 安装及独立含空格宿主安装验证。

## 使用与分发

参见 [包使用说明](ae/README.md)、[设计决策](docs/decisions/ADR-0001-request-runtime.md) 和 [当前状态](docs/tasks/current.md)。ae/ 是发布目录；playground 不发布。main 是 JavaScript CLI，包根/core/sse/ws 是编译后浏览器 ESM 与类型；boot 只注册版本/能力，不创建请求实例。

```sh
pnpm build:client
pnpm --dir ae pack --pack-destination ../artifacts
```

候选物须在 workspace 外干净宿主实际安装验证，不用 link 或源码依赖替代。完整候选已通过 Windows 与本机 Linux 容器含空格独立宿主的实际 HTTP/SSE/WS、销毁/HMR、重复 invoke、uninvoke、remove 后文件/依赖摘要与构建验收。首次公网发布由维护者 npm login + 2FA，从 ae/ 发布；后续 OIDC 单独配置和真实发版验证。

目标远端 natureworkds/nds-request-api-ae 已于 2026-10-20 上传 main/dev 并核对 SHA；最新成果在 dev，Mac 克隆使用 --branch dev。公开节奏为 AE 先公开。权属、许可证、公开内容与用户最终确认仍为发布门，不将 Git 上传或本地 tarball 视为 npm 发布。项目规则见 AGENTS.md。

具体流程见 [分发/发布手册](docs/development/distribution-and-release.md)；quality CI 配置为一次 pack 后双平台下载同一 SHA256，本轮上传后尚未核验 Actions 实际结果。OIDC 仅为未启用模板；本地 2.0.0 不代表已发布版本。
