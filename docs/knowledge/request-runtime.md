# 请求运行时的可复用契约

## 文档修订记录

| 版本 | 日期       | 修订内容                                                          |
| ---- | ---------- | ----------------------------------------------------------------- |
| v1.1 | 2026-10-21 | 更新 OpenAPI CLI 与 generated client 现状，并补宿主使用指南入口。 |

基线：Node 22.22.2、ky 2.0.0；现代 SPA。代码入口为 ae/src/client，实际测试位于 tests/。宿主初次接入按[使用指南](../development/host-usage-guide.md)选择生成 API、直接 HTTP 或独立实例。

- request/cancel：单请求 controller 与 origin 队列独立；显式 abort 才广播。队列、异步 scheme、异步错误钩子都必须响应 destroy，不能只取消 fetch。
- 分发：包根提供 createHttp/http/useApi、配置/初始化和类型；core/sse/ws 为子入口；HTTP 运行时依赖由 AE 承担，ky 按需加载，主入口不加载长连接能力。
- JSON 空响应只将空 body、204、HEAD 转 undefined；无效非空 JSON 仍抛错。HTTP 错误读取 response.clone()；业务错误保留 code/payload；rows 自有属性保留整包。
- Scheme factory 惰性缓存按实例/源隔离；destroy 时完成或晚完成都只 dispose 一次。name/alias 不另外保存同一 origin 实例。
- SSE 流按 UTF-8/CRLF/多行 data 解析、Last-Event-ID 重连；204 终止。WS 一次 ping 只有一个 pong 截止计时器；等待 pong 时不不断重置截止时间。
- 协议不共用任意全能适配器；共享稳定的池/资源注册边界。新 key 缺省为独立 Symbol；reconfigure 销毁后新建；disposeAll 清池。
- 配置只接受明确数据字段并冻结，函数/反馈由宿主注入；无配置不回落到内网地址。初始化无业务/认证请求和默认长连接。
- 认证：`auth.provider` 是实例默认值，只有 `inheritOrigins` 明确列出的 origin 才继承；`auth.origins[tag]` 可覆盖 provider 或设为 `'none'`；单请求 `auth` 可再覆盖 provider 或匿名。 provider 决议是 request > origin > 显式继承的 instance default；单请求显式 `headers` 高于 provider 返回的头。provider 每次接收 origin/interface/url/method context；AE 不存储/刷新 token，也不自动跳转登录。回归覆盖跨 origin 隔离、替换、匿名和显式 header 覆盖；HTTP/业务 401 原错误继续 reject 并交给 `onError`。
- 生成 API 接入：`createGeneratedClient(NdsAPI, { sourceId, origin, basePath })` 为每个实例/datasource 缓存唯一 client；分组内注册 operation wrapper，operationId 在 datasource 全局唯一，path 参数按组件编码，调用沿用既有 HTTP 管线。随包 `nds-api` CLI 支持本地文件/远端 URL、OpenAPI 3.0/3.1 与 Swagger 2.0 转换、受限外部引用、参数校验、快照、operation 差异报告和 typed client 生成；命令为 `pull`、`diff`、`generate`，开发者人工查看 diff 后决定是否生成。变更风险分类为有限规则，没有独立 approve 命令或强制批准快照门禁。生成参数/响应类型来自 schema，query style/explode/deepObject 可序列化，二进制响应使用 Blob。当前 RuoYi templ 联调覆盖验证码和无/无效 token 错误呈现；有效 token、真实 rows 分页与下载仍待验证。

截至 2026-10-21 的验证证据：Node 22 runtime 24/24、OpenAPI CLI 6/6、类型/格式/治理检查通过；原 Windows/Linux tarball 在 macOS 完成同包分发复验，另一个当前 dev 候选用于 Templ generated-client 集成，两个 SHA 不同。具体边界见 [当前任务](../tasks/current.md)、[macOS 记录](../verification/macos-20261020.md) 和 [ADR-0001](../decisions/ADR-0001-request-runtime.md)。更早的 runtime-16-node22 等日志仅作历史证据，不能代表当前全量状态。

官方依据：[ky 2.0.0](https://github.com/sindresorhus/ky/blob/v2.0.0/readme.md)、[SSE 标准](https://html.spec.whatwg.org/multipage/server-sent-events.html)、[WebSocket 标准](https://websockets.spec.whatwg.org/)。上述 API 形态和重试政策为项目决定，不宣称标准强制。

失效条件：依赖/协议配置/浏览器基线变更时重验；SSR 和业务认证不在当前验证范围。
