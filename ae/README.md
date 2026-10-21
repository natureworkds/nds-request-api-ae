# quasar-app-extension-nds-request-api

2.0.0 本地候选，尚未公开发布。固定基线：Node 22.22.2、pnpm 10.29.2、app-vite 3.10.2 + 路径补丁、Quasar 2.35.0、Vue 3.5.34。peer 仅 app-vite；ky 2.0.0 与 Vue 由 AE 自身 dependencies 承担。

## 初始化与 HTTP

```ts
import { initNdsRequest, destroyNdsRequest, http, useApi } from 'quasar-app-extension-nds-request-api';

const config = { origins: [{ tag: 'api', name: 'default', baseURL: 'https://api.example.com/' }] };
await initNdsRequest(config);
const item = await http.get<{ id: number }>('/items/1');
const form = new FormData();
form.append('file', new Blob(['example']), 'example.txt');
await http.upload('/files', form);
const result = await useApi(() => http.get('/items'));
destroyNdsRequest();
```

相同配置对象共享同一初始化 Promise；不同配置或失败后重试须先 destroy。未 ready、销毁后调用 http 会报明确错误。无默认业务/认证请求或长连接。多个独立实例使用 new NdsAPI(config) 与 createHttp(instance)，不得共享宿主状态。

GET/HEAD 默认最多重试两次，其他方法/上传不默认重试；需要幂等策略时显式配置 retry。params 数组使用重复键，忽略 null/undefined、保留 false/0；嵌套对象须 serializeParams。已有 query/hash 保留。FormData 合并所有请求头后移除 Content-Type，让浏览器设置 boundary。

JSON 空 body、204、HEAD 返回 undefined，调用方按 T | undefined 建模；无效非空 JSON 抛错。rows 自有属性保留整个分页包；其余按 data 解包。ApiBusinessError 保留 code/payload，消息取 msg ?? message；ApiHttpError 保留 status/response/payload，错误解析使用 clone。blob/arraybuffer 成功不套 JSON 业务解包，非 2xx JSON 错误仍保留信息。

AbortSignal 只取消对应请求；http.cancelAllRequest()/instance.abort() 明确取消全部。destroy 幂等，中断在途/排队请求、清理 scheme 和登记的长连接资源。onError 不处理取消；宿主注入认证/反馈，AE 不导入宿主别名或认证包。

认证由宿主持有凭据，AE 只定义通用注入点。`auth.provider` 是实例默认 provider，但只有列入 `inheritOrigins` 的 origin 会继承它；`auth.origins[tag]` 可为该 origin 替换 provider 或设为 `'none'`。单请求 `auth` 可再提供 provider 或设为 `'none'`。provider 决议顺序为请求 > origin > 显式继承的实例默认；provider 的 header 会被调用方显式 `RequestOptions.headers` 覆盖。provider 每次请求接收 origin、接口标识、URL 和 method，因此宿主可动态读取/刷新自己的 token。不同 origin 默认不共享凭据；token 存储、登录、刷新和 401 后跳转仍由宿主管理。

## OpenAPI / Swagger 生成 client 接入节点

`createGeneratedClient` 把生成器产出的接口函数绑定到一个明确的 `NdsAPI` 实例、datasource 与 origin。生成器可保留自己的类型和分组组织；每个 operation 必须提供稳定且唯一的 OpenAPI `operationId`。重复 `operationId`、不同配置重复创建同一 datasource client、缺少路径参数或多余路径参数都会报错，不会静默覆盖已有接口。

```ts
import { createGeneratedClient, initNdsRequest } from 'quasar-app-extension-nds-request-api';

const request = await initNdsRequest({
  origins: [{ tag: 'business', baseURL: 'https://api.example.com/' }]
});
const client = createGeneratedClient(request, {
  sourceId: 'business-v1',
  origin: 'business',
  basePath: '/v1'
});
const orders = client.group('orders');
const getOrder = orders.define<{ id: string }, { id: string; name: string }>(
  { operationId: 'getOrderById', method: 'get', path: '/orders/{id}' },
  args => ({ pathParams: { id: args.id } })
);
const order = await getOrder({ id: 'order-123' });
```

一个 `NdsAPI` 实例和 `sourceId` 组合对应一个 client；多个 datasource 通过不同 `sourceId` 创建各自的 client。生成 wrapper 调用 AE 现有 HTTP 管线，因此 origin headers、认证 provider、请求队列、取消、业务响应处理和错误 hook 仍由 AE/宿主配置。SDK 不负责储存 token、路由跳转或实现特定登录协议。销毁 `NdsAPI` 时该实例的 client 注册一并释放。

此入口是生成器无关的运行时适配契约。`nds-api` 是随 AE 包提供的 Node CLI，宿主在根目录配置 `nds-api.config.json` 后执行：

```json
{
  "source": {
    "id": "business",
    "kind": "url",
    "location": "https://api.example.com/v3/api-docs",
    "headersEnv": { "Authorization": "OPENAPI_TOKEN" }
  },
  "includeTags": ["orders"],
  "output": "src/features/orders"
}
```

