# NDS Request API AE

独立 Quasar App Extension：HTTP、SSE、WebSocket 和显式初始化。当前为 2.0.0 本地候选，未发布 npm；Windows 真实 tarball/浏览器协议/HMR 已验收，Linux、托管 CI 及发行门禁尚未完成。

## 开发

固定 Node 22.22.2、pnpm 10.29.2、create-quasar 5.0.32、app-vite 3.10.2 + 补丁、Quasar 2.35.0、Vue 3.5.34。pnpm 11 是待验证升级目标。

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

候选物须在 workspace 外干净宿主实际安装验证，不用 link 或源码依赖替代。完整候选已通过 Windows 含空格独立宿主的实际 HTTP/SSE/WS、销毁/HMR、重复 invoke、uninvoke、remove 后文件/依赖摘要与构建验收；Linux 仍待执行。首次公网发布由维护者 npm login + 2FA，从 ae/ 发布；后续 OIDC 单独配置和真实发版验证。

目标远端 natureworkds/nds-request-api-ae 尚未创建/push；使用 main/dev、AE 先公开。权属、许可证、公开内容与用户最终确认仍为发布门，不将本地 tarball 视为已发布版本。项目规则见 AGENTS.md。

具体流程见 [分发/发布手册](docs/development/distribution-and-release.md)；quality CI 一次 pack 后双平台下载同一 SHA256，当前尚未实际触发。OIDC 仅为未启用模板；本地 2.0.0 不代表已发布版本。
