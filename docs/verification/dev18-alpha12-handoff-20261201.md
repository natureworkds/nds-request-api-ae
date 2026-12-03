# DEV-18 · alpha.12 一致性审计与未验边界总清单

2026-12-04补充[受控完整声明方案](dev17-quasar-strict-solution-20261204.md)：锁定依赖、Workbox补丁与独立审计配置完成空安装、0正例/11反例及生成调用验证。c61b082已推送；原始无补丁失败和Windows原生未验证状态保留。

2026-12-03后续验收见[Quasar补齐实验与Safari三轮对照](dev17-alpha12-quasar-completion-safari-20261203.md)。3399ee8/fd5c4d0已推送。七项依赖补齐后的完整声明检查仍失败，不能作为宿主接入配置；Safari3/3通过继续保留原反例，Windows原生执行未验证。

2026-12-03后续修复及实测已记入[Windows前置复核](dev18-alpha12-windows-readiness-20261203.md)。一致性审计默认只读，新的--output拒绝覆盖旧记录。

本报告对照同一冻结 `3.0.0-alpha.12`（`../nds-web-templ/vendor/nds-request-api-3.0.0-alpha.12.tgz`，SHA256 `f612f3387fc3ec71e0f019d378a65e4eb35a06ca20f58908b4354fd931826590`），完成安装包导出、8 份公开声明、验收台账引用与 macOS 已验/未验清单的一体化核对。[一致性审计 JSON](dev18-alpha12-consistency-audit-20261201.json) · [Windows 最终验收手册](dev18-alpha12-windows-handoff.md)

## 一致性审计结果（`scripts/audit-dev18-alpha12-v3.mjs`）

| 审计项目                                                                                | 实测结果                                                                                                                                       |
| --------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| 冻结归档与 `ae/package.json` 版本                                                       | `3.0.0-alpha.12`（SHA256 一致，71 份安装包文件 `auditClientTarball` 通过）                                                                     |
| `ae/package.json` 导出与入口（`exports` / `bin` / `main` / `types`）                    | **25/25** 项在工作区与 `tar -tzf` 归档均存在；非 `package.json` 实体字节 SHA256 100% 一致，`package.json` 版本/exports/bin/main/types 结构一致 |
| 8 份公开 `.d.ts`（`index`/`core`/`generated`/`auth`/`sse`/`ws`/`quasar`/`quasar-boot`） | **8/8** 与冻结 tarball 内字节 SHA256 100% 一致                                                                                                 |
| 验收台账引用完整性（`docs/tasks/nds-api-rebuild-acceptance.json`）                      | `26` 项实验 + `154` 项验收标准中全部唯一证据路径均存在（`missingEvidencePaths: 0`）                                                            |
| 全量源码与治理门禁（`ceab358` / `66d1cf1`）                                             | `pnpm test:rebuild` 662/662、`pnpm check:governance`、`pnpm test:governance` 10/10 全部通过                                                    |

## macOS 本机已完成同包验证清单（`3.0.0-alpha.12`）

