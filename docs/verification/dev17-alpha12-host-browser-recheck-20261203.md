# alpha.12 最新执行器的宿主与浏览器复验

使用同一冻结 `3.0.0-alpha.12`，SHA256为 `f612f3387fc3ec71e0f019d378a65e4eb35a06ca20f58908b4354fd931826590`，完成SSR开发/生产、templ双UI，以及Firefox124.0、Firefox161.0和Safari27.2的15组浏览器回归。[机器摘要](dev17-alpha12-host-browser-recheck-20261203.json)保存逐组退出码、真实版本、计数、原始证据路径和SHA256。

## 环境与候选归属

本机macOS arm64、Node22.22.2、pnpm10.29.2，Chrome158.0.8127.107、Firefox124.0/161.0、Safari27.2。Firefox161.0为本地已缓存版本，本轮没有查询其是否仍为官方最新稳定版。两个Firefox镜像均按已保存官方摘要核对、只读挂载并通过codesign校验，完成后已卸载。

SSR复用同包已安装的含空格宿主和既有生产构建，在新输出目录重新执行；各执行器再次核对归档及已安装模块。templ源仓为 `2c6cb43a`，从受控Git文件创建隔离副本，APFS克隆现有依赖后实际执行frozen-lock安装和同包审计。原templ工作区保持干净，SDK与候选包保持冻结。

## 实测结果

| 范围 | 实际结果 |
| --- | --- |
| Chrome SSR | 开发/生产两模式通过，共12HTTP/2WS；HTML保持server-rendered/uninitialized，服务端探针7个包入口及4个生成入口安全导入，凭据读取与协议请求均0。 |
| templ双UI | 实际frozen-lock安装、两source的generate、两类类型检查、双UI生产构建及生成器检查共8条命令通过；每UI8项页面检查与4次生成API调用。六份基线及九个生成TS文件字节不变。 |
| Firefox124 SSR | 开发/生产各6HTTP，业务体、完整响应、http、类型化异常、SSE/WS通过，服务端0协议调用，各阶段活动资源归零。 |
| Firefox161 SSR | 同上，两模式各6HTTP，全部断言通过。 |
| Safari27.2 SSR | 同上，两模式各6HTTP，全部断言通过。 |
| 三版能力诊断 | 每版23/23通过，各17HTTP/4WS，结束活动HTTP/SSE/WS均0。 |
| 三版返回模型 | 每版11HTTP通过，分页、nullable/optional、文件Blob、204、多状态及错误模型调用正常，active=0。 |
| 三版同源iframe | 每版19HTTP、10SSE GET、11ticket、9WS，实例绑定、共享消费者、DOM对照、重连及ticket在途销毁通过，活动SSE/WS与待决ticket均0，未启用额外诊断信号覆盖。 |
| 三版RL30双UI | 共6套UI，每套36HTTP/25WS；32MiB接收预算、共享64B记账[64,0]、卸载前16B和卸载后destroyed/0B通过，服务端活动计数各[0,0,0]。 |

Firefox的RL30本轮只复验 `initial-byte` 条件。历史 `headers-only` 超时及其与首字节条件的区别继续保留，本轮没有将其改记通过。Safari iframe本轮单次通过，alpha.11仅移除DOM的间歇性反例及显式卸载/主动取消要求继续保留。

## 失败证据

首轮准备把SSR output设成嵌套目录，不符合platformProfile既有单层路径规则，在进入SDK和浏览器前拒绝。保留 `.workbuddy/host-recheck-20261203/ssr.log`，改用全新 `.workbuddy/ssr-recheck-20261203-r2` 后通过；没有放宽规则。

汇总器首次把templ的network数组当成带requests字段的对象，产生TypeError。核对实际结果结构后修正汇总，浏览器不重跑、不改原始记录。错误复现日志 `.workbuddy/host-recheck-20261203-r2/collector-first.log` 保留。两项均为准备/汇总工具错误，实际15组原生浏览器命令均退出0。

## 复现入口

在AE根目录使用Node22.22.2/pnpm10.29.2。按[交接手册](dev18-alpha12-windows-handoff.md#windows浏览器入口与准备顺序)准备同包SSR宿主和响应/能力生产bundle。output、run与pointer每次使用新值；保留首次失败。

```sh
pnpm test:platform --platform-profile <本轮platform-profile.json>
pnpm test:templ-candidate <隔离templ副本> <本轮templ-profile.json>
pnpm test:candidate-browser <隔离templ副本> <本轮templ-profile.json>
pnpm test:ssr-native <prepare.json> --firefox <Firefox.app>
node scripts/verify-alpha12-native-capabilities-v3.mjs <prepare.json> <能力bundle目录> --firefox <Firefox.app>
pnpm test:platform-responses <响应prepare.json> --firefox <Firefox.app>
node scripts/verify-alpha12-iframe-realm-v3.mjs <SSR宿主> --firefox <Firefox.app>
node scripts/run-templ-rl30-firefox-v3.mjs <Firefox.app> <实际版本> initial-byte <RL30构建run> alpha.12
```

Safari依次使用 `pnpm test:ssr-native <prepare.json>`、能力入口的 `--safari`、响应入口的 `--safari`、iframe入口的 `--safari-direct` 和 `node scripts/run-templ-rl30-safari-v3.mjs <RL30构建run> alpha.12`。响应入口需要Safari远程自动化可用，本轮实际成功；其他direct入口使用原生打开页面回传。测试顺序串行，避免9560/9561/9570等回环端口互相干扰。具体完整参数与退出码保存在机器摘要所引用的新日志中。

治理硬门禁和10项治理单测通过，保留4项既有拆分提示。新台账v1.143的143个证据路径零缺失，25项公开入口和8份声明与冻结包一致。

## 验收边界

Windows原生执行继续未验证，Edge与Safari17.4仍缺环境。RL30完整平台保持未验证，矩阵仍为43项达标、0项未达标、1项未验证。DEV-11/16/17/18保持开发中。

Quasar上游11条TS2307、lazy延期、Safari历史反例及长时自然GC/RSS未验边界保留。本轮templ使用协议夹具；真实RuoYi有效token已有[12/01实测](dev17-alpha12-ruoyi-live-auth-20261201.md)，本轮未重复该后端范围。

## 修订记录

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.0 | 2026-12-03 | 登记最新执行器下SSR双模式、隔离templ双UI及Firefox/Safari15组同包回归，保留工具失败与平台未验边界。 |
