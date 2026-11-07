# DEV-09：认证要求、凭据来源与适配器接入

## 修订记录

| 版本 | 日期       | 内容                                                                                                                         |
| ---- | ---------- | ---------------------------------------------------------------------------------------------------------------------------- |
| v1.0 | 2026-11-07 | 完成当前HTTP认证链、scheme/adapter、原始来源及真实生成调用的本机验证；31项专项/386项回归，不代替恢复/新包/浏览器/templ验收。 |

本轮从`8b5f45c`继续推进DEV-09。目标是让宿主维护一套认证配置，业务继续调用生成API；不在每个接口重新写URL、method和认证头。本文记录的是**源码阶段实现和本机验证**，普通宿主安装/自动boot仍待DEV-11，不能按旧2.0.0候选宣称支持。

环境固定Node22.22.2、pnpm10.29.2、TypeScript6.0.3、Orval8.46.0、Ky2.0.0；实际模板/profile、类型结果和产物摘要见[JSON证据](./rebuild-auth-20261107.json)。本轮没有新增依赖、公开导出或宿主配置字段。

## 两条链分别解决什么

认证要求回答“这个接口需要什么”，凭据来源回答“从哪里拿材料”。它们必须独立解析。

```mermaid
flowchart TD
  A[生成API或http调用] --> B[解析要求链]
  A --> C[解析材料来源链]
  B --> D[有效AND OR分支及scope]
  C --> E[授权给目标origin的provider]
  D --> F[完整分支选择及凭据验证]
  E --> F
  F --> G[内置scheme或显式adapter编码]
  G --> H[验证注入内容 权限与冲突]
  H --> I[Ky Fetch发送到宿主baseURL]
  F --> J[不满足则ApiAuthError]
  H --> K[非法配置则ApiConfigError]
```

- 单次只配置provider，不会删除operationPolicy的匿名要求或规范scheme/scopes。
- 单次只配置requirement，仍会按材料来源链使用operationPolicy中的命名provider。
- 全局provider只用于inheritOrigins允许的目标；origin专用、命名provider或单次覆盖有各自边界。provider:false关闭默认材料继承，不能把protected接口变成匿名。
- security:[]和明确auth:none跳过AE凭据读取。空分支在首位时也不读token；使用provider时按完整候选分支判断，不拼接不完整的OR分支。
- 没有声明也没有明确fallback，仍在发网前报告AUTH_REQUIREMENT_UNRESOLVED，不猜登录路径。

这修复了原先把两个问题放在同一个auth变量中的短路错误。对应[修改前7个失败反例](./rebuild-auth-20261107-before.txt)与本轮通过日志均保留，不能把失败记录当作当前结果。

## 当前scheme与adapter的实测范围

| 能力              | 本机证据                                                         | 边界                                                                 |
| ----------------- | ---------------------------------------------------------------- | -------------------------------------------------------------------- |
| Bearer/header key | 真实请求核对头和值、空白/控制字符与冲突反例                      | 不解析JWT或猜scope；手工认证头不能同时满足冲突的Bearer AND Basic     |
| query key         | origin显式许可、注入和业务参数冲突检查                           | 只允许登记origin；错误JSON不输出注入材料，不靠键名正则判断秘密       |
| Basic             | ASCII及显式UTF-8实际字节                                         | 不猜字符集；用户名冒号和非法字段在发送前失败                         |
| OAuth/OIDC        | 宿主已有access token及明确grantedScopes                          | 不获取token/discovery/PKCE，不拿ID token替代access token             |
| Cookie            | 实际Request.credentials的include/omit覆盖与禁止手工Cookie头      | Node没有被当成浏览器Cookie jar，HttpOnly/CORS/跨站会话未验证         |
| custom adapter    | 明确支持的scheme可接收custom材料，包括已识别scheme的非Bearer材料 | adapter自行校验未知value与必要scope，不能输出URL/path/body或空白成功 |
| mTLS/其他协议     | 不支持时明确AUTH_SCHEME_UNSUPPORTED，无网络发送                  | 不把JS header或空adapter当作客户端证书/多轮握手支持                  |

supports是同步判断；误返回Promise会立即报配置错误，但在实际Promise结算前仍占控制工作额度，防止连续错误绕过容量。encode可以异步；请求取消后不会发出迟到请求，真实回调结束才释放额度。resolver输入的要求/候选和输出的标准凭据/上下文会冻结快照，避免异步AND处理期间混用新旧材料；custom.value仍是宿主负责保持一致并验证的未知值。

adapter输出统一检查HeadersInit、query成对字符串、credentials、禁止头及写入冲突，不能靠类型强转让数字或对象变成认证材料。失败OR分支的临时注入不进入最后请求。必要scope不能从手写Bearer字符串猜出；手工覆盖不借旧provider会话做自动恢复。

