# WebSocket 服务端接入契约

2026-11-17：[alpha.9 RL22/23/34发送边界](../verification/dev16-alpha9-rl22-23-34-20261117.md)：同alpha.9 RL22/23/34三轮6种发送计量与真实bufferedAmount精确边界通过；18超大/75缓冲拒绝、3显式重试，健康消费者/生成SSE继续。15HTTP/9握手、7类型负例；完整资源/平台未验。

2026-11-17：[alpha.9 RL24/25心跳与终止](../verification/dev16-alpha9-rl24-25-20261117.md)：同alpha.9 RL24/25三轮心跳容量拒绝不伪报超时/刷新，正常网络重连对照通过；SSE/WS资源终止200ms无重连，9次原生close均无参。18HTTP/12握手与7类型负例，首轮类型失败保留；完整资源/平台未验。

用途：后端与代理按本页实现后，宿主可通过 AE 的 `createWsClient` 接入 WS。ticket 是短期、一次性连接票据；它不是 access token，也不是业务消息的确认。入口与错误语义仍由[主架构§8](request-api-ae-target-architecture-proposal.md)及[公共契约§0.7](request-api-ae-api-surface-contract.md)管理。

## 修订记录

| 版本 | 日期 | 修订内容 |
| --- | --- | --- |
| v1.2 | 2026-11-17 | 同alpha.9 RL22/23/34三轮6种发送计量与真实bufferedAmount精确边界通过；18超大/75缓冲拒绝、3显式重试，健康消费者/生成SSE继续。15HTTP/9握手、7类型负例；完整资源/平台未验。 |
| v1.1 | 2026-11-17 | 同alpha.9 RL24/25三轮心跳容量拒绝不伪报超时/刷新，正常网络重连对照通过；SSE/WS资源终止200ms无重连，9次原生close均无参。18HTTP/12握手与7类型负例，首轮类型失败保留；完整资源/平台未验。 |
| v1.0 | 2026-11-08 | 细化既定ticket/关闭码、服务端与代理职责；关联新源码协议验证，明确浏览器原生日志边界。 |

## 1. 接入流程与各方职责

```mermaid
sequenceDiagram
    participant H as 宿主/AE实例
    participant T as ticket HTTP endpoint
    participant W as WS服务/代理
    H->>T: POST audience/resource/connectionId + HTTP认证
    T->>T: 检查身份及目标权限
    T-->>H: 200 ticket/expiresAt + no-store
    H->>W: ws/wss最终地址 + 一次性ticket/connectionId
    W->>W: 检查Origin/目标/有效期，原子消费ticket
    W-->>H: 101 open
    H->>W: 原生数据或显式encoder输出
    W-->>H: 消息（应用自行约定ACK/去重/恢复）
    W-->>H: open后4401或4403
    Note over H,W: 4401可按已启用恢复策略最多一次刷新/新票/重连；4403终止
```

宿主配置运行地址与codec，提供凭据及可选refresh；AE完成取票、连接、错误、取消、缓冲与实例所有权。服务端负责认证/授权、票据的真正一次性消费及业务协议。代理负责最终路径、升级转发、Origin约束和持久化日志脱敏。

## 2. ticket HTTP 请求与响应

路径由 `options.ticket.origin/path` 指定。例子是 `POST /auth/ws-ticket`，AE不会要求所有服务使用同一URL。该origin沿用宿主统一认证，可由origin或本次ticket配置覆盖/关闭；不能把“握手没有Authorization header”理解为取票不需要认证。

ticket是内部控制请求，没有生成operation的security元数据。宿主已配置的provider只负责提供凭据，还须通过统一 `auth.fallback`、origin的 `auth.fallback` 或 `ticket.auth.requirement`明确scheme。例如统一Bearer要求可配置为 `auth: { provider: hostProvider, inheritOrigins: ['backend'], fallback: { type: 'http', scheme: 'bearer' } }`。只配provider且未给要求时，按既定规则在发网前报 `AUTH_REQUIREMENT_UNRESOLVED`，不猜匿名或Bearer；无需逐连接重写provider。

```http
POST /auth/ws-ticket
Content-Type: application/json
Authorization: Bearer <宿主提供的凭据>

{"audience":"notifications","resource":"room-123","connectionId":"ws-<AE关联ID>"}
```

