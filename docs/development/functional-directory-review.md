# 按功能域整理目录的走查报告与调整方案

> **实施更新（2026-12-15）** 方案 C 已在 rc.2 按批落地。下文保留走查时的判断、统计和原始 122 个文件的映射。当前 CLI 增加了 `profiles/source-hash.js`，实际共 123 个文件。现状看[目录详解](./project-architecture-and-files.md)，验证及限制看[迁移记录](../verification/rc2-domain-layout.md)。

## 1. 判断

**有条件可行。** 建议从 AE 的 `ae/src/cli/` 开始，试搬宿主影响分析的 5 个文件，验证后再分批扩展。目标是让维护者从问题直接找到入口、实现和验收用例，保持宿主命令、公开导出和生成目录不变。本节记录实施前的评审范围。

走查基线为 2026-12-15 的 `nds-request-api-ae@5f6d411` 和 `nds-web-templ@432a3c0f`。下文未写仓库名的路径均相对 AE 根目录，源码行号对应上述提交。当前架构说明已列出 7 组 CLI 职责，但它们共用一个物理目录，见[架构说明](./project-architecture-and-files.md#L129-L140)。公开命令指向 `src/cli/bin.js`，打包清单包含 `src/cli`，公开导出未列 CLI 内部文件，见 [ae/package.json 第 20–78 行](../../ae/package.json#L20-L78)。因此可以在包内重排实现，同时保留原入口。

## 2. 最可能失败的三种情形

按本次走查的风险判断排序，未统计历史发生概率。

1. **漏改普通导入之外的路径。** 当只让编辑器改写 JS 导入时，两个后台线程（Worker）、7 个模板、3 份生成的校验规则和包版本读取仍可能指向旧位置。结果可能是帮助命令成功，实际分析或生成才失败。外部路径扫描另命中 69 个文件，范围见第 6 节。
2. **工具自身变化干扰宿主评审。** 当改写参与哈希的相对导入或把新路径直接当成哈希键时，即使输入规范相同，生成或比较规则指纹也可能变化。当仍用旧位置读文件时，计算指纹就会失败。须分开验证工具来源变化、生成代码变化和接口契约变化，见第 4 节。
3. **文件归好类，依赖反而更难追踪。** 当按七条命令各建一个目录，或用一个总入口集中导出所有域时，多个命令共用的快照、比较、生成和事务逻辑就容易重复或提前加载。现有 `runner.js:4–16` 在处理完帮助后才加载协调器，`command-coordinator.js:1–10` 集中引入选源、快照、锁与事务。应保留这条加载边界。

## 3. 选择与替代

| 选择 | 适用条件 | 代价与边界 |
| --- | --- | --- |
| **推荐，按能力归属分批搬迁** | 需要长期并行维护规范读取、差异、生成与宿主验证，能为新版安装包做回归 | 按附录映射最终移动 120 个文件，保留 2 个根文件。一次只迁一个可独立验收的文件组 |
| 替代一，只补导航和文件归属索引 | 发布冻结期、暂时没有条件验证新安装包时优先 | 路径完全不变，仍要浏览 122 个同级文件。第 7 节可直接用作现状索引 |
| 替代二，只拆少数内聚模块 | 维护集中在宿主诊断、事务恢复等少数能力，暂时无法承担全部跨目录引用改写时优先 | 可在宿主分析和事务两组后停下，分别处理 5 和 6 个文件。其余模块继续沿用原文件名前缀，仍须核对引用方和版本指纹 |

## 4. 同类问题清单与处理顺序

按 Git 已跟踪的**直属文件数**统计，不含子目录。先看是否混放多种职责、改动是否牵涉多个入口、物理路径是否被程序读取，再决定移动范围。文件数只用于定位，不设统一上限。以下优先级为本报告建议。

| 优先级 | 仓库与目录 | 直属文件 | 判断、措施与证据 |
| --- | --- | ---: | --- |
| 先做 | AE `ae/src/cli` | 122 | 104 个 JS、8 个声明、7 个模板和 3 个 JSON。命令编排、差异计算、代码生成、宿主分析和事务共处。按第 5–7 节分批拆 |
| 第二批 | AE `tests` 与 `tests/fixtures` | 119 / 248 | 用例按 `cli`、`runtime`、`integration`、`tooling` 分组。夹具是测试使用的输入、期望输出和宿主样例，按 `fixtures/<域>/<场景>` 整组搬，跨域共用才放 `shared`。保留相对引用、故意异常的文件名与字节。根包脚本显式引用 88 个不同测试路径，共 184 次，迁前迁后按每条命令核对用例集合，不能只看退出码 |
| 第二批，独立提交 | AE `scripts` | 212 | 209 个 MJS、3 个 PowerShell 脚本。沿用 `distribution/`、`governance/`，优先把新工具放入 `verification/{browser,resources,host}`，可复用工具与场景入口分开。根包脚本显式引用 37 个不同的顶层 MJS 路径，保留对外命令和仍被交接文档直接调用的入口。历史专用脚本按其候选版本保留 |
| 第三批 | AE `ae/src/client/core` | 37 | 先评估 `auth/` 的 6 个认证文件与 `recovery/` 的 4 个刷新文件，再评估请求传输、队列和操作上下文。保留 `client/core.ts`、包导出和声明入口。27 个文件命中源码或构建后内部路径，例如 [HTTP 测试第 5 行](../../tests/runtime/runtime-v3-http.test.mjs#L5) 直接导入 `dist/client/core/state.js`。单独验证运行时，不与 CLI 混改 |
| 仅改检索方式 | AE `docs/verification`、templ `docs/verification` | 562 / 92 | 既有证据保持原路径和内容。先建版本、场景索引，读取器支持两种布局后，才考虑将**新增**证据按候选和场景归档。AE 有 127 个文件含证据路径，[旧审计第 88–90 行](../../scripts/audit-dev18-alpha12-v3.mjs#L88-L90) 只列出第一层 |
| 暂保留 | AE `docs/development`、`ae/src/client`、`ae/src/client/streams` | 38 / 20 / 12 | 开发契约与生成输入先做导航，原始 Schema 路径由 [同步脚本第 4–11 行](../../scripts/sync-cli-schemas.mjs#L4-L11) 读取。客户端公开入口与流协议已有边界，暂不增加目录层级 |
| 暂保留 | templ `src/assets/svg-icon/menu`、`src/assets/svg-icon` | 97 / 22 | 都是 SVG，同种资源集中存放。templ `src/utils/icon.ts:2,12` 用非递归匹配，直接分层会漏图标。若将来按业务拆，先解决同名图标和发现规则，再比较图标集合 |
| 观察 | templ 根目录、`scripts`、`docs/architecture/evidence` | 26 / 22 / 20 | 根配置按工具入口保留，架构证据先索引。脚本若继续增加，可先按 UI 装配和验收分组，核对 templ `package.json:48–72` 的调用入口。当前没有发现需要跟随 AE 搬迁的 CLI 内部路径字面量 |

### CLI 最容易遗漏的路径

| 位置 | 必须一起处理的内容 |
| --- | --- |
| `package.json:19`、`ae/src/cli/client-type-analysis.js:64`、`host-impact.js:72` | 两个 Worker 与各自启动器同目录，改类型检查命令里的两个显式入口，核对 JSDoc 类型路径和测试注入的 Worker 地址 |
| `scripts/build-client.mjs:5`、`scripts/sync-cli-schemas.mjs:4–11`、`custom-definition.js:11`、`source-response-config.js:5`、`change-report.js:20` | 原始 Schema 仍在文档目录。把生成副本的写入位置与三个读取者同步迁移，清洁构建不得在旧根目录再生副本 |
| `generator.js:32–37`、`format-default.js:10`、`generation-profile.js:6` | 显式指向 `generation/templates/`，保持 7 个模板的拼接顺序。按新深度重新定位 AE 包清单，不能误读工作区根包 |
| `generation-profile.js:8–81`、`comparison-profile.js:5–42` | 模板与生成相关 37 项、规范化 19 项、比较规则 28 项，清单有重叠。将稳定逻辑名称与实际文件地址分开，防止每处自行拼路径。保留文件内容校验，比较器自身也在清单中。导入文本变化引起的真实指纹变化应记录，不应固定旧哈希掩盖变化 |
| `scripts/audit-dev18-alpha12-v3.mjs:23`、`scripts/verify-enum-values-v3.mjs:36–45` | 旧审计指定扁平路径，部分还限制候选版本。新版增加明确的布局与版本断言，旧版仍用原断言。禁止用“新旧任意路径存在即通过”掩盖旧文件残留 |

以上简写文件名均位于当前 `ae/src/cli/`，除非已注明其他路径。

## 5. 如何调整和验收

### 按开发者要解决的问题找入口

- “为什么接口多了一个必填参数，却没给出影响提示？”先看 `comparison/schema-changes.js` 的判断，再看 `reports/change-report.js` 的呈现。若要判断旧调用是否还能编译，再进入 `analysis/host/`。
- “为什么真实请求体的编码不对？”从 `generation/generator-body.js` 查看生成逻辑，再到 `generation/templates/body.template.ts.txt` 查看宿主拿到的实现。
- “为什么采用新接口时中断，重启后没有恢复？”从 `commands/command-coordinator.js` 找恢复时机，在 `transaction/` 内核对日志与恢复逻辑。

这些是拟议路径。迁移前的版本可用相同文件名直接在 `ae/src/cli/` 找到文件。

### 依赖边界

`commands` 负责命令生命周期，`workflow` 负责组合各域形成执行计划，`transaction` 负责提交与恢复。比较模块负责判断变化，报告模块组织证据，宿主分析只检查调用影响。保留直接导入，不为每个目录强制增加 `index.js`。基础模块不得反向加载命令或工作流。跨域共享的类型先核对其所有者，不把所有声明堆进一个公共目录。

实测 28 个 JS 文件从 `source-normalize.js` 导入功能，其中 27 个只取 `stableJSON`。该模块第 3–20 行还加载了 OpenAPI 校验器和 Swagger 转换器。建议在目录搬迁稳定后，**另一个提交**提取纯排序序列化函数到 `foundation/stable-json.js`，补入相关指纹输入并核对相同输入的 UTF-8 字节。这个新文件不计入现有 122 个文件的目录映射。

### 分批执行，每批单独可回退

| 批次 | 内容 | 通过条件 |
| --- | --- | --- |
| 0，建立对照 | 固定当前源码、依赖、已保存的原候选及其 SHA256。保存七命令、生成树、比较报告、基线、测试用例集合和发布包文件清单。先补充路径与资源核对用例 | 能从干净安装的原包复现对照。没有原包证据时标为未验证，不用同版本重打代替 |
| 1，试点 | 只移动 `analysis/host` 5 个文件。CLI 内仅 `generation-plan.js:18` 从组外运行时导入该组，组外依赖仅指向拟议的 `foundation`。同步引用、Worker、类型检查和测试入口 | 旧调用兼容与不兼容各一例，宿主检查不可用、Worker 异常和超时各一例。新安装包能定位 Worker，不能将“检查不可用”判成兼容 |
| 2，处理路径 | 先在旧布局验证指纹清单的逻辑名称与文件地址映射，再分批移动基础、模型、响应投影、来源、快照、事务、格式化和指纹模块。每批同步所有使用者 | 文件清单无漏项、无旧副本。仅引入地址映射时核对每个输入的名称与字节，变更自校验源码时单列指纹差异 |
| 3，完成 CLI | 分批迁移生成与模板、客户端分析、比较与报告、工作流与命令。根目录保留 `bin.js` 和 `vendor-types.d.ts`。同步目录指南、架构说明及 `config/directory-policy.json` 的新边界 | 逐一复核附录映射、类型依赖、运行时环和安装包行为，完成下列宿主回归。现行策略仅列根目录、`ae/src` 和 `ae/src/client`，目录登记不能替代依赖检查 |
| 4，独立评估 | 先处理测试与夹具，再处理脚本，最后评估 `client/core`。每次保留原命令和可重放的历史场景 | 用例集合无意外增减、未遗漏旧版审计、公开导出与类型不漂移。历史证据路径不变 |

每批在 AE 根目录按影响运行 `pnpm check:governance`、`pnpm check:cli`，触及生成或比较时加跑 `pnpm test:openapi`、`pnpm test:e17`，完整迁移后执行 `pnpm test:rebuild` 和 `pnpm test:distribution`。命令定义见 [package.json](../../package.json#L15-L30)。每批若发生路径缺失、环、遗漏用例或无法解释的产物差异，停止后续搬迁，撤回该批代码及配套路径变更，保留失败对照。不要回写宿主基线消除差异。

**安装包验收**须使用新版本和新 SHA256，在独立宿主安装同一个新包。与既有候选分目录、同输入对照，不能只运行工作区源码。

1. 从不含配置的目录运行 `nds-api --help`，再在隔离宿主执行 `init`、`check`、`pull`、`diff`、`apply`、`generate`、`discard` 对应场景。为 `discard` 单独准备未采用的候选。检查退出码、JSON、基线与文件所有权，只有显式采用才更新基线。
2. 使用 Swagger 2.0、OpenAPI 3.0/3.1 和自定义定义，逐项检查模板、Schema、两个 Worker、命名锁、生成 TS 文件及调用结果。相同规范下分别报告工具指纹、元数据和语义差异。再引入一个必填参数，确认真实破坏性变化仍可见。
3. 用同一包复验 templ 双 UI 的类型检查、生产构建和生成 API 调用。宿主无需改导入、认证、运行地址或 `src/api/<sourceId>/` 布局。若发生这些改动，按超出目录整理范围处理。

## 6. 已验证的数据与复核方法

- 两仓分别运行以下命令，以每个已跟踪文件的父目录计数。以第 1 节提交为准，新增本文后 AE 的 `docs/development` 会多一份文档。下列命令在仓库根目录执行，可将 `HEAD` 替换为对应基线提交。

```sh
git ls-tree -r --name-only HEAD | awk '{n=sub("/[^/]+$", ""); if (!n) $0="."; count[$0]++} END {for (d in count) print count[d], d}' | sort -nr | head -20
```

- 以 TypeScript 编译器解析 CLI 脚本和声明的相对导入、再导出和字符串动态导入，得到 353 对不重复的文件依赖，其中 252 对跨拟议目录。再计入两个显式 Worker 地址，按附录归并并去掉组内引用后有 51 对跨组依赖，未发现运行时组间环。两个 Worker 都和启动器同组。这个结果不涵盖拼接的文件地址、读取的模板或生产包内容。
- 另用文本扫描识别 `import('./…')` 类型引用，按同名声明文件解析，排除已计入的依赖，额外识别 91 对。加入后有 13 个分组互相可达。例子为 `adoption-plan.js:9` 在运行时引用报告，而 `client-report.js:10` 通过类型引用指回工作流。**类型回指不能据此认定为运行时循环**。现状 `pnpm check:cli` 已通过。
- 对两仓已跟踪的 `scripts/`、`tests/`、根 `package.json`、`ae/`、`src/`、`packages/`、`tools/` 下 JS、MJS、CJS、TS、JSON、PS1、Vue 文件做字面扫描，排除 AE 的 CLI 目录本身。`src/cli/(?!bin\.js)` 在 AE 命中 69 个文件共 197 处，含根包清单 1 个、脚本 17 个、测试 32 个、夹具 19 个。templ 为 0。另查 `(?:src|dist)/client/core/` 和 `docs/verification/` 得到第 4 节的引用范围。字面命中包含断言和保留路径，也可能漏掉拼接路径，不能直接当成必改清单。
- 根包命令统计只数 `package.json` 的 `scripts` 对顶层 `tests/*.test.mjs`、`tests/*.test.ts` 和 `scripts/*.mjs` 的显式文件引用。它不是实际执行的测试数量。
- 走查期间逐项比对第 7 节与 `git ls-tree --name-only 5f6d411:ae/src/cli`，122 个文件完全匹配。工作区执行 `pnpm check:governance` 因既有未登记目录 `logs/` 失败，已保留现场。将工作区的 Git 跟踪文件与本报告复制到临时目录后，用 Node 22.22.2 执行同一 `scripts/check-governance.mjs` 通过，保留 5 项已有的文件长度提示。
- **走查当时未验证**的范围包括搬迁后类型与运行结果、指纹变化范围、新包安装、跨平台和 templ 联调。实施后结果见页首链接。后续新增文件、改变依赖或调整发布清单时应重算映射与依赖。

## 7. CLI 文件归属清单

每行目标目录相对于 `ae/src/cli/`，文件名保持原样。`.` 表示原地保留。按本表核对 122 个文件各出现一次，无遗漏、无重复。完成后根目录有 14 个一级子目录和 2 个文件，最多的 `generation/` 直属 17 个文件，另有 7 个模板在其子目录。

| 目标目录 | 数量 | 归属 | 当前文件 |
| --- | ---: | --- | --- |
| `.` | 2 | 保留命令入口和第三方声明 | `bin.js`、`vendor-types.d.ts` |
| `commands` | 6 | 解析命令、选择来源、调度和输出 | `arguments.js`、`runner.js`、`command-coordinator.js`、`command-output.js`、`init-config.js`、`source-plan.js` |
| `foundation` | 3 | 诊断、本地文件与文档解析 | `diagnostics.js`、`local-files.js`、`document-parser.js` |
| `model` | 8 | 接口模型、命名、身份和布局 | `api-model.js`、`api-names.js`、`operation-context.js`、`operation-ids.js`、`operation-names.js`、`schema-walk.js`、`source-identity.js`、`generated-layout.js` |
| `sources` | 9 | 读取、校验、解析引用与规范化 | `source-config.js`、`source-response-config.js`、`response.schema.json`、`source-reader.js`、`source-references.js`、`source-normalize.js`、`canonicalize.js`、`validation-paths.js`、`swagger-locations.js` |
| `sources/custom` | 7 | 自定义定义及其校验规则 | `custom-definition.js`、`custom-definition.schema.json`、`custom-locations.js`、`custom-schemas.js`、`custom-security.js`、`custom-structure.js`、`custom-types.d.ts` |
| `snapshots` | 6 | 基线、候选、命名锁和文件清单 | `generation-inputs.js`、`name-lock.js`、`source-snapshot.js`、`candidate-store.js`、`manifest.js`、`manifest-types.d.ts` |
| `workflow` | 4 | 候选、采用与生成的跨域编排 | `candidate-plan.js`、`adoption-plan.js`、`generation-plan.js`、`source-suggestions.js` |
| `comparison` | 8 | 比较请求和响应契约 | `comparison-engine.js`、`comparison-view.js`、`contract-contexts.js`、`contract-changes.js`、`schema-changes.js`、`schema-domain.js`、`schema-inclusion.js`、`schema-value.js` |
| `reports` | 12 | 汇总、定位、验证变化报告 | `change-report.js`、`change-report.schema.json`、`client-report.js`、`projection-report.js`、`report-coverage.js`、`report-locations.js`、`report-security.js`、`report-supplement.js`、`report-types.d.ts`、`report-validation.js`、`server-diagnostics.js`、`client-type-report.js` |
| `analysis/client` | 9 | 生成客户端的类型差异及后台任务 | `client-type-analysis.js`、`client-type-compare.js`、`client-type-http.js`、`client-type-probes.js`、`client-type-program.js`、`client-type-shape.js`、`client-type-surface.js`、`client-type-types.d.ts`、`client-type-worker.js` |
| `analysis/host` | 5 | 宿主调用影响及后台任务 | `host-attribution.js`、`host-impact.js`、`host-impact-types.d.ts`、`host-impact-worker.js`、`host-snapshot.js` |
| `generation` | 17 | 生成实现与产物检查 | `generator.js`、`generator-auth.js`、`generator-body.js`、`generator-idempotency.js`、`generator-input-schema.js`、`generator-input-view.js`、`generator-metadata.js`、`generator-parameters.js`、`generator-projection.js`、`generator-references.js`、`generator-responses.js`、`generator-shared.js`、`generator-streams.js`、`orval-operation-view.js`、`generation-types.d.ts`、`generation-integrity.js`、`generated-inspection.js` |
| `generation/templates` | 7 | 按既定顺序拼接的文本模板 | `bind.template.ts.txt`、`body.template.ts.txt`、`invocation.template.ts.txt`、`parameters.template.ts.txt`、`projection.template.ts.txt`、`serialize.template.ts.txt`、`stream.template.ts.txt` |
| `projection` | 3 | 响应解包规则与执行计划 | `unwrap-plan.js`、`unwrap-rules.js`、`unwrap-schema.js` |
| `format` | 8 | 格式选择、文本策略与完整性检查 | `format-config.js`、`format-default.js`、`format-host.js`、`format-integrity.js`、`format-paths.js`、`format-process.js`、`git-process.js`、`git-text-policy.js` |
| `transaction` | 6 | 锁、日志、提交与恢复 | `project-lock.js`、`transaction-files.js`、`transaction-journal.js`、`transaction-recovery.js`、`transaction-types.d.ts`、`transaction.js` |
| `profiles` | 2 | 生成与比较规则的版本指纹 | `comparison-profile.js`、`generation-profile.js` |

## 文档修订记录

| 版本 | 日期 | 修订摘要 |
| --- | --- | --- |
| v1.1 | 2026-12-15 | 标明走查基线与后续实施的边界，更新 HTTP 测试链接，补充实施记录。 |
| v1.0 | 2026-12-15 | 首次清点 AE 与 templ 的同类目录，记录 CLI 文件归属、依赖检查、路径风险、替代方案和分批验收条件。 |
