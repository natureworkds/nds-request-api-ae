# 请求工程目录检查：2026-10-18

目的：明确发布源码、调试宿主和工程工具的边界，防止在公共请求包混入宿主业务。

[目录说明](../development/directory-guide.md) 与 config/directory-policy.json 已完成。检查覆盖根目录、ae/src 和 ae/src/client 的一级目录；AGENTS、README、知识索引与治理规范已接入，check:governance 使用 scripts/governance/directories.mjs。

在本仓库根目录使用 Node 22.22.2，实际验证：

- node scripts/check-governance.mjs 通过，无行数提示。
- node --test tests/governance.test.mjs tests/commit-range.test.mjs tests/directory-policy.test.mjs，9/9 通过；覆盖正常扩展、未登记目录和无效政策。
- 最初沙箱内旧提交范围测试无法写临时 Git config；批准沙箱外运行后完整通过，未改测试预期。

目录说明、编码要求、政策、检查器与测试均在本仓库内独立维护，不依赖其他仓库的目录说明。机器不分析全部深层目录、import 或业务语义。

本次未重跑协议、tarball、Linux 或托管 CI；目录检查通过不代表这些验收完成。入口、目录或发布 files 改变后复查说明与政策，并执行对应协议/分发测试。
