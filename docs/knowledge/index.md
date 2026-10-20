# 项目知识

- [macOS 接续初验（2026-10-20）](../verification/macos-20261020.md)：记录 `dev` 分支本机检查、候选 SHA 和固定 Node/原 tarball 待补项；取得原包或工具链变化后更新。

- [提交署名与旧、新 SHA 映射](../verification/author-attribution-20261020.md)：用户指定身份、初始化提交标识变化、原内容保留与 Mac 本地设置；旧证据按映射定位。

- [Mac 接续实施与验收](../tasks/mac-handoff.md)：提交/上传、旧候选与新候选边界、Mac 本地命令、质量 CI/发行及 V2 台账；接口/工具链/候选供给变化时更新。

- [V1 / V2 范围与实施状态](../development/v1-v2-scope-and-status.md)：2026-10-20 汇总请求工程实现、分发实证与发行缺口；已补充 AE 自有 OpenAPI CLI、认证 provider 与 templ/RuoYi 联调，区分尚未覆盖的生成边界和 V2 业务侧职责。

- [zy-api / zy-auth 架构调研与迁移论证](../development/zy-api-migration-architecture-review.md)：对照旧请求/认证扩展、当前 AE 与开源生成/差异工具，记录已确认决议、迁移边界和阶段验收；AE 自有 OpenAPI 3.x 流程与 templ/RuoYi 纵切已经落地，Pont custom template 等范围仍待验证。

- [app-vite 上游修复核验](../verification/app-vite-upstream-20261018.md)：截至本次官方最新 3.10.3 尚未修复扩展 Windows 路径，发布源码与受控复现已核对；新版本发布后重验，不能据此撤补丁。

- [Quasar 路径补丁与宿主接入](../../patches/README.md)：本仓库的安装机制、分发验证如何带入补丁、公开包与宿主配置边界；版本或分发流程改变后重验。

- [工程目录与协议扩展边界](../development/directory-guide.md)：发布包、调试宿主与工具的分工；目录或发布入口变化时复查。

- [架构图解与源码阅读](architecture-reading.md)：区分 CLI/浏览器入口与显式初始化，跟踪插件接入及 HTTP 调用；配套图位于并列宿主仓库。

- [AE 双入口分发](ae-distribution.md)
- [请求运行时契约](request-runtime.md)

- [分发与协议实测经验](distribution-verification.md)

- [历史清理与来源辨别](../verification/history-cleanup.md)：保留提交脉络、核对新旧标识、阻止未清理历史回流；备份不能公开。
