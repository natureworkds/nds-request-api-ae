# DEV-17 · alpha.12 SSR 客户端与 templ 双 UI

同一冻结 alpha.12 在含空格路径的新 SSR 宿主，以及 templ 的 Naive UI、Ant Design Vue 中完成安装、真实 API 生成、类型检查、生产构建和浏览器调用。本机专项已达标，DEV-17 保持开发中。[机器证据](dev17-alpha12-client-hosts-20261126.json)保存逐场景数据、实际安装路径及日志和生产文件摘要。

## 候选与安装

版本为 `3.0.0-alpha.12`，SHA256 为 `f612f3387fc3ec71e0f019d378a65e4eb35a06ca20f58908b4354fd931826590`。直接复制[此前已冻结的包](dev17-alpha12-sse-cache-20261126.md)，没有重新打包。templ 将它保存为 `vendor/nds-request-api-3.0.0-alpha.12.tgz`，依赖与工程生成器默认版本均切换到 alpha.12。

独立 SSR 宿主位于 AE 根目录下 `.workbuddy/platform-alpha12-ssr-20261126/SSR host with spaces/`。首次离线安装用旧锁作为种子并显式更新文件依赖，随后添加 SSR 模式、invoke、pull/apply、prepare、严格类型检查和生产构建均通过。最终再次执行离线冻结安装，锁摘要不变。生产 SSR 依赖也单独安装成功。

templ 离线更新安装并重复 invoke，已有 `src/nds-request.config.ts` 摘要不变。后续执行冻结安装、分别生成 demo/ruoyi、`typecheck`、`typecheck:api`、双 UI 构建与 6 项生成器回归，8 条准备命令全部通过。两处实际安装的全部 69 个客户端 JS 模块均逐一匹配同一归档；没有使用源码 link。

运行期修复所在的 AE 提交为 `f06f9d9`，templ 接入提交为 `efef21cc`。机器记录的 verificationBase 保留采集前的父提交，实际安装、生产与工具字节另由文件摘要追溯。

运行环境为 macOS arm64、Node 22.22.2、pnpm 10.29.2。包内 README 保持打包时的 v1.21，仓库文档更新不覆盖归档。旧 alpha.11 包的摘要重新核对不变。

## SSR 只在客户端 boot

这里的 boot 指浏览器接管服务端 HTML 后，由 AE 自动初始化请求实例。服务端可以安全导入 SDK 与生成 API，首期不支持服务端发起业务请求。

每个浏览器分别运行开发与生产模式。先用普通 HTTP 读取服务端 HTML，确认它显示未初始化状态、没有实例或凭据序列化，业务协议请求为 0；随后由真实浏览器接管并执行调用。

| 浏览器 | 模式数 | 协议 HTTP | WS 握手 | 结果与原始记录 |
| --- | --- | --- | --- | --- |
| Chrome 158.0.8127.88 | 2 | 12 | 2 | 通过；platform-alpha12-ssr-20261126/ssr-result.json |
| Safari 27.2 | 2 | 12 | 2 | 通过；safari-ssr-cm2oOS/result.json |
| Chrome 119.0.6045.105 | 2 | 12 | 2 | 通过；safari-ssr-jPeVgs/result.json |
| Firefox 124.0 | 2 | 12 | 2 | 通过；safari-ssr-jE1cRM/result.json |
| Firefox 161.0 | 2 | 12 | 2 | 通过；safari-ssr-bEYftZ/result.json |

表内路径都在 AE 的 `.workbuddy/` 下。Firefox 镜像按已有官方校验表重新核对 SHA256，验证 Mozilla 签名后只读挂载；本轮实际 BuildID 为 20240311145044 和 20261118180411。

10 个客户端阶段共 60 HTTP、10 WS 握手。每阶段配置执行 1 次、实例 ready，原始响应、完整响应、手写 HTTP、声明的 HTTP 错误、生成 SSE 与 WS 收发均通过，最终服务端活动 HTTP/SSE/WS 为 0。原生浏览器观测器的错误和警告均为 0；Chrome 的 CDP 观测保留主动 422 与取消记录。

