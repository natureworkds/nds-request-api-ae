# 缺省 operationId 与分组调用验证

用途：记录本轮 DEV-04/05/07 对缺省接口 ID 的实现、真实生成结果及未完成边界。operationId 是规范中的接口标识，不等于宿主最终调用的方法名。

## 修订记录

| 版本 | 日期       | 修订内容                                                                                                                  |
| ---- | ---------- | ------------------------------------------------------------------------------------------------------------------------- |
| v1.0 | 2026-11-06 | 按用户确认区分全路径内部 ID 与分组短名；实现来源记录、共享 Path Item 上下文、生成视图适配及命名锁回归，不计整轮交付完成。 |

## 1. 本轮确认与实际行为

用户确认：内部 ID 按完整路径派生，公开 API 继续采用分组短名及既有 alias/命名锁，真正冲突失败，不自动追加编号。依据和精确规则见[公共契约 §3.3](../development/request-api-ae-api-surface-contract.md)及[管线 R3](../development/request-api-ae-spec-pipeline.md)。

| 上游定义                            | canonical 内部 ID | 初次公开调用示例                  |
| ----------------------------------- | ----------------- | --------------------------------- |
| orders 组 GET /orders/page，无 ID   | getOrdersPage     | api.orders.orders.getPage()       |
| reports 组 GET /reports/page，无 ID | getReportsPage    | api.orders.reports.getPage()      |
| 已声明 existingUsingPOST            | 原样保留          | 仍按既有规范化/alias/N 决定公开名 |

示例的 sourceId 为 orders，分组按 path；每组还有一个明细接口，因此公共前缀可被剥去。方法名以真实完整分组为准，不承诺单个接口或任意路径都变成 getPage。

完整路径派生复用既有大小写、连字符和 By 参数段算法，但不剥公共前缀。先保留所有声明 ID，再检查新 ID 是否冲突；回调、webhook 和可复用 Path Item 中已有的 ID 也占用规范命名空间。缺省的入站回调 ID 不变成宿主可调用函数。GET /items 与 GET /Items 等真实派生冲突，或与既有 ID 相撞，都以 SOURCE_OPERATION_ID_CONFLICT 定位失败；须在上游给出不同 ID，宿主 alias 不能修复规范内部重复。

只有缺失字段时补写；已有 ID 原样保留。x-nds-api-derived-operation-id 是 AE 的来源标记，上游不能在被生成的 operation 中伪造。例子、默认值和 DTO 中同名数据不改。后台以后提供 ID，默认沿用已采用公开名；即便 ID 文本刚好相同，也报告来源由 AE 派生变为上游声明，不抹平来源变化。

## 2. 宿主怎么操作

仍在宿主根目录使用原流程，不加配置或初始化步骤：

```sh
nds-api pull --source orders
nds-api diff --source orders --code
nds-api apply --source orders
```

pull 的报告与 suggested 文件列出 OPERATION_ID_DERIVED。报告可选字段 operationIdDerivations 包含稳定 METHOD/path、内部 ID 和原文来源；meta.json.operationIds 保存派生 profile 与记录。自动添加的字段定位到原 operation 对象，不伪造一个上游原本不存在的 operationId 字段。

apply 沿用原采用事务；默认短名写入命名锁。后端补 ID 后再次 pull/apply，宿主原 getPage 调用继续可用，新的内部 ID 可从 $meta.operationId 查看。alias 和 --accept-renames 的既定选择权保持。generate/preview 仍只读已采用基线，不为补 ID 改写旧基线；首次新 pull 的工具/规范变化须由使用者采用。

## 3. 共享引用及两处真实缺口的修复

```mermaid
flowchart TD
  A[读取并冻结受限规范引用] --> B[校验 Path Item 的完整有效字段]
  B --> C[保留已声明ID 校验全路径派生ID]
  C --> D{同一无ID目标是否被多个路径复用}
  D -->|否| E[写内部ID及派生来源]
  D -->|是| F[保留一个原目标 其余建立独立Path Item引用上下文]
  F --> E
  E --> G[集合稳定化和来源坐标]
  G --> H[候选 / 报告 / 采用命名锁]
  H --> I[隔离Orval视图 展开非schema引用]
  I --> J[真实生成类型硬检查 / 可选宿主影响 / 恢复事务]
```

