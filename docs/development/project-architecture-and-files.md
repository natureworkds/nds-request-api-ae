# 工程整体架构与目录文件详解

> 本文档面向希望深入了解 `nds-request-api-ae` 仓库内部结构、模块划分与维护职责的开发者，提供**全工程架构图**以及**各文件夹与核心文件的逐层说明**。所有目录职责严格对齐 [config/directory-policy.json](../../config/directory-policy.json) 与 [directory-guide.md](./directory-guide.md)。

## 用途与前提

- **用途**：快速定位任意功能对应的源码、脚本、测试、配置与文档，明确“哪些文件会发布到 npm / tarball、哪些仅供仓库开发与验收使用”。
- **工程形态**：pnpm Monorepo（根工作区 + `ae/` 发布包 + `playground/` 调试宿主），工具链固定为 Node `22.22.2`、pnpm `10.29.2`、TypeScript `6.0.3`。

---

## 一、工程整体架构图

```mermaid
flowchart TB
  subgraph Workspace["nds-request-api-ae 根工作区（私有 Monorepo，不直接发布）"]
    subgraph PublishPkg["ae/ —— 唯一对外发布的 Quasar App Extension 包"]
      AEHooks["src/*.js & src/runtime/*（Quasar 扩展安装/卸载/Boot 装配钩子）"]
      AEClient["src/client/**（浏览器运行时源码：HTTP / 认证 / 恢复 / SSE / WS / Helpers）"]
      AECli["src/cli/**（Node 侧 nds-api 七命令 CLI、差异引擎、Orval 生成与原子事务）"]
      AEDist["dist/client/**（构建产物 ESM + .d.ts，随 tarball 分发）"]
      AEClient -- "pnpm build:client" --> AEDist
    end

    Playground["playground/ —— 本地 Quasar 调试宿主（manual 烟测，不发布）"]
    Config["config/ & patches/ —— 工程治理规则与 @quasar/app-vite 补丁"]
    Scripts["scripts/ —— 构建、打包、治理门禁与 4-Wave 跨平台验收脚本"]
    Tests["tests/ —— 674 项回归单测、治理测试与协议/浏览器夹具"]
    Docs["docs/ —— 架构契约、ADR 决策、入门教程、任务台账、验收证据与记忆库"]
  end

  Playground -. "本地调试引用" .-> PublishPkg
  Scripts -- "编译 / 校验 / 打包 / 验收" --> PublishPkg
  Tests -- "单元测试 & 协议回归" --> PublishPkg
  Config -- "约束目录/提交/行数门禁" --> Scripts
```

---

## 二、根目录文件与一级文件夹说明

### 1. 根目录核心文件

| 文件                              | 职责说明                                                                                                                     |
| --------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `package.json`                    | 根工作区脚本入口（`build:client`、`test:rebuild`、`check:governance`、`test:governance`、`pack:candidate` 等）与开发依赖锁定 |
| `pnpm-workspace.yaml`             | 声明 Monorepo 子包（`ae`、`playground`）与依赖补丁配置                                                                       |
| `pnpm-lock.yaml`                  | 精确锁定的依赖树与完整性校验摘要                                                                                             |
| `AGENTS.md`                       | 面向 AI 智能体与协作者的仓库工作约定入口（九项硬约束 `AR-01`–`AR-09`）                                                       |
| `README.md`                       | 仓库总入口：产品定位、快速导航、Gate 3 跨平台验收总表与开发命令                                                              |
| `.gitattributes`                  | 强制源码与生成基线使用 LF 行尾，防止跨平台假 diff                                                                            |
| `.oxfmtrc.json` / `.editorconfig` | 统一代码与文档格式化配置（`oxfmt`）                                                                                          |
| `.npmrc` / `.gitignore`           | pnpm 行为配置与忽略规则（忽略 `.workbuddy/`、构建产物与本地缓存）                                                            |
| `nds-api.config.json`             | 旧版 P0 配置样本，仅保留夹具引用。v3 宿主使用 `nds-api init` 创建配置                                                                                     |
| `LICENSE` / `NOTICE`              | MIT 开源许可证与第三方声明                                                                                                   |

### 2. 一级文件夹职责（对齐 `directory-policy.json`）

