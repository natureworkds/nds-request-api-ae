# DEV-14：嵌套投影相关性与协议交叉补验

## 修订记录

| 版本 | 日期 | 内容 |
| --- | --- | --- |
| v1.0 | 2026-11-08 | 记录嵌套map的真实生成/严格类型/HTTP证据、有限组合预算和协议交叉样例，区分源码、安装候选与完整验收。 |

本轮从 `feat/nds-api-rebuild@1fddaff` 接续，源码为 `3.0.0-alpha.7`。上一份[投影验证](./rebuild-projection-20261108.md)按当时状态保留；其“共享嵌套节点全部拒绝”限制由本轮实现补齐。尚未打包新候选，templ仍使用alpha.6；本记录不宣称DEV-14、E21或相关AC整项验收。

唯一规则来源仍是[配置§3.9](../development/request-api-ae-config-schema-v1.md)、[管线§1.3.1](../development/request-api-ae-spec-pipeline.md)和[公共契约§0.10.7](../development/request-api-ae-api-surface-contract.md)。不新增宿主配置或SDK公共入口。

## 此次解决的问题

当响应的data可能是两种相关结构之一，例如字符串value配kind=s、数字value配kind=n，宿主显式map同时选择 `/data/value` 与 `/data/kind` 后，生成类型必须保留这种配对。若把两个字段分别计算为联合，便可能错误接受“kind=s、value是数字”的组合。

现在先把共享中间节点选定为完整分支，再从该分支读取所有map字段；只展开中间节点，不展开最终叶子的任意值。可选中间节点缺失时，所有受影响输出同时为undefined；合法null也同时传播。map的输出键始终存在，原始body保留。真实宿主在判断kind后，可以获得对应item的准确提示，无需手写DTO、泛型或类型断言。

```mermaid
flowchart LR
  A[Orval原始响应模型] --> B[按已选路径展开共享中间节点]
  C[同一selector和规范证明] --> B
  C --> D[保守相关组合计数]
  D -->|超过128| E[生成前定位失败]
  B --> F[在每个完整分支内生成全部map字段]
  F --> G[准确投影联合与原始body]
  C --> H[既有运行期路径树]
  H --> G
```

七个独立二分中间节点形成128候选组合，实际生成并通过严格TS宿主编译；八个形成256，编译计划时即报 `UNWRAP_UNSUPPORTED`。计数保守包含optional/null分支，不是生产性能预算，不保证所有任意组合schema均可处理。条件/动态对象约束、冲突的封闭allOf、数组内部遍历和其他不可证明/超预算结构仍明确失败。

职责评估（AR-03）：本轮联动 `unwrap-plan.js` 的证明预算、`projection.template.ts.txt` 的类型关联和 `generator-integrity-v3.mjs` 的真实宿主检查。共同不变量是“同一selector、准确原始模型、无any兜底”；预算归计划编译器，TS关联归既有模板，运行期沿用已有路径树。测试只为已有真实宿主工具增加编译选项，不再复制TS启动器。未增加第二套schema执行器或请求链；再次增加非路径语义时需重新评估边界。

## 已验证及复现方法

环境：macOS/arm64、Node22.22.2、pnpm10.29.2、TypeScript6.0.3、Orval8.46.0、Ky2.0.0。临时宿主以本地包symlink访问当前源码，协议使用真实Node Fetch和显式window.location shim；均不算tarball、浏览器或SSR验收。

在仓库根目录，先切换到上述Node22，再执行：

```sh
pnpm test:projection
pnpm test:rebuild
pnpm build
pnpm typecheck
pnpm test:governance
pnpm check:governance
```

专项结果为89项通过，完整重构回归636项通过。其余检查的实际退出码、命令和源文件摘要见[机器记录](./rebuild-nested-projection-20261108.json)，完整日志及预期失败分开保存于[日志归档](./rebuild-nested-projection-20261108.txt)。不能把独立执行的7项新增样例与89专项/636回归相加成不同用例数量。

| 样例 | 实际执行及结果 |
| --- | --- |
| OAS3.0/3.1嵌套map | 各运行真实Orval、生成物硬检查、strict宿主正反类型及HTTP；`exactOptionalPropertyTypes` 开/关均通过 |
| 节点关联 | 共享联合/可选/null、深层可选节点、原始整根映射、数字对象键、两个独立联合节点；非法字段配对由真实 `@ts-expect-error` 验证 |
| 有界展开 | 128分支实际Orval/严格宿主通过；256分支计划编译前置拒绝；不以仅静态计数冒充实际TS可用 |
| 空值路径 | 同一可空中间节点使多个输出同时为null；缺必填字段拒绝，原始对象不被改写 |
| range/default | 实际202成功默认返回投影，完整模式同时保留body/data/status；default实际400错误保留原始envelope，经过生成错误守卫读取 |
| HEAD/空响应 | HEAD200即使声明JSON也返回void；205无体，不尝试JSON投影；原有204样例在专项中继续执行 |
| SSE/free http | 实际SSE消息保留原始JSON文本，消息类型仍unknown，不从HTTP schema猜事件DTO；同一HTTP路径手写请求保留完整体，类型从unknown开始 |
| 自定义JSON | `ndsApi:1` 经实际转换器、Orval、strict宿主和HTTP成功/full/422调用；不靠手写模型替代生成 |

新增协议测试断言10次OpenAPI场景请求及3次自定义输入请求。嵌套场景另行调用HTTP；完整回归重复运行上述样例，不另算独立验收。

## 失败记录与修复边界

- 首轮3.0夹具含空required数组，被源校验拒绝；3.1同轮通过。对象构造器现省略空required，不放宽产品验证。MEM-0040第二次独立事件留证。
- 协议夹具误用不存在的 `instance.http`，现按公开 `createHttp(instance)`；另一个断言假定排除204/205后的else一定被TS6收窄为有体结果，实际TS2339不支持该写法。现在分别实编译204/205无体及确切202状态的关联正例，不声称所有多值否定收窄均可用。此为MEM-0095，不改SDK来迁就夹具。
- 含中文Python stdin批量文档脚本在解析前发生第三次独立编码症状，未写文档；立即建立[MEM-0067详细记录](../memory/errors/MEM-0067.md)，改用apply_patch落盘UTF-8 Node脚本，语法检查后完成全部精确替换。根因仍unknown，不修改个人全局设置。
- 首次治理检查指出第三次记忆不能沿用open状态；改为investigating，保留未知根因与待调查状态，规则不放宽。MEM-0096记录该元信息错误；原始失败单独归档。

## 尚未验证

- alpha.7同一新tarball的独立JS/TS首次安装与templ双UI、生产浏览器调用；templ和旧alpha.6归档本轮未改动。
- 完整E21的UI01–UI08及与所有媒体、方言、入口、协议的完整交叉矩阵；本轮只有表中声明的新增实测，不把有限样例外推全部组合。
- Windows、最低/稳定浏览器矩阵、SSR客户端/多应用生产宿主、资源压力校准，以及原先未完成的真实后端认证/持久化幂等事项。
- 运行期guard仍只验证所选自身属性路径、容器/必填/null，不做完整DTO或oneOf排他校验。原始响应与投影的准确静态类型来自规范，不能证明真实服务每次响应符合全部schema。

任务台账保持DEV-14/E21和相关AC为开发中；E/AC均未整项完成。下一步优先统一候选、安装和templ联调；没有CI、发布、推送或自动采用。
