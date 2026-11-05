# ADR-0001：独立请求内核与生命周期

- 状态：已采用；2026-10-21 复核运行时与分发证据。历史状态见修订记录。

## 文档修订记录

| 版本 | 日期       | 修订内容                                                       |
| ---- | ---------- | -------------------------------------------------------------- |
| v1.1 | 2026-10-21 | 更新 Node 22 运行时、原验收包 macOS 同包复验及当前候选包边界。 |

- 决定：使用 AE 自身 dependencies 中的 ky 2.0.0，HTTP 传输延迟加载；公开 core/sse/ws 子入口。内核不引用宿主别名、路由、认证包或动态 require。SSE 使用 fetch 流解析，WS 使用原生 WebSocket；不携带旧浏览器 polyfill。
- 实例：origin 只按 tag 存储，name/aliases 仅映射 tag；scheme 按 origin 惰性缓存，异步完成晚于 destroy 时仍只释放一次。每个请求拥有独立 AbortController，显式 abort 才取消全部。
- 初始化：相同配置对象返回相同 Promise；不同对象和失败重试都要求先 destroy。运行时配置解析只接受数据，宿主另注入函数和反馈；不在初始化时发业务/认证请求或打开长连接。
- 第三处抽象评估：HTTP、SSE、WS 都有释放需求，但取消、断流和 WebSocket close 的协议语义不同，保留各自实现；只共享稳定的流池、观察者隔离及实例 disposable 注册接口。流池 reconfigure 销毁旧客户端再创建新实例，无 key 使用独立 Symbol。
- 错误：HTTP 错误保留 response/status/payload，读取 clone；业务错误保留 code/payload。观察者异常不触发传输重试；调用方应在自己的观察者中处理错误。取消不通知业务错误钩子。
- 验证：Node 22.22.2 下 runtime 24/24、OpenAPI CLI 6/6、类型检查、格式检查及治理硬门禁通过；原 Windows/Linux 验收 tarball 在 macOS 完成同包分发验收。当前 dev 候选 SHA 与该原包不同，当前候选已用于 Templ 生成客户端集成验收；两者的范围及摘要见 ../verification/macos-20261020.md。真实 RuoYi token 成功、分页/下载调用及本轮 Windows/Linux 回归仍未完成。
- 依据：[ky 2.0.0 README](https://github.com/sindresorhus/ky/blob/v2.0.0/readme.md)、[WHATWG SSE](https://html.spec.whatwg.org/multipage/server-sent-events.html)、[WHATWG WebSocket](https://websockets.spec.whatwg.org/)。本项目的重试次数、接口命名和生命周期政策属于项目决定。
- 复查：协议配置扩展、SSR 支持、依赖升级或出现资源泄漏时重验；V1 只承诺本阶段验证的 SPA 基线。