| 目录                                 | 归属与发布属性           | 职责说明                                                                                           |
| ------------------------------------ | ------------------------ | -------------------------------------------------------------------------------------------------- |
| `ae/`                                | **对外发布包**           | 独立 Quasar App Extension 包，包含浏览器运行时源码、Node CLI、Quasar 钩子及构建后的 `dist/client/` |
| `playground/`                        | 本地调试（不发布）       | 本地 Quasar 调试工程，用于开发期手工烟测与 `manual` 模式验证                                       |
| `config/`                            | 工程治理                 | 目录职责政策、提交规范策略与治理例外登记                                                           |
| `patches/`                           | 工具链补丁               | `@quasar/app-vite@3.10.2` 跨平台兼容补丁及说明                                                     |
| `scripts/`                           | 工程自动化               | 构建、打包、治理检查、安装生命周期、5 浏览器矩阵、长时压测与真实 RuoYi 联调脚本                    |
| `tests/`                             | 自动化测试               | 674 项源码与协议回归用例、治理单测及 `tests/fixtures/` 测试夹具                                    |
| `docs/`                              | 知识与文档               | 设计契约、ADR 架构决策、第三方教程、任务与验收台账、验收报告与错误记忆                             |
| `.github/` / `.cursor/` / `.vscode/` | 协作与 IDE               | GitHub 模板、Cursor 规则薄入口与共享编辑器配置                                                     |
| `.workbuddy/`                        | 本地临时目录（不入 Git） | 冻结 `.tgz` 候选、临时宿主安装、浏览器截图与长时压测原始产物                                       |

---

## 三、核心发布包 `ae/` 内部架构与文件详解

`ae/` 是唯一通过 `pnpm --dir ae pack` 打包分发的目录。其内部划分为 **Quasar 扩展钩子**、**浏览器请求运行时（`src/client/`）** 与 **Node CLI（`src/cli/`）** 三大部分。

### 1. 包清单与 Quasar 扩展钩子（`ae/`、`ae/src/`、`ae/src/runtime/`）

