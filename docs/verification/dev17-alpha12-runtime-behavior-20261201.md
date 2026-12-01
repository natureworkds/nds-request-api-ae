# DEV-17 · alpha.12 公共运行行为、认证双链与复杂生成模型实测

本轮使用同一冻结 `3.0.0-alpha.12`（SHA256 `f612f3387fc3ec71e0f019d378a65e4eb35a06ca20f58908b4354fd931826590`），在 macOS arm64 / Node `v22.22.2` / Chrome `158.0.8127.89` 下复用已安装含空格 SSR 宿主，完整审计 71 份安装包文件（含 69 客户端模块与 2 CLI 入口），真实执行 `nds-api pull` / `nds-api apply`、`tsc --noEmit --strict`（`skipLibCheck: false` 零错）与 Vite ES2022 生产构建后，于真实浏览器完成公共生命周期、错误脱敏、认证双链、高级辅助函数及复杂生成模型闭环。本轮共发出 40 次真实 HTTP 请求、1 次 SSE 建连、1 次 WS ticket 请求与 1 次 WS 升级，结束时服务端活动 HTTP / SSE / WS 均归 0。[机器证据](dev17-alpha12-runtime-behavior-20261201.json) · [摘要日志](dev17-alpha12-runtime-behavior-20261201.txt)

## 实测矩阵与通过项

| 领域                                | 验证内容                                                                                                                                                                                                                                                                                                                                                                                                                                     | 实测结果                 |
| ----------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------ |
| 默认生命周期与错误类                | `getNdsRequestState()`（`uninitialized -> ready -> destroyed`）、`initNdsRequest` 同引用复用/异引用 `API_ALREADY_INITIALIZED`、`getNdsRequest`/`http.get` 未就绪零发网、`ApiError.from`/`ApiError.is`、`toJSON()` 凭据/query 键脱敏白名单                                                                                                                                                                                                    | 全部通过                 |
| 认证双链（requirements + provider） | `Bearer`、header API key、`allowQueryApiKey` 允许与缺失时 `AUTH_QUERY_NOT_ALLOWED`、`Basic` ASCII/UTF-8、`browser-cookie`（`credentials: 'include'` 透传）、`oauth2` scopes 通过与 `AUTH_SCOPE_INSUFFICIENT` 零发网拒绝、自定义 `AuthSchemeAdapter`、`mutualTLS` I/O 前 `AUTH_SCHEME_UNSUPPORTED`、`OR` 冲突切换分支、`AND` 双重注入、`origin.auth: 'none'` 与 `{ provider: false }` 区分、单次命名 `provider` 覆盖、`security: []` 不读凭据 | 全部通过                 |
| 辅助函数与幂等                      | `allSettledLimited`（`failFast: false/true` 与外部取消）、`dedupe`（`join` 复用单请求、`reject`/`API_DEDUPE_CONFLICT`）、`createOperationContext`（输入快照隔离、`Idempotency-Key` 自动注入、首调断网进入 `unknown`、同键重放 `replayed: true` 恢复、显式 `release()`）                                                                                                                                                                      | 全部通过                 |
| 复杂生成模型与流                    | `response.unwrap` 投影（`withResponse: false` 返回剥壳模型，`withResponse: true` 保留原始 `body` 与投影 `data`）、`200/201/204` 多状态、400/409/422 类型守卫 `isError`、JSON / `text/plain` / `Blob` 多媒体、`urlencoded` 与 `multipart/form-data`、path/query/header 编码，以及生成 SSE `.stream`（`event-1/2`）+ WS/ticket 收发                                                                                                            | 全部通过（active 0/0/0） |

## 复现命令与全量回归

```sh
node scripts/verify-alpha12-runtime-behavior-v3.mjs
node scripts/record-alpha12-runtime-behavior-v3.mjs
pnpm check:governance && pnpm test:governance
pnpm test:rebuild
```

## 未验边界

本轮基于固定 OpenAPI 3.1.0 夹具与本地回环 HTTP/SSE/WS 服务验证；真实 RuoYi 有效 token 鉴权保持未验证；Windows 留到最后；Quasar `skipLibCheck: false` 上游 `@quasar/app-vite@3.10.2` 11 条 `TS2307` 边界与 Safari 同源 `iframe` DOM-only 历史边界保持原记录。未重打归档，无推送、发布或 CI。

## 修订记录

| 版本 | 日期       | 修订内容                                                                                                                                                                |
| ---- | ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| v1.0 | 2026-12-01 | 补齐同一冻结 alpha.12 安装包公共生命周期、错误脱敏、认证双链、helpers 与 unwrap/多状态/多媒体/urlencoded/multipart/SSE/WS 闭环（40 HTTP / 1 SSE / 1 WS，active 归零）。 |
