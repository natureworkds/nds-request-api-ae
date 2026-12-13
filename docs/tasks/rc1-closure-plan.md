# 3.0.0-rc.1 加速验收与闭环执行计划

## 用途与前提

本文固化用户于 `2026-12-07` 审阅并批准的 `3.0.0-rc.1` 加速验收与闭环交付计划，供主对话按阶段执行。目标是在不牺牲验收真实性与证据完整性的前提下，结束研究期长尾，产出跨平台（macOS + Windows）可交付的 `3.0.0-rc.1` 归档，并完成 `E1–E26`、`AC-01–AC-154` 与 `DEV-02..DEV-18` 的闭环收口。

**当前基线与术语说明：**

- **当前仓库基线**：`feat/nds-api-rebuild`（`743cc35` + Phase 1），当前冻结候选 `3.0.0-alpha.13`（SHA256 `5f6f94854fcb96e8b900cba8f90a78fdca3f5b420dc5e28b1b90155ee1e94cea`），验收台账 [nds-api-rebuild-acceptance.json](./nds-api-rebuild-acceptance.json)（`v1.169`：`26` 项实验全部进入 `开发中`，`154` 项 AC 为 `149 开发中 / 5 待开发`）。
- **RC（Release Candidate）**：发布候选归档包；在本计划中指 Gate 2 排雷全部收口后冻结生成的唯一 `3.0.0-rc.1` `.tgz` 归档及其 SHA256。
- **Waiver ADR（豁免决策记录）**：对客观无法获取测试环境（如无本机安装包）或已明确延期的非阻塞边界，在文档中显式登记事实与首期放行理由的书面架构决策记录，不以“伪造通过”代替。
- **Wave（批处理波次）**：将同平台、同性质的多个独立验证脚本编排为一组连续执行的波次，按波次输出 1 份汇总报告并批量更新台账，减少零散微步的文书和提交开销。

> [!IMPORTANT]
> **Phase 0–4 已全部执行完成（2026-12-13）**：单一冻结候选 `3.0.0-rc.1`（SHA256 `749340345183c628eaae487d152138157f81645819248641a555e92408c54fbe`）已完成 Gate 3 跨平台（macOS Wave A/B/C + Windows Wave D）全绿验收，已落盘 [ADR-0003 首期发布边界与豁免记录](../decisions/ADR-0003-rc1-release-waivers.md)，台账 `v2.0.0`（`26/26` 实验、`154/154` AC）与 `DEV-01–DEV-18` 已全部闭环，未自动执行 `git push` 或 `npm publish`。

## 已批准的四项前置决策（D1–D4）

以下四项前置决策已由用户确认，执行阶段直接遵循，无需再次停顿请示：

| 编号   | 决策项                          | 已批准内容                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ------ | ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **D1** | Safari 止损与 `RL30` 正式拓扑   | 立即停止针对 [MEM-0189](../memory/errors/MEM-0189.md) 与 [MEM-0215](../memory/errors/MEM-0215.md) 的 `sudo /usr/bin/log config` 与 `diagnosticd` 追查（参见 [管理员查询交接](../verification/dev16-alpha13-admin-log-query-20261207.md)），原样保留全部历史失败记录，不删除、不改写。Safari `RL30` 正式采用 **WebDriver（`--webdriver-shared` / `--webdriver-fresh`）或每 UI 独立 origin** 拓扑，不再将“普通进程同端口热切两套不兼容 Vite `dist/`”作为阻塞门槛。 |
| **D2** | 不可测/外部边界签收口径         | 对客观无环境或已定外部/延期边界——`Safari 17.4`、若 Windows 无独立包时的 `Edge 119`、上游 `@quasar/app-vite@3.10.2` 无补丁 `skipLibCheck: false` 触发的 11 条 `TS2307`、延期 `lazy` 入口、整夜自然 GC/RSS、Safari 仅移除 DOM 的 `iframe` 边界，以及非 SDK 的 `MEM-0189` / `MEM-0215`——在 Phase 4 通过正式 **Waiver ADR** 显式签收为首期已知边界，绝不伪造通过。                                                                                                   |
| **D3** | `E9` 幂等闭环口径（已选 **A**） | 新增轻量本地“双进程 + 持久化文件”幂等模拟服务端夹具，在最终 RC 同包上实测重试、并发与重启一致性，完成 `E9` 证据闭环。                                                                                                                                                                                                                                                                                                                                            |
| **D4** | 目标版本与交付形态              | 在 Phase 1 与 Phase 2 排雷全部收口后，统一只打一份 **`3.0.0-rc.1`** 冻结 tarball 完成 4-Wave 全量验收与 `../nds-web-templ` 锁定；不自动执行 `git push` 或 `npm publish`。                                                                                                                                                                                                                                                                                        |

## 五阶段闭环执行计划（Phase 0 → Phase 4）

### Phase 0：远端同步、止损定界与 Safari `RL30` 解锁（macOS，已完成 `743cc35`）

