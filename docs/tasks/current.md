# 当前实施状态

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
| v2.1 | 2026-12-15 | 增加 rc.2 功能域整理与本机回归状态，保留原版跨平台结论。 |
| v2.0        | 2026-12-13               | Phase 4 收口：汇总 `3.0.0-rc.1` Gate 3 跨平台全绿与 Phase 4 交付状态，历史逐日记录归档至 `docs/archive/current-history-20261213.md`。 |
| v1.0–v1.169 | 2026-10-20 至 2026-12-07 | 历史逐日时间线完整保留于 [current-history-20261213.md](../archive/current-history-20261213.md)。                                      |
