# Windows 原生全量验收报告（`3.0.0-rc.2`）

> 本报告记录冻结候选 `3.0.0-rc.2` 在原生 Windows x64 下的源码/运行时测试、分发安装、受控 Quasar 严格声明审计、原生 SSR、真实 RuoYi-Vue-Plus 双 UI 联调与 Chrome / Edge `RL30` 实测结论，配套脱敏机器摘要见 [dev18-rc2-windows-verification-20261216.json](./dev18-rc2-windows-verification-20261216.json)。

## 用途与前提

- **用途**：验证同一冻结归档 `quasar-app-extension-nds-request-api-3.0.0-rc.2.tgz` 在 Windows 原生环境下的完整兼容性与真实鉴权联调表现，同时在 [resource-matrix-candidate-v3.mjs](../../scripts/verification/resources/resource-matrix-candidate-v3.mjs) 登记 `rc.2` 候选摘要。
- **运行环境**：Windows x64、Node `v22.22.2`、pnpm `10.29.2`、TypeScript `6.0.3`；外部 `RuoYi-Vue-Plus` 后端通过本机 `127.0.0.1:8080` 端口转发直连局域网 Mac 实例（`GET /auth/code` 返回 `200`）。
- **冻结候选基线**：
  - 版本 / 基线提交：`3.0.0-rc.2`（`feat/nds-api-rebuild` @ `a716a35`）
  - 归档 SHA256：`18e896d869a1fdf22df28cae9a6e7ea397853050e038889f1af7f1ce8432ccc8`（252,155 字节，未重打）
- **术语说明**：
  - **RL30**：资源收敛与防泄漏验收场景，在构建后的 Naive / Antd SPA 中并发执行 HTTP / SSE / WebSocket 压测并验证结束后活跃连接归零。
  - **受控 Quasar 严格声明审计**：使用 `tests/fixtures/quasar-full-types-profile` 补齐 Quasar 上游可选声明后，在 `strict: true` 与 `skipLibCheck: false` 下校验 SDK 与生成代码的零错误与 11 项反例命中。

## 已验证结果总表

| 验收项 | 状态 | 实测指标 |
|---|---|---|
| `pnpm test:rebuild` | 已验证通过 | `667 pass / 0 fail / 3 skip`（共 670 项，3 项为 POSIX 专用用例） |
| `pnpm test:runtime` | 已验证通过 | `203 pass / 0 fail / 0 skip` |
| `pnpm check:cli` | 已验证通过 | `0` 错误 |
| `pnpm check:governance` / `pnpm test:governance` | 已验证通过 | 硬门禁通过、`11 pass / 0 fail` |
| `pnpm test:distribution <rc.2 归档>` | 已验证通过 | TS/JS 双宿主真实归档安装通过，`phase: "prepared"`，SHA256 一致 |
| 受控 Quasar 严格声明审计 | 已验证通过 | `strict: true` / `skipLibCheck: false`：`quasar: 0`、`positive: 0`、`worker: 0`、`negative: 11/11` |
| 原生 SSR 双模式（`dev` + `production`） | 已验证通过 | Chrome `158.0.8127.109`；`prepare:platform` 8 步命令通过，`server-probe` 7 安全导入 + 4 生成导入、0 I/O、0 凭据读取、`API_PLATFORM_UNSUPPORTED`；`dev:6, production:6` 且活跃连接归零 |
| 真实 RuoYi API 联调 | 已验证通过 | 8 wire 请求、`admin` / 9 路由、`AUTH_CREDENTIAL_MISSING`、`badClient -> AUTH_REJECTED`、`logout -> 401/AUTH_REJECTED`、`redactionVerified: true` |
| `nds-web-templ` 双 UI 联调 | 已验证通过 | 使用 `.workbuddy/templ-rc2` 独立副本（`../nds-web-templ` 零修改）；Naive 与 Antd 双 SPA 均 `200 / admin`、携带 `Authorization` 与 `Clientid` 并验证登出失效 |
| Windows 原生 `RL30` | 已验证通过 | Chrome `158.0.8127.109` 与 Edge `159.0.4402.55` 下 Naive / Antd 均 `0` 诊断错误（注：Chrome 首次运行 `antd` 遇一次 Windows 进程树关闭确认偶发超时，原现场保留，单独复跑全绿） |
| 脱敏与环境干净度 | 已验证通过 | 5 份联调结果/日志 `0` 凭据泄露；测试端口 `55456 / 55553 / 9560 / 9561 / 9570 / 9572` 无残留；`../nds-web-templ` 工作区干净 |

## 未验证范围

- **本机客观缺失浏览器**：Edge 119、Chrome 119、Firefox 124 / Stable、Safari 17.4 / 27.2（其中 Chrome 119 / Firefox / Safari 由 macOS 端覆盖，Edge 119 按既定豁免记录）。
- **Windows 端 720s 长时压测**：本轮未在 Windows 重跑（由 macOS Wave C 覆盖）。

## 文档修订记录

| 版本 | 日期 | 修订摘要 |
|---|---|---|
| v1.0 | 2026-12-16 | 首次落盘 `3.0.0-rc.2`（SHA256 `18e896d8…cc8`）Windows 原生全量验证结论与脱敏机器摘要。 |
