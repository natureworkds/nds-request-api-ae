# rc.2 功能域迁移验证

2026-12-15，在 macOS arm64 使用 Node 22.22.2 和 pnpm 10.29.2 验证。本文用于判断目录变化是否影响公开入口、生成结果与宿主调用。[机器记录](./rc2-domain-layout.json)保存归档摘要、命令结果、失败对照、浏览器网络记录和生成文件哈希。测试集彼此重叠，不能将数量相加。

## 1. 交付范围

| 对象 | 迁移前 | 迁移后 |
| --- | --- | --- |
| CLI | 122 个同级文件 | 根层仅 `bin.js` 与 `vendor-types.d.ts`，14 个一级功能目录。新增一份共享的指纹计算实现，共 123 个文件 |
| 测试 | 根层 119 个文件 | 根层 4 个公共入口及配置文件，116 个测试文件分属 CLI、运行时、集成、工具。新增 1 个目录测试文件 |
| 测试夹具 | 根层 248 个文件 | 按 CLI、运行时、宿主、平台和资源归档。68 个资源配置逐一检查，均能定位其声明的夹具 |
| 工程脚本 | 根层 212 个文件 | 保留 66 个命令、构建和交接入口，146 个专项脚本迁入 `scripts/verification/` |
| HTTP 内核 | 37 个同级文件 | 共享状态、公共类型、错误类型和能力检测共 4 个文件留在根层，其余 33 个分到 8 个功能目录 |

迁移前源码为 `5f6d411`，对照宿主为 `nds-web-templ@432a3c0f`。CLI 宿主分析试点为 `c14513b`，其余 CLI 为 `5102195`，测试和夹具为 `3757d4f`，专项脚本为 `4adee6f`。对比原有 63 条包命令中的测试文件名，既有集合没有删除，`test:rebuild` 增加 `cli-layout-v3.test.mjs`。另增 `test:runtime:v3`。查看[架构与文件导航](../development/project-architecture-and-files.md)。

原验收文件未移动或改写。18 份原报告涉及的 48 个旧链接登记在[旧路径索引](../development/archived-source-links.md)。直接浏览历史 Markdown 时旧链接仍指向当年的路径，查看现行文件请从索引进入。治理检查只接受与登记的报告路径、原文摘要和旧路径完全一致的映射。原工作区的 `logs/*.log` 作为本地运行输出保留并忽略，未提交原始日志。

## 2. 归档与真实生成对照

- 原归档使用 templ 已保存的 `vendor/nds-request-api-3.0.0-rc.1.tgz`，SHA256 为 `749340345183c628eaae487d152138157f81645819248641a555e92408c54fbe`。
- 新归档为 AE 本地 `artifacts/quasar-app-extension-nds-request-api-3.0.0-rc.2.tgz`，SHA256 为 `18e896d869a1fdf22df28cae9a6e7ea397853050e038889f1af7f1ce8432ccc8`。归档未发布，不进入 Git。对照新归档的 271 个文件，除打包器处理的包清单按字段核对外，其他文件逐字节匹配本机源文件或构建产物。
- 对照两版包的 `bin`、`exports`、`types`、运行依赖与对等依赖，声明一致。对 138 个客户端 JS 与声明文件按迁移去向配对，将相对导入换算至相同逻辑目标后，仅 `version.js` 和 `version.d.ts` 存在版本差异。

在两个干净的独立目录分别安装归档。使用一个 `orders` 文件源，固定 `ae-default` 格式，OpenAPI 3.1 的 `GET /items` 声明 `operationId: listItems`、匿名访问和字符串数组响应。先运行 `--help`、`init`，填入配置后依次运行 `check`、`pull`、`diff --source orders --code`、`apply`、`generate --preview` 和 `generate`。两版重复生成均保持各自基线和产物的字节不变。再加入必填整数查询参数 `page`，执行 `pull`、`diff --source orders --format=json --code`、`discard`，最后再次核对基线与生成树。

