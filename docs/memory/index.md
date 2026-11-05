# 项目记忆

## 修订记录

| 版本 | 日期       | 修订内容                                                                  |
| ---- | ---------- | ------------------------------------------------------------------------- |
| v1.1 | 2026-11-06 | 新增 inline PURE 注释范围遗漏的最小事件及格式保护回归入口。 |
| v1.0 | 2026-11-05 | 从本次实质修改起补记版本；保留既有记录，新增格式 AST 等价校验的最小事件。 |

- MEM-0001：boot 子路径必须显式导出；真实构建已复验。
- MEM-0002：CLI main 使用带 JSDoc 类型检查的 JavaScript；TS + jiti 在干净宿主首次 prepare 前存在配置循环。已用重新安装验证。
- [MEM-0003 Windows Sass bin shim 警告](errors/MEM-0003.md)：三个独立安装观察；根因未知，继续定位，不用构建通过掩盖工具警告。

事件证据与次数见 error-index.json。日志在工作区 .workbuddy/nds-execution/logs/，相同失败的重复读取不增加次数。

本轮新增最小事件：MEM-0006, MEM-0007, MEM-0008, MEM-0009, MEM-0010。具体证据/状态见 error-index.json；可复用结论见 knowledge 索引。第三次独立同根因须升级详细记录，未用同一故障的重复日志凑数。

- MEM-0011：架构导读跨仓库相对链接被 check-governance 拒绝；改为明确配套目录说明，复验通过。不放宽仓库边界检查。 同一轮修正不重复计数。

- MEM-0012：目录治理回归的临时 Git 写入受沙箱限制；先区分权限失败，批准后完整重跑通过，不将它归为产品缺陷。见 verification/directory-policy-20261018.md。
- MEM-0013：格式 AST 校验应比较语义结构，不比较 SourceFile 原文；非计算属性名去引号属于等价打印。当前一次实现问题的多轮定位不重复计数，最小事件与回归证据见 error-index.json 和候选/manifest 验证记录。
- MEM-0014：inline PURE 不能只靠 leading-comment API 收集；同时核对 trailing 范围，并保留注释的语法锚点，避免类型通过却丢失有效注释。见宿主格式验证和 error-index.json；该实现问题记录一次。