浏览器禁止头的本机预检查按[Fetch标准](https://fetch.spec.whatwg.org/#forbidden-request-header)补齐，包括条件method override及引号内逗号的分隔；这是源码预检查，不是最低浏览器实测证明。实际Cookie会话仍由浏览器与后端协议决定。

## 真实生成API和宿主调用

[真实CLI夹具](../../tests/fixtures/auth-cli-v3.mjs)配置两个source、两个origin；一份规范的Bearer scheme引用外部本地文档，另一份在根文档声明同名scheme。

1. 正式pull/apply经过真实规范读取、Orval生成、类型/导出硬检查和采用事务。
2. 严格TypeScript正反例验证生成响应、withResponse、源专属模型、401错误模型以及认证选项；不手写响应DTO或加any修补。
3. 临时宿主用同一实例的两origin与生成工厂调用两个实际回环服务，共**24次HTTP请求**。服务端检查对应的合成Bearer、key或自定义材料，错误材料会返回401。
4. 逐项覆盖统一provider、命名provider、单次provider、单次仅requirement、匿名与policy:none、AND/OR、scope及自定义适配、手工覆盖和真实401错误守卫。
5. 禁止的origin、mTLS以及已销毁实例都在发网前失败；无凭据查询、无默认实例回退、无401后切另一分支。测试返回时核对正式生成文件和基线未变。

`scheme.key`现在由sourceId、实际原始documentId和声明名组成。原文档身份在Orval私有视图变换前，沿冻结引用与locations查找；外部scheme不再冒充根文档。缺少必要来源映射会报GENERATION_SECURITY_LOCATION_MISSING，不能猜一个根地址。机器证据中外部documentId为稳定ref标识，本地为source:reports；没有运行时URL反查或新增宿主配置。

该宿主是source link + Node Fetch + location shim；真实服务采用合成协议，不宣称已取得RuoYi有效token或完成新包/templ接入。

## Helper与错误的变化

createBearerAuthProvider创建时不读token，不为Basic或API key伪造材料。只有提供真实subscribe时才暴露AuthContextSource；缺订阅时不再返回空实现假装可协调会话。订阅/epoch变化和登出通知有用例，但DEV-10的刷新合并与版本隔离仍未实现。

resolver异常/非法结果报告AUTH_PROVIDER_FAILED；adapter非法形状/编码异常报告config；缺材料、scope不足、禁用query、origin不允许和冲突使用既定auth机器码。超时/取消/资源错误仍保留本类，不被hook错误覆盖。cause和原始响应按既定边界保留内存，toJSON不输出凭据、原始body或底层异常消息。

默认仍保留完整业务响应体，不因业务code自动判失败。401作为认证错误抛给宿主，**不自动刷新或重放**；本轮没有把DEV-10的接口声明当作实现。

## 复验与证据

在仓库根目录使用固定工具链：

```sh
pnpm test:auth
pnpm test:rebuild > docs/verification/rebuild-auth-20261107.txt 2>&1
node --import ./node_modules/tsx/dist/loader.mjs scripts/verify-auth-v3.mjs
pnpm check:governance
```

- [认证专项](./rebuild-auth-20261107-focused.txt)：31/31通过。命令先build/check，失败则停止依赖测试。
- [完整回归](./rebuild-auth-20261107.txt)：386/386通过，含原E17、生成、类型、事务、HTTP和资源用例。
- [机器记录](./rebuild-auth-20261107.json)：重新执行真实CLI/Orval/严格宿主/24次HTTP，保存实际profile、scheme身份、声明/产物及源码/日志SHA；不保存认证材料。

AR-03评估：要求选择、配置/元数据快照、编码、注入与控制工作分开；各scope共享同一provider入口，实际分派不重写第二套HTTP内核。标准响应业务策略仍独立。AR-02评估：auth-v3-boundaries为316非空行，保留10项独立边界用例以便一起复验，未超500硬限制；后续恢复/会话用例放独立文件，不继续在此追加。其余新增源码在目标范围内，不新增豁免。

本轮实际事件记录MEM-0044–MEM-0048，第三次语法构造事件升级[MEM-0027](../memory/errors/MEM-0027.md)。初版Headers误用Map.size已改用标准迭代器；其继发缺声明诊断来自失败构建，不当作新的生成器故障。

## 尚未验证与下一步

DEV-09保持开发中。下一步是DEV-10的single-flight、会话/版本与安全重放，再推进DEV-11安装/自动boot。真实浏览器Cookie/CORS及最低版本、Windows、SSR客户端、同一新tarball、后端实际凭据、templ仍未验证；它们不能由本轮Node测试替代。

SSE/WS/ticket、幂等/批量、高级投影及相关D–F任务仍按原计划实施；OAuth授权流程、多轮HTTP认证和mTLS不是这里已实现的范围。无CI、发布或推送。
