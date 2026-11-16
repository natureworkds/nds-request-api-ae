# DEV-16/17：alpha.9 生命周期与 templ 同包复验

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.0 | 2026-11-16 | 同一 alpha.9 完成全新 JS/TS 安装、自动/HMR/manual/卸载及 templ 双 UI；保留两次验证工具失败，完整资源与平台未验。 |

本轮接续[能力诊断修复](dev17-capabilities-20261116.md)，验证修复后的**同一个安装包**能否正常接入宿主。结论只覆盖本页实际场景。机器观察、构建/模块/基线摘要见[综合 JSON](dev16-alpha9-hosts-20261116.json)，详细命令见[日志](dev16-alpha9-hosts-20261116.txt)，独立生命周期的文件保护和实例 ID 见[专用 JSON](dev16-alpha9-lifecycle-20261116.json)。

## 候选与来源

- 版本 `3.0.0-alpha.9`，SHA256 `0f5471891c0ac7cb6e639f99d05a4366911bc6854b3e3bdad5b823479f9c905b`。复用既有归档，不重打 alpha.8 或 alpha.9，不修改 SDK 源码。
- 运行能力修复基线 `461ccf429e1f4d464f365d19dc1296e109436a01`，版本/打包记录基线 `2d47648`。templ 从 `c58162f` 的干净工作树接入；vendor、依赖、锁文件和安装模块均核对同一归档。templ本轮交付提交为 `b259f3f1a8dbdacebb30cfd9736962510a69b828`；AE本轮验证工具与文档提交可从本页Git历史追溯。
- Node 22.22.2 / pnpm 10.29.2，macOS arm64，实际 Chrome `157.0.8103.52`。不是最低版本或其他浏览器模拟验收。

## 独立 JS/TS：真实安装和生命周期

全新含空格路径各安装一次，不使用源码 link。首次 prepare 运行成功；运行期配置尚不存在时构建按约定拒绝，随后重复 invoke 创建模板，宿主写入配置后再次 invoke 不覆盖。包内 CLI pull/apply、生成类型正反例、JS/TS 严格检查及生产构建通过。

每个宿主实际浏览器走同一流程：自动 boot 就绪→调用生成 API→创建独立实例→配置 v2 热更新→slow 配置尚未完成时被 v3 替代→释放迟到 slow→销毁默认实例→调用独立实例→切换 manual 并重新加载→manual 配置声明热更新。实例 ID、旧实例 destroyed、配置模块带时间戳 URL 和页面哨兵共同证明：自动模式替换旧实例而不重载页面，迟到准备不覆盖 v3；默认实例销毁后调用拒绝且零新增协议请求，私有实例继续可用；manual 声明热更新不接管或销毁宿主拥有的实例。

两个宿主共 **16 条 GET**，精确路径序列留证。uninvoke 后包仍在、文件不变且构建通过；随后明确迁移页面和 boot 消费者，再 remove，每个宿主各 **21 个文件**保持原字节，Quasar/Vue/app-vite 仍在，生产构建通过。这里**不承诺卸包后原有配置/生成 API 还能完整 typecheck**，它们仍可能导入已移除的包。旧 alpha.8 session 已备份，旧受保护文件逐项核对未变；新 session 最终 finished，自有 Chrome/服务已停止。

## templ：同归档的双 UI 和生成调用

| 本地检查 | 实测 |
| --- | --- |
| 安装 | 新 vendor 归档、依赖/锁文件升级，正常 install 后再 frozen install/prepare 成功 |
| 生成 | 对 demo、ruoyi 已采用基线分别 generate，六份基线 SHA 不变，不拉取/采用新远端规范 |
| 类型与构建 | 宿主/API 类型检查通过；Naive、Antd 分别生产构建，保留各自 dist 和摘要 |
| 原有 UI | 每种 UI 各 8 项测试通过，共 16 项；未新增测试文件冒充覆盖 |
| 请求页面 | 每 UI 各 4 次 GET：完整业务原体、withResponse、HTTP422 结构化错误、Blob 下载，共 8 次 |
| 生成器 | 默认候选精确版本改为 alpha.9，已有 6 项身份/overlay/负例测试通过 |

页面通过 AE 客户端自动 boot 使用生成 API，不补逐接口路径或 method。完整响应校验 body/data、status200、自定义 header；错误校验 API_HTTP_FAILED/status422/fields；下载校验 29 字节、媒体类型和 disposition。测试明确匿名且服务端没有收到 Authorization，不代表真实鉴权。原有固定文件正文中的“alpha.6”只是稳定协议样例载荷，不代表安装了旧 SDK。

生成 API 的实际文件 SHA 与原 alpha.8 版本一致；变化集中在 manifest 的生成工具/格式上下文元信息。CLI 仍报告宿主 Vue 影响检查 unavailable / HOST_VUE_CHECKER_PENDING、client partial；独立 vue-tsc 通过不抹去这两个状态。两份 UI 测试的 422 资源错误属于主动负例，不能宣称浏览器控制台全零错误。

## 可复核命令与失败记录

执行目录为 AE 根目录；下面 install 显式传入已有归档，禁止省略后重复打包。install 会改本地 session，先备份既有 session。

```sh
pnpm test:install .workbuddy/platform-alpha9-installed-20261116/artifacts/quasar-app-extension-nds-request-api-3.0.0-alpha.9.tgz
pnpm test:installed-lifecycle
pnpm exec node scripts/record-installed-lifecycle-v3.mjs alpha9
pnpm test:templ-candidate ../nds-web-templ
pnpm test:candidate-browser ../nds-web-templ tests/fixtures/candidate-alpha9-browser-profile-v3.json
pnpm exec node scripts/record-candidate-hosts-v3.mjs
```

首轮 templ 编排用 pnpm exec node 启动，公共子进程工具要求 pnpm run 的 npm_execpath，导入即拒绝，未进入安装或发网；新增正式 test:templ-candidate 入口后执行。首轮 templ-only 浏览器模式虽跳过独立宿主启动，却仍读取已停止的独立后端统计，fetch 失败；不完整 result、日志和 Chrome 收尾记录保留。将该统计与独立分支一起跳过后，新轮双 UI/8 请求通过。两项是验证工具缺陷，不修改 SDK 或归档迁就测试。

## 当前边界与下一步

本轮 RuoYi `http://127.0.0.1:8080/v3/api-docs` 只读探测为 **ECONNREFUSED**；没有重新 pull/apply 或声明真实后端鉴权成功。协议夹具不替代真实 token、ticket 或持久化幂等接入。

下一优先级是**同一 alpha.9 的 SSR 客户端及独立多应用 bundle 复验**，再补迟到认证响应隔离和资源/profile。旧 alpha.8 的长时、堆快照、SSR 和多应用记录按历史候选保留，不自动计入 alpha.9。

Windows、Chrome/Edge119、Firefox124、Safari17.4及验收时稳定版矩阵仍未验证；Safari27.2 自动化设置仍阻塞。自然 GC/整夜/后台/休眠/RSS、真实后端及完整 SSE/WS/投影宿主矩阵未完成。服务端 SSR 请求仍不在首期支持范围。DEV-15 保持已实现待验收，DEV-16/17 保持开发中，完整 E/AC 状态不提前改变。无 CI、推送或 npm 发布。