- `audience`：必填非空字符串，标识目标WS服务/通道。服务端核对调用者是否可访问，不能原样信任客户端输入。
- `resource`：可选非空字符串，服务端用于房间、租户或对象范围授权；不能只校验登录身份。
- `connectionId`：AE生成的非敏感关联ID，贯穿同一句柄的取票/重连。它不是凭据，也不授权票据复用。
- 服务端必须在认证拒绝前不签发票据、不产生业务副作用。AE仅基于此标准契约为ticket POST提供受控认证重放，不把普通业务POST变成可重放。

```http
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: no-store

{"ticket":"<不可预测的短期一次性票据>","expiresAt":"2026-11-08T12:00:30.000Z"}
```

`ticket` 是非空、不含控制字符的字符串，不能包含access/refresh token；建议使用独立随机nonce，服务端只保存必要的受控记录。`expiresAt` 使用RFC3339/ISO日期时间字符串，后端统一输出UTC。TTL不超过60秒；客户端收到时仍须未到期，两端时钟应正确同步。当前源码候选额外限制ticket的UTF-8长度不超过4096字节，与业务WS消息大小限制独立；该有限profile待DEV-16校准，不是吞吐压测结论。

上面的时间只展示格式，不可硬编码；实际expiresAt由服务端按本次签发时间加不超过60秒计算。

AE核对200、JSON媒体、no-store、票据形状及可解析/未来/60秒以内的到期值；不满足时为`ApiParseError`，不会继续握手。不要返回201、业务envelope或缓存响应冒充此标准协议。普通业务HTTP仍保留原始响应；标准ticket是AE内部控制协议，不经过宿主通用业务策略/unwrap。失败时只向宿主提供分类、HTTP状态、阶段和关联信息，不暴露票据响应体、头、URL或底层cause。

| HTTP结果 | 后端含义 | AE处理 |
| --- | --- | --- |
| 401 + `{"code":"AUTH_EXPIRED"}` | 凭据过期，可尝试刷新 | 仅启用恢复时进入现有single-flight，最多重取一次 |
| 401 + `{"code":"AUTH_INVALID"}`，或未知/缺code | 无效/撤销/原因未明确 | rejected，不猜过期、不刷新 |
| 403 + `{"code":"FORBIDDEN"}` | 没有该audience/resource权限 | forbidden，不刷新/重连 |
| 其他失败 | 服务端/网络/协议故障 | 保留对应八类错误，不伪造认证过期 |
| HTTP重定向 | 端点或代理配置不正确 | 最终Fetch阻断，`API_REDIRECT_BLOCKED`，不跟随或刷新 |

每个连接独立POST、独立签发与消费；多连接只可共享一次凭据刷新，不能共享同一ticket结果。AE的控制通道与普通HTTP共用origin并发上限，但单独有限接纳、优先于尚未发送的普通排队项；不存在宿主可滥用的公开“优先请求”选项。

## 3. WS 握手与代理

运行地址只取宿主 `origins[].wsBaseURL`，缺省从该origin的HTTP baseURL推导ws/wss；再追加 `options.path`。它与生成source、OpenAPI servers无关，也可以指向宿主代理路径。

AE向最终地址追加URL编码后的 `ticket` 与 `connectionId`。后端须：

1. 走最终升级端点，不将WS握手跳转登录页；不能通过未成功握手的关闭码向浏览器传递HTTP鉴权原因。
2. 检查允许的浏览器Origin、请求路径、audience/resource、主体与票据到期值。CORS不是WS授权替代品；原生WS握手可携带浏览器Cookie，不能靠HTTP的credentials选项控制它，也不能因此跳过票据校验。
3. 原子检查并消费一次性票据，跨服务进程也不能出现两次成功消费。重试必须申请新票，过期、重复或目标不符时拒绝。
4. 若使用subprotocol，从客户端显式给出的列表中协商，不把协议名当作Bearer header。
5. 用connectionId关联诊断；失败响应和持久化日志不记录凭据/票据明文。

浏览器 `open` 前只能观察error/close及平台提供的有限元信息。AE立即以network/handshake报告错误，不推断401/403；某些平台没有随后的CloseEvent，也不能无限等待。缺省不自动网络重连；宿主显式配置有限reconnect后，每次尝试重新取票，握手还受origin握手期限限制。

