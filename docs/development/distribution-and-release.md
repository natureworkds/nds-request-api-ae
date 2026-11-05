# 分发验收与发布手册

## 文档修订记录

| 版本 | 日期       | 修订内容                                                                                  |
| ---- | ---------- | ----------------------------------------------------------------------------------------- |
| v1.1 | 2026-10-21 | 补充 AE 自有 OpenAPI CLI/生成 client 的分发定位，并区分原验收包与当前开发候选的验证证据。 |
| v1.2 | 2026-10-21 | 补充宿主新手指南入口，便于包消费者按场景选择接入方式。                                    |

固定 Node 22.22.2、pnpm 10.29.2，在仓库根 pnpm install --frozen-lockfile。根 prepare 先编译浏览器客户端，再准备 playground。AE main 为 JS CLI；浏览器 exports/core/sse/ws 和类型来自 dist/client。peer 只声明 app-vite ^3.10.2，实际兼容检查固定 app-vite 3.10.2、Quasar 2.35.0、Vue 3.5.34；宽 peer 不表示整个范围已验证。ky/Vue 运行时依赖由包自己承担。

AE 随包提供 `nds-api`，用于宿主开发/构建阶段从本地 OpenAPI/Swagger 文件或远端 URL 拉取规范、验证、保存快照、比较 operation 变化并生成 typed client。生成代码在应用构建时使用 AE 浏览器 runtime；运行中的应用不会拉取规范或动态重写 TypeScript API。当前命令工作流是 `pull`、`diff`、`generate`：开发者查看 diff 后自行决定是否生成。CLI 没有独立 approve 命令或强制批准快照门禁；兼容风险分类为有限规则。首次接入和方式选择见[宿主应用接入指南](./host-usage-guide.md)，CLI 支持及安全边界见 [AE 使用说明](../../ae/README.md)。

原 Windows/Linux 验收包在 Node 22 macOS 上完成了同包复验；它与当前 Templ 集成所用开发候选虽然版本号相同，但 SHA 与导出 API 不同。验证时必须按 [macOS 验收记录](../verification/macos-20261020.md)区分包，不可用其中一个包的结果代替另一个。

## 实际验证命令

    pnpm typecheck
    pnpm exec tsc -p tests/tsconfig.json
    pnpm test:runtime
    pnpm test:governance
    pnpm check:governance
    pnpm test:distribution
    pnpm test:distribution /absolute/path/previously-packed.tgz

最后一项验证显式指定的同一 archive，不重新打包。脚本在 workspace 外含空格新目录安装，检查 root/core/sse/ws 的实际 node_modules 来源、JS/声明、prepare/typecheck/build；重复 invoke、浏览器真实 HTTP/SSE/WS、destroy/HMR、uninvoke 留包、remove 后文件摘要/共享框架依赖与构建。测试驱动先迁移其自己的消费代码；AE uninstall 不修改用户 import，不宣称未迁移消费代码也能卸载后构建。

测试页和 mock 只在显式按钮触发后连接；浏览器使用同源代理和明确 CSP，没有绕过浏览器安全策略。脚本只结束本次创建的 dev PID 树，保留失败日志。连接端口 9530/9531 需空闲。安装时独立宿主没有源码 link/override、外部 fs.allow 或 AE 源树依赖。

## CI

quality 的 pack job 生成一个 tarball/SHA256，Windows/Linux matrix 下载同一 artifact，核对内容摘要再重复分发验收。CI 配置已写入，托管执行尚未发生；Linux 不由 Windows 本机结果代验。Action 固定官方 SHA，保留候选物 14 天。工作流不发布 npm。

## 首版人工发布（待账号和明确授权）

1. 完成 Windows/Linux、公开内容与权属检查；提交审阅后的 main、版本 tag，真实 CI 对应同一提交通过。
2. npm 包名/版本状态在发布前重新查询。使用 npm 11.5.1；维护者在终端 npm login 并本人完成 2FA，不把凭据写进仓库/聊天。
3. 仓库根 pnpm install --frozen-lockfile、类型、运行时/治理/分发测试；pnpm build:client。pnpm check:release --worktree 仅检查包元数据，不替代真正 tag/clean/main 门禁。
4. 设置 NDS_RELEASE_TAG=v2.0.0 后 pnpm check:release；要求 tag 指向 HEAD、HEAD 属于 origin/main、工作树干净，根/包/编译运行时版本一致，发布依赖无 file/link/workspace。
5. 在 ae/ 先 npm pack --dry-run 检查文件清单，再由维护者 npm publish <已验收tarball的绝对路径> --access public；记录公网包 integrity、来源提交和清单。当前未执行这两项公开动作。
6. 新的干净宿主只从 registry ext add，重复关键安装/协议/卸载测试；宿主/生成器切精确公网版本并重验，不能用本地候选记录替代。

## 后续 OIDC（待执行）

publish-oidc.yml.template 是未启用模板，必须在首版后配置 npm Trusted Publisher 的真实用户/组织、仓库、workflow 文件名和 npm Environment，再安装为工作流。npm 11.5.1 + Node 22.22.2、id-token:write、GitHub 托管 runner，环境审批和仓库变量 NDS_OIDC_ENABLED 是启用门。不得在 OIDC 发布步骤注入写 token。registry-url 可以使用，不作绝对禁止结论。

模板必须在同一 tag 跑质量门再发布；真实发版确认 provenance 后才记为 OIDC 已通过。修复发新版本，不能重发同一版本。旧 webinit/zy-theme 退役只写新仓库文档，旧目录只读。

## Pont 与可选模板

本 V1 从公开接口重写请求内核，不打包旧业务生成 API、旧 PontCore、pont-config 或旧脚本模板。通用 OpenAPI 生成由 AE 自有 CLI 提供；直接 http/useApi 不依赖 Pont。Pont custom template 可以作为旧项目的可选格式/接入适配，但不承担唯一的规范拉取、校验、差异提示和类型生成链路。任何适配都须使用公开输入、绑定 AE runtime 并经过独立验收。决策见 ../decisions/ADR-0002-distribution-boundary.md。

依据：[Node package entry points](https://nodejs.org/api/packages.html#package-entry-points)、[Quasar Index API](https://quasar.dev/app-extensions/development-guide/index-api/)、[npm Trusted Publishers](https://docs.npmjs.com/trusted-publishers/)、scripts/distribution 与 tests/browser-runtime.mjs。具体通过范围见 ../tasks/current.md。

发布一致性：使用 pnpm pack 生成并验证的 archive（包含 catalog 解析后的 manifest）；人工与后续 OIDC 都发布该同一归档。OIDC模板下载双平台通过的artifact、核对SHA256/版本/单包数量后，从ae/发布；不会在发布阶段另生成一份未经同包验收的供给。当前未启用模板或运行publish。
