# 客户端完整类型分面比较：本机实现与验证

## 修订记录

| 版本 | 日期       | 内容                                                                                                   |
| ---- | ---------- | ------------------------------------------------------------------------------------------------------ |
| v1.0 | 2026-11-07 | 已知HTTP生成ABI的实际G/候选字节、类型赋值/真实消费及宿主/HTTP闭环；完整E17、平台与新包/templ仍未验收。 |

本记录用于复验DEV-07本轮实现。`complete`仅表示当前明确ABI、编译器profile和下述检查面已经完成，不证明所有TypeScript条件类型、全部宿主程序或运行时业务行为。这是源码阶段证据，不能作为新tarball安装、自动boot或templ已接入的证明。

## 这次解决什么

原来只比较实际导出名字。函数名字和DTO别名不变时，参数必填、返回字段或错误模型的内部变化仍可能遗漏；报告因此一直保留完整client类型比较partial。

现在比较的是**实际正式生成文件G→本批最终拟提交文件**。before来自已通过manifest所有权/字节核对的文件，after来自本批准备的最终字节；不按当前配置重新生成旧规范，不把baseline命名锁N当作实际代码。两个虚拟目录在同一个TypeScript编译程序中共享当前SDK声明/标准库，读取冻结并在结束时核对；不读宿主tsconfig、插件、业务源码或规范，不执行模块或写正式文件。

```mermaid
flowchart TD
  A[已核对的正式G字节] --> C[同一TypeScript程序的前后虚拟树]
  B[本批拟提交的最终字节] --> C
  D[当前SDK声明和标准库冻结缓存] --> C
  C --> E[四入口绑定和签名]
  C --> F[参数元组及对象字面量]
  C --> G[TData TBody 完整状态响应 错误模型]
  C --> H[公开DTO赋值 读取 写入]
  E --> I[clientComparison与分面finding]
  F --> I
  G --> I
  H --> I
  J[独立宿主双视图检查] --> K[类型报告与hostImpact分开呈现]
  I --> K
  K --> L[使用者决定采用]
```

当前依赖环境不是历史SDK重放：如果依赖已升级，比较的是现在实际正式G和拟提交代码在**同一现在环境**的差异。历史采用输入缺失会单列partial；不会借一份现行Orval配置伪造旧客户端。

## 检查面与实际证据

| 面               | 本轮真实验证                                                                                                           |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------- |
| 静态/source/工厂 | 核对总静态入口、source静态入口、source工厂和总工厂中的每个操作成员，均指向真实GeneratedOperation类型；没有执行宿主模块 |
| 参数/签名        | 可选→必填、嵌套body必填、enum放宽及函数替换；旧对象字面量带已删除可选字段时，实际TS诊断补足结构可赋值性的盲点          |
| 默认数据/原体    | 分别检查TData/TBody；返回枚举扩大、删除可选或嵌套字段、递归模型均有真实生成反例                                        |
| 完整响应         | 保留HttpResult联合的status/body/data关联；新增状态能发现，状态集合和数据联合不变而对应关系互换也能发现                 |
| 错误             | 错误body字段消费、旧isError状态消失、新状态及模型变化分开检查；不只看成功返回                                          |
| 公开模型         | 比较名字和双向赋值、字段读写/索引，覆盖未使用DTO、类型增加/删除及readonly；API响应保证与DTO构造/mocks的风险分开        |
| 环境/工作流      | 同规范改decoder/origin仍用generate/preview，只读基线；新类型可能BREAKING，但不谎报服务端删除，也不阻断合法采用         |

结构指纹跟踪类型内部，不依赖`typeToString`打印出的别名是否相同。图中源模型与外部依赖分开；映射/Record/元组的合成属性即使没有物理declaration，也通过真实checker读取实例化类型。类型字面值仅参与内存摘要，不写入报告。

仅靠TS双向可赋值仍会漏掉可选字段读取、对象字面量的额外字段及readonly写入。比较器生成只引用真实导出类型的私有成对消费语句，**仅当before接受而after出现诊断时**记录消费破坏；报告保存TS机器码和成员路径，不保存诊断原文、私有虚拟路径或手写DTO。附加消费者提升严重度时，同一分面聚合并更新影响说明，不留下“BREAKING却文案兼容”的混合结论。

测试矩阵由真实Orval8.46.0生成16个接口，再用TypeScript6.0.3检查。分面包括`parameters/default-data/raw-body/full-response/error-model/signature/public-type`，共享类型沿真实类型引用归属接口；未使用类型不制造接口受影响数量。只涉及命名/导出撤回时继续复用实际G名字比较。对既有配置校验允许的工程内输出路径，按真实文件归属比较，不硬编码source目录前缀；旧source独立入口路径撤回会单列导出破坏，不能仅因总入口名字不变就报兼容。这不修改既定目录约定或配置契约。

## 真实宿主与请求闭环

复用真实CLI案例：采用旧规范，修改请求必填和enum、响应enum及400错误模型，再pull/diff预演/apply。原宿主有两处真实类型不兼容；报告能给出客户端参数、返回和错误分面，并独立保留项目级hostImpact。

