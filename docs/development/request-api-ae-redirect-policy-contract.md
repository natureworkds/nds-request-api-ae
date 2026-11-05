# 重定向契约：业务请求阻断与文档受控读取

用途：规定服务返回跳转响应时，AE 是否继续发送请求、宿主收到什么错误，以及开发工具如何安全取得规范和外部引用。重定向是服务通过 HTTP 响应要求客户端访问另一个 URL；它不同于代理内部转发。本文是 R3-3/C39 的算法唯一来源，入口为[实施架构](./request-api-ae-target-architecture-proposal.md)。配置字段只在[配置参考 §3.3.1](./request-api-ae-config-schema-v1.md)维护，公开错误类型见[公共契约 §15.11](./request-api-ae-api-surface-contract.md)。

## 文档修订记录

| 版本 | 日期 | 修订内容 |
| --- | --- | --- |
| v1.0 | 2026-11-05 | 用户采纳 R3-3/C39：浏览器统一阻断；Node 默认拒绝、显式同源逐跳读取；固定凭据/引用/错误/服务端边界及 RD01–RD28、AC-143–AC-154/E26。持久化协议探针，不开始 SDK 实现或 CI。 |

## 1. 已决定与尚未验收

已决定处理语义，不依赖是否能识别某个 token/header 来启用保护。当前旧候选不能据此声称支持。Chrome 156/Ky 2.0.0 的 22 个协议用例、Node 22.22.2 的 17 个临时策略探针用例已有[版本化证据](../verification/redirect-policy-20261105.md)；它们不运行新 AE、生成门面、SSE 状态机或 templ。真实新 SDK/新包/既定最低浏览器及宿主验收 E26 尚未执行，无 CI。

沿用单实例多 origin、显式实例工厂、source→origin 绑定与生成来源/运行地址分离；不根据跳转重绑实例、改 baseURL、根 JSON 或 API 文件。宿主无需逐接口开关。字面上的“无凭据”不能安全推导：匿名请求仍可能有敏感 body，auth:none 也不等于浏览器 Cookie 被禁用。

## 2. 浏览器：所有 AE HTTP 链统一不跟随

适用范围：生成 API、http、SSE 首连/重连、WS ticket HTTP 及通过 AE 发起的文件下载。普通认证与匿名调用、各实例和批量 helper 使用同一传输约束；批次仍按既定成功/失败策略交付各项结果。

1. 在最终调用原生 Fetch 的受控适配层强制 redirect=manual；输入 Request 自带 follow 或内层选项也不能覆盖。首期不暴露请求级/全局 follow 绕过参数，不透传宿主任意 fetch/Ky 传输钩子来取消检查。
2. 收到 type=opaqueredirect，先于 Ky HTTPError、读 body、response policy、unwrap、Q3 恢复和重试处理识别并抛出 API_REDIRECT_BLOCKED。Ky 的隐式重试关闭，不能由内部再次发送。
3. 本次调用终止；不读取 Location、不跟随同源/跨源跳转、不修改方法或转移请求体，不自动重试、刷新或重连。执行既有一次性终止/资源归还；已发首跳的业务效果不可撤销，不声称“未发送”。
4. 可见普通响应进入原有 HTTP/解析/业务链；没有可执行跳转的 3xx（例如缺 Location）按实际可见 HTTP 错误处理，不凭状态段伪造 opaqueredirect。
5. 如果 CORS、DNS/TLS 等使 Fetch 仅拒绝为网络异常，保留 ApiNetworkError，不断言重定向、目标或认证失败。安全阻断仍由 manual 生效；不可识别网络失败仅按既有资格和有限次数处理，不能绕到其他 URL，不能据网络错误重放写请求。

```mermaid
flowchart TD
    A[生成 API / http / SSE / ticket HTTP] --> B[最终传输：强制 manual]
    B --> C[原生 Fetch]
    C --> D{可观察结果}
    D -->|opaqueredirect| E[API_REDIRECT_BLOCKED]
    E --> F[一次性终止 不跟随或自动恢复]
    D -->|普通响应| G[HTTP / 解析 / 宿主策略]
    D -->|网络异常| H[保留网络错误 不猜状态和目标]
```

