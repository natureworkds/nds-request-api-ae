# archive：证据存档（不是必读）

这里放**已经完成使命的文档**：结论已回填到活跃文档，原文只用于"追溯当时为什么这么定"。

**不要在这里找实现依据。** 要照着做的东西在：

| 你要找 | 去 |
| --- | --- |
| 设计与决策（唯一入口） | [目标架构方案](../development/request-api-ae-target-architecture-proposal.md) |
| 宿主可见契约 | [公共 API 面契约](../development/request-api-ae-api-surface-contract.md) |
| 配置怎么写 | [配置 schema v1](../development/request-api-ae-config-schema-v1.md) |
| spec 规范化 / 变化治理 | [spec 管线](../development/request-api-ae-spec-pipeline.md) |
| 当前决策/待明确/本地验收 | [决策与验收台账](../development/request-api-ae-open-decisions.md) |

| 文件 | 为什么在这里 | 结论去了哪 |
| --- | --- | --- |
| `request-api-ae-target-architecture-review.md` | 对 v2.1 的评审（P0/P1/P2 共 21 项），逐条推演已完成 | 已回填提案；当时未决项曾转为 Q3–Q12；当前决策与 U15 以活跃台账为准 |
| `request-api-ae-operation-policy.md` | Q2 决策 A 的完整论证（426 行） | 字段定义 → 配置参考 §3.8；优先级链 + 生成期固化 → 契约 §0.4 |
| `request-api-ae-design-supplements.md` | A2–A10 六项草案 | A2/A3 抽出为 [spec 管线](../development/request-api-ae-spec-pipeline.md)；A5/A7/A9/A10 → 提案 §7 / §12.1 / §8 / §9+§11.1 |
| `zy-api-migration-architecture-review.md` | 替代 zy-api/Pont 的调研 | 结论 → 提案 §5；Pont 逐层对照 → [历史生成工具资料](./request-api-ae-generation-research.md)（原契约 §12） |
| `v1-v2-scope-and-status.md` | 旧工程"已实现什么"的核对 | 旧实现不作设计输入，仅作背景 |
| `request-api-ae-next-turn-handoff.md` | 旧实现的任务交接 | 历史记录，勿据此设计 |
| `request-api-ae-generation-research.md` | 公共契约 v2.17 的早期差异表与 Pont 对比原文 | 当前主线见提案 §5、公共契约 §15；历史不产生新实现义务 |
| [request-api-ae-target-architecture-proposal-v2.28.md](./request-api-ae-target-architecture-proposal-v2.28.md) | 完整旧主稿和修订，原文仅修复迁移后的链接；避免边改边删历史 | 唯一实施入口已重写为[architecture-proposal v3.0](../development/request-api-ae-target-architecture-proposal.md)，历史中的旧接口不覆盖 A6 |

**归档文档不再维护**：与活跃文档冲突时以活跃文档为准，不需要改这里。

## 索引修订记录

| 版本 | 日期 | 内容 |
| --- | --- | --- |
| v1.0 | 2026-11-02 | 全量梳理时补索引修订；新增从公共契约迁出的[早期差异/Pont 原文](./request-api-ae-generation-research.md)，修正活跃入口状态，既有归档正文保持原样。 |
| v1.1 | 2026-11-03 | 新增 v2.28 完整主稿快照，实施入口为 v3.0；旧正文不维护，修订与决策证据保留，非新实现验收。 |
