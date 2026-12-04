# 完整声明审计配置的 SSR 客户端复验

本轮补齐的是[独立 Quasar 审计配置](../../tests/fixtures/quasar-full-types-profile/README.md)的 SSR（服务端渲染）开发与生产运行。此前这套依赖与补丁组合只完成声明检查、SPA 构建及生成调用。本轮使用同一 alpha.12，未修改 SDK 或 templ 默认依赖。[机器证据](dev17-quasar-strict-ssr-20261204.json)记录命令、原始结果摘要、失败和文件 SHA256。

用户指定的 `56090f0`、`d6ffa38` 已推送到既有 GitHub 仓库的 `feat/nds-api-rebuild`，推送结果为 `c61b082..d6ffa38`。本轮新增证据另行提交。

## 环境与准备

- macOS arm64、Node 22.22.2、最终 pnpm 10.29.2、TypeScript 6.0.3。
- alpha.12 SHA256：`f612f3387fc3ec71e0f019d378a65e4eb35a06ca20f58908b4354fd931826590`。
- 新建含空格路径的隔离宿主，复制 sample 源码与已提交审计配置，开始时没有 node_modules、dist 或 .quasar。
- 空目录离线冻结安装、prepare、正式 `nds-api generate`、严格声明检查、Vue 类型检查与 `quasar build -m ssr` 均退出 0。

审计配置的六个元数据与补丁文件仍逐字节等于仓库夹具。严格声明检查审计 71 份 SDK 客户端及 CLI 文件，Quasar、消费正例和 Worker 正例均 0 条诊断，11 个消费反例全部命中。独立浏览器执行器另外每次审计 69 份客户端 JS。`generate` 后三份基线文件、六份生成 TS 文件摘要不变，manifest 的环境信息单独保留，不将其当成源代码改动。

## 最终 pnpm 10.29.2 结果

| 浏览器 | 模式 | HTTP | WS 握手 | 服务端协议调用 | 结束活动 HTTP/SSE/WS |
| --- | --- | --- | --- | --- | --- |
| Chrome 158.0.8127.107 | 开发 | 6 | 1 | 0 | 0/0/0 |
| Chrome 158.0.8127.107 | 生产 | 6 | 1 | 0 | 0/0/0 |
| Safari 27.2 | 开发 | 6 | 1 | 0 | 0/0/0 |
| Safari 27.2 | 生产 | 6 | 1 | 0 | 0/0/0 |

每组均验证生成 API 的原始业务体、显式实例工厂的完整 HTTP 响应、http 门面、声明的 422 错误守卫、生成 SSE 与 WS ticket/回声。客户端 configure 恰好一次，凭据读取五次，无浏览器错误或警告。流消费者和句柄显式关闭后，服务端活动连接归零。本轮未采集实例资源计数或堆快照，不新增资源或堆验收结论。生产响应保留实际 CSP，观测脚本从同源加载。

服务端探针安全导入七个 SDK 入口、四个生成入口，状态为 uninitialized，fetch 调用和凭据读取均为 0。在服务端主动创建请求实例准确返回 `API_PLATFORM_UNSUPPORTED`。HTML 保持 server-rendered/uninitialized，未序列化实例或测试凭据。这里验证的是 SSR 宿主的客户端接入，服务端请求仍不在支持范围。

## 失败、偏差与恢复

1. 首次在新生产目录离线安装退出 1，明确报告 `ERR_PNPM_NO_OFFLINE_META`，缺少 express@5.3.0 元数据。本机源码安装缓存齐备，不代表生产目录依赖缓存也齐备。保留原 production-install.log，随后按构建清单联网安装，未改依赖版本。
2. 联网生产安装退出 0，但实际日志为 pnpm 10.29.3。生成的 dist/ssr/package.json 没有 packageManager 字段，调用全局启动器没有自动切到父宿主声明的 10.29.2。该次安装及 Chrome/Safari 四组结果原样保留，不列作最终约定工具链证据。
3. 显式使用本机已安装的 pnpm 10.29.2 发行包，先在生产目录核对版本，再离线冻结重装退出 0，生产锁文件不变。随后重新执行两浏览器双模式，得到上表最终 24 HTTP/4 WS 结果。没有改全局工具设置。

私有原始目录为 `.workbuddy/quasar-strict-ssr-20261204`，每次浏览器输出另用新的 safari-ssr-* 目录。上述日志和首轮结果未覆盖。收尾只读汇总曾误对整数 upgrades 调用 len，未修改任何运行结果；修正为按模式计算累计计数差值。准备时的路径猜测只读失败也与产品结果分列记录。

## 如何复验

先按[配置夹具说明](../../tests/fixtures/quasar-full-types-profile/README.md)建立新的 sample SSR 宿主。生成代码和服务端探针沿用仓库的 SSR 准备流程，prepare.json 必须指向新宿主、真实安装路径及同包审计记录。

在隔离宿主执行 prepare、generate、typecheck 和 `pnpm exec quasar build -m ssr`。进入 dist/ssr 后再次确认实际 pnpm 为 10.29.2，初次安装生产依赖需缓存齐备或联网；保留新生成的生产锁文件。不要仅根据父宿主 packageManager 推断版本。

回 AE 根目录使用正式入口，每条命令会创建独立浏览器结果目录：

```sh
pnpm test:quasar-declarations --host '<新宿主>' --output .workbuddy/quasar-ssr-types-new
pnpm test:ssr-native '<新准备目录>/prepare.json' --chrome
pnpm test:ssr-native '<新准备目录>/prepare.json' --safari
```

Safari 命令限本机 macOS，需已开启远程自动化。本轮复用既有执行器，未增加另一套运行时或放宽声明规则。

治理硬门禁及10项治理单测通过，保留4项既有拆分提示。台账v1.147共147个唯一证据路径零缺失，25项入口与8份公开声明同冻结包一致。

## 尚未验证与保留边界

Windows 原生安装、路径、进程清理和浏览器矩阵仍未验证。此次严格依赖组合在 Firefox、Chrome 119、Safari 17.4 及 Electron 原生打包上未验证；不把此前普通宿主的浏览器通过自动套给新组合。RL30 完整平台仍未验证，资源矩阵维持 43 达标/0 未达标/1 未验证。

原始无补丁的 11/69/75 条声明失败、Safari alpha.11 DOM-only iframe 间歇反例、Firefox headers-only 失败和 lazy 预算延期均保留。DEV-11/16/17/18 继续开发中。此次没有重跑真实 RuoYi 鉴权，已有 macOS 有效 token 证据保持原日期与范围。

## 修订记录

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.0 | 2026-12-04 | 补齐受控声明依赖组合的 SSR 双浏览器双模式，保留缓存失败、工具版本偏差及最终显式 10.29.2 复验；Windows 仍未验证。 |
