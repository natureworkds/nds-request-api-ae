# 第三方接入人员入门教程（`quasar-app-extension-nds-request-api`）

> 本文面向首次接触 `quasar-app-extension-nds-request-api`（`3.0.0-rc.1`）的第三方业务开发者，系统介绍该扩展的**产品定位、适用场景、整体架构、接入流程、运行期时序、代码示例与避坑指南**。

## 用途与前提

- **适用版本**：`quasar-app-extension-nds-request-api@3.0.0-rc.1`（冻结归档 SHA256 `749340345183c628eaae487d152138157f81645819248641a555e92408c54fbe`，已通过 macOS + Windows 跨平台 Gate 3 验收）。
- **前置环境**：Node `^22.22.0`（推荐 `22.22.2`）、pnpm `10.29.2`、Quasar `@quasar/app-vite` + Vue 3 工程。
- **核心术语**：
  - **AE（App Extension）**：Quasar 官方扩展机制，安装后通过 `quasar ext invoke` 自动登记仅客户端启动项（boot）。
  - **Origin（运行期源）**：业务运行时的后端目标标识（如 `backend`），对应宿主的代理前缀（如 `/api`）与认证策略。
  - **Source（开发期规范源）**：开发期用于生成代码的接口文档来源（本地文件或远端 URL），一个 `origin` 可对应多个 `source`。
  - **Naming Lock（命名锁）**：保存在 `.nds-api/baseline/` 中的稳定导出名映射，防止后端新增同名接口导致既有前端方法名平移破坏。

---

## 一、包的定位

`quasar-app-extension-nds-request-api` 是面向 **Quasar（`@quasar/app-vite`）+ Vue 3** 项目的**一体化前端请求底座与本地接口生成扩展**，由两部分组成：

1. **开发期 CLI（`nds-api`）**：读取 OpenAPI 3.0/3.1、Swagger 2.0 或自定义 JSON v1 规范，自动生成强类型 TypeScript 接口函数与模型，并在接口变更时给出方向性破坏性报告、命名锁保护与原子事务写入。
2. **运行期 SDK**：基于 `Ky` 封装的浏览器请求内核，统一管理 **HTTP、SSE、WebSocket**、双层认证链、受控 Token 刷新、有界队列/内存限额、重定向阻断、错误脱敏与防重复提交助手。

**它明确不是什么**：

- 不是 Node SSR 服务端 HTTP 客户端（SSR 服务端仅保证安全导入、零 I/O）；
- 不是无条件自动解包业务 `code` 的黑盒（默认返回完整原始业务响应体，业务成功判定由宿主显式注入 `responsePolicy`）；
- 不是在运行时动态拉取接口文档的代理工具（拉取与生成仅发生在开发期，生成产物纳入 Git 审阅）。

---

## 二、使用场景与边界

| 适用场景                                                               | 不适用 / 需注意边界                                                               |
| ---------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| Quasar SPA 或 SSR（仅客户端）中后台、多后端网关（多 `origin`）业务系统 | 在 Node SSR 服务端发起业务请求（服务端调用会明确抛出 `API_PLATFORM_UNSUPPORTED`） |
| 从 OpenAPI/Swagger 自动生成强类型 API，防止后端改接口悄悄破坏前端调用  | 希望不经人工审阅自动覆盖业务代码（刻意不提供 watch / 自动采用）                   |
| 统一管控并发数、排队超时、SSE/WS 缓冲上限与组件卸载资源回收            | 仅靠前端拦截替代后端幂等持久化（幂等与 WS ticket 需后端按契约配合）               |
| 生成接口为主、少量无文档手写请求（`http.get/post`）为辅的混合项目      | 依赖 HTTP 自动 302/307 重定向透传凭据（默认阻断重定向以防凭据泄露）               |

---

## 三、整体架构图

系统按**开发期（Node 本地工具链）**与**运行期（浏览器客户端引擎）**解耦，通过提交到 Git 的强类型 `src/api/**` 衔接：

