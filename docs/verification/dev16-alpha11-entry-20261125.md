# DEV-16 · alpha.11 生产入口与冷暖缓存复验

静态总入口和 source 独立入口通过本机体积及首次调用 P95 预算。实验 lazy 首屏比 source 节省 8104 B（26.84%），距 8192 B 门槛差 88 B；优先调用 full 新增 35821 B，超出上限 3053 B。首期暂缓公开 lazy。

## 宿主如何选入口

默认从静态总入口调用。需要减少首屏加载量时，可直接导入常用的 source，在用到另一份 source 时再动态导入其独立入口。本轮 source 方案静态导入 demo、按需导入 full。实验 lazy 同时延迟两个 source 并缓存加载 Promise。

| 入口 | 首屏 gzip B | 相对基线增量 B | 首次调用最大新增 gzip B | 最慢组首次 P95 ms |
| --- | ---: | ---: | ---: | ---: |
| 静态总入口 | 49710 | 28292 | 6875 | 2.1 |
| source 独立入口 | 30195 | 8777 | 26797 | 5.3 |
| 实验 lazy | 22091 | 673 | 35821 | 8.6 |

仅初始化 SDK 的基线为 21418 B gzip。相对基线的首屏增量及首次调用新增量各限 32768 B；首次结果 P95 限 500 ms。lazy 还需比 source 同时节省 20% 和 8192 B。以下 gzip 按各阶段实际加载的生产 JS 文件计量，冷暖分别记录网络传输。每个 P95 取独立组内 30 个样本升序第 29 个，从点击到显示第一个结果。

| 入口 | 调用顺序 | 缓存 | 首次 P95 ms | 第二次 P95 ms | 首屏 gzip B | 第一次新增 gzip B | 第二次新增 gzip B |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| static | demo → full | cold | 2.1 | 0.7 | 49710 | 6875 | 0 |
| static | demo → full | warm | 1.2 | 0.9 | 49710 | 6875 | 0 |
| static | full → demo | cold | 2.1 | 0.8 | 49710 | 6875 | 0 |
| static | full → demo | warm | 1.1 | 0.8 | 49710 | 6875 | 0 |
| source | demo → full | cold | 4.1 | 5.4 | 30195 | 6875 | 19922 |
| source | demo → full | warm | 1.3 | 1.8 | 30195 | 6875 | 19922 |
| source | full → demo | cold | 5.3 | 0.7 | 30195 | 26797 | 0 |
| source | full → demo | warm | 2.0 | 0.7 | 30195 | 26797 | 0 |
| lazy | demo → full | cold | 3.4 | 4.2 | 22091 | 16460 | 19944 |
| lazy | demo → full | warm | 1.5 | 1.7 | 22091 | 16460 | 19944 |
| lazy | full → demo | cold | 8.6 | 1.4 | 22091 | 35821 | 583 |
| lazy | full → demo | warm | 1.9 | 0.9 | 22091 | 35821 | 583 |

full 对应生成的 `full.auth.getCode()`。本轮在 macOS、Node 22.22.2、Vite 8.3.4 和浏览器 UA HeadlessChrome/158 下运行。使用已冻结的 RuoYi 288 路径 / 313 操作快照与 3 个 demo 操作重新 pull/apply、编译生成类型。两份 CLI 报告均提示 HOST_CONFIG_MISSING，独立宿主类型样例通过 strict 检查；全宿主调用影响仍未验证。

三种入口、两种调用顺序、冷暖各 30 次，共 360 次导航。冷组每次清网络缓存；暖组的 JS 资源传输均为 0 且解码字节大于 0。720 次计时调用及 12 次暖场调用均到达本机协议夹具，两个路由各 366 次 HTTP 200。线上的网络与后端延迟、lazy 行为等价和 Windows 均留待后续验收。

## 证据与复核

同包 SHA256 为 `55dbee45ed2f32efcbd19243aa26128ec3373c5431adc9c3f76e4a83dcf1e850`，已逐一核对 69 个安装客户端模块。完整 JSON 保留两项失败的加载数据、构建产物清单、12 组统计及全部采样。原始实验目录仍在时，在 AE 根目录以 Node 22.22.2 执行下列命令可重新汇总。

```sh
node scripts/record-entry-full-v3.mjs tests/fixtures/profile-entry-alpha11-full-v3.json .workbuddy/dev16-alpha11-entry-host-20261125
```

[预登记预算](dev16-alpha11-entry-budget-20261125.md) · [原始样本和预算判定](dev16-alpha11-entry-20261125.json) · [生成、构建与浏览器日志](dev16-alpha11-entry-20261125.txt) · [上轮 alpha.10 结果](dev16-alpha10-entry-20261122.md)

## 修订记录

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.0 | 2026-11-25 | 登记同包冷暖实测及 lazy 的两项预算缺口。 |