同一无 ID Path Item 被两个路径复用时，单一目标无法承载两个路径 ID。本轮创建稳定的私有 Path Item 上下文并保持 $ref；调用方自己的方法/字段保留，参数、请求体、响应、回调继续指向原节点。原图和新上下文共用既有 1024 资源上限，新增上下文字节另限制 25MiB，超限失败；这不是整体进程内存或性能压测保证。来源映射延续对象粒度，新增字段记录真实原对象位置。

真实 Orval 初验产生未声明的 N200 类型：它来自指向内联 Response Object 的数字 Pointer。生成物自身检查正确阻止 apply。修复只在 Orval 隔离视图展开 Path Item/参数/请求体/响应等非 schema 引用，schema 引用继续用于真实模型生成，canonical 不因此丢失引用或原始响应。未使用 any、补泛型或手写 DTO 遮盖缺口。

另一反例是固定 Scalar 校验器拒绝合法的 Path Item $ref 与独立 post 字段。直接依赖探针返回 Property post is not expected to be here；官方 [OAS3.1 Path Item](https://spec.openapis.org/oas/v3.1.1.html#path-item-object)允许这类字段，重叠字段的行为才未定义。本轮对根 paths/webhooks/components.pathItems 使用专用校验视图：冻结前检查自身字段，冻结后解析完整有效 Path Item 并拒绝重叠，canonical 保留原引用。未知字段、非法/未授权引用及无效目标仍失败；这不是关闭标准校验，也不宣称校验器已无其他缺口。

职责评估：派生算法只保留一份，内部 ID 传空分组路径、公开名字传真实分组路径；operation-context 管物理来源/上下文，validation-paths 只服务校验，orval-operation-view 只服务生成。它们复用 operations/resolvedObject，不把 canonical 的来源保存与 Orval 的临时展开合并成一套可变模型。

## 4. 已验证与复验

在 AE 仓库根目录使用 Node22.22.2/pnpm10.29.2：

```sh
pnpm test:rebuild
pnpm check:cli
pnpm check:governance
```

Node22.22.2/macOS arm64下最终完整组合回归 **121/121 通过**，含重建运行时与严格CLI/Worker JSDoc。新增 operation-id-v3/operation-id-cli-v3 共 10 项测试；测试与证据复用同一规范夹具和真实调用类型样本。[完整日志](./rebuild-operation-ids-20261106.txt)及[版本、源码摘要与真实样本](./rebuild-operation-ids-20261106.json)记录最终执行结果。

- Swagger2、OAS3.0/3.1、自定义 JSON 经过共享补全步骤；原文保留，不额外要求宿主定义接口。
- 两组同名短方法、原 ID 保留、稳定新增接口、来源标记防伪、入站/可复用声明占位及真实冲突。
- 共享 Path Item、引用与独立自有方法并存、同字段重叠拒绝、原文位置、重复加载的规范摘要。
- 实际 CLI/Orval 的 TypeScript 正反例覆盖参数、完整业务结构、withResponse.body/data、已声明错误模型；无手写响应 DTO 或补充调用泛型。
- Node Fetch 加明确 location shim 的协议夹具验证成功、完整响应、404 错误和元信息；后端补 ID 后实际新模块继续使用旧 getPage。它不代表真实浏览器或服务端 SSR 支持。
- generate/preview 前后逐字节核对 baseline 和正式文件不变。

原型验证中，初版自定义样本误用了 OAS response 语法，候选报告路径也有错误假设；已按固定 schema 和 snapshotPaths 修正测试，没有改产品语法/路径迁就测试。两处产品/依赖缺口与测试构造错误分别留最小事件，同一轮定位不重复累计。

## 5. 仍未完成

本轮是 HTTP paths 的缺省 ID 补全；不自动为入站 callback/webhook 生成客户端。完整规范关键字/引用位置、媒体/参数编码、方向性报告、Git LF 属性、Vue 宿主检查及 D–F 的认证恢复、流/helper/投影、安装自动 boot、候选包/templ/平台继续待验。既有对象来源映射不冒充所有标量位置，Swagger 转换定位仍需完整验收。

没有新的 3.0.0-alpha.1 tarball、Windows/最低浏览器或有效真实后端认证证据，E/AC 不标为全部已验收。本轮不推送、不发布，不引入 CI/watch/自动采用。
