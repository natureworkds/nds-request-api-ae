# DEV-17：能力诊断修复与 alpha.9 安装包验证

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.0 | 2026-11-16 | 保留 alpha.8 能力探针失败，新增发网前统一检查；以新 alpha.9 实际安装包完成 23 场景，区分 Safari 环境阻塞及完整平台未验。 |

本轮解决的是“浏览器缺少 SDK 必需 API 时，宿主能否在读取凭据、发请求之前得到明确错误”。不是浏览器最低版本认证，也不是整个 DEV-16/17 完成。逐项观察、模块/归档摘要和本机路径见[机器证据](dev17-capabilities-20261116.json)，成功与失败输出见[日志](dev17-capabilities-20261116.txt)。

## 结果和版本

| 对象 | 实际结果 | 边界 |
| --- | --- | --- |
| 冻结 alpha.8 | 23 项中 5 项满足本轮精确断言，18 项不满足 | 含四项正向与缺 WebSocket 的拒绝；其余有缺检查、错误码不精确或延后失败，不能统称 18 次发网失败 |
| 修复源码 `461ccf4` | 相同 23 场景全部通过；17 项针对性单测、656 项完整回归通过 | 源码构建证据，不冒充安装包 |
| 新 alpha.9 | 同一归档实际安装到新含空格 TS 宿主，invoke、pull/apply、严格探针/宿主类型、SPA 生产构建通过；真实 Chrome 23/23 | 手动实例/生成 HTTP 与 SSE、SDK WS 工厂；不是新候选自动 boot、templ、SSR 或 HMR 复验 |
| Safari 27.2 | 原生驱动 status ready，但创建会话返回 500：未启用 Allow remote automation | 环境阻塞，未修改 Safari 设置；未运行协议测试 |

alpha.9 只打包一次，来源基线 `461ccf429e1f4d464f365d19dc1296e109436a01`，另含版本元数据及包内 README v1.20。SHA256：`0f5471891c0ac7cb6e639f99d05a4366911bc6854b3e3bdad5b823479f9c905b`。归档位于仓库 `.workbuddy/platform-alpha9-installed-20261116/artifacts/quasar-app-extension-nds-request-api-3.0.0-alpha.9.tgz`；宿主 vendor 与安装目录七个关键执行模块均和归档一致，没有源码 link。

alpha.8 SHA256 仍为 `64d10ecb4776d363a10308613d741537810850e276d4b5a92689400e597e1499`，未重打。templ 保留 alpha.8，本轮没有改它。alpha.8 的长时资源、SSR、多应用和 templ 结果不会自动成为 alpha.9 验收结果。

## 宿主会看到什么

`core/capabilities.ts` 是唯一内部检查节点，显式工厂、默认 init、Quasar 装配、HTTP 预检及 SSE/WS 创建复用它。初始化必须在浏览器；服务端仍为 `API_PLATFORM_UNSUPPORTED`。浏览器缺少所需能力时为 `ApiConfigError`、`kind: config`、`errorCode: API_CAPABILITY_MISSING`；内存中的 `error.message` 列出具体 API，`context.phase/transport` 定位阶段和协议。`toJSON()` 保留既有脱敏规则，不额外加入原始 message 或新公开字段。

- 基础 HTTP：fetch、Request、Response、Headers、URL、URLSearchParams、AbortController、AbortSignal、TextEncoder、structuredClone、Blob、FormData、crypto.randomUUID。该集合覆盖完整 HTTP SDK 的请求体快照、辅助操作和策略副本，不只为本次 GET 服务。每次 HTTP 准备再次检查，以覆盖初始化后能力被移除。
- SSE 创建另外检查 ReadableStream、getReader、TextDecoder、decode；WS 创建另外检查 WebSocket。只用 HTTP 时，不因缺少这些长连接专用能力而失败。
- EventSource、AbortSignal.any、Promise.withResolvers 不是当前 SDK 的必需 API；分别缺失仍可运行本轮 HTTP/SSE/WS 正向闭环。不安装全局 polyfill，不降级轮询，不回退其他实例。

19 个缺失场景分别在 init、sse-create 或 ws-create 拒绝；失败操作凭据读取、SDK fetch、原生 WS 构造计数均为 0。SSE/WS 缺失组先成功调用生成 HTTP，再清零计数测试协议创建，所以“失败操作零发网”不等于整页从未发网。四个正向组实际调用生成 HTTP、生成 SSE、取票并创建 WS、send/接收；最终活动 HTTP/SSE/WS 均归零。

## 如何复核

工作目录为 AE 根目录，工具为 Node 22.22.2 / pnpm 10.29.2；新 TS 宿主实际装到 TypeScript 6.0.3，原始安装 lock 摘要留证。

```sh
pnpm test:rebuild
# 全新目录才运行 prepare；已有 alpha.9 不重复打包。
pnpm prepare:capability-candidate
pnpm test:platform-capabilities --prepared .workbuddy/platform-alpha9-installed-20261116/prepare.json --strict
pnpm record:platform-capabilities
```

浏览器执行器固定输出目录，已有证据目录时拒绝覆盖。重放应先为新一轮分配目录，保留原始结果。收集命令只读原始记录、重新核对摘要，输出受 Git 管理的脱敏 JSON/TXT；它不重新执行浏览器测试。

首次类型探针在已有 tsconfig 的宿主中直接传入文件，TypeScript 6 返回 TS5112。改用独立 `tsconfig.capability.json` 的 `tsc --project`，通过 `--resume-after-typecheck` 复用同一归档及宿主，重新验证 install/invoke/pull/apply/类型/构建；原失败日志完整保留。首次针对性单测还曾漏配 `inheritOrigins`，16 通过/1 夹具失败；纠正后 17/17，不归因产品缺陷。只读定位/补丁及采集器入口失误另记错误库。元数据复核曾误要求源package.json与归档逐字节相同；实际pnpm在归档内将三项catalog开发依赖展开为固定版本，现分别核对安装文件/归档字节、源版本及README，保留误判事件，不重打包。

## 未完成及下一步

Chrome 实际为 **157.0.8103.52**。23 项是在该真实版本逐项屏蔽能力的故障注入，每项新建页面；不是改 User-Agent 冒充 Chrome119。目录清单只在 `/Applications`、`/System/Applications` 发现 Chrome157/Safari27.2，没发现 Edge/Firefox，不等于扫描了整个系统或证明全局未安装。

Windows，Chrome/Edge119、Firefox124、Safari17.4 及验收时稳定版矩阵仍未验证。Safari 自动化环境阻塞与 alpha.8 已测缺口明确分开。任意损坏原型、非函数替代品或第三方 polyfill 语义完整性不在本次 23 项证明范围。

下一优先级：使用**同一 alpha.9** 补独立 JS、自动 boot/HMR/manual/卸载和 templ 双 UI；随后再复验 SSR、多应用及资源/profile，不能挪用 alpha.8 的候选验收。缺后端的真实认证、ticket、持久化幂等继续未验；SDK 服务端 SSR 请求仍属首期范围外。DEV-16/17 保持开发中，E/AC 完整状态不提前改变。无 CI、推送或 npm 发布。
