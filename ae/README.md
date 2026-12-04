# quasar-app-extension-nds-request-api

3.0.0-alpha.13 将公开枚举常量的值空间与 DTO 类型分开比较：成员改名、删除或字面量值变化可独立报告，新增成员按旧读取用法判断兼容；无需宿主已有消费代码。operation 与其 builder 不作普通常量比较，不支持的可变导出保留 partial。源码针对性20/20与完整667项回归通过。真实归档、宿主和浏览器范围见[本候选记录](https://github.com/natureworkds/nds-request-api-ae/blob/feat/nds-api-rebuild/docs/verification/dev17-alpha13-enum-values-20261204.md)，Windows原生执行仍未验证。

alpha.13首次归档已冻结，包内README为v1.29；本源码文档随后修订为v1.30，不重打归档。以下日期记录只对应原候选及当时范围，不将alpha.12的平台结论转给新候选。

2026-12-01同包进度：完成DEV-18 25导出/8公开声明/台账一致性审计与[Windows最终验收交接清单](https://github.com/natureworkds/nds-request-api-ae/blob/feat/nds-api-rebuild/docs/verification/dev18-alpha12-windows-handoff.md)（[总清单一览](https://github.com/natureworkds/nds-request-api-ae/blob/feat/nds-api-rebuild/docs/verification/dev18-alpha12-handoff-20261201.md)）。包内README v1.21冻结，不重打。

2026-12-01同包进度：alpha.12构建`../nds-web-templ` Naive/Ant Design Vue双生产SPA完成Chrome 158真实RuoYi有效token读取与登出失效联调（JWT不落盘）。[证据](https://github.com/natureworkds/nds-request-api-ae/blob/feat/nds-api-rebuild/docs/verification/dev15-alpha12-templ-ruoyi-live-20261201.md)。包内README v1.21冻结，不重打。

2026-12-01同包进度：alpha.12对接本地真实`RuoYi-Vue-Plus`(:8080)完成Chrome 158真实有效token鉴权、错误`Clientid`拒绝与真实`logout`失效闭环（JWT脱敏不落盘）。[证据](https://github.com/natureworkds/nds-request-api-ae/blob/feat/nds-api-rebuild/docs/verification/dev17-alpha12-ruoyi-live-auth-20261201.md)。包内README v1.21冻结，不重打。

2026-12-01同包进度：alpha.12完成Chrome 158公共生命周期、ApiError脱敏、认证双链全scheme、helpers及unwrap/多状态/多媒体/表单/SSE/WS闭环。[证据](https://github.com/natureworkds/nds-request-api-ae/blob/feat/nds-api-rebuild/docs/verification/dev17-alpha12-runtime-behavior-20261201.md)。包内README v1.21冻结，不重打。

2026-12-01同包进度：alpha.12在Chrome119/158、Firefox124/161、Safari27.2完成同源iframe四组套件复验（95HTTP/45WS、活动归零）。[证据](https://github.com/natureworkds/nds-request-api-ae/blob/feat/nds-api-rebuild/docs/verification/dev17-alpha12-iframe-realms-20261201.md)。包内README v1.21冻结，不重打。

2026-12-01同包进度：alpha.12在Chrome119/158、Firefox124/161、Safari27.2完成55次生成响应、状态窄化与错误守卫验证。[证据](https://github.com/natureworkds/nds-request-api-ae/blob/feat/nds-api-rebuild/docs/verification/dev17-alpha12-browser-responses-20261201.md)。包内README v1.21冻结，不重打。

2026-12-01同包进度：alpha.12在Chrome119/158、Firefox124/161、Safari27.2各通过23项能力诊断。[证据](https://github.com/natureworkds/nds-request-api-ae/blob/feat/nds-api-rebuild/docs/verification/dev17-alpha12-capabilities-20261201.md)。包内README v1.21冻结，不重打。

2026-12-01同包进度：alpha.12 Quasar完整声明11条TS2307归属已定位为`@quasar/app-vite@3.10.2`上游桶导出，AE全部自有声明0错且6个非Quasar入口完整检查通过。[归属证据](https://github.com/natureworkds/nds-request-api-ae/blob/feat/nds-api-rebuild/docs/verification/dev17-alpha12-quasar-deps-20261201.md)。包内README v1.21冻结，不重打。

2026-11-27同包进度：alpha.12真实安装宿主消费类型专项通过；完整Quasar依赖声明各11错未达标。[范围和失败证据](https://github.com/natureworkds/nds-request-api-ae/blob/feat/nds-api-rebuild/docs/verification/dev17-alpha12-signatures-20261127.md)。包内README v1.21冻结，不重打。

2026-11-27同包进度：alpha.12在新JS/TS宿主通过公共值/类型名称、双后缀真实CLI拒绝及卸载保护。[证据](https://github.com/natureworkds/nds-request-api-ae/blob/feat/nds-api-rebuild/docs/verification/dev17-alpha12-public-20261127.md)。名称一致不等于完整类型语义验收，包内README v1.21保持冻结。

2026-11-27同包进度：alpha.12在新JS/TS含空格宿主通过安装、生成、Chrome HMR/manual/销毁和真实卸载。[范围](https://github.com/natureworkds/nds-request-api-ae/blob/feat/nds-api-rebuild/docs/verification/dev17-alpha12-lifecycle-20261127.md)。卸载保留宿主文件，使用者需显式迁移引用；其他平台/完整E18未验，归档README v1.21不覆盖。

2026-11-27同包进度：alpha.12长期两组四固定窗口达标，静态/source生产入口达标，实验lazy体积门槛未达而继续延期。详见仓库[长期](https://github.com/natureworkds/nds-request-api-ae/blob/feat/nds-api-rebuild/docs/verification/dev16-alpha12-long-comparison-20261127.md)与[入口](https://github.com/natureworkds/nds-request-api-ae/blob/feat/nds-api-rebuild/docs/verification/dev16-alpha12-entry-20261127.md)。归档README v1.21保持冻结，自然GC/完整平台仍未验。

2026-11-27同包进度：alpha.12 RL30本机五版双UI通过，完整平台仍未验证。[证据](https://github.com/natureworkds/nds-request-api-ae/blob/feat/nds-api-rebuild/docs/verification/dev16-alpha12-templ-rl30-20261127.md)。矩阵43/0/1；包内README v1.21冻结，以下待验文字按各采集时点保留。

2026-11-27同包进度：alpha.12资源矩阵43项达标、0项未达标、RL30未验证；24组实际生成调用与55项安装包Node回归通过。[验收记录](https://github.com/natureworkds/nds-request-api-ae/blob/feat/nds-api-rebuild/docs/verification/dev16-alpha12-rl-matrix-20261127.md)。RL30的新候选templ联合压力/完整平台及长期/性能仍待验，归档内README v1.21不重打。

2026-11-26同包进度：alpha.12在新SSR宿主通过五版浏览器开发/生产客户端接管；templ双UI安装/生成/类型/生产与Chrome调用通过。[验收记录](https://github.com/natureworkds/nds-request-api-ae/blob/feat/nds-api-rebuild/docs/verification/dev17-alpha12-client-hosts-20261126.md)。完整资源/长期/入口预算仍待同包复验；归档内README v1.21保持冻结。下列待验描述保留原记录时点。

3.0.0-alpha.12 将 SSE 物理握手与重连设为 Fetch no-store，修复本机 Firefox124 同址第二条连接停滞。新包六处独立安装/生成/构建及五版浏览器基础与共享所有权十一轮通过。完整资源、SSR、流重连及templ仍待同包复验。[同包证据](https://github.com/natureworkds/nds-request-api-ae/blob/feat/nds-api-rebuild/docs/verification/dev17-alpha12-sse-cache-20261126.md)。alpha.12归档已冻结，包内README为v1.21，本源码文档更新不覆盖归档。

3.0.0-alpha.10修复满额ticket控制工作的重复记账：票据内部固定AUTH_EXPIRED判定不再申请额外共享工作许可，宿主策略和刷新回调的独立额度及真实结算规则保持。新增默认8个ticket满载成功/401分类、非法宿主异步策略及私有选项拒绝回归。打包时独立宿主/浏览器复验待执行，后续以仓库docs/verification/dev16-alpha10-control-20261118.md记录为准；不将alpha.9及其原失败改成通过。

3.0.0-alpha.9包含统一能力预检：初始化/自动boot、HTTP请求准备、SSE/WS创建时在凭据和I/O之前检查所需Web API；缺失时抛ApiConfigError（API_CAPABILITY_MISSING），服务端初始化仍为API_PLATFORM_UNSUPPORTED。错误message列出缺失名称；toJSON仍保留既有脱敏语义。HTTP-only不依赖未使用的TextDecoder/ReadableStream/WebSocket。版本/浏览器/真实宿主验收范围以仓库验证记录为准，不把旧候选证据自动升级。

以下按历史时点保留，alpha.8及更早归档不重打。

2026-11-15同包接续：alpha.8 SHA256为64d10ecb4776d363a10308613d741537810850e276d4b5a92689400e597e1499，独立JS/TS安装及Chrome、templ双UI和迟到响应已本机复验通过，见仓库docs/verification/dev16-alpha8-20261115.md。包内README仍为打包时v1.17，以下待验文字保留冻结时点；不重打归档。完整平台/资源仍待验；alpha.8的JS/TS HMR/manual/真实卸载已在2026-11-16补验，见仓库docs/verification/dev16-alpha8-lifecycle-20261116.md。

3.0.0-alpha.8候选基线：包含响应体读取结束后、进入宿主策略之前的取消/期限/会话复查。源码已通过45项恢复和639项完整回归；本版本的独立宿主安装、Chrome迟到响应及templ同包验收待执行。alpha.7原归档保持冻结，不能用本源码说明声称旧包已修复。

2026-11-15源码接续：alpha.7归档在半响应体读取期间会话失效时，最终调用会拒绝，但宿主响应策略仍可能先收到旧体。当前源码已补解码后校验，45项恢复/639项完整回归通过；新候选安装、Chrome及templ复验仍未做，不重打或宣称旧alpha.7已修复。仓库证据：docs/verification/dev16-late-positive-20261115.md。

此前本地候选alpha.7，已在独立JS/TS宿主完成prepare/invoke、生成/严格类型/构建及Node22 HTTP/SSE/WS/helpers调用。[同包证据](https://github.com/natureworkds/nds-request-api-ae/blob/feat/nds-api-rebuild/docs/verification/rebuild-alpha7-install-20261108.md)记录SHA及未验范围；[Chrome HMR/manual/销毁及卸载、templ双UI](https://github.com/natureworkds/nds-request-api-ae/blob/feat/nds-api-rebuild/docs/verification/rebuild-alpha7-browser-templ-20261109.md)已补；完整协议/平台仍待执行。归档按ed21845冻结，包含README v1.13；本行是后续进度更新，没有覆盖重打alpha.7。以下alpha.6记录用于追溯此前已测安装生命周期。

## 文档修订记录

| 版本 | 日期 | 修订内容 |
| --- | --- | --- |
| v1.30 | 2026-12-04 | alpha.13补公开枚举值空间比较，源码20/667通过；同包验收另记，归档README v1.29与后续文档区分，不重打。 |
| v1.29 | 2026-11-27 | 同包核心/生成消费与Quasar声明检查分列；不把跳过依赖检查当完整验收。 |
| v1.28 | 2026-11-27 | 同包公共入口与配置诊断补证，不重打归档。 |
| v1.27 | 2026-11-27 | 同包新JS/TS安装生命周期复验；卸包构建与完整类型检查分开，不重打归档。 |
| v1.26 | 2026-11-27 | 同包长期与生产入口补证，lazy不降门槛，归档不重打。 |
| v1.25 | 2026-11-27 | alpha.12 RL30本机补证，Windows等平台和长期/性能仍待验，不重打归档。 |
| v1.24 | 2026-11-27 | alpha.12同包资源矩阵43/0/1，分列RL30本机与平台缺口，归档保持冻结。 |
| v1.23 | 2026-11-26 | 补记alpha.12同包SSR与templ验收；归档不重打，完整资源/平台待验。 |
| v1.22 | 2026-11-26 | alpha.12 SSE 同址并发修复与专项验收；归档 README v1.21 冻结，完整新候选矩阵待复验。 |
| v1.21 | 2026-11-18 | alpha.10移除内部票据判定重复许可；保留宿主回调draining与私有边界，候选实际验收单列，不重打alpha.9。 |
| v1.20 | 2026-11-16 | alpha.9收录能力预检修复；按HTTP/SSE/WS分层，在读取凭据/发网前给出明确配置诊断，旧归档冻结。 |
| v1.19 | 2026-11-16 | 同alpha.8补齐JS/TS生命周期复验，卸包构建须显式迁移入口消费者；归档README v1.17不覆盖。 |
| v1.18 | 2026-11-15 | alpha.8同包安装/Chrome/templ复验通过，记录SHA与范围；归档内v1.17不覆盖，完整平台/资源仍待验。 |
| v1.17 | 2026-11-15 | 冻结alpha.8候选基线和解码隔离修复范围；同包安装/浏览器/templ尚未验收，alpha.7不重打。 |
| v1.16 | 2026-11-15 | 记录alpha.7迟到响应策略缺口与解码后校验源码修复；区分45/639源码回归和待验新候选，冻结归档不变。 |
| v1.15 | 2026-11-09 | alpha.7归档补Chrome生命周期/卸载及templ双UI验证；仍按ed21845冻结且包内README为v1.13，本次仅更新后续文档进度。 |
| v1.14 | 2026-11-08 | 记录alpha.7同归档JS/TS安装准备及包内HTTP/SSE/WS/helpers局部验证；归档按ed21845冻结，未重新打包，后续浏览器/templ待验。 |
| v1.13 | 2026-11-08 | alpha.7源码补嵌套map字段关联、严格可选模式与有界展开；协议/自定义输入实际调用留证，新包/平台待验。 |
| v1.12 | 2026-11-08 | alpha.7源码支持可选unwrap生成/准确投影类型、API_RESPONSE_PROJECTION_INVALID及真实HTTP/CLI局部验证；新包和平台仍待验。 |
| v1.11 | 2026-11-08 | alpha.7源码新增根导出helper，批量、显式去重、幂等上下文及生成器注入槽已有本机验证；未打包，alpha.6不可直接使用。 |
| v1.10 | 2026-11-08 | alpha.7源码新增/ws与ticket/消息/恢复，25专项及Chrome验证；未打包，关联服务端协议及浏览器原生日志限制。 |
| v1.9 | 2026-11-08 | 源码CLI补SSE客户端类型差异比较，独立于实际宿主提示；仍未打包，不宣称消息模型推断/WS/平台已验收。 |
| v1.8 | 2026-11-08 | alpha.7源码新增生成.stream三入口与真实宿主验证，消息unknown，未打包/平台待验。 |
| v1.7 | 2026-11-07 | alpha.7源码新增真实/sse入口及有界接收；尚未打包，alpha.6宿主暂不可使用该入口，生成.stream与WS/ticket继续待做。 |
| v1.6 | 2026-11-07 | 面向3.0重构试用包重写安装、双配置/自动boot、manual/实例工厂、响应/错误及卸载说明；旧2.0用法回到历史包，不承诺未实现流/helper。 |
| v1.5 | 2026-11-06 | 标明重构正式 CLI 已替换入口、旧用法须回到历史提交复验；新候选/安装/templ 尚未交付。 |
| v1.1 | 2026-10-21 | 明确运行时与 OpenAPI CLI 的职责、生成审批边界及 Node 22 验收状态。    |
| v1.2 | 2026-10-21 | 增加宿主接入学习路径，指向从入门到配置/调用/认证/错误处理的完整指南。 |
| v1.3 | 2026-10-21 | 澄清单实例多 origin 是常态，并标明独立实例和 adapter 的高级适用条件。 |
| v1.4 | 2026-11-02 | 明确本文面向旧 2.0.0 候选，与重构目标/宿主指南分开；当前 API 示例不作为新架构设计、兼容或回退依据。 |

AE让宿主维护接口来源和运行期地址，业务直接调用生成API，减少手写路径、method和参数搬运。本包处于3.0.0-alpha本地试用阶段，没有npm正式发布；以下用法面向新包。历史2.0.0的new NdsAPI/useApi/createGeneratedClient等用法须回到对应历史提交和旧包复验。

当前具备：七命令、Swagger2/OAS3.0/3.1及已定自定义输入子集、类型化HTTP生成、单实例多origin/独立实例工厂、认证注入与默认关闭的受控恢复、自动客户端boot/manual及文件保护。alpha.7已包含`/sse`与`/ws`、生成SSE`.stream`、WS/ticket、根导出helper的批量/去重/幂等上下文和可选投影；同归档JS/TS准备及新增Node协议调用已有局部证据。alpha.6不包含新增入口。完整组合、浏览器协议矩阵和平台仍待验；未实现入口不放空壳函数。具体能力/限制与候选SHA以仓库[验收记录](https://github.com/natureworkds/nds-request-api-ae/tree/feat/nds-api-rebuild/docs/verification)为准。

SSE源码的使用前提、参数及已验证边界见[本轮说明](https://github.com/natureworkds/nds-request-api-ae/blob/feat/nds-api-rebuild/docs/verification/rebuild-sse-20261107.md)。普通宿主已可在本轮源码调用生成`.stream`，无需手写路径。示例及受控范围见[生成流说明](https://github.com/natureworkds/nds-request-api-ae/blob/feat/nds-api-rebuild/docs/verification/rebuild-stream-generated-20261108.md)；当前alpha.6不能直接使用，源码链接测试不等于候选安装验收。

生成SSE的`.stream`已可参与客户端参数、签名及协议变化比较；unknown消息保持unknown，未识别结构仍明确partial。alpha.7归档已包含该实现；本轮同包流调用不替代完整变化比较/平台验收。[验证范围](https://github.com/natureworkds/nds-request-api-ae/blob/feat/nds-api-rebuild/docs/verification/rebuild-stream-types-20261108.md)区分真实生成与仅声明泛型探针。

## 1. 安装和填写运行期配置

前提：宿主使用Node22.22.2/pnpm10.29.2、Quasar2.35.0/Vue3.5.34/@quasar/app-vite3.10.2。Windows的已知资源路径补丁由宿主显式配置，包不自动修改宿主补丁策略，见仓库[补丁说明](https://github.com/natureworkds/nds-request-api-ae/blob/feat/nds-api-rebuild/patches/README.md)。

在宿主根目录执行，vendor中的文件是维护者交付且核验SHA256的新tarball：

```sh
pnpm add -D ./vendor/nds-request-api.tgz
pnpm exec quasar ext invoke nds-request-api
```

首次prepare允许尚未invoke；安装/invoke只创建缺失的src/nds-request.config.ts或.js，保留已有内容，同时存在两个后缀时要求明确选择一个。它不下载规范或生成业务API。模板中的空origins有意不能启动，请先填写真实地址。

```ts
// src/nds-request.config.ts（JS宿主同名.js文件，写法相同）
import { defineNdsRequestConfig } from 'quasar-app-extension-nds-request-api/quasar';
export default defineNdsRequestConfig({
  configure() {
    return { origins: [{ tag: 'backend', baseURL: '/api' }] };
  }
});
```

/api是宿主实际提供的代理/网关入口；须由宿主代理到目标后端并正确处理前缀。规范的下载位置和运行期baseURL独立，OpenAPI servers不自动改变运行路由。上例不提供认证材料：受保护接口须按实际scheme配置provider，未声明认证要求时须显式fallback或修正规范，不能猜登录路径。

AE自动登记仅客户端boot并await初始化，普通宿主不再写createNdsAPI/initNdsRequest。需要认证store时在configure中读取/恢复，不要在配置模块顶层读取登录态。若某业务boot需要先调用API，请按Quasar标准boot数组把AE入口放在该业务boot之前：

```js
boot: [{ path: '~quasar-app-extension-nds-request-api/quasar/boot', server: false }, 'business']
```

重复条目按同一路径去重且保留首次位置；server:true/client:false冲突会诊断。默认追加不会猜某个业务boot的启动依赖。

## 2. 配置来源并生成API

在宿主根目录先运行pnpm exec nds-api init，再按实际来源填写nds-api.config.json。例如下例把一份本地规范生成到src/api/backend，所有接口放到default分组：

```json
{
  "version": 1,
  "sources": [{
    "id": "backend", "origin": "backend", "output": "src/api/backend",
    "spec": { "type": "file", "path": "openapi.json" },
    "grouping": { "by": "single" }
  }]
}
```

请把后端实际规范保存为openapi.json，或按[配置参考](https://github.com/natureworkds/nds-request-api-ae/blob/feat/nds-api-rebuild/docs/development/request-api-ae-config-schema-v1.md)改为url源；开发期凭据使用环境变量，不写入JSON/生成代码。在宿主.gitattributes显式保存LF规则（不要只依赖本机设置），再执行下方命令：

```gitattributes
src/api/** text eol=lf
.nds-api/baseline/** text eol=lf
.nds-api/reports/** text eol=lf
```

命令：

```sh
pnpm exec nds-api pull
pnpm exec nds-api diff
pnpm exec nds-api apply
```

pull只拉取候选并给变化提示；diff供审阅；apply由使用者明确采用并更新受管生成物和基线。以后只按已有基线重生成可用generate，它不修改基线；check检测当前源，discard丢弃候选。没有watch/自动采用或CI要求。

src/api生成物与.nds-api/baseline、reports按既定Git规则管理，生成文件不手改；不知道是否支持的规范结构会给明确诊断，不靠any掩盖。来源id与运行期origin绑定，多个source可以共用同一origin。

## 3. 业务只传参数，获取数据或错误

假设规范中operationId为read且无必填参数：

```ts
import { api } from '@/api';
import { ApiError } from 'quasar-app-extension-nds-request-api';
const body = await api.backend.default.read(); // 完整原始业务响应体，类型来自规范。
const full = await api.backend.default.read({ withResponse: true });
console.log(full.data, full.body, full.status, full.headers);
try { await api.backend.default.read(); }
catch (error) {
  if (ApiError.is(error, 'auth')) console.log(error.errorCode, error.recovery);
  else if (ApiError.is(error)) console.log(error.kind, error.errorCode);
}
```

若规范声明401错误体，可用api.backend.default.read.isError(error,401)收窄到该规范模型。默认不判业务code或自动解包；宿主可统一/局部注入responsePolicy。错误的response保留原始失败体及HTTP状态，toJSON不输出凭据/body/cause；UI提示和跳登录页由宿主处理。

没有接口文档时可直接用http.get('/path',{origin:'backend'})；响应默认unknown，指定泛型只是宿主声明，不等于运行时验证。原生Ky在AE内部提供HTTP传输，不向业务泄漏Ky实例。

## 4. 多origin、认证和manual

一个默认实例可配置多个origin，auth.provider和inheritOrigins明确共享材料；origin与单次请求可覆盖或关闭，认证要求与材料来源分别解析。受控刷新默认关闭，启用时须提供可订阅context和有限timeout、独立非递归refresh路径；宿主在发布前同步核对signal/isCurrent及epoch/version，并原子发布新凭据与递增版本。GET/HEAD才默认允许认证重放，写请求需要明确安全依据且body可重建，每调用至多一次。详见[宿主认证示例](https://github.com/natureworkds/nds-request-api-ae/blob/feat/nds-api-rebuild/docs/development/host-usage-guide.md)。

SSR宿主仅客户端接入。高级宿主自行控制实例时，配置模块导出defineNdsRequestConfig({mode:'manual'})；AE不执行configure、不创建或销毁借用实例。宿主在自己的客户端boot/应用生命周期中执行：

```ts
import { createNdsAPI } from 'quasar-app-extension-nds-request-api';
import { createGeneratedApi } from '@/api/factory';
const instance = await createNdsAPI({ origins: [{ tag: 'backend', baseURL: '/api' }] });
const api = createGeneratedApi(instance);
await api.backend.default.read();
// 拥有此实例的应用退出时：instance.destroy()。
```

这是完整复用生成API的工厂；不回退默认实例。多应用使用独立实例或明确借用父实例，借用者只清自己的请求/订阅。自动boot的HMR取消自己的准备、销毁自己创建的实例，旧dispose不清理新实例；服务端SSR请求不在支持范围。

## 5. 卸载和边界

quasar ext uninvoke nds-request-api停止自动装配但保留包；quasar ext remove nds-request-api移除扩展/依赖。两者均保留运行期配置、src/api、基线/报告及宿主文件。宿主须自行处理仍import本包的代码；不承诺卸包后原代码零改动继续构建，也不为卸载删除业务文件。

本地源码测试、Node协议夹具、真实tarball、浏览器和跨平台是不同证据。Windows、既定最低浏览器、实际后端认证以及templ未验证时保持未验证；当前候选不宣称整个架构和E/AC全部交付。

WS源码用法、实际验证和未验范围见仓库[本轮说明](https://github.com/natureworkds/nds-request-api-ae/blob/feat/nds-api-rebuild/docs/verification/rebuild-ws-20261108.md)，后端按[服务端契约](https://github.com/natureworkds/nds-request-api-ae/blob/feat/nds-api-rebuild/docs/development/request-api-ae-websocket-server-contract.md)接入。现有alpha.6不可使用新流入口；SDK错误脱敏不代表可改写浏览器原生DevTools日志。

批量和防重复提交直接从包根`quasar-app-extension-nds-request-api`导入，导出`allSettledLimited`与`createOperationContext`，`dedupe`通过请求选项显式开启。示例、限制及服务端责任见[源码接入与验证](https://github.com/natureworkds/nds-request-api-ae/blob/feat/nds-api-rebuild/docs/verification/rebuild-helpers-20261108.md)。alpha.7同包JS/TS已补batch与幂等header接入；完整去重/幂等矩阵和后端持久化仍待验；alpha.6未包含该入口。

可选投影仍放在宿主开发期JSON的`source.response.unwrap`中；不配置即返回完整业务响应且有类型提示。显式投影后，默认结果为TData，`withResponse:true`同时提供准确TBody和TData；原始body不删改。当前源码支持路径、分页map和可证明组合；map共享嵌套联合/可选/null中间节点时，输出字段保持同一分支关联，optional和null沿路径传播；候选相关分支超过128时生成前拒绝。[范围和验证](https://github.com/natureworkds/nds-request-api-ae/blob/feat/nds-api-rebuild/docs/verification/rebuild-nested-projection-20261108.md)。alpha.6不含此新增生成能力。
