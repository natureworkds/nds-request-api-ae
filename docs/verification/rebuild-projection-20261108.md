# DEV-14：可选投影的源码、真实生成与宿主验证

## 修订记录

| 版本 | 日期 | 内容 |
| --- | --- | --- |
| v1.0 | 2026-11-08 | 记录规则编译、同源类型/执行计划、实际Orval/CLI/HTTP与宿主证据，保留预算反例、技术限制和未验范围。 |

本轮从AE `feat/nds-api-rebuild@dcb01aa`接续，源码仍为`3.0.0-alpha.7`，没有重打tarball、发布或推送。templ未改动，仍使用alpha.6。本记录只覆盖源码阶段，本轮不把DEV-14、E21或相关AC标为整项验收。唯一语义来源是[配置§3.9](../development/request-api-ae-config-schema-v1.md)、[管线§1.3.1](../development/request-api-ae-spec-pipeline.md)和[公共契约§0.10.7](../development/request-api-ae-api-surface-contract.md)。

## 使用者得到什么

不配置unwrap时，生成函数仍返回规范声明的完整业务响应体，准确提示不依赖解包配置。仅当宿主希望默认得到某个子值或分页映射对象时，才配置`source.response.unwrap`。宿主不再手写DTO、返回泛型、URL或method。

例如规范声明`{code:number,data:User}`，默认调用得到完整对象；显式选择`/data`后，同一函数默认得到User，完整HTTP模式同时保留原始body和投影data：

```ts
// 仅在已采用该投影配置并重新生成后使用；函数名来自宿主真实规范。
const user = await api.orders.users.getUser(1);
user.name;
const full = await api.orders.users.getUser(1, { withResponse: true });
full.body.code;       // 原始业务字段
full.body.data.name;  // 原始模型
full.data.name;       // 显式投影后的模型
full.status;         // HTTP状态
```

在宿主根目录修改既有`nds-api.config.json`中的对应source，先执行`nds-api generate --source orders --preview`查看变化，再去掉`--preview`正式生成。generate只读已采用基线；有待处理规范候选时，遵循原有状态流程，不自动拉取或采用。修改默认返回形状可能使旧调用失效，报告提供宿主调用影响，由使用者决定调整和采用。

## 实现与协作边界

```mermaid
flowchart TD
  A[宿主可选unwrap配置] --> C[语法与逐响应视图匹配]
  B[已采用的完整规范与原名来源] --> C
  B --> D[Orval生成原始TBody]
  C -->|未配置/未匹配/不适用| E[identity保留完整体]
  C -->|可证明| F[同一selector与guard中间表示]
  C -->|不能证明| X[定位错误并保护正式产物]
  D --> G[生成类型关联TData]
  F --> G
  F --> H[运行期常量计划]
  E --> I[静态/source/实例工厂调用]
  G --> I
  I --> J[同一HTTP执行链与一次解码]
  J --> K[核心状态与宿主可选业务策略]
  K -->|成功| H
  H --> L[TData或完整body/data/status结果]
  K -->|失败| M[原始响应与结构化错误]
```

- **生成期**：语法、有限glob、直接ref原名、JSON Pointer、顺序匹配均在Node侧完成。Swagger2转换与外部命名项保留原名；外部文件根不借文件名猜类型名。每个成功status/media单独编译，原始模型留给Orval，AE不文本修补DTO。
- **类型与计划**：同一selector驱动生成的`ProjectionData<TBody, Selector>`关联及运行计划。optional/nullable沿路径传播，分页map的键必有、值可undefined；根oneOf/anyOf的map分支保持整体联合，不独立打散各字段。生成API默认/full、静态/source/工厂复用同一关联。
- **运行期**：只读取自身数据属性，map使用安全属性写入，避免`__proto__`或constructor触发原型行为；不改变原始body，不默认深复制整个响应。guard只检查所选路径的必填、容器与null，不宣称完整DTO/oneOf排他验证。
- **策略与错误**：HTTP错误、认证和宿主业务策略先于投影。策略只分类，不改变TBody/TData。投影违约为`ApiParseError`、`API_RESPONSE_PROJECTION_INVALID`、phase=parse，默认/full均reject，保留原始body/status/headers。错误模型、Blob/text、204/HEAD及流不误套JSON投影。
- **报告与保护**：报告按response-views说明选中、未匹配、不适用、遮蔽和未使用；配置规则位置和原规范位置分开记录。现有客户端比较器比较实际TData变化，TBody分面不被遮盖；宿主影响仅报告，生成失败不写正式目录/基线，不新增采用门禁或CI。

