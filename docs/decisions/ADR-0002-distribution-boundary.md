# ADR-0002：V1 分发与 Pont 边界

- 状态：已采用；2026-10-21 复核。托管 CI 与公开发行仍是独立门禁。

## 文档修订记录

| 版本 | 日期       | 修订内容                                                                                       |
| ---- | ---------- | ---------------------------------------------------------------------------------------------- |
| v1.1 | 2026-10-21 | 明确 AE 自有 OpenAPI CLI 是默认工具链，Pont custom template 保留为可选适配；更新分发验收边界。 |

- 背景：技术方案的模板/pont-config 要求注明“若保留”；V1 无业务 API。旧生成接口不能不经迁移直接当新内核兼容。
- 决定：发布 CLI helper、boot、浏览器 ESM/声明、README/LICENSE/NOTICE；AE 随包提供自身维护的 `nds-api` OpenAPI CLI，作为默认 pull/validate/snapshot/diff/generate 工具链；不保留旧 PontCore、生成脚本/模板或 pont-config。HTTP/useApi/SSE/WS 独立使用。Pont custom template 可作为可选迁移适配，不是通用生成能力的前置条件，也不把占位文件伪装为实现。
- 依赖：仅 app-vite ^3.10.2 为 peer；compatibleWith 限定实测固定组合。ky 2.0.0/Vue 3.5.34 在 dependencies。
- 同 tarball：CI 单一 pack job 输出 archive/SHA256，两个平台只下载并验证该内容；各平台另行重建仅作开发类型/构建检查，不替换验收 archive。
- 卸载：uninvoke 仅注销，remove 不编辑用户配置或删除共享依赖。若用户消费了运行时，必须先迁移其 import；测试驱动明确执行这一迁移再断言卸载后构建。
- 证据：scripts/verify-distribution.mjs、scripts/distribution/audit.mjs、.github/workflows/quality.yml；原 Windows/Linux tarball 的 macOS 同包验证与当前 dev 候选的 Templ 集成验证分别记录在 ../verification/macos-20261020.md。托管 CI 与 npm 发布未据此宣称通过；发布边界见 ../development/distribution-and-release.md。