```mermaid
flowchart TB
  subgraph Dev["开发期：nds-api CLI（Node 22 本地工作流）"]
    Spec["接口规范源（OpenAPI 3.0/3.1 · Swagger 2.0 · 自定义 JSON v1）"]
    Norm["规范归一化与严格校验"]
    Diff["方向性差异分析与宿主调用影响检查"]
    Lock["命名锁（names.json）与原子事务锁"]
    Gen["Orval 生成管线与 LF 格式化"]
    Spec --> Norm --> Diff --> Lock --> Gen
  end

  Artifacts["受管生成产物：src/api/** + .nds-api/baseline/**"]
  Gen --> Artifacts

  subgraph Runtime["运行期：浏览器客户端 SDK（Quasar 自动 Boot / Manual 装配）"]
    Entry["业务入口：生成 api / 手写 http / SSE / WS / Helpers"]
    Cap["浏览器能力预检（API_CAPABILITY_MISSING）"]
    Auth["双层认证链（要求链 + 凭据材料链 + 受控刷新）"]
    Limit["有界资源调度（并发 / 队列期限 / 流缓冲预算）"]
    Transport["传输层（Ky / Fetch / ReadableStream / WebSocket）"]
    Guard["安全与策略层（重定向阻断 · 宿主 responsePolicy · ApiError 脱敏）"]
    Entry --> Cap --> Auth --> Limit --> Transport --> Guard
  end

  Artifacts -- "静态 import（static / 按 source）" --> Entry
  Guard --> Backend["业务网关 / 后端服务（代理前缀如 /api）"]
```

### 公开导出子路径一览

| 导入路径                               | 主要用途                | 核心导出                                                                                                                                                                                                                 |
| -------------------------------------- | ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `quasar-app-extension-nds-request-api` | 包根总入口              | `initNdsRequest`、`getNdsRequest`、`getNdsRequestState`、`destroyNdsRequest`、`createNdsAPI`、`createHttp`、`http`、`ApiError` 及全部子类、`createBusinessResponsePolicy`、`createOperationContext`、`allSettledLimited` |
| `.../core`                             | 纯核心运行时与错误类    | `createNdsAPI`、`ApiError`、`ApiConfigError`、`ApiAuthError`、`ApiHttpError`、`ApiBusinessError`、`ApiNetworkError`、`ApiTimeoutError`、`ApiAbortError`、`ApiParseError`                                                 |
| `.../auth`                             | 认证材料构造器          | `createBearerAuthProvider`                                                                                                                                                                                               |
| `.../sse`                              | 有界 SSE 流客户端       | `createSseClient`                                                                                                                                                                                                        |
| `.../ws`                               | 有界 WS + ticket 客户端 | `createWsClient`                                                                                                                                                                                                         |
| `.../quasar`                           | Quasar 运行期配置定义   | `defineNdsRequestConfig`                                                                                                                                                                                                 |
| `.../generated`                        | 生成代码绑定符号        | `operationTarget`                                                                                                                                                                                                        |

---

## 四、第三方接入与日常迭代流程图

```mermaid
flowchart TD
  Start(["开始接入项目"]) --> Install["1. 安装冻结归档：pnpm add -D ./vendor/nds-request-api-3.0.0-rc.1.tgz"]
  Install --> Invoke["2. 注册扩展：pnpm exec quasar ext invoke nds-request-api"]
  Invoke --> RuntimeCfg["3. 填写 src/nds-request.config.ts（配置 origins / auth / responsePolicy）"]
  RuntimeCfg --> CliInit["4. 初始化 CLI：pnpm exec nds-api init 并配置 nds-api.config.json 与 .gitattributes"]
  CliInit --> Pull["5. 拉取规范候选：pnpm exec nds-api pull"]
  Pull --> Diff["6. 审阅变化报告：pnpm exec nds-api diff"]
  Diff --> Decision{"是否存在需处理的破坏性变更或命名冲突？"}
  Decision -- "是：暂不采用" --> Fix["配置 operationAliases / 调整业务代码 / 或执行 nds-api discard"]
  Fix --> Pull
  Decision -- "否：确认采用" --> Apply["7. 事务采用并生成代码：pnpm exec nds-api apply"]
  Apply --> Verify["8. 执行宿主类型检查与生产构建：pnpm typecheck && pnpm build"]
  Verify --> DevLoop(["业务页面 import api 调用；后续规范更新回到第 5 步"])
```