| 领域                                                   | 结论摘要                                                                                                                                                                                                                      | 证据入口                                                                                                                                                                                                                                                                                                                                                                                                                           |
| ------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 公共符号与双后缀诊断                                   | JS/TS 含空格宿主 11 值/7 类型名称一致，18 钩子与 4 次双后缀拒绝、卸载保护 20 文件通过                                                                                                                                         | [dev17-alpha12-public-20261127.md](dev17-alpha12-public-20261127.md)                                                                                                                                                                                                                                                                                                                                                               |
| 安装生命周期与 `HMR/manual/卸载`                       | 新含空格 JS/TS 宿主自动 boot/HMR/manual/销毁（20 GET）与真卸载 21 文件保护通过                                                                                                                                                | [dev17-alpha12-lifecycle-20261127.md](dev17-alpha12-lifecycle-20261127.md)                                                                                                                                                                                                                                                                                                                                                         |
| 严格类型消费与 Quasar 依赖定位                         | 30 核心 + 9 生成 + 3 Quasar 反例全过；Quasar 完整声明 11 条 `TS2307` 1:1 归属 `@quasar/app-vite@3.10.2`，AE 自有 8 入口 0 错，6 非 Quasar 入口 `skipLibCheck: false` 全过                                                     | [dev17-alpha12-signatures-20261127.md](dev17-alpha12-signatures-20261127.md) · [dev17-alpha12-quasar-deps-20261201.md](dev17-alpha12-quasar-deps-20261201.md)                                                                                                                                                                                                                                                                      |
| 同址 SSE 修复、SSR 与五版能力/响应/`iframe` 矩阵       | 修复同址 SSE 缓存停滞；Chrome 119/158、Firefox 124/161、Safari 27.2 完成 SSR 双模式（60 HTTP/10 WS）、23 项能力诊断（115/115）、生成响应/错误（55 HTTP）与同源 `iframe` 四组套件（95 HTTP/45 WS 升级，已卸载 Firefox 镜像）   | [dev17-alpha12-sse-cache-20261126.md](dev17-alpha12-sse-cache-20261126.md) · [dev17-alpha12-client-hosts-20261126.md](dev17-alpha12-client-hosts-20261126.md) · [dev17-alpha12-capabilities-20261201.md](dev17-alpha12-capabilities-20261201.md) · [dev17-alpha12-browser-responses-20261201.md](dev17-alpha12-browser-responses-20261201.md) · [dev17-alpha12-iframe-realms-20261201.md](dev17-alpha12-iframe-realms-20261201.md) |
| 公共运行行为、认证双链、Helpers 与复杂生成模型         | Chrome 158 完成默认生命周期、`ApiError` 脱敏白名单、全 scheme 与 `OR/AND`/覆盖、`allSettledLimited`/`dedupe`/`createOperationContext`、`unwrap`+多状态+多媒体+`urlencoded`/`multipart`+SSE/WS（40 HTTP/1 SSE/1 WS，active 0） | [dev17-alpha12-runtime-behavior-20261201.md](dev17-alpha12-runtime-behavior-20261201.md)                                                                                                                                                                                                                                                                                                                                           |
| 真实 `RuoYi-Vue-Plus` 有效 token 与 `templ` 双 UI 联调 | 本地真实 `ruoyi-admin.jar` + `ruoyi-plus-soybean` 加密登录参数完成有效 JWT 读取 `admin`/`getRouters`、错误 `Clientid` 拒绝、真实 `logout` 后失效，以及 `nds-web-templ` Naive/Ant Design Vue 双 SPA 实测（JWT 零泄露）         | [dev17-alpha12-ruoyi-live-auth-20261201.md](dev17-alpha12-ruoyi-live-auth-20261201.md) · [dev15-alpha12-templ-ruoyi-live-20261201.md](dev15-alpha12-templ-ruoyi-live-20261201.md)                                                                                                                                                                                                                                                  |
| 资源矩阵、`RL30`、长期对比与生产入口                   | `RL01–RL44`（43 达标/0 失败/1 平台未完成）、macOS 五版双 UI `RL30`、两组 720s 长期窗、静态/source 预算通过                                                                                                                    | [dev16-alpha12-rl-matrix-20261127.md](dev16-alpha12-rl-matrix-20261127.md) · [dev16-alpha12-templ-rl30-20261127.md](dev16-alpha12-templ-rl30-20261127.md) · [dev16-alpha12-long-comparison-20261127.md](dev16-alpha12-long-comparison-20261127.md) · [dev16-alpha12-entry-20261127.md](dev16-alpha12-entry-20261127.md)                                                                                                            |

## 明确保留的未验与边界清单（不得静默关闭）

1. **Windows 平台整套验收（留到最后）**：原生 Windows（Node `22.22.2` / pnpm `10.29.2` / 含空格路径）尚未实测，执行步骤见 [Windows 最终验收手册](dev18-alpha12-windows-handoff.md)。
2. **缺环境浏览器版本**：**Edge 119**、**Edge 稳定版** 与 **Safari 17.4** 本机无可用安装包，保持**未验证**。
3. **Quasar 上游依赖声明边界**：`@quasar/app-vite@3.10.2` 主入口桶导出导致的 11 条 `TS2307` 已完成归属定位，不以 `skipLibCheck: true` 掩盖或伪造声明消除，原 11/27 失败证据保留。
4. **Safari `iframe` 仅移除 DOM 边界**：`alpha.12` 本次 `1/1` 通过，但因 `alpha.11` 存在仅移除 DOM 未主动取消 HTTP 的间歇清理反例且未修改 SDK，仍要求同页多应用使用显式卸载与主动取消。
5. **实验 `lazy` 入口与整夜自然 GC/RSS**：`alpha.12` 实验 `lazy` 两项生产体积指标未过门槛，继续延期；长期对照仅覆盖 720 秒显式 GC 观察窗，不声明整夜自然 GC/RSS。
6. **交付状态**：2026-12-03远端分支已更新至fd5c4d0，包含3399ee8；npm发布仍待维护者单独执行。本轮为开发环境验收，未纳入托管CI流程。

## 复现命令

```sh
node scripts/audit-dev18-alpha12-v3.mjs
pnpm check:governance && pnpm test:governance
```

## 修订记录

| 版本 | 日期       | 修订内容                                                                                                                                |
| ---- | ---------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| v1.3 | 2026-12-04 | 关联完整声明的受控审计配置及可复现验证，保留原始失败与平台边界。 |
| v1.2 | 2026-12-03 | 同步远端提交状态、Quasar依赖补齐失败与Safari三轮对照，Windows待验。 |
| v1.1 | 2026-12-03 | 关联Windows执行前置修复与不覆盖证据的审计入口。 |
| v1.0 | 2026-12-01 | 完成 `3.0.0-alpha.12` DEV-18 一致性审计（25 导出/8 声明/全部台账引用通过），汇总 macOS 已验矩阵与 Windows/Edge/Safari 17.4 等未验边界。 |
