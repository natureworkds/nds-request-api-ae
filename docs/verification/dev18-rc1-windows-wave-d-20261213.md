# Windows 原生 Wave D 验收报告（`3.0.0-rc.1`）

> 本报告记录 [rc1-closure-plan.md](../tasks/rc1-closure-plan.md) 中 **Phase 2（Windows 排雷与 RC 冻结）** 与 **Phase 3 Wave D（Windows 原生全量验收）** 在单一冻结候选 `3.0.0-rc.1` 上的实测结论，配套脱敏机器摘要见 [dev18-rc1-windows-wave-d-20261213.json](./dev18-rc1-windows-wave-d-20261213.json)。

## 用途与前提

- **用途**：验证冻结归档 `quasar-app-extension-nds-request-api-3.0.0-rc.1.tgz` 在原生 Windows x64 下的离线安装、CLI、严格类型、原生 SSR、真实 RuoYi-Vue-Plus 双 UI 联调与 Chrome / Edge `RL30` 表现，为 Gate 3 跨平台合龙提供可追溯证据。
- **运行环境**：Windows x64、Node `v22.22.2`、pnpm `10.29.2`、TypeScript `6.0.3`；外部 `RuoYi-Vue-Plus` 后端通过本机 `127.0.0.1:8080` 端口转发直连局域网 Mac 实例。
- **冻结候选基线**：
  - 版本：`3.0.0-rc.1`（Windows 缺陷修复提交 `5e8402e`，冻结版本号提交 `6667801`）
  - 归档 SHA256：`749340345183c628eaae487d152138157f81645819248641a555e92408c54fbe`（257,993 字节）
- **术语说明**：
  - **RL30**：资源收敛与防泄漏验收场景，在构建后的 Naive / Antd SPA 中并发执行 HTTP / SSE / WebSocket 压测并验证结束后活跃连接归零。
  - **受控 Quasar 严格声明审计**：使用 `tests/fixtures/quasar-full-types-profile` 补齐 Quasar 上游可选声明后，在 `strict: true` 与 `skipLibCheck: false` 下校验 SDK 与生成代码的零错误与 11 项反例命中。

## 已验证结果总表

| 验收项 | 状态 | 实测指标 |
|---|---|---|
| `pnpm test:rebuild`（修复提交 `5e8402e`） | 已验证通过 | `665 pass / 0 fail / 3 skip`（3 项为 POSIX 专用用例） |
| 一致性审计（`audit-dev18-alpha12-v3.mjs`） | 已验证通过 | 25 导出、8 `.d.ts`、71 客户端模块、171 证据路径 0 断链 |
| 含空格离线安装 / CLI / 构建（TS + JS 宿主） | 已验证通过 | `--offline` 安装、`quasar ext invoke`（3 次）、`nds-api pull/apply`、`typecheck`、`build` 与逐文件 SHA256 校验通过 |
| 受控 Quasar 严格声明审计 | 已验证通过 | `quasar: 0`、`positive: 0`、`worker: 0`、`negative: 11/11` |
| 原生 SSR 双模式（`dev` + `production`） | 已验证通过 | Chrome `158.0.8127.109`；`server-probe` 7 安全导入 + 4 生成导入、0 I/O、0 凭据读取、`API_PLATFORM_UNSUPPORTED`；`dev:6, production:6` 且活跃连接归零 |
| 真实 RuoYi API 联调 | 已验证通过 | 8 wire 请求、`admin` / 9 路由、`AUTH_CREDENTIAL_MISSING`、`badClient -> AUTH_REJECTED`、`logout -> 401/AUTH_REJECTED`、`redactionVerified: true` |
| `nds-web-templ` 双 UI 联调 | 已验证通过 | 使用独立 scratch 克隆（兄弟仓零修改）；Naive 与 Antd 双 SPA 均 `200 / admin` 且登出失效 |
| Windows 原生 `RL30` | 已验证通过 | Chrome `158.0.8127.109` 与 Edge `159.0.4402.55` 下 Naive / Antd 均 0 诊断错误 |
| 脱敏、治理与干净度 | 已验证通过 | 5 份联调结果/日志 0 凭据泄露；`check:governance` 通过、`test:governance` `10/10`；测试端口 `9560/9561/9570/9572` 无残留；`../nds-web-templ` 工作区干净 |

## 未验证范围（本机客观缺失环境）

- **Edge 119**：本机未安装，按 `D2` / Waiver ADR 在 Phase 4 显式登记边界。
- **Chrome 119、Firefox 124 / Stable、Safari 17.4 / 27.2**：本机未安装，由 macOS 端 Wave B 覆盖并在 Gate 3 汇总。

## 文档修订记录

| 版本 | 日期 | 修订摘要 |
|---|---|---|
| v1.0 | 2026-12-13 | 首次落盘 `3.0.0-rc.1`（SHA256 `74934034…c54fbe`）Windows 原生 Wave D 全量验收结论与脱敏机器摘要。 |