---

## 五、详细使用方案（5 步上手）

### 第 1 步：安装扩展并生成运行期配置模板

在宿主项目根目录执行：

```sh
pnpm add -D ./vendor/nds-request-api-3.0.0-rc.1.tgz
pnpm exec quasar ext invoke nds-request-api
```

- `invoke` 仅在缺少配置时创建 `src/nds-request.config.ts`（JS 宿主为 `.js`），绝不覆盖已有配置。
- 若目录中同时存在 `.ts` 与 `.js` 两个配置文件，构建与 `invoke` 均会显式报错拒绝，防止静默误加载。

### 第 2 步：编写运行期配置（多 Origin + 认证 + 业务策略）

```ts
// src/nds-request.config.ts
import { defineNdsRequestConfig } from 'quasar-app-extension-nds-request-api/quasar';
import { createBearerAuthProvider } from 'quasar-app-extension-nds-request-api/auth';
import { createBusinessResponsePolicy } from 'quasar-app-extension-nds-request-api';

export default defineNdsRequestConfig({
  configure() {
    const bearer = createBearerAuthProvider({
      readSnapshot: () => {
        const token = localStorage.getItem('access_token');
        return token ? { token, context: { id: 'default', sessionEpoch: '1', credentialVersion: 1 } } : null;
      }
    });

    return {
      auth: {
        defaultProvider: 'bearer',
        providers: {
          bearer: { allowOrigins: ['backend'], provider: bearer }
        }
      },
      origins: [
        {
          tag: 'backend',
          baseURL: '/api', // 指向宿主代理或网关前缀
          responsePolicy: createBusinessResponsePolicy({
            isSuccess: body => typeof body === 'object' && body !== null && (body as { code?: number }).code === 200
          })
        }
      ]
    };
  }
});
```

> **进阶装配（`manual` 模式）**：若项目为微前端子应用、多实例隔离或非 Quasar 托管生命周期，可改为导出 `defineNdsRequestConfig({ mode: 'manual' })`，在业务入口手动调用 `createNdsAPI(...)` + `createGeneratedApi(instance)`，退出时调用 `instance.destroy()`。

### 第 3 步：配置开发期数据源与 LF 行尾

1. 生成根配置并指定接口来源：

```sh
pnpm exec nds-api init
```

```json
// nds-api.config.json
{
  "version": 1,
  "sources": [
    {
      "id": "backend",
      "origin": "backend",
      "output": "src/api/backend",
      "spec": { "type": "file", "path": "openapi.json" },
      "grouping": { "by": "single" }
    }
  ]
}
```

2. 在 `.gitattributes` 中显式锁定生成物行尾为 LF（避免 Windows/macOS 混用产生假变更）：

```gitattributes
src/api/** text eol=lf
.nds-api/baseline/** text eol=lf
.nds-api/reports/** text eol=lf
```

### 第 4 步：使用七命令工作流管理接口代码

```sh
pnpm exec nds-api pull      # 拉取候选规范并生成变化报告（不修改正式代码）
pnpm exec nds-api diff      # 查看字段、枚举、签名及宿主调用影响
pnpm exec nds-api apply     # 事务性采用候选，原子更新 src/api/** 与基线
```

七个正式命令职责：

- `init`：创建缺失的根配置模板；
- `check`：只读检查来源是否有变化，不写候选；
- `pull`：拉取候选规范与变化报告；
- `diff`：输出文本 / JSON / Markdown 差异；
- `apply`：显式采用候选并更新生成代码与基线；
- `discard`：丢弃未采用候选；
- `generate`：仅按已采用基线重新生成代码，绝不修改基线。

