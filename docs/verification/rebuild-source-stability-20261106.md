# 规范集合与外部引用稳定性验证

用途：说明本轮 DEV-04/05/07/08 的局部实现，以及重新拉取规范时如何减少由声明顺序引起的假差异。它不代表新安装包、templ 或完整 E/AC 已验收。

## 修订记录

| 版本 | 日期       | 修订内容                                                                                                                     |
| ---- | ---------- | ---------------------------------------------------------------------------------------------------------------------------- |
| v1.0 | 2026-11-06 | 实现按结构识别的无序集合规范化、稳定外部目标标识、引用与原文位置联动；记录真实 Orval/CLI、原始与规范摘要的区别及未完成范围。 |

## 1. 对宿主有什么影响

宿主仍使用既有命令，不增加配置、命令或采用门禁：

```sh
nds-api check --source orders
nds-api pull --source orders
nds-api diff --source orders --code
nds-api apply --source orders
nds-api generate --source orders
```

check 只报告，pull 只准备候选；开发者决定是否 apply。真实 CLI 用例验证：只重排对象声明、根 tags 或约定无序集合时，check 报告 spec unchanged，pull 不创建候选，generate 后正式代码与 baseline 的字节仍和之前一致。新增一个更早出现的外部引用后，已有模型声明的名字和内容保持一致。

这不承诺任意变化都没有 diff。移动外部文件、改变查询参数、真实目标 Pointer 或类型仍可能改变标识或代码；operation.tags/security/组合分支顺序也会保留。首次用本轮规范化器 pull 旧开发基线，旧的发现顺序编号可能变为稳定标识，须经既有候选、报告和 apply；generate 不重新读取或规范化已采用基线，也不自动迁移它。

## 2. 哪些集合会被排序

依据[spec 管线 R7/§2.4](../development/request-api-ae-spec-pipeline.md)，识别 OpenAPI 的实际结构位置：

| 内容                                                                   | 本轮行为                                           |
| ---------------------------------------------------------------------- | -------------------------------------------------- |
| JSON Schema 的 required                                                | 按字符串稳定排序；重复不自动去重                   |
| Path Item/Operation 的 parameters                                      | 解析引用取得 in/name，按二元组稳定排序；重复不覆盖 |
| 文档根 tags                                                            | 按 name 稳定排序                                   |
| 对象键                                                                 | 继续既有稳定序列化：2 空格、LF、UTF-8、末尾换行    |
| operation.tags、security OR 分支、enum、oneOf/anyOf/allOf、prefixItems | 保留声明顺序                                       |
| example、default、扩展及未知注解中的同名字段                           | 保留为数据，不按名字全树排序                       |

排序计划先用原坐标计算，再一并调整真正的冻结引用和已有位置映射的键。映射值仍指向原始文档的原始 Pointer。真实读取器验证参数内对象的位置移动；独立坐标样本验证外层参数与内层 required 同时置换。现有来源映射记录对象节点，不把本轮测试描述成所有标量已有原文定位。URI fragment 的百分号、井号、Unicode 与 Pointer 转义分别处理，避免二次解码；参见 [RFC 6901 §6](https://www.rfc-editor.org/rfc/rfc6901.html#section-6)。

同一位置既被当作 schema 又作为字面量数据时，保守保留该规范中所有集合位置，将 skippedCollections 写入规范化元信息；不为消除 diff 改写共享数据，此时不承诺重排后规范摘要不变。

## 3. 外部模型的稳定身份

```mermaid
flowchart TD
  A[受限读取器逐跳校验来源] --> B[取得最终文档URI与原始字节摘要]
  B --> C[按相对逻辑位置生成不透明文档标识]
  C --> D[文档标识 + 原始目标Pointer 生成目标标识]
  D --> E[冻结引用图 保留原文位置]
  E --> F[识别无序集合 同步引用与位置键]
  F --> G[稳定序列化 生成规范摘要]
  G --> H[既有候选 / 报告 / 实际Orval / 恢复事务]
```

原实现的 ref:1/target-1 按发现顺序编号；本轮改用完整 SHA256。文档标识来自已授权的最终表示位置：本地是相对最终根文档目录的位置；远端是相对目录或完整 pathname 及 query。机器根目录、远端 origin/端口和原始 URL 文本不写入标识。URL 连续斜杠不按文件路径折叠；query 参与身份但仅用于计算摘要。

同一最终 URL 经两个别名重取且字节不同，以 SOURCE_DOCUMENT_CHANGED 停止，防止拼接两版文档；同一不透明标识对应不同实际 URI 时以 SOURCE_REF_AMBIGUOUS 停止。默认拒绝重定向、显式同源逐跳授权、凭据隔离和最终 ref 基址规则不变，不从规范推导运行期 baseURL。

原始字节摘要与规范摘要必须分开：重排原文后 sourceSha256 应改变，dependencies 保留各原始文档的 SHA256；只有等价规范的 specSha256 应保持一致。首次新增测试误要求根文档原始摘要也相同，已修正测试，没有抹平产品原始证据。另一次断言误以为来源映射已有 required 的标量位置，改为明确的独立坐标样本；两次测试假设各记录一次，不把它们伪造成产品故障。

## 4. 已验证与复验

在 AE 仓库根目录，使用 Node22.22.2/pnpm10.29.2：

```sh
pnpm test:rebuild
pnpm check:cli
pnpm check:governance
```

Node22.22.2/macOS arm64下完整组合回归 **111/111 通过**。本轮新增 canonical-v3/source-identity-v3 两组 11 项测试，并扩展原 source 测试；[完整日志](./rebuild-source-stability-20261106.txt)及[版本、源码与日志摘要、真实 CLI 样本](./rebuild-source-stability-20261106.json)保存实际结果。

- OAS3.1：递归外部模型、两个含空格的独立工作目录、发现顺序重排，规范摘要一致，外部原始依赖摘要保留。
- Swagger2：外部组件名不再按发现顺序编号，重排路径/definitions 后规范摘要不变。
- 本机 HTTP：根重定向后的 ref 基址、两个别名指向同一最终文档、不同端口的逻辑身份与原始依赖一致；别名重取字节变化明确失败。
- 真实 CLI/Orval：等价重排没有候选或文件变化，新增更早引用不改旧模型；有序数组、字面量、URI 编码、引用和原文对象坐标一并回归。

职责评估：source-identity 维护身份；读取器负责授权与最终表示一致性；冻结器负责引用图；canonicalize 负责允许的结构变换。不复制正式事务，也不让稳定序列化猜测任意同名字段的语义。

## 5. 未完成范围

R3 的 canonical operationId 补全仍未完成；已有公开命名推导不能代替该验收。完整媒体协商/参数编码、方向性规则和报告定位、Git LF 属性、Vue 宿主检查，以及认证恢复、流/helper/投影、安装自动 boot 和 templ 继续待实现或验收。不计完整 E14/E17/E26，不改变任何 E/AC 为已验收。

使用源码测试宿主及本地 SDK symlink，不是 3.0.0-alpha.1 tarball。Windows、最低浏览器、完整真实后端认证和跨平台未验证；不引入 CI/watch/自动采用，不发布 npm。
