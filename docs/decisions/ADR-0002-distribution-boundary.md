# ADR-0002：V1 分发与 Pont 边界

- 状态：采用，2026-10-16；发布/跨平台实证仍是独立门禁。
- 背景：技术方案的模板/pont-config 要求注明“若保留”；V1 无业务 API。旧生成接口不能不经迁移直接当新内核兼容。
- 决定：发布 CLI helper、boot、浏览器 ESM/声明、README/LICENSE/NOTICE；不保留旧 PontCore、生成脚本/模板或 pont-config。HTTP/useApi/SSE/WS 独立使用；未来 Pont 支持单独设计并测试，不把占位文件伪装为实现。
- 依赖：仅 app-vite ^3.10.2 为 peer；compatibleWith 限定实测固定组合。ky 2.0.0/Vue 3.5.34 在 dependencies。
- 同 tarball：CI 单一 pack job 输出 archive/SHA256，两个平台只下载并验证该内容；各平台另行重建仅作开发类型/构建检查，不替换验收 archive。
- 卸载：uninvoke 仅注销，remove 不编辑用户配置或删除共享依赖。若用户消费了运行时，必须先迁移其 import；测试驱动明确执行这一迁移再断言卸载后构建。
- 证据：scripts/verify-distribution.mjs、scripts/distribution/audit.mjs、.github/workflows/quality.yml；官方说明见 ../development/distribution-and-release.md。