### 第 5 步：在业务页面中调用

```ts
import { api } from '@/api';
import { ApiError, http, allSettledLimited, createOperationContext } from 'quasar-app-extension-nds-request-api';

// 1. 直接调用生成 API（默认返回完整原始业务响应体，类型来自规范）
const user = await api.backend.default.getUser({ id: '1' });

// 2. 获取完整响应元信息（status / headers / body / data）
const full = await api.backend.default.getUser({ id: '1' }, { withResponse: true });

// 3. 类型窄化错误守卫与统一脱敏错误
try {
  await api.backend.default.getUser({ id: '1' });
} catch (error) {
  if (api.backend.default.getUser.isError(error, 401)) {
    // 已自动窄化到规范声明的 401 错误模型
  } else if (ApiError.is(error, 'auth')) {
    console.log(error.errorCode, error.recovery);
  }
}

// 4. 少量无文档接口可手写 http（响应类型默认 unknown）
const health = await http.get('/health', { origin: 'backend', auth: 'none' });

// 5. 并发限流批量调用与幂等操作上下文
const batch = await allSettledLimited(ids, id => api.backend.default.getUser({ id }), {
  concurrency: 4
});
const opCtx = createOperationContext(undefined, {
  operation: { origin: 'backend', method: 'POST', path: '/orders' },
  input: { json: { sku: 'A1' } }
});
```

---

## 六、运行期核心时序图

### 1. HTTP 请求、认证双链与受控刷新时序

```mermaid
sequenceDiagram
  autonumber
  participant Page as "业务页面组件"
  participant Gen as "生成 API（src/api/**）"
  participant SDK as "AE 运行时内核"
  participant Auth as "宿主 AuthProvider"
  participant Net as "后端网关（/api）"

  Page->>Gen: "调用 api.backend.default.getUser({ id })"
  Gen->>SDK: "透传 operation 元信息与显式参数"
  SDK->>SDK: "能力预检 + 参数校验 + 认证要求解析"
  SDK->>Auth: "readSnapshot() 读取凭据与版本"
  alt "需要认证但无凭据"
    SDK-->>Page: "零发网抛出 ApiAuthError（AUTH_CREDENTIAL_MISSING）"
  else "凭据就绪"
    SDK->>SDK: "进入有界队列与并发槽位接纳"
    SDK->>Net: "发送 HTTP 请求（携带凭据，禁止自动重定向）"
    alt "返回 302/307 重定向"
      Net-->>SDK: "302/307 Location"
      SDK-->>Page: "阻断并抛出 API_REDIRECT_BLOCKED（零凭据泄露）"
    else "返回 401 且已启用受控刷新"
      Net-->>SDK: "401 / 业务认证失效"
      SDK->>Auth: "single-flight 触发一次独立 refresh"
      Auth-->>SDK: "原子发布新 Token 与递增 credentialVersion"
      SDK->>Net: "安全重放原请求（GET/HEAD 默认允许，至多一次）"
      Net-->>SDK: "200 响应体"
      SDK->>SDK: "执行宿主 responsePolicy 校验"
      SDK-->>Page: "返回强类型业务数据（或脱敏 ApiError）"
    else "返回 200 正常响应"
      Net-->>SDK: "200 响应体"
      SDK->>SDK: "执行宿主 responsePolicy 校验"
      SDK-->>Page: "返回强类型业务数据"
    end
  end
```

### 2. 流式传输（SSE / WS）与组件卸载资源回收时序

