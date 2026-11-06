# 方向性变化规则与报告：本机新实现验证

## 修订记录

| 版本 | 日期       | 内容                                                                                                  |
| ---- | ---------- | ----------------------------------------------------------------------------------------------------- |
| v1.0 | 2026-11-06 | DEV-07方向规则、定位、报告语义及真实规范变更/生成调用验证；完整客户端比较、E17平台/安装/templ未验收。 |

本记录用于复验重构分支的实际源码。它不证明已经能安装新的AE，也不替代完整E17或AC-53–AC-60。普通宿主最终仍只维护根JSON和运行期配置，业务调用生成API；本轮没有要求宿主增加Orval配置、DTO或泛型。

## 本轮完成什么

以前报告主要将少量原生check ID映射成AE等级，并给所有规范变化附加一条根级partial。现在实际运行固定的本地oasdiff后，由AE按有效请求/响应上下文分析，并把原生ID作为附加证据：

| 判断     | 本机实现依据                           | 对使用者的含义                             |
| -------- | -------------------------------------- | ------------------------------------------ |
| 请求收窄 | 找到满足旧schema而不满足新schema的消息 | 旧请求有失效风险                           |
| 响应扩大 | 找到满足新schema而不满足旧schema的消息 | 旧消费假设有失效风险                       |
| 兼容方向 | 在明确子集中证明请求旧⊆新、响应新⊆旧   | 仅在此范围内INFO，不证明后端行为           |
| 未证明   | 组合/未知关键字/递归或预算不足         | 具体位置REVIEW/partial，不输出空的兼容结论 |

证明子集覆盖类型、enum/const、OAS3.0 nullable和OAS3.1类型联合、数值/长度/数量约束、对象required/属性/additionalProperties、数组items。allOf为合取验证反例，不覆盖合并schema；未证明的组合仍REVIEW。反例消息只在内存中验证，报告不保存枚举样本、token或业务数据；default不充当实际请求值。单个私有证明消息按保守估算限64KiB/512节点、每轮保留样本字节限2MiB；大枚举不反复复制，超限为未证明。这不是SDK运行期业务数据的大小限制。

共享schema分别沿请求/响应使用位置分析，同一物理事实按方向聚合全部operationKeys。递归有界。状态先按exact→range→default匹配，媒体再按具体类型/通配覆盖分析；HEAD/204/205/304不凭body声明制造破坏。认证比较完整OR/AND/scope表达式和scheme wire协议；纯标识重命名复核resolver，放宽仍REVIEW，缺声明不猜匿名。

未知扩展不再整树删去。未使用组件只作metadata，不制造接口破坏；组件集合不能误当一个未使用成员。已知enum/required/type集合重排有明确覆盖排除，剩余变化保留可定位REVIEW。

## 报告与位置

reportVersion保持1；规则身份升级为`ae-compat/1.1.0+<真实源码摘要>`。实际引擎版本为oasdiff1.15.0，由锁定的`@oasdiff-js/oasdiff-js@1.0.0`提供；实际版本/二进制SHA和规则、normalizer、模板摘要见[JSON证据](./rebuild-direction-report-20261106.json)。普通宿主不需安装Go/Docker；本轮只验证macOS arm64/Node22，不能据此宣布Windows/离线分发通过。

可选字段`engineEvidence`保存原生check ID/数量，finding的`evidence`保存证明类别和canonical字段位置，不改变既有必填字段。`locations`只用原始来源映射，可能为最近对象；不能假装所有标量都有原文坐标。Swagger2已知definitions/components、body和response转换补已有原始对象映射，外部引用仍指原文档；未知转换不伪造精确位置。

终端/Markdown展示等级、接口、影响、建议、前后原文位置；代码预演还会关联实际生成API符号，终端附canonical字段变化清单（最多12处，完整JSON不截断）。JSON保存全部发现和canonical字段证据。语义校验另行核对计数、去重、严重度/compatibility、总状态/结论、稳定ID/排序、profile摘要、codePreview与文件增删hash。partial或failed即使无finding也只能给review；初始化仍为not-compared。

## 真实更新与调用闭环

```mermaid
flowchart TD
  A[旧规范 pull/apply] --> B[正式API生成与严格类型正反例]
  B --> C[旧API发出4次真实请求]
  C --> D[修改请求与响应schema]
  D --> E[pull/diff --code]
  E --> F[方向报告与宿主类型错误]
  F --> G[检查正式G和baseline未变]
  G --> H[使用者apply采用]
  H --> I[宿主主动修正调用]
  I --> J[新类型正反例与4次实际请求]
  J --> K[generate --preview仍只读基线]
```

`tests/fixtures/direction-cli-v3.mjs`在含空格的临时宿主运行真实七命令链、Orval和TypeScript6.0.3。它采用旧规范，再添加请求必填tenant、收窄请求enum、扩大响应enum，并加强400错误模型：

