# 新 source 管线阶段验证

本批组合回归的实际输出与版本摘要见 [TAP](./rebuild-b-20261105.tap) 和 [JSON](./rebuild-b-20261105.json)；18 项通过不代表 E/AC 全部完成。

用途：说明 DEV-04 已验证的读取、转换和引用边界。当前是新实现的内部模块验证，尚未接入七命令、正式输出事务或安装包；不能据此标记完整 E19/E26 或本轮交付完成。

## 文档修订记录

| 版本 | 日期       | 修订内容                                                                                |
| ---- | ---------- | --------------------------------------------------------------------------------------- |
| v1.0 | 2026-11-05 | 记录新配置/parser/reader、自定义转换、Swagger2 外部模型及受控引用的实际测试与剩余范围。 |

在 AE 仓库根目录使用 Node22.22.2/pnpm10.29.2。新增精确依赖 @scalar/openapi-validator0.1.17，只做本地标准校验；Node 开发类型固定 @types/node22.20.5。下载仍由 AE reader 独立控制，校验器不获得下载凭据。

```sh
node --test tests/source-v3.test.mjs
pnpm exec tsc --ignoreConfig --allowJs --checkJs --strict --noEmit --skipLibCheck --types node --target ES2022 --module NodeNext --moduleResolution NodeNext --lib ES2022,DOM,DOM.Iterable ae/src/cli/source-normalize.js ae/src/cli/source-config.js ae/src/cli/vendor-types.d.ts
```

两条命令已退出 0。7 个测试包含自定义契约 D01–D08 全部合法样本和 N01–N20 全部非法样本，逐项检查具体诊断码；还覆盖重复 JSON 键、非法 JSON、非有限数值、YAML alias、配置未知字段/输出重叠/禁用下载头、本地目录及符号链接越界。

真实回环 HTTP 服务证明：缺下载环境变量时零网络请求；默认拒绝重定向；显式 same-origin 使用最终 URL 解析相对 ref；跨 origin 目标零访问；循环有界失败，诊断不含测试 Location 中的秘密查询值。该实现读取总预算为 15 秒、每文档 10 MiB、总量 25 MiB/64 文档、最多 3 跳；这些是开发期防失控预算，未作生产资源容量承诺。

引用先按原资源 URI、OAS3.1 $id/$anchor 和 JSON Pointer 定位，再冻结为逻辑 URI 与本地内容。原文档地址只在当前读取器内存中使用；依赖记录为逻辑 documentId 和真实 SHA256。只展开实际引用到的外部目标，未使用目标中的外链不读取；循环对象引用保留。example/default/enum 等数据里的 $ref 不作为规范引用处理。canonical 保留 servers/$id 元数据；供生成器使用的隔离视图才把已解析引用转换为本地指针。

Swagger2 的外部 schema 必须先受控冻结并进入定义区，再转换为 OAS3.0；实际测试证明外部模型 x-nullable 转为 nullable，没有仅转换入口而漏掉外部模型。自定义 JSON 的结构 schema 来自随包固定副本，由 scripts/sync-cli-schemas.mjs 从唯一契约生成并记录 SHA256；产品模块不运行时读取 docs。模型引用只在 schema 节点改写；新增原文位置映射区分原字段和转换派生字段。

首次注释值校验发现 schemasafe 不接受 null prototype 的 $defs 容器；编译校验器时转换为普通自有属性对象，定义数据仍不通过原型赋值。D01/D02/D04 重新验证通过。安装依赖时复用既有 store，未修改全局 pnpm 配置。

剩余：完整生成步骤中的缺失 operationId 规范化、全部原生方言/高级关键词、下载超时/中断与逐项 RD 矩阵、CLI source 选择/候选/报告/恢复，以及真实 Windows/浏览器/tarball/templ 验收仍待继续。动态引用和当前无法可靠转换的 Swagger 外部引用位置明确失败，不删字段或降级为 any；这属于技术缺口，不代表支持整个 OpenAPI 语义已完成。