```mermaid
sequenceDiagram
  autonumber
  participant Comp as "Vue 组件 / 子应用"
  participant Stream as "SSE / WS 客户端句柄"
  participant Pool as "共享物理连接与缓冲预算"
  participant Srv as "流式服务端"

  Comp->>Stream: "createWsClient / createSseClient 并订阅消息"
  Stream->>Pool: "申请连接与消费者额度（默认总缓冲 32 MiB）"
  opt "WS 认证模式"
    Pool->>Srv: "POST 申请一次性短期 ticket（独立控制队列）"
    Srv-->>Pool: "返回一次性 ticket"
  end
  Pool->>Srv: "建立物理 SSE / WS 连接"
  Srv-->>Pool: "持续推送帧（按实际底层字节计量）"
  Pool-->>Comp: "向健康消费者交付解码消息"
  Note over Comp,Pool: "若某个慢消费者超出局部缓冲，仅终止该慢消费者，不影响健康同伴"
  Comp->>Stream: "组件 onUnmounted 显式调用 close() / cancel()"
  Stream->>Pool: "释放消费者注册与队列缓冲引用"
  alt "最后一个消费者已释放或宿主调用 instance.destroy()"
    Pool->>Srv: "关闭底层物理连接"
    Pool->>Pool: "活动连接数与缓冲占用归零"
  end
```

---

## 七、使用注意事项与避坑指南

1. **严禁手改 `src/api/**` 受管生成文件**：`nds-api apply`会核对 manifest 文件所有权，手改会导致采用冲突；需要自定义字段解包请配置`source.response.unwrap`，需要改方法名请配置 `operationAliases`。
2. **OpenAPI `servers` 不自动改变运行路由**：后端文档中的 `servers` 变更仅作报告提示，运行期永远发往 `src/nds-request.config.ts` 中配置的 `origin.baseURL`。
3. **区分“认证要求”与“凭据材料”**：若规范声明接口受保护（`security`），即使 `origin` 配置了 `auth: 'none'` 仍会在发网前失败；单次接口确需匿名放行，必须在单次调用传 `{ auth: 'none' }` 或修正规范。
4. **重定向默认阻断**：HTTP/SSE 遇 `302/307` 会抛出 `API_REDIRECT_BLOCKED`，请确保 Vite 代理与生产网关路径正确，不要依赖跨站跳转。
5. **多应用 / `iframe` / 流式句柄必须显式清理**：卸载组件或移除同源 `iframe` 前，务必取消在途请求、关闭 SSE/WS 句柄或调用 `instance.destroy()`，不要仅移除 DOM 节点。
6. **生产入口选择**：常规项目直接使用静态总入口（`@/api`）；页面仅依赖单个后端源时可按 `source` 独立导入以优化首屏体积；实验 `lazy` 入口首期未公开（见 [ADR-0003](../decisions/ADR-0003-rc1-release-waivers.md)）。
7. **受控刷新防死循环**：默认关闭自动刷新；开启时刷新请求必须走独立非递归路径，并同步校验 `signal` / `isCurrent` 与单调递增的 `credentialVersion`。
8. **浏览器原生日志脱敏边界**：`ApiError.toJSON()` 经过白名单脱敏（不输出凭据、请求体或 `cause`），但浏览器 DevTools 原生 Network 面板不受 SDK 控制，切勿将敏感凭据放入 URL Query。
9. **安全卸载与资产保护**：`quasar ext uninvoke` 与 `quasar ext remove` 均会完整保留宿主的运行期配置、`src/api/**` 与 `.nds-api/**`，卸载后需由宿主自行清理业务代码中的 `import`。

---

## 参考链接

- 完整宿主契约手册：[host-usage-guide.md](./host-usage-guide.md)
- 配置 Schema 规范：[request-api-ae-config-schema-v1.md](./request-api-ae-config-schema-v1.md)
- WebSocket 服务端对接契约：[request-api-ae-websocket-server-contract.md](./request-api-ae-websocket-server-contract.md)
- 首期发布边界与豁免记录：[ADR-0003-rc1-release-waivers.md](../decisions/ADR-0003-rc1-release-waivers.md)

## 文档修订记录

| 版本 | 日期       | 修订摘要                                                                                                    |
| ---- | ---------- | ----------------------------------------------------------------------------------------------------------- |
| v1.0 | 2026-12-14 | 首次落盘面向第三方接入人员的入门教程，补充整体架构图、接入流程图、HTTP 认证刷新时序图与流式资源回收时序图。 |
