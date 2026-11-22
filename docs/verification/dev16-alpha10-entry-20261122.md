# DEV-16 · alpha.10 生产入口与冷暖缓存复验

**静态总入口和 source 独立入口均达原预算，实验 lazy 继续延期。** 本轮在 macOS arm64、Headless Chrome 157、Node 22.22.2 和 Vite 8.3.4 上，用同一份 alpha.10 安装包完成 4 种生产构建、360 次导航和 732 次本地 HTTP 请求。[预登记预算](dev16-alpha10-entry-budget-20261122.md) · [逐样本数据、构建图与类型检查](dev16-alpha10-entry-20261122.json) · [浏览器与执行日志](dev16-alpha10-entry-20261122.txt)

## 宿主如何选入口

普通页面用静态总入口。需要缩小首屏时，让页面只静态导入自身 source，在首次需要时用标准 `import()` 加载另一 source。实验 lazy 把两个 source 都延迟并缓存加载 Promise。本轮 full 优先时，它把较多字节转移到用户第一次点击之后。

| 方案 | 初始 JS 原始 B | 初始 gzip B | 相对 SDK 基准增量 B | 最大首次新增 gzip B | 全部 JS 的 gzip B | 预算结果 |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| 仅 SDK 基准 | 69449 | 21418 | 0 | — | 28293 | 对照 |
| 静态总入口 | 303910 | 49600 | 28182 | 6875 | 56475 | 达标 |
| source 独立入口 | 97588 | 30086 | 8668 | 26798 | 56884 | 达标 |
| 实验 lazy | 70621 | 22091 | 673 | 35728 | 58402 | 两项未达标 |

初始增量和首次新增上限各为 32768 B。lazy 相对 source 节省 **7995 B（26.57%）**，通过比例门槛 20%，距绝对门槛 8192 B 差 **197 B**。先调用 full 时，首次新增 **35728 B**，超限 **2960 B**。12 组首次结果 P95 均在 500 ms 预算内。预算依据各阶段实际加载的最终文件计算；暖缓存也记录所需模块的 gzip 体积，实际网络传输单独观察。

## 调用顺序和缓存的实测结果

表中 `ruoyi` 是测试按钮名，对应实际生成的 `full.auth.getCode()`。每行 30 个不同编号的导航样本。首结果耗时从点击到页面显示结果，导航到页面 ready 的耗时另存在 JSON 的 `readyMs`。冷暖命中以浏览器资源记录核实。

| 入口 | 调用顺序 | 缓存 | 首结果 P95 ms | 次结果 P95 ms | 初始 gzip B | 第一次新增 gzip B | 第二次新增 gzip B |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| static | demo → ruoyi | cold | 2.0 | 0.7 | 49600 | 6875 | 0 |
| static | demo → ruoyi | warm | 1.2 | 0.9 | 49600 | 6875 | 0 |
| static | ruoyi → demo | cold | 2.1 | 0.7 | 49600 | 6875 | 0 |
| static | ruoyi → demo | warm | 1.3 | 0.7 | 49600 | 6875 | 0 |
| source | demo → ruoyi | cold | 3.5 | 4.2 | 30086 | 6875 | 19923 |
| source | demo → ruoyi | warm | 1.3 | 1.7 | 30086 | 6875 | 19923 |
| source | ruoyi → demo | cold | 5.5 | 0.7 | 30086 | 26798 | 0 |
| source | ruoyi → demo | warm | 1.9 | 0.7 | 30086 | 26798 | 0 |
| lazy | demo → ruoyi | cold | 3.2 | 3.8 | 22091 | 16366 | 19945 |
| lazy | demo → ruoyi | warm | 1.4 | 1.4 | 22091 | 16366 | 19945 |
| lazy | ruoyi → demo | cold | 6.7 | 1.3 | 22091 | 35728 | 583 |
| lazy | ruoyi → demo | warm | 2.0 | 1.1 | 22091 | 35728 | 583 |

- 冷组 180 次导航逐次清除浏览器网络缓存。最终资源列表共 720 条，每条传输量和解码字节均大于零。暖组的 720 条均为零传输且解码字节大于零。JIT 和操作系统缓存沿用进程状态。
- 720 次计时调用加 12 次暖场调用，每个入口各发出 244 次 HTTP 请求。demo 按参数回显 `profile`，full 返回声明的 `code: 200`。两条路由各 366 次、全部 HTTP 200。控制台错误和警告均为 0。这是生成 API 对本地协议夹具的实测。

## 候选身份和复核方式

归档 SHA256 为 `0f7f1fff3412c83fe524033fd27f680434151b99ff473977f4d6c40c07fe2c40`。AE 原包与 templ 的 vendor 副本一致。隔离宿主复用 templ 安装的依赖，69 个安装客户端 JS 均与归档逐一匹配。从原 RuoYi 快照（288 路径、313 个操作）和 demo（三个操作）重新 pull/apply，分别生成总入口及 source 入口。沿用已核对的本地生成子进程 Git 配置隔离。生成树及选定的原体、完整响应、工厂、独立导入的类型正例和 3 项负例通过 strict 检查。归档及 SDK 均沿用原版本。

在 AE 根目录使用 Node 22.22.2，原始目录仍在时，以下命令重新核对归档、安装和采样并输出本轮 JSON/TXT。重新采样须在[入口配置](../../tests/fixtures/profile-entry-alpha10-full-v3.json)中先分配新的宿主、输出、报告、日志路径及浏览器会话，以保存旧证据。生成、构建、浏览器、汇总的脚本及其摘要见 JSON 的 `scriptHashes`。

```sh
node scripts/record-entry-full-v3.mjs tests/fixtures/profile-entry-alpha10-full-v3.json .workbuddy/dev16-alpha10-entry-host-20261122
```

## 失败证据和未验证范围

- **已测未达标**的是 lazy 的绝对收益和 full 首载。上述 12 组结果含失败的原始样本。alpha.9 的两项预算结果及其首轮构建钩子计量失败仍保存在[历史记录](dev16-alpha9-entry-20261117.md)。
- **采集器纠正**。首版分析沿用了旧文本 `CLI still reports CLIENT_TYPE_PROBE_LIMIT`。本轮两份实际 CLI 报告均只列出 `HOST_TYPECHECK_UNAVAILABLE / HOST_CONFIG_MISSING`，项目级影响不可用。已改为读取各 source 的真实诊断。首份 JSON 保存在 `.workbuddy/alpha10-entry-first-analysis-20261122.json`，SHA256 为 `994d124d22a929265925875116db1ecb8bf291f54cb30031037d2a0058b188a2`。更正前后逐项比对全部样本、请求、生成摘要、生产图、预算及统计，均一致。
- **未验证**的有 lazy 加载失败重试、并发、认证及元数据等价性，全部操作逐一调用，真实后端性能、Windows 和其余目标浏览器。该复验复用现有安装，未重新验收 templ 双 UI。DEV-16、DEV-17 与 E10 保持开发中。

收尾复核了 3 处归档副本、14 个最终 JS 文件的 SHA256 及 raw/gzip/Brotli 字节，并对照 Git 核实上轮入口和长时实验的 6 份历史证据。180 个 E/AC 编号及状态均与本次修改前一致。治理测试 10 项通过，治理检查保留 3 项既有拆分提示。

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.0 | 2026-11-22 | 首次登记 alpha.10 三入口冷暖实测、两项预算差额、实际 CLI 诊断和适用范围。 |