- 旧API实际发送`{value:'B'}`；新API实际发送`{value:'A',tenant:'fixture'}`，204返回undefined。
- 新响应允许A/B，旧宿主只接受A的赋值产生真实TypeScript错误；旧输入也产生真实类型错误。报告保留项目级hostImpact，不能把它归因给所有接口。
- pull和diff预演逐文件核对正式G/baseline不变；存在BREAKING和宿主类型错误仍可apply。采用不修改业务文件，测试随后主动修正宿主调用。
- 前后严格编译均使用生成模型及`@ts-expect-error`反例；新版默认数据、完整响应body/data/status和400错误message/traceId有准确提示。
- 前后各发出POST一次、普通GET一次、完整响应GET一次、400错误GET一次，共8次真实Node Fetch请求。规范servers为不可访问的generation-only地址，实际全部发往宿主配置的本机`/runtime`地址。

这里通过源码依赖链接构造B/C阶段测试宿主；它明确不是同一tarball的安装、自动boot、templ或浏览器验证。证据采集器复跑这一闭环，不手工构造报告或DTO。

## 样本与复验

| 覆盖位置                       | 本轮实际样本                                                                                                                                                            |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| direction-rules-v3.test.mjs    | F01/F02、新旧必填、F03–F16双向required/nullable/enum/minimum、F17/F18共享方向与未使用组件、F19/F20对象边界、F21/F22组合/递归、约束抵消、F27/F28状态、报告损坏/确定性/L2 |
| direction-protocol-v3.test.mjs | F23–F26认证分支/scope/位置/重命名、Swagger2原文、外部引用原文、F35引擎真实失败、F36重排/大型证明样本预算、F37读写上下文的readOnly样本、HEAD、未使用scheme和闭合响应对象 |
| direction-cli-v3.test.mjs      | 真实规范变化、前后生成调用/类型、宿主影响不阻断采用、默认/完整响应/错误及只读生成                                                                                       |
| 既有回归                       | 命名锁/alias/include、servers隔离、首次初始化、历史模板未知、事务与生成物硬检查继续运行，不据旧证据自动验收完整F集                                                      |

在本仓根目录，使用Node22.22.2/pnpm10.29.2：

```sh
pnpm test:rebuild > docs/verification/rebuild-direction-report-20261106.txt 2>&1
node --import ./node_modules/tsx/dist/loader.mjs scripts/verify-direction-report-v3.mjs
pnpm check:governance
```

[最终回归日志](./rebuild-direction-report-20261106.txt)：205/205通过，新增43项（包含子测试）。[机器证据](./rebuild-direction-report-20261106.json)保存日志SHA、实际版本、真实报告、前后类型推导、8次请求及源码摘要；源码或测试改变后必须重新验证，不能重用旧日志冒充新实现。

附加检查：Oxfmt对31个变更源码/配置/新记录文件检查通过；治理硬门禁通过，仅保留既有tests/http.test.ts的361行拆分提示。12份变更Markdown的420个本地链接、围栏、LF、历史修订、领域版本图和E26/AC154数量/开发中状态核对通过。

AR-03职责评估：Schema Frame/方言、值验证/样本、包含证明、差异图、协议上下文/覆盖、认证和报告校验分别集中在CLI内部模块，复用现有原文定位与真实生成类型测试宿主。它们不共用会合并ref相邻字段的生成适配来证明兼容，也不把分析器带入浏览器；各手写源码保持治理行数边界。

本轮发现并修复两项实际问题：Swagger转换后仍沿用旧位置键、覆盖遍历误把组件集合当成员/遗漏已知集合去噪。见MEM-0034/MEM-0035；同轮多条失败断言只计一次。测试夹具必须await实例并在验证宿主影响后主动修正故意失效的调用，不能降低类型检查；共享夹具现显式转发证据返回值，采集器必须断言报告存在。

## 仍待完成

DEV-07/E17/AC-53–AC-60保持开发中：完整生成客户端签名/公开模型差异比较仍partial；不能用当前配置重生成旧版本来假装还原旧客户端。完整F38与策略/投影/工具和历史组合、全部F01–F38边界、Windows/离线分发和引擎安装损坏矩阵仍需验收。复杂结构、未知关键字、序列化或预算不能证明的具体变化继续REVIEW。

首个3.0.0-alpha.1、安装/invoke/自动boot、完整认证恢复、SSE/WS、批量/幂等/投影、templ及平台矩阵尚未完成。本轮不新增CI、watch、自动采用、发布或推送。

方向/方言依据：[oasdiff规则](https://www.oasdiff.com/docs/breaking-changes)、[OpenAPI3.0 Schema](https://spec.openapis.org/oas/v3.0.4.html#schema-object)、[OpenAPI3.1 Schema](https://spec.openapis.org/oas/v3.1.1.html#schema-object)、[JSON Schema对象约束](https://json-schema.org/understanding-json-schema/reference/object)。实现结论以前述源码、实际生成/类型与协议日志为依据。
