# DEV-16：alpha.8完整规范生产入口与冷暖复验

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.0 | 2026-11-16 | 同一归档重新生成、四构建、双顺序冷暖360样本；原门槛判定，保留未达标和未验证范围。 |

本报告用于决定首期是否值得加入显式lazy loader（需要时才加载某source的函数）。结论：默认静态API和source独立入口保持，首期lazy继续延期。静态/source满足本次预登记体积及本地延迟预算；实验loader同时未满足绝对节省量和最大首次source预算。此结论不改变SDK的公开API或默认值。

## 候选、输入与前提

- 固定3.0.0-alpha.8，SHA256为64d10ecb4776d363a10308613d741537810850e276d4b5a92689400e597e1499，未重打归档、未改SDK或templ源码。
- 实验宿主位于AE根目录的`.workbuddy/dev16-alpha8-entry-host-20261116`。仅借用templ当前真实安装依赖，通过归档与实际安装的request/response/version模块hash校验。不是全新独立安装，也不是SDK源码link；独立安装证据另见[既有报告](dev16-alpha8-20261115.md)。
- 从旧实验只复制原始规范与开发期JSON，288路径/313 operation，加demo三接口。包内CLI重新pull/apply、Orval生成，完整树严格编译和四种生产构建；未复制旧生成物或dist，未重新拉取当前远端。
- 工具实测Node v22.22.2、Vite 8.3.4；darwin 25.6.0/arm64、Apple M5。UA为`Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/157.0.0.0 Safari/537.36`，只证明当前Chrome157环境，不代表最低浏览器版本矩阵。
- [预算预登记](dev16-alpha8-entry-budget-20261116.md)在构建/采样前保存。保持原32KiB增量/首次source预算、lazy相对source至少20%且8192字节收益、本地首结果P95≤500ms；未因结果改门槛。

## 真实生成与生产体积

baseline只有SDK；static为静态总入口；source静态导入demo并按需导入full；lazy为实验页的显式独立loader和模块Promise缓存，无Proxy、无SDK lazy导出。构建目标es2022，依赖、HTML、origin和调用输入相同。

表中raw/gzip/Brotli为构建chunk压缩字节；initial包含入口实际静态依赖闭包，total为全部产物，不把HTTP传输字节当作gzip。

| 方案 | 初始raw | 初始gzip | 初始Brotli | 总gzip |
| --- | ---: | ---: | ---: | ---: |
| baseline | 68139 | 20985 | 18640 | 27860 |
| static | 302542 | 49134 | 41066 | 56009 |
| source | 96083 | 29586 | 26043 | 56385 |
| lazy | 69102 | 21577 | 19160 | 57845 |

相对baseline初始gzip增量：static 28149、source 8601、lazy 592字节。最大首次source新增量依次为6875、26799、35687字节。lazy相对source初始减少8009字节（27.07%），低于8192门槛183字节；full优先首次加载35687，超32768预算2919字节。这两项是已测未达标，不是缺环境未验证。

## 浏览器调用与资源闭包

原有Playwright CLI驱动，两种顺序、三方案、冷暖各30样本，共360有效导航和720计时调用；暖场额外12调用，服务端总计732请求，demo/full各366。所有选定调用status200，demo参数回显及full code校验通过。暖组每条资源transfer=0且decoded>0；冷组仅清浏览器网络缓存，不等于OS/JIT全冷。逐阶段资源路径与真实chunk gzip闭包核对通过。

| 方案 | 顺序 | 缓存 | 首次结果P95 ms | 第二结果P95 ms | 首次新增gzip | 第二新增gzip |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| static | demo → ruoyi | cold | 2.5 | 0.8 | 6875 | 0 |
| static | demo → ruoyi | warm | 1.3 | 1.2 | 6875 | 0 |
| static | ruoyi → demo | cold | 2.1 | 0.8 | 6875 | 0 |
| static | ruoyi → demo | warm | 1.4 | 0.9 | 6875 | 0 |
| source | demo → ruoyi | cold | 2.4 | 4.7 | 6875 | 19924 |
| source | demo → ruoyi | warm | 1.1 | 3.8 | 6875 | 19924 |
| source | ruoyi → demo | cold | 5.5 | 0.9 | 26799 | 0 |
| source | ruoyi → demo | warm | 1.9 | 1.0 | 26799 | 0 |
| lazy | demo → ruoyi | cold | 3.6 | 3.9 | 16325 | 19943 |
| lazy | demo → ruoyi | warm | 1.6 | 1.5 | 16325 | 19943 |
| lazy | ruoyi → demo | cold | 5.6 | 1.5 | 35687 | 581 |
| lazy | ruoyi → demo | warm | 2.2 | 0.9 | 35687 | 581 |

