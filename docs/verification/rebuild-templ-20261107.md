# DEV-15 同包接入 templ 的本机证据

本记录用于从AE仓库追踪“同一个候选是否真正被宿主使用”，不替代templ保存的原始记录，也不扩大SDK范围。

## 修订记录

| 版本 | 日期 | 修订内容 |
| --- | --- | --- |
| v1.1 | 2026-11-07 | 增加服务恢复后的真实补验入口，原HTTP000与夹具统计保留在历史时点，不修改原机器摘要。 |
| v1.0 | 2026-11-07 | 登记alpha.6同包接入templ新分支、双UI本机类型/生产/浏览器结果、宿主提交与证据摘要，保留完整平台与后续任务未验边界。 |

状态补充：8080现已恢复并完成[真实接口补验](./rebuild-ruoyi-live-20261107.md)；以下不可达结论仅对应初轮夹具阶段，原始摘要不改写。

## 固定输入与结果

- AE实现：`759c79c`，`3.0.0-alpha.6`。本轮没有改SDK源码、包内README或重新打包。
- SHA256：`26d7861cb78def5676684376d1c08836cfad3fd95b91fe462ca404badd384d97`，与[DEV-11归档](./rebuild-install-20261107.md)相同。
- templ从干净dev@56442df新建feat/nds-api-rebuild，接入提交`3bef4948afa35a732a42f24571908e8612fa39e7`。包保存在其vendor目录，实际node_modules位于宿主内，不用源码link。
- templ的原始记录为该提交中的`docs/verification/request-api-v3-20261107.md/.json`、logs、UI JSON和两张截图；新手操作说明为`docs/development/request-api-v3.md`。[本仓机器摘要](./rebuild-templ-20261107.json)固定原始证据SHA、提交、环境及统计，不依赖跨仓本地链接才能读取。

| 验证项 | 实际结果 | 限定 |
| --- | --- | --- |
| 安装与装配 | 同包frozen安装/prepare，运行期配置＋AE client-only boot，删除旧request-init和重复client工厂 | 保留原hook保护，精确识别自有生成hook；不替宿主注册第二次默认初始化 |
| 生成与类型 | 实际安装包pull/apply/Orval，src/api静态总入口/source/工厂；Naive和Ant宿主及生成类型正反例通过 | 不用手写DTO/any/补泛型；沿用skipLibCheck，未为第三方声明树背书 |
| 生产构建 | 两UI构建均成功，分别保存实际资源摘要 | 共用.quasar的构建串行；无lazy/资源profile结论 |
| 实际调用 | 两UI×开发/生产×四类，共16次真实GET | 中文及特殊字符参数、完整envelope、HTTP元信息、422声明错误体和29字节Blob；无OS保存对话框验收 |
| UI回归 | Naive8/8、Ant8/8，0跳过/0异常 | 在生产产物上验证配置失败/延迟阻断、布局/iframe/表格等既有场景 |
| 工程检查 | templ治理10/10、生成器5/5、硬门禁通过 | 生成器覆盖实际overlay/基线复制，不等于完整新工程安装矩阵 |

样例规范是宿主仓库中的独立OpenAPI文件，不是RuoYi文档。运行期baseURL取宿主部署配置，可用宿主代理，规范下载地址和servers未改写运行路由。页面静态调用api.demo.example.*，不手写路径或method。生产普通配置隐藏样例；QA静态服务明确开启requestDemo进行测试。四组协议日志各恰好4次请求，初始化没有自动业务请求；控制台每组1条主动422资源错误，不能报告零错误。

首次安装的自有hook子串误判、Naive首轮7/8的QA静态服务编码路由回退错误及采集/治理输出依赖循环均在templ中留证修正，不归为SDK缺陷或删去失败记录。CLI的Vue宿主影响报告仍为HOST_VUE_CHECKER_PENDING，实际vue-tsc单独验证，不借其partial报告声称兼容。

## 状态与后续

DEV-15本机初次接入已实现待验收；E4/E11/E18和相关AC只是新增部分证据，完整E/AC/F仍未完成。后续DEV-12流、DEV-13 helper、DEV-14投影等候选应继续在templ复验，不把alpha.6当成完整架构发行版。

RuoYi8080实际curl退出7/HTTP000，真实后端/有效token/Cookie未验证。Windows/Linux/其他架构、最低/验收稳定版浏览器、真实SSR客户端宿主、同页多应用完整场景、完整新工程安装及生产子路径复验未完成。当前实际环境为macOS/arm64、Node22.22.2/pnpm10.29.2、HeadlessChrome156，不能替其他环境验收。

本轮AE侧只同步文档和台账；SDK448项回归沿用DEV-11记录，没有在本轮重跑。AE文档治理另行检查，无CI/发布/推送。
