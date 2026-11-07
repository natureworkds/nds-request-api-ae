# DEV-11 安装与自动boot本机验证

本记录帮助下一位开发者确认新包能否真正装进宿主、自动初始化，以及热更新和卸载是否误伤用户资源。结论限本次固定候选和实际环境；不代表整轮SDK或平台验收完成。

## 修订记录

| 版本 | 日期 | 修订内容 |
| --- | --- | --- |
| v1.0 | 2026-11-07 | 记录DEV-11源码/同包独立JS和TS宿主/真实Chrome/卸载结果、撤回候选、失败复盘与明确未验范围。 |

## 1. 固定候选与证据

- 分支：`feat/nds-api-rebuild`；实现前基线`d079943`。本记录和本轮源码由同一后续提交保存，提交标识以Git历史为准。
- 候选：`3.0.0-alpha.6`，没有npm发布。
- SHA256：`26d7861cb78def5676684376d1c08836cfad3fd95b91fe462ca404badd384d97`。
- 本地归档：`.workbuddy/install-v3/3.0.0-alpha.6/artifacts/quasar-app-extension-nds-request-api-3.0.0-alpha.6.tgz`。归档不入Git；不得修改同版本后重打包。
- 环境：macOS/arm64、Node22.22.2、pnpm10.29.2，Quasar2.35.0/Vue3.5.34/@quasar/app-vite3.10.2。实际浏览器HeadlessChrome156.0.0.0，UA原文保存；不是最低/稳定版矩阵证据。

[机器证据](./rebuild-install-20261107.json)保存候选清单/每版SHA、JS/TS宿主结果、实际exports探针、浏览器DOM原值、9次HTTP路径、卸包保留文件摘要和源码摘要。[宿主日志](./rebuild-install-20261107-hosts.txt)保存实际安装、诊断、invoke、生成、类型、构建、开发服务和卸载输出，个人工作区路径替换为占位符。[生成与类型样例](./rebuild-install-20261107-generated.txt)保存实际生成产物与宿主正反例。

## 2. 这次完成了什么

| 范围 | 实际执行及结果 | 边界 |
| --- | --- | --- |
| 源码专项 | `pnpm test:integration`：20/20；严格JS/JSDoc检查与客户端编译通过 | [完整输出](./rebuild-install-20261107-focused.txt) |
| 组合回归 | 串行`pnpm test:rebuild`：448/448，fail=0 | [完整输出](./rebuild-install-20261107.txt)，不含旧playground协议测试 |
| 工程治理 | `pnpm test:governance`：10/10，`pnpm check:governance`硬门禁通过；本轮变更源码均未超300非空行 | [测试输出](./rebuild-install-20261107-governance.txt)；已有3项未改源码拆分提示继续保留 |
| 真实安装 | 同一alpha.6归档安装进JS/TS两个含空格独立宿主；各自vendor摘要一致，实际node_modules位于宿主内 | 无源码link或workspace替代 |
| 首次prepare | 扩展已登记而运行期文件尚不存在时prepare成功；此时build给出缺配置诊断 | 不执行宿主TS模块或读取认证 |
| install/invoke | TS/JS后缀正确，三次invoke幂等；写入自定义配置后再次invoke字节不变 | 配置异步检测期间被宿主创建也保留；歧义/非普通文件/越界有专项 |
| 类型与生成 | 安装包的七命令实际pull/apply及Orval生成；宿主strict正例和`@ts-expect-error`负例；JS/TS生产构建通过 | 框架声明使用skipLibCheck，见下文 |
| 导出 | 两宿主真实Node导入root/core/auth/generated/quasar及4个Node钩子；版本正确、安全导入、服务端请求创建拒绝 | boot真实构建/浏览器使用；全部目标公开面尚未交付，未挂空SSE/WS入口 |
| 实例与HMR | 真浏览器：v1→v2默认ID变化、previous=destroyed；独立实例保持isolated | 证明同模式HMR保留页面，不只测重新加载 |
| 迟到准备 | slow配置等待期间更新v3；v3就绪后释放slow，仍为v3 | 源码专项另覆盖取消、代次替换、共享初始化借用取消 |
| manual | JS实际切换manual后由宿主初始化；配置编辑后ID不变，读取manual | 模式切换重载以重跑boot顺序；AE不拥有借用实例 |
| 销毁 | 原实例销毁后default调用报API_DEFAULT_NOT_READY；独立实例仍请求成功 | 页面state字段为初始状态标记，未用它声称destroyNdsRequest已执行 |
| 卸载 | 真实uninvoke留包/文件不变且构建通过；显式迁移消费者后remove留用户配置/API/基线/报告及框架依赖，构建通过 | 不做自动消费者迁移；未运行卸包后的源码类型检查 |

