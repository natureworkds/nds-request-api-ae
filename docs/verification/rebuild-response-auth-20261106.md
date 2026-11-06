# 响应错误优先级与凭据校验验证

本轮继续修复 DEV-03/09/14 的请求内核边界。Node22.22.2/pnpm10.29.2 下，新响应/认证用例7项、连同既有HTTP用例17项通过；全链组合回归 **85/85 通过**。见[原始日志](./rebuild-response-auth-20261106.txt)及[版本和源码摘要](./rebuild-response-auth-20261106.json)。不代表认证恢复、完整策略/投影、安装或 templ 已完成。

## 修订记录

| 版本 | 日期 | 修订内容 |
| --- | --- | --- |
| v1.0 | 2026-11-06 | 修正核心错误/策略分类顺序及取消结果，记录非法异步策略的真实工作占额和凭据类型校验；85项回归，保留后续验收边界。 |

## 1. 复现与前提

在本仓库根目录、固定 Node22.22.2/pnpm10.29.2 环境中执行：

```sh
pnpm test:rebuild
```

该命令会先构建实际浏览器运行时并检查新CLI，再执行完整重构测试。若只定位本轮响应问题，先 `pnpm build:client`，再运行 `node --test tests/runtime-v3-http.test.mjs tests/runtime-v3-classification.test.mjs`，预期17项通过。

本轮使用合成 HTTP 服务与 Node Fetch，并显式提供浏览器 location shim。服务只检查测试请求是否带预期的认证头，不代表真实后端验证了 token、身份或权限。未使用真实用户/token，不算浏览器、服务端SSR或RuoYi鉴权验收。

## 2. 已验证的错误出口

执行顺序按[公共契约 §0.13.4](../development/request-api-ae-api-surface-contract.md)落实；未新增产品取舍或公共错误种类。

| 输入 | 修正后的行为 |
| --- | --- |
| HTTP403 | 固定 ApiAuthError/forbidden，不调用业务策略 |
| 其他非2xx，除401 | 固定 ApiHttpError，不调用业务策略；响应 body 和 HTTP 信息保留 |
| 非2xx解码失败 | 核心 HTTP/认证错误保持，解析错误作为 cause；bodyState=unavailable |
| HTTP401 | 默认 rejected；仅有效 auth decision 细化 expired/rejected/forbidden，其他 decision 不能使请求成功 |
| 401策略抛错/非法/返回Promise | 保留认证拒绝，附策略配置诊断；不据错误的策略结果推断 expired |
| 401同时解析与策略失败 | 保留主认证错误，两项次要诊断放在内存 cause 的 AggregateError 中；不写入默认 JSON 日志 |
| 2xx解码失败或生成接口未声明该成功状态 | ApiParseError，不执行业务策略 |
| 2xx策略明确返回 invalid | ApiParseError，表示所声明业务协议不符，phase=parse |
| 2xx策略抛出/非法decision/返回Promise | ApiConfigError，phase=response-policy，保留原始响应与 cause |
| 策略中取消请求或销毁实例 | 取消/销毁错误优先，不能返回迟到的成功结果 |

策略只返回分类，不改请求结果类型。合法 decision 现在校验 kind、对应字段、认证原因、有限 number/string code 与 string message；缺值、额外字段和伪装 reason 的对象都不能作为合法决定。`withResponse` 不绕过这些规则。

本轮未完成所有 helper 配置集合校验、source/operation绑定校验、媒体协商和高级投影；不能从表中核心分类通过推导完整 E15 已通过。认证恢复协调器尚未实现，expired 分类本身不表示刷新/安全重放已发生。

## 3. 非法异步策略仍需记账

ResponsePolicy 的契约是同步返回分类。宿主误写为 async 时，请求立即报配置错误；AE同时观察实际 Promise，避免其 reject 变成未处理异常。该工作在真正 settle（完成或拒绝）前继续占 sharedWork 槽位，不因请求已经失败就提前归零。

测试把容量设为1，令非法异步策略持续等待：第一次请求报配置错，但实际工作计数仍为1；下一次需要策略工作槽的调用得到 `API_SHARED_WORK_LIMIT`，不启动第二个策略。释放原 Promise 后计数才回到0。同步 resolver 原有的“返回即归还”行为保留，避免把已同步完成的工作额外保留到下一个微任务。

职责复核：`control-work` 提供统一且只归还一次的配额许可，异步 resolver 和需要检查立即返回值的策略共同使用；策略 decision 校验由独立模块维护。响应读取/核心状态判定继续归 response，不再复制一套计数或把所有分类堆在请求循环中。

## 4. 凭据校验

`createBearerAuthProvider` 仅为 http bearer、OAuth2和OIDC已有token要求提供 Bearer 材料；Basic/API key要求不会触发该 helper 的token读取，也不会伪造对应凭据。混合 scheme 输出只包含可满足的键，实际 AND/OR 判定继续由统一认证执行链负责。

声明 scopes 的请求必须拿到真实字符串数组证明，不能把字符串 `read:all` 当成数组并以子串匹配满足 `read`。测试先用非法字符串证明，确认发网前失败；换成明确的 `['read']` 后，合成服务收到预期认证头。Bearer helper复制有效scope数组，避免宿主后续修改同一数组改变已返回的证明。Basic缺少字符串username/password也在发网前失败。

这些只是认证材料的类型与注入检查；完整内置 scheme、自定义adapter、会话/版本、single-flight恢复和重放仍需DEV-09/10及对应E/AC验证。

## 5. 验证边界和首次测试修正

首次新增测试在销毁后重新调用内部 `getState(instance)` 检查计数，被既有销毁保护正确拒绝。改为销毁前保存只读观察引用，再断言请求确实取消及计数释放；这是测试观察方式修正，未放宽产品的销毁保护。修正后17项及85项全链回归通过。

本轮没有新 tarball/templ、真实浏览器、Windows、完整安装/自动boot、SSE/WS、幂等/去重/批量或高级unwrap验收。当前候选版本仍未产生；85项开发回归不能代替全部E/AC。
