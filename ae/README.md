# quasar-app-extension-nds-request-api

`quasar-app-extension-nds-request-api` 是面向 Quasar（`@quasar/app-vite`）与 Vue 3 应用的请求扩展，提供浏览器运行时（HTTP / SSE / WebSocket / 认证双链 / 有界资源控制 / 幂等与投影助手）以及 `nds-api` 本地接口生成与变更分析 CLI。

> **发布基线（`3.0.0-rc.1`，2026-12-13）**：冻结候选归档 SHA256 `749340345183c628eaae487d152138157f81645819248641a555e92408c54fbe` 已通过 macOS + Windows 跨平台 Gate 3 验收（含 [ADR-0003 首期发布边界与豁免记录](https://github.com/natureworkds/nds-request-api-ae/blob/feat/nds-api-rebuild/docs/decisions/ADR-0003-rc1-release-waivers.md)）。本文件为源码文档瘦身版，已冻结归档内的 README 保持不变，不重打归档；历史逐版流水归档于 [ae-README-history-20261213.md](https://github.com/natureworkds/nds-request-api-ae/blob/feat/nds-api-rebuild/docs/archive/ae-README-history-20261213.md)。

> **开发候选 `3.0.0-rc.2`（2026-12-15）** 将 CLI 和 HTTP 内核按职责分目录。宿主继续调用 `nds-api` 和包的公开导出，不依赖 `src/cli/` 或 `dist/client/core/` 下的内部路径。下面的安装示例仍使用经过跨平台验收的 rc.1，rc.2 的验收情况单独记录。

## 1. 安装与运行期配置

在宿主项目根目录执行（`vendor/` 中为经 SHA256 核验的发布归档）：

```sh
pnpm add -D ./vendor/nds-request-api-3.0.0-rc.1.tgz
pnpm exec quasar ext invoke nds-request-api
```

`invoke` 仅创建缺失的 `src/nds-request.config.ts`（或 `.js`），不会覆盖已有配置；同时存在 `.ts` 与 `.js` 时会明确拒绝。请将空 `origins` 替换为实际代理地址：

```ts
// src/nds-request.config.ts（JS 宿主同名 .js 文件，写法相同）
import { defineNdsRequestConfig } from 'quasar-app-extension-nds-request-api/quasar';

export default defineNdsRequestConfig({
  configure() {
    return { origins: [{ tag: 'backend', baseURL: '/api' }] };
  }
});
```

- `/api` 为宿主代理/网关入口；OpenAPI `servers` 变更只作诊断，不自动改变运行期路由。
- AE 自动登记仅客户端 boot（`server: false`）并 `await` 初始化；若其他业务 boot 需先调用 API，在 `quasar.config` 的 `boot` 数组中将 AE boot 置于该业务 boot 之前即可。

## 2. 配置数据源并生成 API

在宿主根目录运行 `pnpm exec nds-api init`，按实际来源填写 `nds-api.config.json`：

```json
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

在 `.gitattributes` 中显式固定 LF 行尾：

```gitattributes
src/api/** text eol=lf
.nds-api/baseline/** text eol=lf
.nds-api/reports/** text eol=lf
```

常用工作流命令：

```sh
pnpm exec nds-api pull
pnpm exec nds-api diff
pnpm exec nds-api apply
```

- `pull` 拉取候选并输出变化提示；`diff` 审阅详情；`apply` 显式采用并推进基线；`generate` 只按已采用基线重生成；`check` / `discard` 分别用于只读检查与丢弃候选。

## 3. 业务调用与错误处理

```ts
import { api } from '@/api';
import { ApiError } from 'quasar-app-extension-nds-request-api';

const body = await api.backend.default.read(); // 完整原始业务响应体
const full = await api.backend.default.read({ withResponse: true });

try {
  await api.backend.default.read();
} catch (error) {
  if (ApiError.is(error, 'auth')) console.log(error.errorCode, error.recovery);
  else if (ApiError.is(error)) console.log(error.kind, error.errorCode);
}
```

- 无接口文档时可使用 `http.get('/path', { origin: 'backend' })`；响应默认为 `unknown`。
- `ApiError.toJSON()` 经过脱敏白名单，不输出凭据、请求体或 `cause`。
- 包根同时导出 `allSettledLimited`、`createOperationContext`、`createBusinessResponsePolicy`，子路径 `/auth`、`/sse`、`/ws`、`/core`、`/generated`、`/quasar` 按需导入。

## 4. 多 origin、SSR 与 manual 模式

- 一个默认实例可配置多个 `origin`，认证要求与凭据材料分别解析；受控刷新默认关闭，开启时需提供单调递增版本与独立刷新路径。
- SSR 宿主仅客户端接入，服务端导入零初始化与零 I/O。
- 需要完全自控实例生命周期时，导出 `defineNdsRequestConfig({ mode: 'manual' })`，在宿主客户端通过 `createNdsAPI(...)` + `createGeneratedApi(instance)` 显式装配并在退出时调用 `instance.destroy()`。

## 5. 卸载与已知边界

- `quasar ext uninvoke nds-request-api` 停止自动装配但保留依赖；`quasar ext remove nds-request-api` 移除扩展，二者均保留宿主配置文件与 `src/api` 源码。
- 首期仅公开静态总入口（`static`）与按 `source` 独立入口，实验 `lazy` 入口与其余首期边界详见 [ADR-0003](https://github.com/natureworkds/nds-request-api-ae/blob/feat/nds-api-rebuild/docs/decisions/ADR-0003-rc1-release-waivers.md)。

## 文档修订记录

| 版本       | 日期                     | 修订内容                                                                                                                                                                          |
| ---------- | ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| v2.1 | 2026-12-15 | 说明目录迁移候选、公开导入边界和已验收基线。 |
| v2.0       | 2026-12-13               | Phase 4 文档瘦身：归档历史逐版记录至 `docs/archive/ae-README-history-20261213.md`，保留面向宿主接入的清晰使用说明；已冻结 `3.0.0-rc.1` 归档不重打。                               |
| v1.7–v1.30 | 2026-11-07 至 2026-12-04 | 历史修订记录完整保留于 [ae-README-history-20261213.md](https://github.com/natureworkds/nds-request-api-ae/blob/feat/nds-api-rebuild/docs/archive/ae-README-history-20261213.md)。 |