职责评估：本轮继续扩展生成器、响应执行和报告这三处既有节点，未在其中复制完整schema解释器。`unwrap-rules/schema/plan`分别负责语法、结构证明、IR；`generator-projection`适配来源/媒体，`projection-report`说明事实，`core/projection`执行路径。旧内部投影执行器已移除，保留同一传输/错误/生命周期链；没有增加公开请求参数或宿主初始化工作。

## 已验证

Node22.22.2、pnpm10.29.2、TypeScript6.0.3、Orval8.46.0、Ky2.0.0，本机macOS/arm64。协议测试用Node Fetch和明确的location shim，临时宿主以本地包symlink访问当前源码；不算新tarball或浏览器验收。

- **82项专项、629项完整回归通过**。专项先构建并执行严格source/CLI检查，再跑UP01–UP12、UN01–UN18、US01–US27、UR01–UR08及扩展边界；固定样例的结构/语义验证与真实生成测试分开计证。
- 实际Orval和严格TS宿主验证：完整原始体、投影、optional/nullable、分页必有键、根联合相关性、多成功状态/JSON媒体、204/文件/文本及错误模型；正例与`@ts-expect-error`反例均真实编译。OAS3.0/3.1均通过；Swagger2和外部命名/匿名根也实际生成并调用HTTP。
- 实际HTTP验证：SDK默认不拒绝HTTP200/code500；显式业务策略可拒绝或单次关闭；默认/full投影违约均保留原始体并抛parse；422仍是HTTP错误，错误模型不解包。静态、source独立入口、显式工厂均调用同一生成API。
- 正式CLI验证：只改unwrap配置，实际TData差异和旧宿主调用不兼容被报告，原始TBody分面不误报；preview不改正式文件，generate不改基线，失效路径不部分写入。重复JSON键与非法Pointer在生成前拒绝。原混合SSE阻断用例保留，identity投影现已可用。
- 预算复盘先用8300条规则复现：后续遮蔽分析耗尽共享预算，使已经选定的简单计划失败。改为独立的匹配/遮蔽与执行计划预算，反例和最终专项通过。这个有意的修复前失败与最终通过日志分开记录。

详细命令、摘要和源码hash见[机器证据](./rebuild-projection-20261108.json)，命令输出见[验证日志](./rebuild-projection-20261108.txt)。生产构建、整项目类型、治理和格式检查结果以同名证据为准。

补充检查已通过：SDK/playground生产构建、整项目严格类型、10项治理用例、文档链接/目录/规模硬检查及修改源码/JSON格式检查。自动生成路由的无关格式变化已还原，固定验收样本输入与基线逐项对照未变。

## 当前限制与未验收范围

- 多字段map共用同一嵌套联合、optional或nullable中间值时，当前类型关联不能可靠保持字段相关性，明确`UNWRAP_UNSUPPORTED`。不把变宽的字段联合伪装成准确类型。根联合map已实测；嵌套情形需后续能力补齐或保留原始响应供宿主有类型封装。
- 封闭allOf对所选属性存在跨分支冲突、条件/动态对象约束、数组内部遍历、unknown中继续访问、引用循环或分析预算不足，按相应诊断失败。默认完整返回不会因为未启用投影而新增完整响应schema校验。
- 数值是源码候选预算：8192扩展节点、48层展开、128组合分支、所选64层/256字段，glob最多100万DP状态转移。它们不是生产压测结果。运行期不携带完整规范、glob或真实凭据。
- 自定义输入全组合、range/default/HEAD/SSE等完整E21交叉矩阵，以及复杂嵌套map仍待补验；不能用本轮普通状态/媒体或语义样例替代这些完整验收。
- 同一alpha.7新tarball的安装/templ双UI、Windows、既定最低与稳定浏览器、SSR客户端/多应用及生产资源校准均未在本轮完成。E21、AC-91–AC-100及DEV-14保持开发中；本轮没有发布、自动推送、CI或自动采用。