- **前提与目标**：核对本仓与 `../nds-web-templ` 远端同步状态，确认工作区干净；以书面记录冻结 `MEM-0189` / `MEM-0215` 调查，并按 D1 拓扑完成 `alpha.13` Safari `RL30` 干净实测。
- **执行结果**：[Phase 0 证据](../verification/dev16-alpha13-safari-rl30-d1-20261207.md) — 停止 `diagnosticd`/`sudo log` 追查并将 `MEM-0189`/`MEM-0215` 转 `mitigated`（原失败与计数保留），通过 `--webdriver-shared --fresh-origin` 完成 Safari 27.2 双 UI `RL30`（各 `36` HTTP / `25` WS 归零），macOS 本机 `RL01–RL44` 达 `44/44`。

### Phase 1：低成本快筛——`E1`/`E5` 实测 + `52 AC` 与薄弱 `E` 项缺口审计（macOS，已完成）

- **执行结果**：
  1. [E1/E5 RuoYi 隔离实测](../verification/dev02-alpha13-e1-e5-ruoyi-20261207.md)：在隔离克隆（JDK 21 / Springdoc 3.1.1）+ `alpha.13` 全量 CLI 验证 **`E1`**（新增 `add()` 令 `add_17`/`add_18` 平移为 `add_18`/`add_19`，命名锁保持公开导出名 `add_17`/`add_18`，同源未加别名新增项触发 `GENERATION_NAME_CONFLICT`）与 **`E5`**（`ResponseEntity<Resource>` + `produces` 输出 `format: binary` 并零配置推导 `Blob`）。
  2. [52 AC 与 8 项薄弱实验审计](../verification/rc1-phase1-gap-audit-20261207.md)：47 条具可追溯证据补链转 `开发中`，5 条待终验 RC/Windows（`AC-52`/`80`/`90`/`112`/`154`）保持 `待开发`，`0` 阻塞性源码缺口。
  3. [E9 双进程持久化模拟夹具](../verification/dev13-e9-durable-idempotency-20261207.md)：按 **D3 = A** 新增原子锁文件/账本双工作进程夹具与回归测试，`test:helpers`（35/35）与 `test:rebuild`（670/670）全通过。

### Phase 2：Windows 快筛排雷与 `3.0.0-rc.1` 冻结（Windows，已完成 `5e8402e` / `6667801`）

- **前提与目标**：把 Windows 原生兼容性排雷前置到 macOS 全量重跑之前，避免“先跑完 macOS 全量 → Windows 踩坑改代码 → 再全部重跑”的返工循环。
- **执行步骤**：
  1. 复用 [ruoyi-windows-setup.ps1](../../scripts/ruoyi-windows-setup.ps1)、[ruoyi-windows-start.ps1](../../scripts/ruoyi-windows-start.ps1)、[ruoyi-windows-verify.ps1](../../scripts/ruoyi-windows-verify.ps1)、[Windows 验收手册](../verification/dev18-alpha12-windows-handoff.md)（按当前候选适配版本/摘要）与 [RuoYi Windows 迁移说明](../verification/ruoyi-windows-migration.md) 在原生 Windows 执行快速排雷：
     - 含空格路径干净离线安装 + `quasar ext invoke` + `nds-api` 七命令与 LF 检查；
     - `tsc --strict`（含 Quasar 受控审计配置与非 Quasar 入口 `skipLibCheck: false`）；
     - `../nds-web-templ` 双 UI 生产构建 + Chrome / Edge 冒烟 + 真实 `RuoYi-Vue-Plus` 有效 JWT 鉴权与登出联调。
  2. **Gate 2（RC 冻结）**：汇总 Phase 1 与 Phase 2 发现的所有真实 SDK 缺陷并一次性合入修复、补全单测；随后只打**唯一一份冻结归档 `3.0.0-rc.1`**（此后严禁再切新候选版本号）。

### Phase 3：单一 `3.0.0-rc.1` 的 4-Wave 批处理全量验收（macOS + Windows，已完成 `f130a71` / `b297b00` / `4816fed` / `0f1fb36`）

新增 1 个参数化批处理编排脚本 `scripts/run-candidate-qualification-v3.mjs --artifact <tgz> --sha256 <sha>`，直接复用 `scripts/` 既有验证器（不弱化断言、不重复复制脚本逻辑），按 4 个 Wave 在同一 `3.0.0-rc.1` SHA256 上一次性跑完；每个 Wave 仅产出 1 份汇总报告 + 1 次台账更新 + 1 次本地提交：