Node 侧另验证 7 个 SDK 入口和 4 个生成入口安全导入，默认实例仍未初始化，凭据读取和 I/O 都为 0。尝试初始化服务端实例得到 API_PLATFORM_UNSUPPORTED。该负例不代表支持服务端 SSR 业务请求。

## templ 双 UI 的实际调用

在 Chrome 158.0.8127.88 中分别托管两套真实生产构建，各通过 8 项现有 UI 测试。页面按钮触发生成 API，服务端每套记录如下。

| 按钮行为 | 实际结果 |
| --- | --- |
| 读取数据 | GET /api/echo，返回包含 code/data 的原始业务体 |
| 读取完整响应 | GET /api/echo，保留同一业务体，另有 status 200 与 x-fixture=templ-v3 |
| 查看 HTTP 错误 | GET /api/failure，422；宿主展示 kind=http、API_HTTP_FAILED、reason 与 fields |
| 读取文件 | GET /api/file，200；29 B Blob、媒体类型与 Content-Disposition 均核对 |

两套共 8 次协议请求，均为 GET，未注入认证头。文件正文含 alpha.6 的历史夹具标记，候选身份以归档摘要、实际安装版本和客户端模块审计为准。该标记没有被改成 alpha.12。

六份 baseline 文件摘要保持不变。九个受管 TypeScript 文件摘要也保持不变，manifest 的生成 profile 元信息随候选版本更新；这两类变化分别计证。`generate` 没有采用新规范或改写基线。

CLI 的 HOST_VUE_CHECKER_PENDING/HOST_TYPECHECK_UNAVAILABLE 保留，ruoyi 还报告 CLIENT_TYPE_PROBE_LIMIT。本轮 Vue 类型结论来自独立 vue-tsc，不能将其当成 CLI 已完成 Vue 调用影响检查或完整类型比较。

## 本机复验步骤

从两个仓库的本分支开始，使用 Node 22.22.2、pnpm 10.29.2。在 AE 根目录将 templ 的冻结包复制到 `artifacts/quasar-app-extension-nds-request-api-3.0.0-alpha.12.tgz` 并核对上述 SHA。准备器的 output 目录必须为空；重跑时复制 profile 并换新 output，以保留历史结果。需要空闲的回环端口 9560、9561、9570、9572。

```sh
pnpm prepare:platform --platform-profile tests/fixtures/platform-alpha12-profile-v3.json
pnpm test:platform --platform-profile tests/fixtures/platform-alpha12-profile-v3.json
pnpm test:ssr-native .workbuddy/platform-alpha12-ssr-20261126/prepare.json
pnpm test:templ-candidate ../nds-web-templ tests/fixtures/candidate-alpha12-browser-profile-v3.json
pnpm test:candidate-browser ../nds-web-templ tests/fixtures/candidate-alpha12-browser-profile-v3.json
node scripts/record-alpha12-client-hosts-v3.mjs
```

以上 templ 准备器需要 output 中已有本轮 baseline-before.json；新一轮须先重新记录六份实际基线摘要。收集器只读核对本轮固定原始目录，不会重新执行浏览器测试。已知工具注入的 Sites Git 设置只在本地验收子进程中按白名单隔离；不改宿主配置、SDK 校验或全局 Git 设置。

## 未验边界

本轮使用本地协议夹具，templ 浏览器只覆盖 Chrome158，完整平台矩阵不验收。没有使用有效 RuoYi token，鉴权保持未验证。Safari iframe DOM 移除原反例完整保留，本轮没有复验该范围外行为。Windows 留到最后。

alpha.12 的完整资源矩阵、长期堆、生产入口预算、其余生命周期仍待同包复验，alpha.11 证据不自动升级。没有推送或发布 npm，也没有进入 CI。

## 修订记录

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.0 | 2026-11-26 | 登记同包 SSR 五版双模式、templ 双 UI 安装/生成/浏览器及冻结锁证据，分列 CLI 限制、旧反例和待验范围。 |