两版生成的 6 份 TypeScript 文件、规范与命名锁字节相同。`nds-api.manifest.json` 和基线 `meta.json` 包含各自工具与输入指纹。原调用 `api.orders.items.listItems()` 在变更前通过严格编译，变更预览各识别 1 个新增 `TS2554`，3 条 BREAKING、1 条 INFO。按规则对齐本例 4 条发现并排除 ID 后，字段完全一致。比较指纹参与 ID 计算并决定报告顺序，见 [change-report.js 第 158–175 行](../../ae/src/cli/reports/change-report.js#L158-L175)，因此不要求跨候选 ID 或排列相同。

## 3. 本机回归

从 AE 根目录运行下列命令。独立分发验证使用临时执行器副本，templ 使用单独的 Git 文件副本。避免在现用宿主上改锁文件或覆盖之前的验收会话。

| 检查 | 结果 |
| --- | --- |
| 宿主分析与 Worker 试点 | 15/15，覆盖旧调用、缺少检查条件、异常退出与超时 |
| `pnpm test:openapi` | CLI 分组后 391/391 |
| `pnpm test:e17` | 夹具迁移后 132/132 |
| 工具、集成与 CLI 目录检查 | 脚本迁移后 128/128，含报告映射、资源缺失、重复文件和跨域依赖检查 |
| `pnpm test:rebuild` | 首轮 673/674，修正 SSE 虚拟文件位置后 674/674，零跳过 |
| `pnpm test:runtime:v3` | v3 类型正反例与运行时专项 203/203，零跳过 |
| `pnpm typecheck`、`pnpm check:cli`、`pnpm check:governance`、`pnpm test:governance` | 通过，治理测试 11/11，保留 5 个文件长度提示 |
| `pnpm test:distribution <新归档绝对路径>` | JS、TS 含空格路径独立宿主均通过首次 prepare、缺配置保护、重复 invoke、生成、类型检查及生产构建 |
| `pnpm test:templ-candidate <宿主副本> <参数文件>` | 同一 rc.2 锁定安装，分别生成 demo 与 ruoyi，6 份基线哈希不变。通过 typecheck、typecheck:api、Naive 和 Ant 生产构建、6 项生成器测试 |
| `pnpm test:candidate-browser <宿主副本> <参数文件>` | Chrome 158.0.8127.108，两套生产构建各 8/8。每套另核对普通响应 200、完整响应 200、字段错误 422 和下载 200，共 8 个真实 HTTP 请求 |

复验 templ 时先将同一包复制到副本的 `vendor/nds-request-api-3.0.0-rc.2.tgz`，更新该副本的依赖和锁文件。保存两份源的 6 个基线文件相对路径及 SHA256 为 `.workbuddy/domain-rc2/baseline-before.json`。两个命令共用下面的参数文件。

```json
{
  "date": "2026-12-15",
  "version": "3.0.0-rc.2",
  "sha256": "18e896d869a1fdf22df28cae9a6e7ea397853050e038889f1af7f1ce8432ccc8",
  "templBuildDirectory": ".workbuddy/domain-rc2",
  "pointer": ".workbuddy/rc2-domain-browser-result.json",
  "templOnly": true
}
```

## 4. 失败、修正和未验证项

- 试搬后首次类型检查报 `TS2307`，原因是宿主分析模块对诊断与本地文件的引用仍按同级解析。修正后类型与试点全部通过。
- 离线缓存缺包后通过正常安装补齐。最初命令行探针遇到 `FORMAT_GIT_ENV_UNSUPPORTED`，仅对子进程按仓库 `localGitEnvironment` 规则隔离工具注入配置。第一次样例错误使用 `default` 组而得到 `TS2339`，重复使用已同步目录时 `diff` 按预期拒绝。改用干净目录并在变更前先编译正确调用，错误样例未计为通过。
- 临时分发执行器首次缺少 `yaml`，仅为执行器提供已有的 AE 开发依赖。两个被验宿主分别安装归档，实际包路径和 SHA256 均已核对。
- 首轮全量测试的 SSE 类型用例将虚拟文件定位在旧的 `tests/` 下，无法解析相对导入。改为在测试模块所在目录创建虚拟路径，单测及全套复验通过。首轮计数和日志摘要已保留在机器记录。
- **仍未通过**的旧版检查为 `pnpm test:runtime` 使用的四份历史 TS 用例，以及 `pnpm exec tsc -p tests/tsconfig.json` 的旧公开类型样例。分别用迁移前测试与原 rc.1、迁移后测试与 rc.2 对照，均为 4 个旧导入失败、12 条相同位置和错误码的类型诊断。旧用例依赖 `parseRuntimeConfig`、可构造的 `NdsAPI`、`useApi` 等旧接口，未删除、跳过或重新开放旧导出。历史对照首次还缺测试依赖 `ws`，补齐后确认相同导入错误。
- **未验证**的范围包括 rc.2 的 Windows 原生、Edge、Firefox、Safari、长时资源压力和全部历史专项脚本重放。本轮 templ 使用本地协议服务和已保存的 ruoyi 基线，没有验证真实 RuoYi 有效 token。原 rc.1 跨平台记录继续独立保存。

## 文档修订记录

| 版本 | 日期 | 修订摘要 |
| --- | --- | --- |
| v1.0 | 2026-12-15 | 固化目录迁移、同包独立安装和双 UI 结果，记录首轮失败、旧接口对照与未验范围。 |
