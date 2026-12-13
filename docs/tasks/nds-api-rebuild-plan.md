# nds-api 新实现任务总表

> **2026-12-13 Gate 3 跨平台合龙完成（`v2.0.0`）**：单一冻结候选 `3.0.0-rc.1`（SHA256 `749340345183c628eaae487d152138157f81645819248641a555e92408c54fbe`）已完成 macOS Wave A/B/C 与 Windows Wave D 全量验收，并落盘 [ADR-0003 首期发布边界与豁免记录](../decisions/ADR-0003-rc1-release-waivers.md)。全部 `26/26` 实验（`E1–E26`）、`154/154` 验收标准（`AC-01–AC-154`）与 `18/18` 任务（`DEV-01–DEV-18`）已切换至 `已验收`（含显式签收的 W-01–W-07 边界）。历史逐日迭代流水已归档至 [nds-api-rebuild-plan-history-20261213.md](../archive/nds-api-rebuild-plan-history-20261213.md)。

## 1. 交付基线与证据入口

- **分支与候选**：`feat/nds-api-rebuild`，冻结包 `quasar-app-extension-nds-request-api-3.0.0-rc.1.tgz`（SHA256 `749340345183c628eaae487d152138157f81645819248641a555e92408c54fbe`），固定工具链 Node `22.22.2` / pnpm `10.29.2` / TypeScript `6.0.3`。
- **Gate 3 同包总证**：
  - [macOS Wave A](../verification/dev18-rc1-macos-wave-a-20261213.md)（回归 672/672、一致性审计、含空格安装生命周期、受控 Quasar 严格声明、枚举、E6–E26）
  - [macOS Wave B](../verification/dev18-rc1-macos-wave-b-20261213.md)（5 浏览器能力/响应/iframe/SSR、公共运行行为、`RL01–RL44`、5 浏览器 `RL30`、真实 RuoYi JWT 与双 UI 联调）
  - [macOS Wave C](../verification/dev18-rc1-macos-wave-c-20261213.md)（两组 180s+720s 长时堆对照双窗口平台期 + 360 次冷暖入口预算）
  - [Windows Wave D](../verification/dev18-rc1-windows-wave-d-20261213.md)（原生 Windows x64 离线安装/CLI、受控严格声明、SSR 双模式、真实 RuoYi 双 UI、Chrome/Edge `RL30`）
  - [ADR-0003 首期发布边界与豁免记录](../decisions/ADR-0003-rc1-release-waivers.md)（W-01–W-07 显式签收）
- **机器台账**：[nds-api-rebuild-acceptance.json](./nds-api-rebuild-acceptance.json)（`v2.0.0`：`26/26` 实验 `已验收`，`154/154` AC `已验收`）。

## 2. 任务总表（`DEV-01`–`DEV-18`）

| 任务   | 依赖     | 交付内容与终态证据                                                                                                                                              | 状态   |
| ------ | -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| DEV-01 | —        | 新分支、保留清单、分批设计基线及完整任务矩阵可追溯                                                                                                              | 已验收 |
| DEV-02 | 01       | 工具链与 E1–E5/E17/E18 前置验证（[E1/E5](../verification/dev02-alpha13-e1-e5-ruoyi-20261207.md)、[Wave A](../verification/dev18-rc1-macos-wave-a-20261213.md)） | 已验收 |
| DEV-03 | 02       | 请求实例、HTTP 核心、错误体系、取消、队列/资源与重定向阻断（Wave A/B/D）                                                                                        | 已验收 |
| DEV-04 | 02       | 严格配置、file/url、Swagger2/OAS3/自定义 JSON v1、受限引用与来源映射（Wave A/D）                                                                                | 已验收 |
| DEV-05 | 03/04    | 实际 Orval 生成、mutator/bind、静态/source/工厂与严格生成类型（Wave A/B/D）                                                                                     | 已验收 |
| DEV-06 | 04/05    | 正式七命令（`init/check/pull/diff/apply/discard/generate`）与 source planner（Wave A/D）                                                                        | 已验收 |
| DEV-07 | 06       | 方向性变化报告、枚举值空间比较、多 servers 诊断、命名锁与双视角影响（Wave A/D）                                                                                 | 已验收 |
| DEV-08 | 06/07    | 宿主格式化、LF/manifest/文件所有权、项目锁与崩溃恢复、生成物强校验（Wave A/D）                                                                                  | 已验收 |
| DEV-09 | 03/05    | 双层认证链（要求链/材料链）、首期 scheme 与自定义 adapter（Wave A/B/D）                                                                                         | 已验收 |
| DEV-10 | 09       | 默认关闭刷新、single-flight、会话/版本 fencing、安全重放与有界失败记录（Wave A/B）                                                                              | 已验收 |
| DEV-11 | 08/09    | 含空格 JS/TS 安装/invoke、自动客户端 boot/manual、HMR/销毁/卸载保护与受控 Quasar 严格声明（Wave A/D + W-03）                                                    | 已验收 |
| DEV-12 | 10/11    | SSE/WS/ticket/关闭码、消费者与缓冲隔离、解析恢复与服务端契约（Wave A/B）                                                                                        | 已验收 |
| DEV-13 | 10/11    | 保序批量、显式去重、操作上下文与 E9 双进程持久化幂等闭环（[E9](../verification/dev13-e9-durable-idempotency-20261207.md)、Wave A）                              | 已验收 |
| DEV-14 | 05/09    | 宿主可选业务策略/局部覆盖与高级 `unwrap` 投影，默认原样返回（Wave A/B）                                                                                         | 已验收 |
| DEV-15 | 08/11    | `../nds-web-templ` 锁定 `3.0.0-rc.1`、双 UI 构建与真实 RuoYi 有效 JWT/登出联调（Wave B/D）                                                                      | 已验收 |
| DEV-16 | 12/14/15 | `RL01–RL44` 全矩阵、5 浏览器 `RL30`（含 Safari D1 拓扑）、两组 180s+720s 平台期与 360 次入口预算（Wave B/C/D + W-04/W-05/W-07）                                 | 已验收 |
| DEV-17 | 全部功能 | 5 浏览器能力/响应/同源 `iframe`/SSR 双模式/公共运行行为及跨平台验证（Wave A/B/D + W-01/W-02/W-06）                                                              | 已验收 |
| DEV-18 | 17       | 一致性审计（25 导出 / 8 `.d.ts` / 0 断链）、跨平台合龙、Waiver ADR、文档瘦身与可审阅本地交付（Wave A–D + ADR-0003）                                             | 已验收 |

## 文档修订记录

| 版本        | 日期                     | 修订摘要                                                                                                                                                                                 |
| ----------- | ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| v2.0        | 2026-12-13               | Phase 4 收口：基于 `3.0.0-rc.1` Gate 3 跨平台全绿证据与 ADR-0003，将 `DEV-01`–`DEV-18` 全部切换至 `已验收`，历史逐日流水归档至 `docs/archive/nds-api-rebuild-plan-history-20261213.md`。 |
| v1.0–v1.169 | 2026-11-05 至 2026-12-07 | 历史逐日修订记录完整保留于 [nds-api-rebuild-plan-history-20261213.md](../archive/nds-api-rebuild-plan-history-20261213.md)。                                                             |