## 4. open 后的消息、关闭与恢复

| 事件 | 契约 |
| --- | --- |
| 4401 | 已建立连接的认证失效；按宿主启用的同一恢复协调器处理，同一句柄最多一次自动refresh→新票→重连，再次出现终止 |
| 4403 | 已建立连接的权限拒绝；不刷新、不自动重连 |
| 其他断线 | network及可观察关闭元信息；仅显式有限网络策略可重连，不重发历史send |
| 用户close/abort、实例destroy、资源失败 | 不自动重连，不复活终态；只清理自有连接/消费者 |

服务端不得用4401/4403表示本地缓冲压力或业务消息解析失败。客户端也不会将这些码用于本地容量终止，不把不可由浏览器客户端发送的1009直接传给原生close。

消息没有强制业务壳。需要JSON时由宿主显式encoder/decoder处理；无decoder时数据类型为unknown。`send`成功只代表原生发送调用完成，不等于服务端接收、业务执行或ACK；关闭也不撤回原生缓冲中的发送。首期没有SDK离线发送队列、未ACK重放或自动业务补偿。

业务若要求可靠通信，应另行定义消息ID、ACK、重复处理、offset/快照和恢复窗口。后端同时限制单条大小及推送负载；AE接收预算限制自身留存，不能阻止浏览器在回调前分配原生消息，也不承诺任意decoder返回对象的精确堆大小。心跳只有显式配置才开启，本地ping发送超限不报“服务端超时”。

## 5. 日志与真实验证边界

AE不会记录ticket，公开错误不持有含ticket的原生事件/WS URL，toJSON使用脱敏白名单；应用日志、代理访问日志、服务端日志与验收文件均需屏蔽query票据。**浏览器原生DevTools/网络面板不受SDK日志器控制**：Chrome实测失败握手的原生控制台会显示URL中的合成ticket。不能承诺“浏览器任何界面绝不显示票据”；短期、一次性、目标绑定与不持久化明文日志仍然必需。

本次[源码协议验证](../verification/rebuild-ws-20261108.md)包含真实HTTP/WS、真实生成宿主与Chrome；Node位置shim、容量用的受控native替身分别标记。尚未验证真实RuoYi ticket实现、统一新tarball/templ、生产代理/多节点票据存储及完整平台矩阵。协议夹具是验收输入，不能当作生产鉴权服务直接部署。

标准依据：[WHATWG WebSockets](https://websockets.spec.whatwg.org/)定义握手redirect error、浏览器Cookie、可发送数据与关闭限制；本仓实测支持具体错误/资源/协议结论，不能以标准链接替代SDK验收。

## alpha.9本机心跳/关闭验证边界

[RL24/25三轮记录](../verification/dev16-alpha9-rl24-25-20261117.md)已验证本地ping发送预算不足不伪报服务端超时/认证过期，且开启reconnect时资源终止在200ms观察窗内不重新取票或握手；正常网络对照仍能新票重连。客户端9次原生close均无参数，服务端close事件码另存，未把1009/4401/4403用于资源关闭。

4000及echo仅为独立协议夹具的普通断线/ping-pong对照，不新增生产应用关闭码或强制消息格式。已接收的canary不被终止撤回，不代表业务ACK。真实服务仍需按本页实现ticket认证、负载约束、显式心跳及业务恢复；本轮是小预算/短窗口，真实内核缓冲饱和、生产profile、真实后端、平台矩阵和长时恢复未验证。

## alpha.9发送预算的服务端观察

[RL22/23/34](../verification/dev16-alpha9-rl22-23-34-20261117.md)使用真实暂停读取/恢复，并分别核对原生send调用和服务端帧大小。1048570+7的本地拒绝不触发连接关闭；已接纳5帧在恢复读取后到达，150ms内未自动补发拒绝消息，宿主显式重试后才新增7字节帧。正常同伴连接与生成SSE继续。

该服务端暂停仅用于独立协议测试，不要求生产服务提供pause/control端点。bufferedAmount不是服务端业务队列；服务端仍负责消息大小/速率、ACK/幂等与业务恢复，不能根据客户端发送成功推断业务提交。OS内核容量、生产后端、长期/后台和跨平台未在本轮验证。
