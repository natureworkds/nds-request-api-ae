# DEV-16：alpha.8 HMR／manual／卸载生命周期复验

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.0 | 2026-11-16 | 新建JS/TS同包宿主，双宿主完整HMR/迟到/manual/销毁、真实uninvoke/remove及文件保护/构建复验；保留原资源宿主与未验矩阵。 |

HMR是模块热更新；manual表示由宿主显式创建和管理默认实例。本报告对应用户所写HRM，按上下文统一为HMR。机器记录见[JSON证据](dev16-alpha8-lifecycle-20261116.json)，含实例ID、配置模块实际加载URL、16条请求、安装/卸载检查、文件和日志摘要。

## 相同候选，新建可丢弃宿主

固定`3.0.0-alpha.8`，SHA256 `64d10ecb4776d363a10308613d741537810850e276d4b5a92689400e597e1499`。显式传入已冻结tarball，未重打alpha.8/alpha.7。包内README仍是v1.17，仓库README后续进度不改归档。本机macOS/arm64、Node22.22.2、pnpm10.29.2、真实Chrome157.0.8103.52。

原session备份为`.workbuddy/install-v3/session-before-alpha8-lifecycle-20261116.json`。新JS/TS宿主位于全新run目录，均含空格、各自安装node_modules，不使用源码link。原资源试验两宿主依赖仍存在，没有在它们上面卸包。新宿主首次prepare、缺配置诊断、重复invoke保护、真实CLI pull/apply/Orval生成、类型正反例及生产构建全部通过。实际安装的quasar-boot.js、src/index.js、src/uninstall.js与归档摘要相同。

## JS和TS均执行的浏览器流程

| 场景 | 两宿主实测 |
| --- | --- |
| 自动boot | 初始生成调用返回v1，显式工厂的独立实例返回isolated |
| ready后HMR至v2 | 默认实例ID改变，旧实例destroyed；页面sentinel及独立实例页面状态保留，避免用整页刷新冒充HMR |
| 慢准备替换 | 实际进入slow准备后切至v3；v3就绪并返回数据，再释放slow、再次请求仍为v3，ID不回退 |
| 默认实例销毁 | 默认调用报API_DEFAULT_NOT_READY，后端请求数不增加；独立实例仍实际请求isolated |
| 切manual | 宿主写入显式初始化boot并重跑boot顺序；允许整页重载，调用返回manual |
| manual声明HMR | 浏览器实际加载带新t参数的配置模块，页面sentinel保留；默认实例ID不变，再次调用仍为manual |

每个宿主的请求路径依次为/v1/read、/isolated/read、/v2/read、/v3/read两次、/isolated/read、/manual/read两次。合计16条GET，销毁后的默认失败调用未发网。两宿主初始/v2/v3/manual ID均留在JSON，manual-touch与manual ID严格相同。

自动→manual更改boot列表需重新运行宿主boot，不能要求这一步保留旧页面；manual→manual-touch是独立的真正HMR对照，要求不接管或销毁宿主实例。慢配置结论只覆盖本样例，不扩展为所有宿主异步回调可被强制取消。未在本轮追加SSE/WS HMR、两个独立bundle或控制台零错误断言。

## 真实uninvoke和remove

浏览器关闭、开发进程与协议服务收尾后，两宿主分别执行实际Quasar uninvoke，包仍存在，受保护文件逐字节哈希一致，再构建通过。随后测试宿主显式把Home入口改为无SDK页面并清除manual boot消费者，重新记录保护基线，再实际remove。

remove后顶层SDK包入口与package依赖项消失；quasar、vue、@quasar/app-vite仍可解析。配置、生成API、基线、报告、.gitattributes、用户public文件及宿主配置均保留，两宿主各21个受保护文件摘要一致，最终生产构建通过。此处保护基线是在宿主明确迁移入口消费者之后建立，不把宿主主动编辑伪称扩展自动改写。

卸包不会替宿主改写业务import；遗留配置/生成源仍可能引用已删除依赖。本轮没有卸包后运行全部保留源码typecheck，也不承诺完全不改宿主即可构建。最终session=finished；原资源宿主保留，templ工程未卸包或更改。

## 工具、文档与复核

AE根目录、Node22下，先备份旧session并执行`pnpm test:install -- <同归档绝对路径>`，准备全新可丢弃宿主后运行`pnpm test:installed-lifecycle`。该命令会启动自己的Chrome/服务、修改临时宿主配置，并真实卸载这两个宿主的扩展。禁止对仍需保留SDK的日常宿主使用此验收入口。

`node scripts/record-installed-lifecycle-v3.mjs`只复核已有结果、归档、受保护文件及日志哈希并写脱敏JSON，不重跑浏览器或卸载。pointer和原始日志保存在忽略目录；下次重跑需新run目录，不覆盖本轮结果。旧alpha.7或已通过的alpha.8协议/资源证据仍保留原采集范围。依赖旧session的历史收集器须使用对应备份，不能把最新finished会话冒充其当时stopped/prepared状态。

职责复盘：安装/配置切换/启动/finish沿用既有工具，浏览器动作与证据汇总分开；before/after文件保护由原finish入口拥有，不再实现第二套卸载器。页面由既有最小宿主提供，不新增SDK私有出口或业务产品页面。一次只读路径猜测失败补记MEM-0112第四次，未改变SDK或测试结论。

治理硬检查、变更文件格式/语法及git diff --check通过，保留3项既有拆分提示。文档和修订同步，180项E/AC整体状态不提前完成。DEV-16及完整平台/资源矩阵仍开发中；长期/自然GC/后台/休眠/RSS、Windows/其他目标浏览器/SSR客户端、独立多应用bundle和真实后端认证/ticket/持久化幂等继续未验证。下一步汇总本机DEV-16资源矩阵与长期压力缺口，优先补可执行的同包长时观察。不进入CI、不发布、不推送。