| 文件                                          | 职责说明                                                                                                                                             |
| --------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ae/package.json`                             | 发布包元数据、`bin`（`nds-api`）、13 个 `exports` 子路径 映射（`.`、`/core`、`/auth`、`/sse`、`/ws`、`/quasar`、`/quasar/boot`、`/generated` 等）及生产依赖 |
| `ae/README.md`                                | 随包分发的使用说明文档                                                                                                                               |
| `ae/tsconfig.json` / `ae/tsconfig.build.json` | 客户端源码严格类型检查与 ESM/声明文件构建配置                                                                                                        |
| `ae/src/index.js`                             | Quasar AE 主入口：检查宿主配置完整性，向 `quasar.config` 自动登记仅客户端 boot（`server: false`）与 Vite 虚拟模块别名                                |
| `ae/src/install.js`                           | `quasar ext invoke` 钩子：仅创建缺失的 `src/nds-request.config.ts/.js` 模板，保留已有配置，双后缀冲突时报错                                          |
| `ae/src/uninstall.js`                         | `quasar ext uninvoke/remove` 钩子：清理自动注册项，严格保留宿主配置与 `src/api/**` 源码                                                              |
| `ae/src/prompts.js`                           | Quasar 扩展交互提示定义                                                                                                                              |
| `ae/src/runtime/host-config.js`               | Node 侧静态定位与校验宿主 `src/nds-request.config.ts/.js`（不执行宿主运行期代码）                                                                    |
| `ae/src/runtime/extension-boot.js`            | 衔接 Quasar `beforeBuild` / `extendConf` 的客户端 boot 装配与去重逻辑                                                                                |
| `ae/src/templates/.gitkeep`                   | 保留的模板目录占位（业务 API 统一由 `nds-api` CLI 生成，不在此处生成）                                                                               |

### 2. 浏览器请求运行时（`ae/src/client/`）

#### （1）公开入口与顶层装配文件（`ae/src/client/*.ts`）

| 文件                                                                   | 职责说明                                                                                       |
| ---------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `index.ts`                                                             | 包根总出口：重导出默认实例生命周期、核心工厂、`http`、错误类、策略与 helpers                   |
| `runtime.ts`                                                           | 默认全局实例状态机（`uninitialized -> ready -> destroyed`）与 `createNdsAPI` / `http` 入口实现 |
| `core.ts` / `auth.ts` / `errors.ts`                                    | 对应 `/core`、`/auth`、`/errors` 的公开出口与 `ApiError` 脱敏白名单实现                        |
| `generated.ts` / `generated-types.ts`                                  | 供生成代码使用的 `operationTarget` 协议符号与 `HttpResult` / `GeneratedOperation` 类型         |
| `policies.ts` / `policy-types.ts`                                      | `createBusinessResponsePolicy` 业务响应策略构造器与类型                                        |
| `helpers.ts` / `helper-types.ts`                                       | `allSettledLimited`（有界并发批量）、`createOperationContext`（幂等上下文）与去重导出          |
| `sse.ts` / `ws.ts` / `stream-types.ts`                                 | `/sse`（`createSseClient`）与 `/ws`（`createWsClient`）公开入口及流类型定义                    |
| `quasar.ts` / `quasar-boot.ts` / `quasar-setup.ts` / `quasar-owner.ts` | `defineNdsRequestConfig`、Quasar 客户端自动 boot、HMR 所有权与销毁防误杀控制                   |
| `auth-types.ts` / `host-config.d.ts`                                   | 认证类型与宿主配置虚拟模块声明                                                                 |

#### （2）HTTP 内核子模块（`ae/src/client/core/`，按职责说明）

根层保留共享类型、状态和能力检测。内部实现归入 `auth/`、`config/`、`recovery/`、`operations/`、`http/`、`projection/`、`scheduling/`、`foundation/`。这些路径只供维护者定位，宿主继续从包根或公开子路径导入。

| 功能域                   | 包含文件                                                                                                                                | 核心职责                                                                                                                                                          |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **配置、能力与状态**     | `config/config.ts`、`capabilities.ts`、`foundation/guards.ts`、`state.ts`、`types.ts`、`error-types.ts`、`foundation/url.ts`                                         | 初始化配置严格校验、浏览器 Web API 能力预检（`API_CAPABILITY_MISSING`）、实例状态容器、URL 规范化                                                                 |
| **双层认证链**           | `auth/auth.ts`、`config/auth-config.ts`、`auth/auth-requirements.ts`、`auth/auth-choice.ts`、`auth/auth-encode.ts`、`auth/auth-injection.ts`                            | 分别解析“接口认证要求（OR/AND/scheme/scopes）”与“凭据材料来源（Bearer/API Key/Basic/Cookie/自定义 Adapter）”，支持 `origin` 覆盖与单次匿名覆盖                    |
| **受控刷新与安全重放**   | `recovery/recovery.ts`、`config/recovery-config.ts`、`recovery/recovery-context.ts`、`recovery/recovery-task.ts`、`recovery/replay.ts`                                             | 默认关闭的受控刷新引擎、single-flight 合并、会话/版本 fencing、有界失败记录与幂等安全重放（至多一次）                                                             |
| **队列、期限与资源调度** | `scheduling/queue.ts`、`scheduling/control-work.ts`、`foundation/deadline.ts`、`scheduling/signals.ts`                                                                              | 每 origin 并发与排队上限、单调时钟分段超时、控制工作额度（刷新/WS ticket 独立预算）、`AbortSignal` 级联取消                                                       |
| **HTTP 传输与响应**      | `http/request.ts`、`http/request-input.ts`、`operations/operation.ts`、`operations/operation-input.ts`、`http/transport.ts`、`http/media.ts`、`http/response.ts`、`http/policy-decision.ts` | 参数与请求体编码（JSON/urlencoded/multipart）、基于 `Ky` 的发送与重定向阻断（`API_REDIRECT_BLOCKED`）、响应解码（JSON/Blob/text/204）与宿主 `responsePolicy` 裁决 |
| **可选响应投影**         | `projection/projection.ts`、`projection/projection-types.ts`                                                                                                  | 按编译好的 `unwrap` 计划在运行时执行安全路径提取与分页字段映射，保留原始响应体不变                                                                                |
| **去重与幂等助手**       | `operations/dedupe.ts`、`operations/dedupe-result.ts`、`operations/idempotency.ts`、`operations/idempotency-code.ts`、`operations/helper-input.ts`                                             | 显式请求去重（多等待者取消隔离）、`Idempotency-Key` 注入与 `unknown` 状态防误重放                                                                                 |

#### （3）流式传输与共享资源池（`ae/src/client/streams/`）

| 文件                                                                                                       | 职责说明                                                                                                                                             |
| ---------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `resources.ts`                                                                                             | 实例级总接收缓冲预算（默认 `32 MiB`）、共享底层帧字节精确计量（避免多读取器重复记账）与配额回收                                                      |
| `consumers.ts` / `observers.ts`                                                                            | 异步迭代器（单待决 `next()` 守卫、慢消费者局部溢出隔离）与回调监听器注册管理                                                                         |
| `sse-config.ts` / `sse-parser.ts` / `sse-reader.ts`                                                        | SSE 配置校验、有界行/消息字节增量解析、`no-store` Fetch 流读取、`Last-Event-ID` 断点续传与有界重连                                                   |
| `ws-config.ts` / `ws-ticket.ts` / `ws-connection.ts` / `ws-data.ts` / `ws-messages.ts` / `ws-heartbeat.ts` | WS 配置校验、一次性短期 ticket 申请、原生 WebSocket 生命周期、UTF-8/View/Blob 发送字节与 `bufferedAmount` 同步计量、消息惰性解码与自定义心跳超时检测 |

### 3. Node 开发期 CLI（`ae/src/cli/`，按职责说明）

根目录只保留命令入口 `bin.js` 和声明 `vendor-types.d.ts`。原有 122 个文件的去向见[逐文件清单](./functional-directory-review.md)，另增 `profiles/source-hash.js` 统一指纹算法。下表按维护任务列出代表文件。后台线程与启动器同目录，生成器从 `generation/templates/` 读取模板，宿主仍执行 `nds-api`。

| 功能域                         | 代表文件                                                                                                                                                                                                                                                                                                  | 核心职责                                                                                                                                   |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| **命令入口与编排**             | `bin.js`、`commands/arguments.js`、`commands/runner.js`、`commands/command-coordinator.js`、`commands/command-output.js`、`commands/init-config.js`、`foundation/diagnostics.js`                                                                                                                                                                                  | 解析七个正式命令（`init/check/pull/diff/apply/discard/generate`），统一结构化诊断输出与退出码                                              |
| **来源配置与规范读取**         | `sources/source-config.js`、`sources/source-response-config.js`、`sources/source-reader.js`、`sources/source-references.js`、`foundation/document-parser.js`、`sources/source-normalize.js`、`sources/canonicalize.js`、`model/source-identity.js`、`snapshots/source-snapshot.js`、`sources/swagger-locations.js`                                                                           | 校验 `nds-api.config.json`、安全读取 file/URL（含同源逐跳重定向与外部 `$ref` 限制）、Swagger 2.0 转 OAS 3、规范归一化与原文坐标映射        |
| **自定义 JSON v1 转换**        | `sources/custom/custom-definition.js`、`sources/custom/custom-definition.schema.json`、`sources/custom/custom-structure.js`、`sources/custom/custom-schemas.js`、`sources/custom/custom-security.js`、`sources/custom/custom-locations.js`                                                                                                                                                          | 校验并转换自有精简接口定义（`ndsApi: 1`）为标准 OpenAPI 内部模型                                                                           |
| **命名锁与 API 建模**          | `model/api-model.js`、`model/api-names.js`、`model/operation-ids.js`、`model/operation-names.js`、`snapshots/name-lock.js`、`model/operation-context.js`                                                                                                                                                                                          | 分组策略、保留字检查、稳定内部 ID 与公开导出短名锁定（防止 `add_17` 平移破坏）                                                             |
| **方向性差异与类型比较**       | `comparison/comparison-engine.js`、`profiles/comparison-profile.js`、`comparison/comparison-view.js`、`reports/change-report.js`、`comparison/contract-changes.js`、`comparison/schema-changes.js`、`comparison/schema-domain.js`、`comparison/schema-inclusion.js`、`comparison/schema-value.js`、`model/schema-walk.js`、`client-type-*.js`、`report-*.js`、`reports/server-diagnostics.js`、`reports/projection-report.js` | 结合原生 diff 与方向性规则（请求逆变 / 响应协变）、独立枚举值空间比较、多 `servers` 诊断与客户端 ABI 类型比较（独立 Worker 进程）          |
| **Orval 生成与模板**           | `generation/generator.js`、`generator-*.js`、`generation/orval-operation-view.js`、`generation-*.js`、`model/generated-layout.js`、`generation/generated-inspection.js`、`projection/unwrap-plan.js`、`projection/unwrap-rules.js`、`projection/unwrap-schema.js`、`*.template.ts.txt`                                                                                            | 调用 Orval 与内置模板生成静态总入口、按 `source` 入口、工厂入口、参数/请求体/响应/投影/流式绑定代码，并对生成物做强完整性校验              |
| **宿主影响、格式化与原子事务** | `analysis/host/host-impact.js`、`analysis/host/host-impact-worker.js`、`analysis/host/host-attribution.js`、`analysis/host/host-snapshot.js`、`format-*.js`、`format/git-text-policy.js`、`format/git-process.js`、`transaction/project-lock.js`、`snapshots/candidate-store.js`、`workflow/candidate-plan.js`、`workflow/adoption-plan.js`、`snapshots/manifest.js`、`transaction*.js`、`foundation/local-files.js`                         | 评估宿主调用受影响范围、遵循宿主 Oxfmt/Prettier 配置与 Git LF 规则、跨进程项目锁（防并发与死进程恢复）、候选存储与可崩溃回滚的原子写入事务 |

---

## 四、`playground/`、`config/`、`patches/` 详解

### 1. `playground/`（本地调试宿主，不发布）

| 路径                                                                      | 职责说明                                                    |
| ------------------------------------------------------------------------- | ----------------------------------------------------------- |
| `playground/package.json` / `quasar.config.ts` / `quasar.extensions.json` | 独立 Quasar 调试宿主配置，直接挂载工作区 `ae` 扩展          |
| `playground/src/nds-request.config.ts`                                    | 调试宿主运行期请求配置样例                                  |
| `playground/src/pages/` / `router/` / `components/`                       | 演示页面（`index.vue`、`test1.vue`、`test2.vue`）与路由定义 |

### 2. `config/`（工程治理配置）

| 文件                                | 职责说明                                                                                   |
| ----------------------------------- | ------------------------------------------------------------------------------------------ |
| `config/directory-policy.json`      | 源码、测试、夹具与脚本的目录登记与职责定义，由 `check:governance` 强制校验 |
| `config/commit-policy.json`         | Conventional Commits 中文描述与提交范围检查规则                                            |
| `config/governance-exceptions.json` | 超出 300/500 行阈值的已登记例外基线清单                                                    |

### 3. `patches/`（工具链补丁）

| 文件                                     | 职责说明                                                           |
| ---------------------------------------- | ------------------------------------------------------------------ |
| `patches/@quasar__app-vite@3.10.2.patch` | 修复 `@quasar/app-vite@3.10.2` 特定构建/跨平台兼容性问题的定向补丁 |
| `patches/README.md`                      | 补丁背景、作用范围及外部宿主的显式接入说明                         |

---

## 五、`scripts/` 自动化脚本分类详解

`scripts/` 根层保留 66 个工程与交接入口。146 个专项脚本归入 `verification/` 的浏览器、契约、堆、宿主和资源子目录及 `records/`。原有 `distribution/`、`governance/` 分别管理打包与治理。复核验收报告中的原文件时查阅[历史源码路径索引](./archived-source-links.md)。

| 分类                     | 代表脚本                                                                                                                                                                                                                                                                                | 用途说明                                                                                                                      |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| **构建与打包**           | `build-client.mjs`、`pack-candidate.mjs`、`verify-candidate-hash.mjs`、`verify-distribution.mjs`、`verify-release.mjs`、`sync-cli-schemas.mjs`                                                                                                                                          | 编译 `ae/src/client/` 至 `ae/dist/client/`、打包冻结 `.tgz`、校验归档内容与 SHA256                                            |
| **工程治理与钩子**       | `check-governance.mjs`、`setup-hooks.mjs`、`verify-commit-msg.mjs`、`verify-ci-commits.mjs`、`scripts/governance/*`                                                                                                                                                                     | 执行目录政策、行数上限、提交信息格式与 Git hooks 校验                                                                         |
| **安装与生命周期验收**   | `verify-install-v3.mjs`、`serve-install-v3.mjs`、`run-installed-boot-v3.mjs`、`verify-installed-lifecycle-v3.mjs`、`finish-install-v3.mjs`、`verify-quasar-declarations-v3.mjs`、`verify-enum-values-v3.mjs`、`verify-enum-extensions-v3.mjs`                                           | 在含空格路径的全新 JS/TS 宿主上实测真实 `.tgz` 安装、`invoke`、HMR/manual/销毁、卸载保护、受控 Quasar 严格声明与枚举变更      |
| **跨浏览器与 SSR 验收**  | `prepare-platform-v3.mjs`、`verify-platform-v3.mjs`、`verify-native-ssr-v3.mjs`、`verify-platform-capabilities-v3.mjs`、`verify-alpha12-native-capabilities-v3.mjs`、`verify-platform-responses-v3.mjs`、`verify-alpha12-iframe-realm-v3.mjs`、`verification/resources/verify-alpha12-runtime-behavior-v3.mjs` | 在 Chrome 119/158、Firefox 124/161、Safari 27.2 与 Edge 159 上实测能力诊断、响应模型、同源 `iframe`、SSR 双模式与公共运行行为 |
| **资源矩阵与长时性能**   | `run-resource-matrix-v3.mjs`、`run-templ-rl30-*.mjs`、`verification/heap/run-long-profile-v3.mjs`、`verification/heap/analyze-extended-profile-v3.mjs`、`verification/heap/verify-long-profile-v3.mjs`、`verification/resources/profile-entry-v3.mjs`、`verification/browser/run-entry-browser-v3.mjs`、`verification/records/resources/record-entry-full-v3.mjs`                                                        | 执行 `RL01–RL44` 24 组浏览器矩阵、5 浏览器 `RL30` 双 UI 压力、两组 180s+720s 堆稳定性对照与 360 次冷暖入口导航预算            |
| **真实后端与一致性审计** | `audit-dev18-alpha12-v3.mjs`、`verification/contracts/verify-rc1-wave-a-experiments-v3.mjs`、`verify-alpha12-ruoyi-live-v3.mjs`、`verify-alpha12-templ-ruoyi-live-v3.mjs`、`ruoyi-windows-*.ps1`                                                                                                               | 核对 25 导出 / 8 `.d.ts` / 0 断链一致性、同包 E6–E26 实测，以及对接真实 `RuoYi-Vue-Plus` 与 `nds-web-templ` 的跨平台联调      |

---

## 六、`tests/` 测试套件说明

按 `cli/`、`runtime/`、`integration/`、`tooling/` 找测试。夹具按 `fixtures/cli/`、`fixtures/runtime/`、`fixtures/platform/`、`fixtures/host/`、`fixtures/resources/` 查找。运行 `pnpm test:runtime` 先构建客户端，再由 `tests/public-types.ts` 检查产物声明、`tests/runtime-v3-types.ts` 检查源码类型，最后运行 `runtime/*.test.mjs`。旧接口样例保存在 `tests/legacy-v2/`。

`tests/` 包含单元测试、集成测试与 `tests/fixtures/` 夹具（`pnpm test:rebuild` 运行全量 674 项回归，`pnpm test:governance` 运行 11 项治理测试）：

| 测试分组                 | 代表文件                                                                                                                                                                                                                                                                                                                                   | 覆盖范围                                                                                       |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------- |
| **运行时与 HTTP/重定向** | `integration/platform-capabilities-v3.test.mjs`、`runtime/runtime-v3-http.test.mjs`、`runtime/runtime-v3-classification.test.mjs`                                                                                                                                                                                                                                      | 能力预检、HTTP 请求/响应解码、重定向阻断、错误分类                                             |
| **认证与恢复重放**       | `auth-v3-*.test.mjs`、`recovery-v3-*.test.mjs`                                                                                                                                                                                                                                                                                             | 双层认证链、OR/AND/scopes/adapter、single-flight 刷新、会话 fencing 与重放边界                 |
| **流式传输（SSE / WS）** | `streams-v3-*.test.mjs`、`sse-*.test.mjs`、`stream-*.test.mjs`、`ws-v3-*.test.mjs`                                                                                                                                                                                                                                                         | 增量解析、消费者隔离、缓冲限额、ticket 控制队列、心跳与重连                                    |
| **Helpers 与可选投影**   | `helpers-*.test.mjs`、`projection-*.test.mjs`                                                                                                                                                                                                                                                                                              | `allSettledLimited`、去重、双进程持久化幂等夹具（E9）、嵌套联合 `unwrap` 投影                  |
| **CLI、差异与事务恢复**  | `source-*.test.mjs`、`operation-id-*.test.mjs`、`cli/canonical-v3.test.mjs`、`cli/generator-v3.test.mjs`、`cli/change-report-v3.test.mjs`、`direction-*.test.mjs`、`client-types-*.test.mjs`、`e17-*.test.mjs`、`format-*.test.mjs`、`cli/project-lock-v3.test.mjs`、`cli/transaction-v3.test.mjs`、`cli/adoption-recovery-v3.test.mjs`、`cli/host-impact-v3.test.mjs` | 七命令全链路、自定义 JSON v1、命名锁、方向性差异、枚举值空间比较、格式化、项目锁与进程崩溃回滚 |
| **Quasar 集成与治理**    | `integration/integration-v3-files.test.mjs`、`integration/integration-v3-owner.test.mjs`、`tooling/governance.test.mjs`、`tooling/commit-range.test.mjs`、`tooling/directory-policy.test.mjs`、`tooling/hook-ownership.test.mjs`                                                                                                                                                                   | Quasar 安装/卸载文件保护、boot 所有权隔离与仓库治理硬门禁                                      |
| **测试夹具与审计配置**   | `tests/fixtures/**`（含 `quasar-full-types-profile/`、`fixtures/runtime/idempotency-dual-harness-v3.mjs` 等）                                                                                                                                                                                                                                               | 协议模拟服务、类型正反例模板、受控 Quasar 严格声明依赖快照与双进程幂等夹具                     |

---

## 七、`docs/` 文档体系说明

| 目录                 | 文件数 | 职责与核心入口                                                                                                                                                                                                                                                                                                     |
| -------------------- | -----: | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `docs/decisions/`    |      4 | 架构决策记录（ADR）：[index.md](../decisions/index.md)、`ADR-0001`（请求运行时）、`ADR-0002`（分发边界）、[ADR-0003](../decisions/ADR-0003-rc1-release-waivers.md)（`3.0.0-rc.1` 首期豁免签收）                                                                                                                    |
| `docs/development/`  |     42 | 架构契约、公开 `.d.ts` 声明基准、配置 Schema、[第三方入门教程](./third-party-onboarding-guide.md)、[完整宿主手册](./host-usage-guide.md)、[目录指南](./directory-guide.md) 与本文档                                                                                                                                |
| `docs/tasks/`        |      5 | [current.md](../tasks/current.md)（当前交付状态）、[nds-api-rebuild-plan.md](../tasks/nds-api-rebuild-plan.md)（`DEV-01–DEV-18` 任务总表）、[nds-api-rebuild-acceptance.json](../tasks/nds-api-rebuild-acceptance.json)（`E1–E26` & `AC-01–AC-154` 机器台账）、[rc1-closure-plan.md](../tasks/rc1-closure-plan.md) |
| `docs/verification/` |    564 | 按日期与候选冻结保存的全部验收报告与机器 JSON（含 `3.0.0-rc.1` Wave A/B/C/D 终验报告与全部历史对照日志）                                                                                                                                                                                                           |
| `docs/knowledge/`    |      5 | 可复用工程知识与踩坑总结索引（[index.md](../knowledge/index.md)）                                                                                                                                                                                                                                                  |
| `docs/memory/`       |     15 | 故障根因记忆索引（[index.md](../memory/index.md)）与高频复发事件详细预防记录（`errors/MEM-*.md`）                                                                                                                                                                                                                  |
| `docs/archive/`      |     13 | 已归档的早期设计文档与 Phase 4 瘦身迁出的历史逐日流水                                                                                                                                                                                                                                                              |

---

## 文档修订记录

| 版本 | 日期       | 修订摘要                                                                                                                          |
| ---- | ---------- | --------------------------------------------------------------------------------------------------------------------------------- |
| v1.3 | 2026-12-16 | 区分源码、构建后声明与历史接口对照。 |
| v1.2 | 2026-12-15 | 按 rc.2 实际目录更新 CLI、运行时、测试与脚本导航，区分公开入口与内部路径。 |
| v1.1 | 2026-12-15 | 区分 CLI 和 HTTP 内核的逻辑分组与实际目录，补充目录走查报告入口，更新开发文档总数。 |
| v1.0 | 2026-12-14 | 首次落盘全工程架构图及根目录、`ae/`、`playground/`、`config/`、`patches/`、`scripts/`、`tests/`、`docs/` 各层目录与核心文件详解。 |