manual 在浏览器返回的 opaqueredirect 为 status=0、不可读头/body，不能获取 Location 后实现“仅同源跟随”；status=0 不是合法业务 HTTP 状态。响应跟随后再检查 response.redirected 已晚于第二跳。依据：[Response.type](https://developer.mozilla.org/en-US/docs/Web/API/Response/type)、[Response.redirected](https://developer.mozilla.org/en-US/docs/Web/API/Response/redirected)。

## 3. 错误、流与写请求的可消费结果

公开错误固定为 ApiAbortError / kind:abort / errorCode:API_REDIRECT_BLOCKED，不增加第九种 kind；errorCode 区别普通取消。context.redirect 的安全结构见 errors 声明，requestState=may-have-executed 表示首跳已发出但业务结果未知。phase 普通 HTTP 为 request，SSE/ticket 建连为 handshake；transport 按原操作保留。

不伪造 status/response/业务 code，不提供浏览器不可见 Location 或最终目标。withResponse 仍 reject，不返回假的 HttpResult；生成 operation.isError 不对没有实际 HTTP 响应的错误收窄服务端模型。toJSON 只保留既有白名单及安全 redirect 字段，不输出 headers/body/cause/secret URL。

SSE 首连阻断由 connect/首次迭代按既定入口交付；重连阶段阻断结束该句柄、停止重连/退避与读任务，以同一失败通知其消费者及 onError 观察者，不制造未消费的额外拒绝。已经发出的请求不能用取消伪装回滚；操作上下文/幂等键仍保留原事实，不自动创建新 key 再试。资源归属与晚到任务失效继续按 C38，不因重定向放松额度。

WS ticket HTTP 遵循同一规则；原生 WebSocket 握手不由 Ky/Fetch 适配接管。标准自身设 redirect mode=error，浏览器不向 JS 暴露可判定的 HTTP 拒绝状态；此时仍是既定 ApiNetworkError/handshake，不能伪造 API_REDIRECT_BLOCKED 或据此刷新 ticket。普通有限网络重连与明确 ticket/4401/4403 协议分别按原契约执行。依据：[WebSocket 握手标准](https://websockets.spec.whatwg.org/#opening-handshake)。

## 4. Node 规范与引用：默认 deny，显式 same-origin

仅 check/pull 可通过共用 source loader 读取当前规范及已授权必要远端 ref；Swagger 转换、parser、Orval 不再自行联网。generate/preview/diff/apply 仅用已冻结本地输入，不为缺文件启用读取器。mode 与业务 origin、运行期 auth provider 完全独立。

### 4.1 链首授权和凭据作用域

每条资源读取链先验证其起始 URL 已获选定 source 的读取授权，再以该 URL 的规范化 origin 为整条链的固定同源基准。origin 比较完整协议/主机/有效端口，不是域名后缀或字符串前缀。远端 ref 开始新链，不继承“可以访问任意新地址”的权限。

下载凭据授权另行固定：spec.type=url 的 headersEnv 只绑定根规范配置 URL 的原始 origin，并继续服从来源/引用的更窄访问范围。不能随最终 URL、当前 ref 或新的链首重绑。A 的合法公开 B 引用不带 A 的 header；B 再同源跳转也不能恢复 A 的凭据；不读取另一个 source 的 headersEnv。file 根规范不能凭相对 ref 推导远端凭据授权；file 来源若配置 headersEnv 则在发网前报告配置错误，不能静默忽略。确需认证的远端规范使用明确 url source 或宿主代理。

headersEnv 的所有值都按敏感内容处理，不能只识别 Authorization。不得允许 Host、Connection、Content-Length、Transfer-Encoding、Upgrade、Proxy-Authorization 等连接/路由控制 header 改变受控请求目标或传输行为（大小写不敏感，配置校验失败，发网前诊断）。不自动建立 Cookie jar、不将 Set-Cookie 变成后续认证、不附带含密钥来源 URL 的 Referer。显式 Cookie 下载认证仅在上述授权范围内使用。

### 4.2 每次读取的顺序

1. 建立整条链共用的取消信号、读取 deadline 和访问/大小预算；先校验 URL、授权、环境变量，不发送无授权试探。
2. 使用 GET + redirect=manual 发起一次请求。普通成功响应按现有大小/解析预算消费；非成功且非可执行跳转的状态按 source HTTP 失败处理，不解析为合法规范。304 等不当作跳转指令。
3. 对 301/302/303/307/308，先取消/释放本跳响应体；清理请求必须有界，不能为等待任意响应体读完而挂住。deny 立即拒绝，不发第二跳。
4. same-origin 才读取 Location，用当前实际请求 URL 解析相对或协议相对目标，移除 fragment 后计算资源身份。缺失/非法 Location、用户名密码、非 http/https、HTTPS→HTTP、origin 改变或不满足原资源权限均在下一跳发出前拒绝。
5. 检查已访问 URL 集合与跳数。最多跟随 3 跳，即最多 4 次请求；再次遇到同一规范化 URL 拒绝，fragment 不绕过检查。A→B→A 在第一次离开 A 前即拒绝。
6. 重新按固定凭据授权构造下一跳头，不扩权、不换 source，不重置 deadline/预算。整个引用图继续共用既有总预算，不因新链/重试增加无限读取。
7. 仅完整读取并解析成功后进入候选准备；必要引用失败使此次必要分析失败，不输出半份合法候选。

HTTP 起始地址仍允许用于已配置本地服务，例如 127.0.0.1:8080；不能以本规则为由禁止全部内网或本地开发地址。HTTPS 升级也改变 origin，首期应配置最终 HTTPS URL，不额外加入自动跨源例外。新发现目标是 URL 授权，不是 DNS/代理隔离保证。

### 4.3 最终 URL、冻结引用与脱敏

相对 ref 的基址使用最终实际取得的表示 URL，保留相应 OAS/JSON Schema 方言已有的基址/$id 规则、Swagger 原始位置及来源映射；不拿首个跳转前 URL 解析引用。引用本身仍逐项校验权限，redirects:same-origin 不授予新的 ref origin/路径权限。

冻结引用图用非敏感稳定资源 ID/内容摘要映射本地资源，生成器只接收冻结视图；不能将带密钥 query/userinfo/Location 写入候选、基线、manifest、日志、报告或 Git。重定向读取策略和 headersEnv/秘密不加入 generationInputs、命名锁或代码指纹；最终 URL/链变化不单独成为 breaking change，实际规范和必要非敏感生成输入按原规则比较。若无法在不持久化秘密的前提下保留确定的引用关系，明确 source 读取失败，不能删 query 后假装资源身份不变或降级在线生成。

CLI 读取拒绝诊断为 SOURCE_REDIRECT_BLOCKED，reason 为 policy-denied / cross-origin / downgrade / invalid-location / userinfo / loop / hop-limit / access-denied；其他超时、取消、HTTP、解析及非法配置继续用原类别，不冒充重定向。仅输出 sourceId、安全资源 ID、hop、reason 和可确认的非敏感 origin，默认不打印完整 URL/Location。check/pull 技术失败退出 1，不制造 BREAKING/REVIEW 或新确认门；旧候选、基线和正式代码保持，批次沿用现有全准备后提交规则。

## 5. 宿主与服务端协作

普通宿主无需运行期跳转配置，只配置最终 baseURL 或开发代理；文档读取若报跳转，优先改为最终 source URL，确需同源跳转才显式设置 source 的 redirects。CLI 不自动修改手工 JSON，生成 API 不决定环境地址。

- API 认证失败按已有协议返回 401/403，不用 302 跳转登录 HTML；服务端部署需有最终 HTTP/SSE/WS 地址，不能依赖补斜杠或换域名。
- 通过 AE 下载文件也不隐式跟随对象存储跳转；可使用宿主受控代理，或显式业务协议返回下载地址，由宿主另行授权下载。首期不增加 AE 任意 URL follow helper。
- WS ticket 返回约定 ticket 数据，握手直接访问最终 ws/wss 端点，不在握手阶段跳登录页；原认证协议不变。
- 代理/Service Worker 内部请求由其所有者负责，不在浏览器 AE 可审查的跳转链范围；AE 不承诺首跳无副作用、拦住全部信息流或解决 DNS 重绑定。上述边界须在宿主联调中验证实际转发映射。

## 6. 固定样本和本地验收

设计样本唯一见[RD01–RD28](./request-api-ae-redirect.examples.json)；均为实现目标，不能因探针通过就标成新 SDK 通过。AC-143–AC-154/E26 联合 E7–E9/E11–E13/E18/E24/E25，验证真实新包的强制适配、类型/错误、生命周期、CLI 冻结与保密、同一 tarball 下 templ 和既定浏览器基线。

现有探针只覆盖具体原生 Fetch/Ky 行为与临时 Node 策略模型；TLS 降级等三项仅纯 URL 判定，未做真实 TLS 服务。Safari/Firefox、最低浏览器、真实代理/Service Worker、并发/销毁及新 SDK/SSE 状态机/生成 API/CLI 事务/templ 均仍待真实验收。验证记录维护源摘要、复现命令、版本和各自范围，不扩大为“无缺陷”结论，不进入 CI。
