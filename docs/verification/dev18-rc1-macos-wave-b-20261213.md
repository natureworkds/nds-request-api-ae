# macOS Wave B 验收报告（`3.0.0-rc.1`）

> 本报告记录 [rc1-closure-plan.md](../tasks/rc1-closure-plan.md) 中 **Phase 3 Wave B（5 浏览器能力/响应/同源 iframe/公共运行行为、SSR 双模式、RL01–RL44 与 5 浏览器 RL30、真实 RuoYi-Vue-Plus 有效 JWT 与隔离 `nds-web-templ` 双 UI 联调）** 在唯一冻结候选 `3.0.0-rc.1` 上的实测结论，脱敏机器摘要见 [dev18-rc1-macos-wave-b-20261213.json](./dev18-rc1-macos-wave-b-20261213.json)。

## 用途与前提

- **用途**：在 macOS arm64 上覆盖全部 5 个本地浏览器（Chrome `119.0.6045.105` / `158.0.8127.108`、Firefox `124.0` / `161.0`、Safari `27.2`），使用与 Windows Wave D 和 macOS Wave A 完全一致的冻结 `.tgz` 归档，验证跨浏览器运行时、SSR、资源收敛矩阵及真实后端双 UI 联调。
- **冻结候选基线**：
  - 版本：`3.0.0-rc.1`（未重新打包、未修改 `ae/src/**`、`../nds-web-templ` 工作区零改动）
  - 归档 SHA256：`749340345183c628eaae487d152138157f81645819248641a555e92408c54fbe`
- **术语说明**：
  - **D1 拓扑**：按已批准决策 D1，Safari 27.2 `RL30` 采用 `--webdriver-shared --fresh-origin` 独立源与共享 WebDriver 会话执行。
  - **scratch 克隆**：将 `../nds-web-templ` 克隆至 `.workbuddy/rc1-wave-b-20261213/templ-scratch` 并仅在隔离克隆内锁定 `3.0.0-rc.1`，确保兄弟仓 `../nds-web-templ` 在 Phase 4 前保持完全干净。

## 已验证结果总表

| 验收项                                                           | 状态       | 实测指标                                                                                                                                                                                                                                              |
| ---------------------------------------------------------------- | ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 公共运行行为（认证双链/helpers/复杂模型）                        | 已验证通过 | Chrome `158.0.8127.108`：40 HTTP / 1 SSE / 1 ticket / 1 WS，结束活动连接全部归零                                                                                                                                                                      |
| 5 浏览器 23 项能力诊断                                           | 已验证通过 | Chrome 158/119、Firefox 124/161、Safari 27.2 全部 `23/23`（共 `115/115` 场景）                                                                                                                                                                        |
| 5 浏览器生成响应与错误模型                                       | 已验证通过 | 5 浏览器各 `11/11` 生成 HTTP 调用（共 `55/55`，含分页/Blob/204/多状态/404 守卫，结束 active 0）                                                                                                                                                       |
| 5 浏览器同源 `iframe` 与重连/ticket 销毁                         | 已验证通过 | 5 浏览器各 `19/19` 请求（共 `95/95`，含 Safari 27.2 单次全过，结束活动连接与待决 ticket 归零）                                                                                                                                                        |
| 5 浏览器 SSR 双模式（`dev` + `production`）                      | 已验证通过 | `test:platform`（12 HTTP / 2 WS）+ 5 浏览器原生 SSR 双模式全部 `dev:6, production:6`，服务端零 I/O 且结束归零                                                                                                                                         |
| `RL01–RL44` 完整资源矩阵                                         | 已验证通过 | 24/24 浏览器资源矩阵组全通过；安装包 Node 解析器与 `55/55` 生命周期用例全通过                                                                                                                                                                         |
| 5 浏览器 `RL30` 双 UI 联合压力                                   | 已验证通过 | Chrome 158/119、Firefox 124/161（`initial-byte`）、Safari 27.2（D1 `--webdriver-shared --fresh-origin`）Naive & Antd 全部通过；Firefox 124/161 只读 DMG 镜像已卸载                                                                                    |
| 真实 `RuoYi-Vue-Plus` 有效 JWT 鉴权与 `nds-web-templ` 双 UI 联调 | 已验证通过 | 8 wire 请求、`admin` / 9 路由、`AUTH_CREDENTIAL_MISSING`、`badClient -> AUTH_REJECTED`、`logout -> 401/AUTH_REJECTED`、`redactionVerified: true`；隔离 scratch 克隆 Naive & Antd 双 SPA 均 `200 / admin` 且登出失效，兄弟仓 `../nds-web-templ` 零改动 |

## 尚未验证范围

- 两组 180s 暖场 + 720s 观察（开启/关闭 Network 对照）与 360 次冷暖入口导航预算留待 **Wave C**。
- `Safari 17.4`、`Edge 119`、上游未补丁 `@quasar/app-vite@3.10.2` 11 条 `TS2307`、延期 `lazy` 入口、Safari 仅 DOM 移除边界及整夜自然 GC/RSS 按 D2 留待 Phase 4 Waiver ADR 正式签收。

## 文档修订记录

| 版本 | 日期       | 修订摘要                                                                                                                       |
| ---- | ---------- | ------------------------------------------------------------------------------------------------------------------------------ |
| v1.0 | 2026-12-13 | 首次落盘 `3.0.0-rc.1`（SHA256 `74934034…c54fbe`）macOS Wave B 全量跨浏览器、RL01–RL44 与真实 RuoYi 双 UI 验收报告与机器 JSON。 |
