# 当前实施状态

## 2026-12-16 Windows 原生 `3.0.0-rc.2` 全量验收（`af18996`）

在 Windows x64（Node `22.22.2` / pnpm `10.29.2`）基于同一冻结归档 `3.0.0-rc.2`（SHA256 `18e896d869a1fdf22df28cae9a6e7ea397853050e038889f1af7f1ce8432ccc8`，未重打）完成原生验证与真实 RuoYi 联调，详见[Windows 验收报告](../verification/dev18-rc2-windows-verification-20261216.md)与[脱敏机器摘要](../verification/dev18-rc2-windows-verification-20261216.json)：`test:rebuild` `667/0/3`（3 项 POSIX 跳过）、`test:runtime` `203/0`、`check:cli`、`check:governance` / `test:governance` `11/11`、`test:distribution`、受控 Quasar 严格声明审计（`0/0/0/11`）、原生 SSR 双模式（`dev:6 / production:6`）、真实 RuoYi API 与独立副本 `.workbuddy/templ-rc2` 双 UI 联调（0 凭据泄露），以及 Chrome 158 / Edge 159 `RL30` 均通过；未修改 `../nds-web-templ`。缺失浏览器（Edge 119、Chrome 119、Firefox、Safari）及 Windows 端 720s 长时压测未在本机验证。

## 2026-12-16 运行时测试入口收口

在 `24622b2` 基础上调整仓库测试，未改 SDK、未重打 rc.2。Node 22.22.2 下 `pnpm test:runtime` 运行 203 项，全部通过、零跳过。`pnpm exec tsc -p tests/tsconfig.json` 直接检查构建后的声明，开启精确可选字段并关闭跳过声明检查，覆盖 HTTP 缺省 unknown、生成操作完整响应与错误收窄、SSE 解码及 WS 发送约束。源码类型正反例仍独立执行。治理测试 11/11。

[原始失败记录](../verification/rc2-domain-layout.md)对应调整前命令。4 个 TS 测试文件经 cmp 确认与原文件字节一致，公开类型旧样例仅调整相对路径。以下两条命令用于复现旧接口不兼容，均实测非零退出，不计入 v3 通过数。

- `pnpm test:runtime:legacy` 在加载时失败 4 项，其中 1 项缺少 parseRuntimeConfig，3 项缺少 NdsAPI 值导出。
- `pnpm exec tsc -p tests/legacy-v2/tsconfig.json` 复现 12 条类型诊断。

本次仅验证本机测试入口，跨平台及真实服务范围沿用原报告。

## 2026-12-15 开发分支的目录整理

方案 C 已完成 CLI、测试与夹具、专项脚本和 HTTP 内核的分批迁移。当前源码为 `3.0.0-rc.2`，使用独立副本验证 templ，未替换 templ 固定的 rc.1。查看[本机对照及未验边界](../verification/rc2-domain-layout.md)与[历史源码路径索引](../development/archived-source-links.md)。下方的 Gate 3 及 E/AC 台账仍绑定 rc.1，未把历史结果转给新候选。

## `3.0.0-rc.1` Gate 3 跨平台合龙与 Phase 4 收口完成（2026-12-13，台账 `v2.0.0`）

按已批准的 [rc1-closure-plan.md](./rc1-closure-plan.md)，单一冻结候选 `quasar-app-extension-nds-request-api@3.0.0-rc.1`（SHA256 `749340345183c628eaae487d152138157f81645819248641a555e92408c54fbe`）已完成全部 Phase 0–4 闭环交付：

1. **Gate 3 跨平台同包全绿**：
   - [macOS Wave A](../verification/dev18-rc1-macos-wave-a-20261213.md)（`b297b00`）：`test:rebuild` 672/672、一致性审计、含空格 JS/TS 完整生命周期、公开符号与类型反例、受控 Quasar 严格声明（`0/0/0/11`）、E3/枚举值空间比较、`E6/E9/E16/E19/E20/E21/E22/E26` 8/8 通过。
   - [macOS Wave B](../verification/dev18-rc1-macos-wave-b-20261213.md)（`4816fed`）：5 浏览器能力（115/115）、响应（55/55）、同源 `iframe`（95/95）、SSR 双模式、公共运行行为、`RL01–RL44`（24 浏览器组 + 55 Node + 5 浏览器 `RL30`，Safari 按 D1 拓扑）与真实 RuoYi JWT 双 UI 联调全过。
   - [macOS Wave C](../verification/dev18-rc1-macos-wave-c-20261213.md)（`0f1fb36`）：两组 180s 暖场 + 720s 观察四窗口 `observed-window-plateau` + 360 次冷暖入口导航（`static` / `source` 双达标）。
   - [Windows Wave D](../verification/dev18-rc1-windows-wave-d-20261213.md)（`f130a71`）：原生 Windows x64 离线安装/CLI、受控严格声明、SSR 双模式、真实 RuoYi 双 UI 与 Chrome 158 / Edge 159 `RL30` 全绿。
2. **Phase 4 收口**：
   - 落盘 [ADR-0003 首期发布边界与豁免记录](../decisions/ADR-0003-rc1-release-waivers.md)（显式签收 W-01–W-07）。
   - 关闭验收台账 [nds-api-rebuild-acceptance.json](./nds-api-rebuild-acceptance.json)（`v2.0.0`：`26/26` 实验 `已验收`、`154/154` AC `已验收`）与任务总表 [nds-api-rebuild-plan.md](./nds-api-rebuild-plan.md)（`DEV-01–DEV-18` 全部 `已验收`）。
   - 兄弟仓 `../nds-web-templ` 已正式锁定安装 `vendor/nds-request-api-3.0.0-rc.1.tgz`（同 SHA256），`typecheck`、`typecheck:api`、`build:naive`、`build:antd`、`check:governance` 与 `test:governance`（10/10）全绿（本地提交 `432a3c0f`，未推送）。
   - 完成入口文档瘦身，历史逐日流水归档至 [current-history-20261213.md](../archive/current-history-20261213.md)。
3. **交付边界**：所有更改均为本地提交，未自动执行 `git push` 或 `npm publish`，等待用户审阅决定后续推送与发布动作。

## 文档修订记录

| 版本        | 日期                     | 修订摘要                                                                                                                              |
| ----------- | ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------- |
| v2.3 | 2026-12-19 | 补充 `3.0.0-rc.2` Windows 原生全量验收索引（`af18996`），保持 `rc.1` 交付基线独立。 |
| v2.2 | 2026-12-16 | 记录 v3 标准检查与独立复现的旧版失败。 |
| v2.1 | 2026-12-15 | 增加 rc.2 功能域整理与本机回归状态，保留原版跨平台结论。 |
| v2.0        | 2026-12-13               | Phase 4 收口：汇总 `3.0.0-rc.1` Gate 3 跨平台全绿与 Phase 4 交付状态，历史逐日记录归档至 `docs/archive/current-history-20261213.md`。 |
| v1.0–v1.169 | 2026-10-20 至 2026-12-07 | 历史逐日时间线完整保留于 [current-history-20261213.md](../archive/current-history-20261213.md)。                                      |
