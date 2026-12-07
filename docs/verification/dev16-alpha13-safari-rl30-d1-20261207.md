# Phase 0 · alpha.13 按 D1 止损定界与 Safari RL30 独立源复验

本记录执行 [3.0.0-rc.1 加速验收与闭环执行计划](../tasks/rc1-closure-plan.md) 中的 **Phase 0**（已批准决策 **D1**）：立即停止针对历史 `PID 486/492` 的 `sudo /usr/bin/log config` 与 `diagnosticd` OS 内核日志追查，保留全部既有失败证据不变，改以批准的正式测试拓扑（`--webdriver-shared --fresh-origin`）在冻结 `3.0.0-alpha.13`（SHA256 `5f6f94854fcb96e8b900cba8f90a78fdca3f5b420dc5e28b1b90155ee1e94cea`）上完成 Safari 27.2 `RL30` 双 UI 联合压力实测。[机器摘要](dev16-alpha13-safari-rl30-d1-20261207.json) · [历史管理员交接](dev16-alpha13-admin-log-query-20261207.md)

## 用途与前提

- **止损定界（D1）**：此前多轮零 SDK 最小对照与 WebDriver 对照已证实，[MEM-0189](../memory/errors/MEM-0189.md) 与 [MEM-0215](../memory/errors/MEM-0215.md) 属于“普通浏览器同端口热切换两套不兼容 Vite `dist/` + macOS OS 日志流传输”的测试夹具与观测工具边界，非 `nds-request-api` SDK 缺陷；二者均保留原始出现次数（`9` 次 / `3` 次）与历史失败文件，不再继续追查 `sudo log` 或回填历史 `PID 492`，并纳入 Phase 4 Waiver ADR 正式签收。
- **前提与同包冻结**：`AE` 与 `../nds-web-templ` 两份 `3.0.0-alpha.13` tarball 均核对 SHA256 `5f6f94854fcb96e8b900cba8f90a78fdca3f5b420dc5e28b1b90155ee1e94cea`，未重打包，未改动兄弟仓。

## Safari 27.2 D1 拓扑实测结果

执行命令：`node scripts/run-templ-rl30-safari-v3.mjs joint-20261204 alpha.13 --webdriver-shared --fresh-origin`（产物目录 `.workbuddy/dev16-rl30-safari-vBgkLk`，Safari `27.2` / 官方驱动 `21625.2.8.18.4`，共享 WebDriver 会话已创建并真实 `DELETE` 停止）。

| UI      | 独立 origin              | HTTP / WS           | 默认接收上限 / 共享底层 / 卸载前缓冲      | 卸载后 SDK 与服务端状态                                       | 结果 |
| ------- | ------------------------ | ------------------- | ----------------------------------------- | ------------------------------------------------------------- | ---- |
| `naive` | `http://127.0.0.1:63922` | `36` HTTP / `25` WS | `33554432` B (`32 MiB`) / `64` B / `16` B | `retained: 0`, `active: 0`, `destroyed: true`, 服务端 `0/0/0` | 通过 |
| `antd`  | `http://127.0.0.1:63962` | `36` HTTP / `25` WS | `33554432` B (`32 MiB`) / `64` B / `16` B | `retained: 0`, `active: 0`, `destroyed: true`, 服务端 `0/0/0` | 通过 |

## 本机矩阵状态与未验边界

- **macOS `alpha.13` `RL01–RL44`**：在保留 [2026-12-04 原始矩阵失败记录](dev16-alpha13-rl-matrix-20261204.md) 原字节不覆盖的前提下，补充本次 D1 正式拓扑验证后，`alpha.13` macOS 本机 `RL01–RL44` 已覆盖 `44/44`。
- **仍保留未验证 / 边界**：Windows 原生平台（将在 Phase 2 / Wave D 验证）、`Safari 17.4` 与 `Edge 119`（无安装包，待 Phase 4 Waiver ADR）、`alpha.13` 长期堆与入口预算（待 Gate 2 后 Wave C 一次性执行）、有效 token 鉴权与 `DEV-16/17/18` 继续标 `开发中`。

## 修订记录

| 版本 | 日期       | 修订内容                                                                                                                                             |
| ---- | ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| v1.0 | 2026-12-07 | 执行 Phase 0：冻结 MEM-0189/MEM-0215 OS 日志追查并留证转 `mitigated`，完成 alpha.13 Safari `--webdriver-shared --fresh-origin` 双 UI RL30 通过验证。 |