| 波次       | 运行平台 | 验收范围（全部指向同一 `3.0.0-rc.1` SHA256）                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ---------- | -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Wave A** | macOS    | `pnpm test:rebuild`；[audit-dev18-alpha12-v3.mjs](../../scripts/audit-dev18-alpha12-v3.mjs)（`--artifact` / `--sha256` 校验 25 导出 / 8 `.d.ts` / 0 断链）；JS/TS 含空格安装、生命周期、公共符号与消费反例、[verify-quasar-declarations-v3.mjs](../../scripts/verify-quasar-declarations-v3.mjs)、[verify-enum-values-v3.mjs](../../scripts/verify-enum-values-v3.mjs)；**并同包补齐 `E6 / E9 / E16 / E19 / E20 / E21 / E22 / E26` 宿主实测**（自定义 JSON v1、命名锁 NM01–NM24、CLI CL01–CL40、重定向 RD01–RD28、写入中断、多 servers、unwrap 与 `E9` 双进程持久化夹具）。 |
| **Wave B** | macOS    | 5 浏览器（Chrome 119/158、Firefox 124/161、Safari 27.2）能力诊断、响应/错误模型、同源 `iframe`；公共运行行为（认证双链/helpers/复杂模型）；SSR 双模式；`RL01–RL44`（按 D1 拓扑执行 Safari `RL30`）；真实 `RuoYi-Vue-Plus` 有效 JWT 鉴权/登出与 `../nds-web-templ` 双 UI 联调。                                                                                                                                                                                                                                                                                              |
| **Wave C** | macOS    | 两组 180s 暖场 + 720s 观察（开启/关闭 Network 对照）+ 360 次冷暖入口导航预算（静态与 `source` 入口达标，`lazy` 按延期记录）。                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| **Wave D** | Windows  | 原生 Windows（Node `22.22.2` / pnpm `10.29.2` / 含空格路径）完成完整安装/CLI/类型/SSR/`../nds-web-templ` 双 UI/Chrome + 本机可用 Edge/`RL30`/真实 RuoYi 联调，并回收机器 JSON 证据回填主仓。                                                                                                                                                                                                                                                                                                                                                                                |

- **Gate 3 过关标准**：macOS 与 Windows 所有可测矩阵在同一份 `3.0.0-rc.1` SHA256 上全绿，0 敏感凭据落盘，测试端口与兄弟仓工作区干净。

### Phase 4：豁免签收、台账关闭、`templ` 锁定与文档瘦身（收口阶段，已完成 2026-12-13）

1. **落盘《首期发布边界与豁免记录（Waiver ADR）》**：完整登记 D2 经用户批准的无环境/外部/延期边界，明确区分“已实测通过”与“显式签收限制”。
2. **批量关闭台账与任务总表**：依据 Gate 3 同包证据与 Waiver ADR，将 [nds-api-rebuild-acceptance.json](./nds-api-rebuild-acceptance.json) 中满足条件的 `E1–E26`、`AC-01–AC-154` 与 [nds-api-rebuild-plan.md](./nds-api-rebuild-plan.md) 中的 `DEV-02..DEV-18` 一次性切换至终态。
3. **`../nds-web-templ` 锁定收口**：将 `../nds-web-templ` 锁定安装到最终 `3.0.0-rc.1` tarball，核对依赖与双 UI 生产构建干净。
4. **入口文档瘦身（恢复 `AR-08` 新手友好）**：把 [current.md](./current.md)、[README.md](../../README.md) 与 [ae/README.md](../../ae/README.md) 中堆积的历史逐日流水归档至 `docs/archive/`，保留简洁的产品定位、接入步骤、最终验收总表与已知边界索引。
5. **最终门禁与交付**：运行 `pnpm check:governance && pnpm test:governance` 及最终一致性审计（25/25 导出、8/8 `.d.ts`、0 断链），形成最终审阅清单，不自动执行 `git push` 或 `npm publish`。

## 防跑偏三条硬纪律

1. **异常三分与 2-实验止损**：
   - **A 类（SDK 缺陷）**：修复源码并补单测，纳入 Gate 2 唯一一次 `3.0.0-rc.1` 冻结；
   - **B 类（测试夹具缺陷）**：修复夹具、原样保留旧失败日志；
   - **C 类（零 SDK 可复现的 OS / 浏览器 / 第三方上游怪癖）**：最多做 **2 轮**对照；一旦证实与 SDK 无关立即停手记界，禁止再投入时间做系统内核取证。
2. **按 Phase / Wave 批量同步文档**：停止每执行 1 个探针就更新 6 份台账加双仓提交的高频损耗，统一在每个 Phase / Wave 收口时批量更新与提交。
3. **单一 RC 原则**：Gate 2 之前只做低成本排雷，禁止提前运行 720s 长时压测或跨候选反复重跑全矩阵；Gate 2 冻结 `3.0.0-rc.1` 后所有长耗时验证只跑一遍。

## 文档修订记录

| 版本 | 日期       | 修订内容                                                                                                                                                                          |
| ---- | ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| v1.2 | 2026-12-13 | 标记 Phase 2（`5e8402e`/`6667801`）、Phase 3 全部 4 个 Wave（`f130a71`/`b297b00`/`4816fed`/`0f1fb36`）与 Phase 4（ADR-0003、台账 `v2.0.0`、`templ` 锁定与入口文档瘦身）全部完成。 |
| v1.1 | 2026-12-07 | 标记 Phase 0（`743cc35`）与 Phase 1（E1/E5 实测、52 AC 审计 `v1.169`、E9 双进程夹具 `test:rebuild 670/670`）完成；Phase 2–4 待执行。                                              |
| v1.0 | 2026-12-07 | 固化用户批准的 3.0.0-rc.1 加速验收与闭环交付计划（D1–D4，D3=A，D4=3.0.0-rc.1，Phase 0–4 待执行），不改变既有运行状态与历史失败记录。                                              |
