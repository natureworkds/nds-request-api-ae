# NDS Request API AE

`nds-request-api-ae` 是面向 Quasar（`@quasar/app-vite`）与 Vue 3 应用的独立 App Extension，同时提供**浏览器请求运行时**（HTTP / SSE / WebSocket / 认证双链 / 有界资源控制 / 幂等与投影助手）与 **`nds-api` 本地 CLI 工具**（从 OpenAPI 3.0/3.1、Swagger 2.0 或自定义 JSON v1 拉取规范、生成强类型客户端并检测破坏性变化）。

> **当前交付状态（`3.0.0-rc.1`，2026-12-13）**：单一冻结候选 `quasar-app-extension-nds-request-api-3.0.0-rc.1.tgz`（SHA256 `749340345183c628eaae487d152138157f81645819248641a555e92408c54fbe`）已完成 macOS + Windows 跨平台 Gate 3 全量验收与 Phase 4 收口；未自动执行 `git push` 或 `npm publish`。历史逐日流水已归档至 [docs/archive/README-history-20261213.md](docs/archive/README-history-20261213.md)。

> **开发分支已进入 `3.0.0-rc.2` 目录调整验证。** 原 rc.1 的验收结论仅适用于原归档。查看[当前目录](docs/development/project-architecture-and-files.md)、[macOS 对照结果](docs/verification/rc2-domain-layout.md)与[Windows 验收报告](docs/verification/dev18-rc2-windows-verification-20261216.md)。

## 快速导航

| 你要做什么                   | 入口文档                                                                                                                                                                                     |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 在业务宿主中接入并使用本扩展 | [第三方入门教程（含架构/流程/时序图）](docs/development/third-party-onboarding-guide.md) · [包使用说明（ae/README.md）](ae/README.md) · [宿主接入指南](docs/development/host-usage-guide.md) |
| 了解目标架构与公开契约       | [实施架构与文档地图](docs/development/request-api-ae-target-architecture-proposal.md) · [配置 Schema](docs/development/request-api-ae-config-schema-v1.md)                                   |
| 查看最终交付状态与验收总表   | [当前状态](docs/tasks/current.md) · [任务总表](docs/tasks/nds-api-rebuild-plan.md) · [验收台账](docs/tasks/nds-api-rebuild-acceptance.json)                                                  |
| 查看首期已知边界与豁免签收   | [ADR-0003 首期发布边界与豁免记录](docs/decisions/ADR-0003-rc1-release-waivers.md)                                                                                                            |
| 参与本仓库开发与目录规范     | [工程架构与目录文件详解](docs/development/project-architecture-and-files.md) · [目录指南](docs/development/directory-guide.md) · [智能体工作约定](AGENTS.md)                                 |

## `3.0.0-rc.1` 跨平台验收总表（Gate 3）

全部 4 个波次均基于同一冻结归档 SHA256 `749340345183c628eaae487d152138157f81645819248641a555e92408c54fbe` 执行：

| 波次       | 平台        | 实测范围与结论                                                                                                                                                                                                                                  | 报告                                                                  |
| ---------- | ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| **Wave A** | macOS arm64 | `test:rebuild` 672/672、一致性审计（25 导出 / 8 `.d.ts` / 0 断链）、含空格 JS/TS 安装与完整生命周期、公开符号与类型反例、受控 Quasar 严格声明（`0/0/0/11`）、E3 枚举扩展与值空间比较、同包宿主实测 `E6/E9/E16/E19/E20/E21/E22/E26`              | [Wave A 报告](docs/verification/dev18-rc1-macos-wave-a-20261213.md)   |
| **Wave B** | macOS arm64 | Chrome 119/158、Firefox 124/161、Safari 27.2 能力诊断（115/115）、响应模型（55/55）、同源 `iframe`（95/95）、SSR 双模式（全归零）、公共运行行为、`RL01–RL44`（24 浏览器组 + 55 Node + 5 浏览器 `RL30`）、真实 `RuoYi-Vue-Plus` JWT 与双 UI 联调 | [Wave B 报告](docs/verification/dev18-rc1-macos-wave-b-20261213.md)   |
| **Wave C** | macOS arm64 | 两组 180s 暖场 + 720s 观察长时堆对照（`enabled` / `never-enabled` 四窗口全部 `observed-window-plateau`）+ 360 次冷暖入口导航（`static` / `source` 双达标，`lazy` 按 D2 延期）                                                                   | [Wave C 报告](docs/verification/dev18-rc1-macos-wave-c-20261213.md)   |
| **Wave D** | Windows x64 | `test:rebuild` 665/0/3（POSIX 跳过）、一致性审计、含空格离线安装/CLI、受控 Quasar 严格声明、原生 SSR 双模式、真实 RuoYi 双 UI、Chrome 158 & Edge 159 `RL30` 全绿                                                                                | [Wave D 报告](docs/verification/dev18-rc1-windows-wave-d-20261213.md) |

## 开发与验证命令

前置要求：Node `22.22.2`、pnpm `10.29.2`（在仓库根目录执行）：

```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm build:client
pnpm test:rebuild
pnpm test:runtime  # 含构建后的声明检查，test:runtime:v3 为同一命令的别名
pnpm check:governance
pnpm test:governance
```

打包独立候选（仅维护者在冻结新版本时执行，不在已冻结候选上重打）：

```sh
pnpm build:client
pnpm --dir ae pack --pack-destination ../artifacts
```

## 首期已知边界与豁免

首期发布显式签收的 7 项边界（`Safari 17.4`、`Edge 119`、上游 `@quasar/app-vite@3.10.2` 未补丁 11 条 `TS2307`、延期 `lazy` 入口、整夜自然 GC/RSS、Safari 仅移除 DOM 的 `iframe` 边界、非 SDK `MEM-0189`/`MEM-0215`）完整记录于 [ADR-0003](docs/decisions/ADR-0003-rc1-release-waivers.md)，所有历史失败记录均原样保留于 `docs/verification/` 与 `docs/memory/`。

## 文档修订记录

| 版本        | 日期                     | 修订内容                                                                                                                                                                   |
| ----------- | ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| v3.3 | 2026-12-19 | 补充 `3.0.0-rc.2` Windows 原生全量验收报告索引。 |
| v3.2 | 2026-12-16 | 标准运行时命令改验 v3 公开声明和运行时，保留旧版对照入口。 |
| v3.1 | 2026-12-15 | 增加 rc.2 目录调整与本机验证导航，保留 rc.1 验收基线。 |
| v3.0        | 2026-12-13               | Phase 4 文档瘦身：归档历史逐日流水至 `docs/archive/README-history-20261213.md`，保留新手友好的产品定位、开发命令、`3.0.0-rc.1` Gate 3 跨平台验收总表与 ADR-0003 豁免索引。 |
| v1.1–v2.127 | 2026-10-21 至 2026-12-07 | 完整历史修订流水归档于 [README-history-20261213.md](docs/archive/README-history-20261213.md)。                                                                             |