- pull/diff预演核对正式G及baseline逐文件未变；BREAKING和宿主类型错误仍可采用合法产物。
- apply不改业务文件。测试主动修正旧调用后再用真实生成API严格编译，含`@ts-expect-error`正反例。
- 前后各4次实际Node Fetch请求，共8次：POST/204、默认GET、完整响应GET及400错误GET。新版请求实际携带新增字段，完整响应body/data/status及错误message/traceId类型与数据均验证。
- 规范servers为generation-only地址；请求全部走宿主运行期配置的本机`/runtime`地址。

纯配置案例不走synced→diff：以既定generate/preview检查decoder/origin变化和独立环境finding，即使把当前规范文件改坏也只读已采用基线；正式generate不写baseline。历史输入缺失与Worker技术超时另有报告组合反例。

合法TData投影和readonly的两个**私有候选类型注入**用来验证比较器：仍使用实际生成模型/AST，不插入手写DTO或any掩盖缺口。前者证明TData变化可独立于TBody，后者证明真实TS2540会提升readonly消费风险；它们不表示AE的unwrap生成/运行功能已经实现。any/开放泛型专门用于负例，只能得到partial。

## 报告和失败边界

reportVersion仍为1，规则为`ae-compat/1.2.0+源码摘要`。可选`profile.clientTypes`记录组件/TS/编译选项与依赖摘要；`clientComparison`记录source状态、输入摘要、共同当前依赖基础及project准备数量。finding保留分面、前后类型摘要/赋值方向、真实生成声明位置、消费者机器码和字段路径。

原有`locations`继续表示上游规范；这里没有可靠上游坐标时为null。`generatedLocations`才是宿主内实际TS文件及行列，不能把私有虚拟目录或当前生成代码冒充Swagger原文。

| 状态                      | 明确含义                                                                                  |
| ------------------------- | ----------------------------------------------------------------------------------------- |
| clientComparison complete | 已知HTTP模板ABI及指定类型检查完成，不代替hostImpact或业务验证                             |
| partial                   | 未知旧模板、any/开放泛型/图或输入预算不足、历史采用输入缺失或宿主检查不可用；各项原因分开 |
| failed                    | Worker超时/崩溃/异常结果等技术失败；不能解释为0问题兼容                                   |
| not-compared              | 没有实际旧G的初始化，不制造旧类型兼容性结论                                               |

`analysis.client`还综合宿主/历史条件，可能在类型模块complete时仍partial。生成物自身校验仍硬阻断；客户端兼容性和宿主风险不改业务源码，不增加严重度门禁、确认或自动采用，不进入CI。

保护上限：双视图TS16MiB/每视图10000文件；依赖64MiB/单文件4MiB；图60000节点/深度40/2048属性；成对消费8192组/4MiB/深度16；Worker15秒/512MiB，返回前终止实际工作。这些上限不是大规范性能或平台验收。Worker失败、未知结果、迟到和非法UTF-8均有反例，不能让可选分析失败变成空的兼容结果或生成物硬错误。

## 复验与持久化

在仓库根目录使用Node22.22.2/pnpm10.29.2：

```sh
pnpm test:rebuild > docs/verification/rebuild-client-types-20261107.txt 2>&1
node --import ./node_modules/tsx/dist/loader.mjs scripts/verify-client-types-v3.mjs
pnpm check:governance
```

[完整日志](./rebuild-client-types-20261107.txt)：223/223通过，新增18项；本地测试并行文件上限4，避免多个TypeScript分析Worker争用。记录器在同一源码再跑16接口类型矩阵及真实CLI/8次HTTP，生成[JSON证据](./rebuild-client-types-20261107.json)，保存真实报告、类型/产物/日志和源码SHA。修改源码后必须重新验证，不能拿上轮205项日志充当本轮证明。

补充检查：26个变更源码/配置/新记录文件的Oxfmt通过；治理硬门禁通过，39条项目错误记忆，仅保留既有tests/http.test.ts的361行拆分提示。11份变更Markdown的402个本地链接、围栏、LF、历史修订和领域版本图核对通过；E26/AC154数量与开发中状态未提前改成已验收。

AR-03职责评估：程序/依赖快照、类型形状与入口、消费者、分面比较、Worker边界和报告转换分开；参数字面量与DTO/返回/错误的读写场景共用必要遍历，同时保持不同使用方向。既有宿主检查仍独立读取项目，不让新比较器偷偷扫描或执行宿主。所有新增手写源码保持治理行数边界。

本轮修复的实际问题见MEM-0036–MEM-0039：路径规范键/显示路径混用、合成属性无声明、纯配置误用diff及误猜Orval单文件模型布局。多次读取或同轮修正只记一次事故，不把夹具错误当作产品不支持。

## 后续范围

DEV-07/E17仍开发中：已知HTTP类型比较模块本机验证完成，但完整F样本/历史工具组合、Windows/离线分发、大规范预算校准及全部E/AC未验收。高级泛型不做猜测；任意条件类型、全宿主程序和运行时行为不是这里的完整性承诺。投影生成/执行及D–F、3.0.0-alpha.1、安装/自动boot和templ仍未完成；本轮不发布或推送。

官方依据：[TypeScript类型兼容](https://www.typescriptlang.org/docs/handbook/type-compatibility)、[函数与重载](https://www.typescriptlang.org/docs/handbook/2/functions.html)、[Compiler API](https://github.com/microsoft/TypeScript/wiki/Using-the-Compiler-API)。项目结论以固定依赖下的实际编译、前后生成物和协议证据为准。
