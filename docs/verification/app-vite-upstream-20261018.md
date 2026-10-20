# 上游路径修复核验：2026-10-18

## 结论与工程处理

官方 npm 的 @quasar/app-vite 最新稳定版为 **3.10.3**，发布时间为 2026-10-15T06:14:28.782Z。该发布版仍未修复本仓库补丁处理的 Windows 扩展资源路径问题。

本次保留 **3.10.2 + 当前补丁**，没有修改依赖版本、锁文件、补丁注册或补丁内容。用户提出的“若上游已修复，再升级对应框架版本”条件尚未满足。3.10.3 可作为保留/迁移补丁的另一项升级任务，但本记录不表示它已与本工程兼容，也不表示它不能升级。

## 实际查询与源码证据

1. 从 [官方 npm registry 元数据](https://registry.npmjs.org/@quasar%2fapp-vite) 查询 dist-tags，latest=3.10.3；beta 标签为旧的 3.0.0-beta.45，不是更新修复版本。
2. 下载 [3.10.2 官方发布归档](https://registry.npmjs.org/@quasar/app-vite/-/app-vite-3.10.2.tgz) 和 [3.10.3 官方发布归档](https://registry.npmjs.org/@quasar/app-vite/-/app-vite-3.10.3.tgz)，逐一验证元数据提供的 SHA-512 integrity 后读取源码，没有安装或执行整个发布包。
3. 两个版本归档中 lib/quasar-config-file.js 的原始字节完全一致，SHA-256 均为 985d5269eb19ffb215bfc2fb647862edfe2de13f66584fa83bafb158c3c7faeb。resolveAppExtensionAssets 仍直接使用 resolvedPath，没有当前补丁的正斜杠转换。
4. 对比两个完整归档，变化只有 package.json、lib/config-tools.js 和两份 dist/mcp 文件；资源路径解析工具与生成入口模板没有改变。package.json 的运行依赖声明没有变化。
5. [3.10.3 官方发布说明](https://github.com/quasarframework/quasar/releases/tag/%40quasar%2Fapp-vite-v3.10.3) 介绍的是开发服务器懒路由首次访问导致重载、文件路由扫描以及 JSX 依赖扫描修复。config-tools.js 中的 normalizePath 用于 optimizeDeps 扫描入口，不是本次扩展 boot 路径链。不能因为新版出现了路径规范化代码，就认定修复了同一问题。

## 针对性复现

从实际发布源码提取 resolveAppExtensionAssets，在受控测试中提供 Windows/Linux 风格的包解析路径；分别测试字符串资源和带 server:false 的对象资源。通过 JavaScript 字符串解析检查路径能否保持原值，并用当前本地补丁版本作对照。

| 实现               | Windows 风格路径                       | Linux 风格路径 |
| ------------------ | -------------------------------------- | -------------- |
| 官方 3.10.2        | 保留反斜杠；生成字符串再解析后路径改变 | 路径保持       |
| 官方 3.10.3        | 同样保留反斜杠；同样复现               | 路径保持       |
| 当前 3.10.2 + 补丁 | 转换成正斜杠；路径保持                 | 路径保持       |

六组结果均符合上述断言，对象资源的 server:false 字段也保持。详细结果见 [核验 JSON](app-vite-upstream-20261018.json)。发布原始字节摘要与本地 CRLF 提取副本的摘要分开记录，避免混淆换行差异。

**范围限制**：这里的 Windows/Linux 指输入路径风格，不是本次重新跑了两套操作系统。测试隔离了资源解析函数，包查找和配置读取使用受控替身；本次没有执行 3.10.3 的完整安装、Quasar 启动、双 UI、浏览器或分发验收。因此结论是“该已发布版没有修复这个具体问题”，不是“3.10.3 在全部场景都不兼容”。

## 后续何时升级

未来出现更新发布版时，重新查询官方 registry、检查实际发布源码及受影响链，不能只看 release notes 或版本号。若已有等效修复，再按 [补丁维护流程](../../patches/README.md) 撤补丁并验证；若仍需要补丁，应针对目标版本重新登记并完成对应验收。

本次记录仅覆盖该日期的已发布版本；不推断未来版本，也不将开发分支内容当成已发布修复。
