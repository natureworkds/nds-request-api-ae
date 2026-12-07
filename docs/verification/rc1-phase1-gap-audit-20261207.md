# Phase 1 · 52 条待开发 AC 与 8 项薄弱实验只读审计

本报告由只读审计脚本 [audit-rc1-gaps-v3.mjs](../../scripts/audit-rc1-gaps-v3.mjs) 生成，逐条核对 [验收台账](../tasks/nds-api-rebuild-acceptance.json)（`v1.168`）中全部 `52` 条 `待开发` 验收标准及 `8` 项薄弱实验（`E6` / `E9` / `E16` / `E19` / `E20` / `E21` / `E22` / `E26`），所有关联的 `tests/` 用例与 `docs/verification/` 证据文件均已通过存在性校验。[机器审计 JSON](rc1-phase1-gap-audit-20261207.json)

## 审计总览（三分清单）

| 分类                                                    | 数量   | 说明与处理方式                                                                                            |
| ------------------------------------------------------- | ------ | --------------------------------------------------------------------------------------------------------- |
| **Bucket 1：已有源码/单测/局部报告证据待补链**          | **47** | 已有可追溯单测与验证报告，`待开发` → `开发中`（仍待 Phase 2/Wave A–D 同包闭环后方转 `已验收`）            |
| **Bucket 2：缺最终同包 (`3.0.0-rc.1`) 或 Windows 实测** | **5**  | `AC-52`、`AC-80`、`AC-90`、`AC-112`、`AC-154` 继续保留 `待开发`，明确纳入 Phase 2 与 Wave A/B/D           |
| **Bucket 3：真实 SDK 源码或夹具缺口**                   | **0**  | `E9` 双进程持久化夹具按 **D3 = A** 于 Phase 1 Step 6 补齐；当前未发现阻塞切换 `3.0.0-rc.1` 的未解源码缺陷 |

## Bucket 1（47 条可追溯 `开发中` 分组）

| AC 组                                 | 数量 | 已核实存在的覆盖单测与报告                                                                                                                                                                                                                                                |
| ------------------------------------- | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `AC-01`–`AC-12`, `AC-15`              | 13   | `tests/cli-v3.test.mjs`、`tests/operation-id-v3.test.mjs`、`tests/operation-id-cli-v3.test.mjs`；[operation-ids](rebuild-operation-ids-20261106.md)、[command-adoption](rebuild-command-adoption-20261106.md)、[E1/E5 实测](dev02-alpha13-e1-e5-ruoyi-20261207.md)        |
| `AC-31`, `AC-33`, `AC-34`             | 3    | `tests/format-host-v3.test.mjs`、`tests/format-v3.test.mjs`、`tests/candidate-v3.test.mjs`、`tests/transaction-v3.test.mjs`；[host-format](rebuild-host-format-20261106.md)、[candidate-manifest](rebuild-candidate-manifest-20261105.md)                                 |
| `AC-43`, `AC-44`                      | 2    | `tests/projection-runtime-v3.test.mjs`、`tests/projection-generated-v3.test.mjs`、`tests/projection-protocol-v3.test.mjs`、`tests/runtime-v3-http.test.mjs`；[projection](rebuild-projection-20261108.md)、[runtime-behavior](dev17-alpha12-runtime-behavior-20261201.md) |
| `AC-45`–`AC-51`                       | 7    | `tests/change-report-v3.test.mjs`、`tests/source-identity-v3.test.mjs`、`tests/direction-cli-v3.test.mjs`；[report-integrity](rebuild-report-integrity-20261105.md)、[direction-report](rebuild-direction-report-20261106.md)                                             |
| `AC-71`–`AC-79`                       | 9    | `tests/source-v3.test.mjs`、`tests/source-identity-v3.test.mjs`、`tests/generator-v3.test.mjs`、`tests/client-types-v3.test.mjs`、`tests/candidate-v3.test.mjs`；[source](rebuild-source-20261105.md)、[client-types](rebuild-client-types-20261107.md)                   |
| `AC-81`, `AC-82`, `AC-85`, `AC-88`    | 4    | `tests/cli-v3.test.mjs`、`tests/cli-boundaries-v3.test.mjs`、`tests/candidate-v3.test.mjs`、`tests/client-types-v3.test.mjs`；[command-adoption](rebuild-command-adoption-20261106.md)、[E1/E5 实测](dev02-alpha13-e1-e5-ruoyi-20261207.md)                               |
| `AC-144`, `AC-145`, `AC-147`–`AC-153` | 9    | `tests/runtime-v3-http.test.mjs`、`tests/sse-v3-runtime.test.mjs`、`tests/ws-v3-auth.test.mjs`、`tests/source-v3.test.mjs`、`tests/source-identity-v3.test.mjs`；[runtime](rebuild-runtime-20261105.md)、[source](rebuild-source-20261105.md)                             |