浏览器实际HTTP顺序为`/v1/read`、`/isolated/read`、`/v2/read`、`/v3/read`两次、`/isolated/read`、JS的`/v1/read`、`/manual/read`两次，共9个GET。销毁后默认调用没有额外发网。两个页面采集时控制台Errors=0、Warnings=0。协议服务是本地独立夹具，不冒充真实RuoYi登录/刷新成功。

## 3. 关键实现与复盘

Node钩子统一复用`ae/src/runtime/host-config.js`和`extension-boot.js`：只在安装/invoke创建缺失模板，index规范化路径后登记唯一client-only boot，dev/build阶段检查文件。浏览器配置入口为`P/quasar`的`defineNdsRequestConfig`；固定宿主模块通过`@/nds-request.config`导入。运行时实例、私有初始化租约与Quasar所属关系分别位于runtime、quasar-owner和quasar-boot，不把构建侧与浏览器侧混成一个入口。

私有租约同时检查代次和拥有引用；HMR、失败、卸载先失效准备再清理自身实例，迟到结果不得发布。每应用只保留一个卸载清理单元；manual不创建/接管默认实例。不同应用若需要独立默认资源必须用显式实例工厂，不能抢占已有默认实例。测试分别验证这些所有权，不以一个自动实例冒充完整微前端框架适配。

此前候选均保留独立版本和SHA，未覆盖重打：alpha.1审计发现缺失SSE/WS导出而撤回；alpha.2夹具使用旧HTML入口标记失败；alpha.3真实构建暴露SDK的src别名不可解析；alpha.4真实浏览器暴露HMR被整页刷新替代；alpha.5为安装/构建探针，alpha.6补异步检测期间宿主文件创建保护后重验全部当前流程。完整摘要和各候选SHA见机器证据。

HMR缺陷的修正保留编译后直接`import.meta.hot.accept`，不改写为`hot.accept`变量调用；后者在本次Vite实际产物中未被静态扫描。补字面量回归并在alpha.6实际观察独立实例仍存活。源码模块没有为了规避行数门槛压缩实现；节点模板处理、路径登记和浏览器所有权各有独立变化原因，复用既有runtime租约与默认门面，不新增第二套实例系统。新文件均在既有目录职责内，超过300行情况以治理检查输出评估，不自行增加豁免。

一次同时运行两个重建测试入口导致共享dist被清空，首轮444/448，出现4个声明/部分比较失败。保留[并行失败日志（仅移除行尾空白）](./rebuild-install-20261107-shared-build-before.txt)，随后单独串行重建/完整448项通过。不要并行运行这些共享输出命令，不把中间产物丢失当成真实API签名变化。

宿主框架声明包含未安装可选模块及VueRouter声明关系问题；本轮fixture启用`skipLibCheck:true`跳过依赖声明检查。生成与宿主源文件仍strict、正反例实际成立。浏览器构建使用ESNext/Bundler解析Quasar类型，Node CLI仍NodeNext，两种环境分开，不宣称全依赖声明无错。

## 4. 如何复验与继续

在AE仓库根使用固定工具链，依次运行`pnpm test:rebuild`、`pnpm test:integration`。随后复用上方归档执行`pnpm test:install -- <绝对归档路径>`，再运行`pnpm dev:install`，按[分发手册](../development/distribution-and-release.md)操作两页面、配置HMR/迟到/manual和销毁。最后`pnpm finish:install`执行真实卸载，保留该轮观察及日志。不要自动采纳新规范或把这套本地流程接入CI。

本轮`node scripts/verify-install-evidence-v3.mjs`是已保存alpha.6观察的核验/归档器，不会运行浏览器或安装，不是跨版本通用验收器。它核对实际tarball、两宿主vendor副本、保留文件、9次请求和20/448日志，缺文件或断言不符时失败。JSON中的锁摘要明确为卸包后的版本，不伪造卸包前锁摘要。一次完整验收结束后服务和浏览器会话均已关闭。

## 5. 未验证和下一步

DEV-11为“已实现待验收”，E12/E13/E18及整轮仍“开发中”。Windows/Linux/其他架构、最低与验收稳定版浏览器矩阵缺少本轮环境，保持未验证。SSR宿主客户端接入的真实应用、同页多应用真实挂载/卸载、templ接入尚未执行，不能归咎于环境或用Node保护/源码所有权测试替代。

DEV-12的SSE/WS/ticket及跨流刷新尚未实现；DEV-13批量/幂等helper、DEV-14高级投影及F阶段仍继续。后续先按DEV-15接同一候选至templ，再与DEV-12迭代；不要求暂未完成的流能力以空壳导出。真实后端token/Cookie/刷新/幂等协议尚未接入验证。本轮没有推送、npm发布或CI执行。