```sh
nds-api pull       # 拉取/读取、校验并保存内容哈希快照
nds-api diff       # 查看与上一个快照相比新增/修改/删除的 operation
nds-api generate   # review 后生成 typed 分组函数
```

`source.kind` 也可设为 `file`；远端认证值只从环境变量读取，不写入快照或生成代码。快照位于宿主根目录 `.nds-api/snapshots/`，应忽略该目录；源码与生成输出按宿主自己的目录规范管理。

CLI 接受 OpenAPI 3.0/3.1 和 Swagger 2.0；Swagger 2.0 会先转换为 OpenAPI 3.0 再校验和生成。内部 `$ref` 会校验；外部 `$ref` 会打包进快照：本地引用必须留在 source 文件所在目录，远端引用默认只允许与规范同源，额外 origin 必须列在 `source.externalOrigins` 中。外部文档有数量和字节数限制，跨 origin 不转发规范源凭据。source 的内容及外部依赖 hash 一起决定快照版本，因此依赖文档变化也会显示在 diff 中。

变更报告把已识别的兼容变化、疑似破坏性变化和需人工复核分组呈现；这是面向当前生成器消费场景的规则分类，不等价于完整 OpenAPI 兼容性证明。生成器从 schema 推导参数/响应类型，按 tag 生成 typed API；支持 path/query/header、query style/explode/deepObject，以及 JSON、`+json`、text/XML、multipart、urlencoded、二进制请求/响应和多 response media type。对多请求媒体类型，可由调用方选择生成参数中的 `contentType`。生成 API 的二进制响应类型为 `Blob`；runtime 另支持显式选择 `ArrayBuffer`。`*/*` 或多种响应类型会采用运行时 `auto` 检测。

OpenAPI 的 `components.securitySchemes` 只描述认证方案；根级或 operation 的 `security` 才声明哪些方案适用于接口。若规范没有声明 security，CLI 会警告并把“未声明”上下文交给宿主 `AuthProvider`，不会因此推断接口匿名；显式 `security: []` 才表示该 operation 明确不要求 OpenAPI security。AE 不会凭 scheme 元数据猜测或读取 token，认证凭据仍由宿主 provider 提供。运行时代码不拉取规范。

## SSE / WebSocket

```ts
import { createSsePool } from 'quasar-app-extension-nds-request-api/sse';
import { createWsPool } from 'quasar-app-extension-nds-request-api/ws';
const ssePool = createSsePool(http.raw);
const events = ssePool.create({ url: 'https://api.example.com/events', onMessage: event => console.log(event.data) });
events.connect();
const wsPool = createWsPool(http.raw);
const socket = wsPool.create(
  {
    url: 'wss://api.example.com/socket',
    heartbeat: { message: 'ping', isHeartbeatResponse: value => value === 'pong', interval: 30000, pongTimeout: 10000 }
  },
  'main'
);
socket.connect();
// 对已命名客户端重配：旧对象销毁，返回新对象，调用方按需 connect。
const replacement = wsPool.reconfigure('main', { url: 'wss://api.example.com/another' });
replacement.connect();
wsPool.disposeAll();
ssePool.disposeAll();
```

无 key 每次创建独立实例；命名 key 重复创建报错。主动单项释放用 pool.remove(key)，整体释放用 disposeAll 或 owner.destroy。直接 client.destroy 释放连接，但池中的槽位保留至 remove/disposeAll，调用方不要把它当作自动删除 key。连接观察者错误与传输状态隔离，业务观察者应自行处理异常。

retryLimit 限制连续失败的重连预算；WS 收到消息或有效 pong 后才重置预算，握手后立即断开不会无限重连。HTTP 网络错误按 ky 2 的 NetworkError 分类，仍受方法白名单和次数上限约束。

## Quasar 接入与生命周期

CLI main → src/index.js；应用 exports → dist/client；boot 子路径显式导出。CLI 注册 boot 幂等，不覆盖用户配置。卸载前由宿主迁移自己的 import；uninvoke 仅注销，remove 卸包，均不替用户删除配置文件。

宿主加载/验证 config.js，准备主题与延迟 UI 反馈接口，再调用初始化，最后挂载请求消费者。parseRuntimeConfig(unknown) 只解析 API 数据字段并冻结，不接受函数；customSchemes 和 onError 由宿主另行注入。应用卸载/HMR 调用 destroyNdsRequest。资源 publicPath/router base/UI_LIB 是构建配置，不能通过运行时 API 配置更改。

当前证据来自本地 Node 实际协议测试及 Windows 宿主；Linux、完整浏览器/HMR、公开 registry 安装和 OIDC 尚未验证。源码 ADR 与完整阶段记录保留未完成项。

依据：[Quasar Index API](https://quasar.dev/app-extensions/development-guide/index-api/)、[ky 2.0.0](https://github.com/sindresorhus/ky/blob/v2.0.0/readme.md)、[SSE](https://html.spec.whatwg.org/multipage/server-sent-events.html)、[WebSocket](https://websockets.spec.whatwg.org/)。重试次数、API 形态与回收约定为项目决定。