## Bucket 2（5 条待最终 RC / Windows 实测闭环 AC）

| AC       | 目标波次与缺口范围                                                                            |
| -------- | --------------------------------------------------------------------------------------------- |
| `AC-52`  | Wave A（同 `3.0.0-rc.1` 宿主协议实测 `E16` 纯 `server` 变化与代理去向）                       |
| `AC-80`  | Wave A + Phase 2/Wave D（同 `3.0.0-rc.1` 在 `templ` 与 Windows 完成自定义 JSON v1 `I01–I08`） |
| `AC-90`  | Wave A + Phase 2/Wave D（同 `3.0.0-rc.1` 在 `templ` 与 Windows 完成 `NM01–NM24`）             |
| `AC-112` | Wave A + Phase 2/Wave D（同 `3.0.0-rc.1` 完成 `CL01–CL40` CLI/Orval 故障注入与 Windows 留证） |
| `AC-154` | Wave A/B/D（同 `3.0.0-rc.1` 完成 `RD01–RD28` 跨浏览器、`templ` 与 Windows 实测）              |

## 8 项薄弱实验后续收口计划

| 实验  | 既有证据数 | 后续闭环路径                                                                                       |
| ----- | ---------- | -------------------------------------------------------------------------------------------------- |
| `E6`  | 6          | Wave A + Wave D（验证 `3.0.0-rc.1` 安装包锁冲突与崩溃恢复及 Windows 含空格路径）                   |
| `E9`  | 4          | Phase 1 Step 6 已按 **D3 = A** 补齐双进程持久化文件幂等夹具与回归用例；Wave A 同 `3.0.0-rc.1` 复跑 |
| `E16` | 2          | Wave A（补齐 `AC-52` 安装包协议与代理实测）                                                        |
| `E19` | 3          | Wave A + Wave D（补齐 `AC-80` `I01–I08` 同包与 Windows 实测）                                      |
| `E20` | 8          | Wave A + Wave D（补齐 `AC-90` `NM01–NM24` 同包与 Windows 实测）                                    |
| `E21` | 4          | Wave A + Wave B（补齐 `3.0.0-rc.1` `templ` 与跨浏览器实测）                                        |
| `E22` | 9          | Wave A + Wave D（补齐 `AC-112` `CL01–CL40` 同包与 Windows 实测）                                   |
| `E26` | 6          | Wave A + Wave B + Wave D（补齐 `AC-154` `RD01–RD28` 同包、跨浏览器与 Windows 实测）                |

## 修订记录

| 版本 | 日期       | 修订内容                                                                                                                 |
| ---- | ---------- | ------------------------------------------------------------------------------------------------------------------------ |
| v1.0 | 2026-12-07 | 完成 52 条待开发 AC 与 8 项薄弱实验的只读覆盖审计（47 条可追溯转开发中、5 条待终验 RC/Windows 保持待开发、0 源码缺口）。 |