每组P95取30值升序第29值。所有组满足本地500ms参考门槛；最大首结果P95为5.6ms。以上来自本地协议夹具，不访问真实验证码/认证服务，不是生产网络性能承诺；不同浏览器/候选/重建因素不能单独归因。

## 类型、复核与证据

包内pull/apply和独立strict tsc均exit0。真实生成树与宿主消费正反例覆盖root/source/dynamic/factory一致性、getCode原始模型、withResponse状态与body类型、错误字段/参数拒绝；没有手写DTO或用any补齐。并未逐个执行或消费全部313接口。CLI缺宿主tsconfig、CLIENT_TYPE_PROBE_LIMIT/partial诊断保留；独立strict编译不能把内置完整宿主兼容分析升级为通过。

从AE根目录、Node22环境执行的本轮命令：

```sh
node scripts/prepare-alpha8-entry-v3.mjs /Users/bobliuhuan/coding/ruoyi-migrate-study/nds-web-templ
node scripts/profile-entry-v3.mjs .workbuddy/dev16-alpha8-entry-host-20261116 tests/fixtures/profile-entry-alpha8-full-v3.json
node scripts/run-entry-browser-v3.mjs tests/fixtures/profile-entry-alpha8-full-v3.json
node scripts/record-entry-full-v3.mjs tests/fixtures/profile-entry-alpha8-full-v3.json .workbuddy/dev16-alpha8-entry-host-20261116
```

准备/采样命令针对新的空实验目录，防止覆盖旧证据；重跑须先另存既有目录。profile最后新增report输出字段仅用于收集器选报告位置，不参与生成/HTML/构建。机器证据的scriptHashes是最终留存脚本，浏览器收尾后来补强close失败时仍终止服务的finally分支，此失败分支未注入验收；正常运行自行关闭浏览器和协议服务。

[JSON证据](dev16-alpha8-entry-20261116.json)包含归档/实际模块/输入/生成/工具hash、生成命令与原诊断、构建chunk、360样本和732网络记录；[原始CLI输出](dev16-alpha8-entry-20261116.txt)保留浏览器与strict命令，路径已脱敏。旧alpha.7的预加载反例及原始数据保持不变。

职责复盘：复用已有构建、协议服务、浏览器驱动及收集器；新准备脚本只处理同包身份和输入重建，新浏览器脚本只负责CLI编排/收尾。未新增测试框架或复制生成/请求内核。收集器预算改为真实计算，延迟覆盖冷暖全部组，不硬编码期望哪个方案成功。

收尾检查：Node22下收集器再次执行exit0，归档/实际模块/输入hash及完整生成树strict编译复核通过；360样本、732请求、所有脚本摘要及脱敏路径核对通过。180项E/AC的id/status逐项与本轮前HEAD比较一致，templ工作树干净、vendor同SHA。`pnpm check:governance` exit0（123条错误记忆，保留3项既有测试文件规模提示），`git diff --check`通过。文档草稿路径和修订锚点失误已按MEM-0112/MEM-0107记录并纠正，不计SDK或浏览器验收失败。

## 待验收及下一步

- loader认证、错误、并发、重试等完整行为等价未验证；即使体积达标也不能直接宣布交付lazy。
- 本轮不重测堆资源；[同包资源矩阵](dev16-alpha8-local-matrix-20261116.md)分别管理已有有限证据。下一步优先alpha.8开启Network组与已完成never-enabled组按原窗口对照。
- 整夜、自然GC、后台/休眠、进程RSS、Windows/目标浏览器、SSR客户端与独立多应用bundle，以及真实后端认证/持久化协议继续未验证。
- DEV-16仍开发中，180项E/AC状态保持；无CI、发布或推送。
