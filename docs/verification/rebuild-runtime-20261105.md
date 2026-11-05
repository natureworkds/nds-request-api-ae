# 新 HTTP 核心阶段验证：DEV-03

用途：记录已经进入产品源码的新 HTTP 核心与其回归范围。SDK 已按新契约替换旧客户端源码，旧 API 不做兼容；**尚未完成新生成器、全部公开入口/打包、SSE/WS、认证恢复、templ 或跨平台验收**。完整状态见[任务总表](../tasks/nds-api-rebuild-plan.md)。

## 文档修订记录

| 版本 | 日期 | 修订内容 |
| --- | --- | --- |
| v1.0 | 2026-11-05 | 新实例/HTTP/错误/取消/队列与 C39 保护实际编译，10 项 Node 协议测试和源码类型正反例通过；明确其浏览器位置 shim、未装配入口和未验收边界。 |

## 执行与结果

在仓库根目录使用 Node22.22.2/固定依赖：

```sh
node scripts/build-client.mjs
node --test tests/runtime-v3-http.test.mjs
node node_modules/typescript/bin/tsc --ignoreConfig --strict --noEmit --skipLibCheck false --target ES2022 --module NodeNext --moduleResolution NodeNext --lib ES2022,DOM,DOM.Iterable tests/runtime-v3-types.ts
```

以上实际执行退出 0，10 个协议测试通过。两个独立 loopback HTTP 服务只使用虚构数据，测试结束关闭。覆盖：默认业务 code=500 原样返回、完整 HTTP 响应/204/坏 JSON、真实非成功状态及内存原始错误体、重定向不发第二次 POST、跨 origin 认证授权/匿名与手工覆盖、无元数据/无 fallback 发网前失败、严格可选业务策略/核心状态不吞没/原 body 不被策略修改、调用留存/排队期限、总超时/销毁及实例隔离、取消后未结束 resolver 仍占实际工作额度、配置快照及未 ready/初始化身份。

类型正反例直接检查产品源码，确认自由 HTTP 默认 unknown、完整/默认模式分离及 redirect 非法选项；没有用手写 DTO 冒充生成器产物，生成接口的真实类型检查仍待 DEV-05/E11。

## 限制与接续

测试明确设置 browser-location shim，以 Node 原生 Fetch 执行真实 HTTP；Node 无 shim 初始化会正确拒绝。它不是浏览器、SSR 服务端请求支持或最低浏览器证明。Node manual 可读 3xx 分支和浏览器 opaqueredirect 不同；真实 SDK 浏览器适配需另验，不拿前轮独立协议探针自动计通过。

本阶段仅为实现批次：完整 scheme/刷新、幂等/去重、SSE/WS、投影编译、生成门面和自动 boot 将按后续任务交付，不能发布或换接正式宿主。旧测试引用旧 API，不是新实现验收；有效协议夹具保留，后续按新契约替换测试入口。候选 P0 资源值尚未压测，不声称精确浏览器堆或生产性能保证。

AR-03 职责评估：HTTP/认证控制回调/后续流共用的稳定不变量是取消归属、有限计数、一次性释放和实际 Promise 结束；因此抽出 signals、queue、control-work、state、统一错误及请求上下文。HTTP 解码/策略与流解析分开，配置、认证编码和生成上下文分别维护，避免复制生命周期或把流套入业务解包。实现不从宿主读取默认 token/业务状态，不用隐式全局当前实例切换。
