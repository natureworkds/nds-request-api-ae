# DEV-16 · alpha.12 生产入口冷暖复验

static：已达标；source：已达标。实验lazy未达到首期门槛，继续延期，不输出正式lazy入口。[完整样本和失败项](dev16-alpha12-entry-20261127.json) · [日志](dev16-alpha12-entry-20261127.txt)。

候选为同一alpha.12，SHA256 `f612f3387fc3ec71e0f019d378a65e4eb35a06ca20f58908b4354fd931826590`。重新从固定RuoYi快照的288路径/313操作与3个demo操作生成，核对69个已安装模块，沿用相同Vite生产配置和协议夹具。三方案、两种调用顺序、冷暖各30次，共360次导航，720次计时调用及12次暖场调用，共732次协议请求。

| 入口 | 首屏相对baseline增量B | 首次最大新增gzip B | 最慢组首次P95 ms | 体积通过 | 延迟通过 |
| --- | ---: | ---: | ---: | --- | --- |
| static | 28293 | 6875 | 4.3 | true | true |
| source | 8781 | 26798 | 5.3 | true | true |
| lazy | 670 | 35817 | 5.0 | false | true |

lazy相对source首屏节省8111B（26.85%），要求同时≥8192B和≥20%。初始增量与第一次source新增分别≤32768B，首次结果P95≤500ms。[预登记预算](dev16-alpha12-entry-budget-20261127.md)保持不变。按最终磁盘JS计算gzip，冷暖资源计量分列；动态加载后的首次调用新增量包含依赖。

| 入口 | 顺序 | 缓存 | 首次P95 ms | 首屏gzip B | 首次新增gzip B |
| --- | --- | --- | ---: | ---: | ---: |
| static | demo → ruoyi | cold | 2.1 | 49725 | 6875 |
| static | demo → ruoyi | warm | 1.2 | 49725 | 6875 |
| static | ruoyi → demo | cold | 4.3 | 49725 | 6875 |
| static | ruoyi → demo | warm | 1.2 | 49725 | 6875 |
| source | demo → ruoyi | cold | 2.1 | 30213 | 6875 |
| source | demo → ruoyi | warm | 1.2 | 30213 | 6875 |
| source | ruoyi → demo | cold | 5.3 | 30213 | 26798 |
| source | ruoyi → demo | warm | 2.0 | 30213 | 26798 |
| lazy | demo → ruoyi | cold | 4.6 | 22102 | 16453 |
| lazy | demo → ruoyi | warm | 1.5 | 22102 | 16453 |
| lazy | ruoyi → demo | cold | 5.0 | 22102 | 35817 |
| lazy | ruoyi → demo | warm | 1.9 | 22102 | 35817 |

默认静态API与source独立入口仍为主线。实验lazy预算通过也不等于认证/错误/并发/重试行为等价或可直接发布；未达标数据保留。CLI的诊断从本轮生成报告读取，独立strict类型检查不替代全宿主调用兼容性。实验使用本机协议服务，真实网络、有效token鉴权和Windows仍未验证。

## 复核

在AE根目录使用Node22.22.2，保留原采样目录时可执行：

```sh
node scripts/record-entry-full-v3.mjs tests/fixtures/profile-entry-alpha12-full-v3.json .workbuddy/dev16-alpha12-entry-host-20261127
```

该命令重新核对实际安装、生产文件与全部样本，不会重启浏览器。重跑采样需改profile输出目录，并依次准备宿主、构建、执行浏览器，保留原始失败。

## 修订记录

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.0 | 2026-11-27 | 同alpha.12重新生成/构建并执行360次冷暖导航，按原预算计算入口结论，不放宽lazy门槛。 |
