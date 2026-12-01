# DEV-17 · alpha.12 真实 RuoYi 有效 token 鉴权与登出失效实测

本轮使用同一冻结 `3.0.0-alpha.12`（SHA256 `f612f3387fc3ec71e0f019d378a65e4eb35a06ca20f58908b4354fd931826590`），在 macOS arm64 / Node `v22.22.2` / Chrome `158.0.8127.89` 下启动本地真实后端 `../RuoYi-Vue-Plus/ruoyi-admin/target/ruoyi-admin.jar`（SHA256 `a76d16e31e88bd0e38a36f0cc98180dccae47a3c4fa7ce9a09cff6d4a93afd62`，JDK `21.0.10-tem`，`dev` profile，本地 MySQL/Redis），结合同级前端 `../ruoyi-plus-soybean/.env.dev` 的 `Clientid` 与 RSA 公私钥配置获取真实加密登录 JWT，完成“真实 `nds-api pull/apply` -> `tsc --strict`（`skipLibCheck: false`）-> Vite ES2022 构建 -> 浏览器保护接口 / 权限模型 / `Clientid` 校验失败 / 真实登出后 token 失效”完整闭环。[机器证据](dev17-alpha12-ruoyi-live-auth-20261201.json) · [摘要日志](dev17-alpha12-ruoyi-live-auth-20261201.txt)

## 前提与隐私脱敏约束

- **不改同级仓库**：`../RuoYi-Vue-Plus`、`../ruoyi-plus-soybean`、`../nds-web-templ` 均保持只读不改动，不重打 `alpha.12` 归档。
- **零明文 JWT 落盘**：`POST /auth/login` 仅在本地测试代理内存中完成 RSA+AES 加密登录与取票；浏览器探针验证每步 `ApiError.toJSON()` 不含原始 token 字符串，记录器亦校验 `result.json` 与持久化 JSON 中均不含 `eyJ` token 前缀。

## 实测结果（Chrome 158 -> 同源反向代理 -> `RuoYi-Vue-Plus` :8080，共 8 次上游 HTTP）

| 用例步骤                 | 接口与配置                                                                                                                   | 实测结果                                                                                                                            |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| 公开接口                 | `GET /auth/code`（`operationPolicy: auth: 'none'`）                                                                          | HTTP 200 `{ code: 200 }`，无 `Authorization` 请求头                                                                                 |
| 缺凭据前置阻断           | `GET /system/user/getInfo`（空 token）                                                                                       | I/O 前抛出 `ApiAuthError`（`AUTH_CREDENTIAL_MISSING`），上游 0 请求                                                                 |
| 真实有效 token 读取      | `GET /system/user/getInfo`（默认策略 + `withResponse: true`，附带 `Authorization: Bearer <redacted>` 与 `Clientid`）         | HTTP 200 `{ code: 200 }`，`userName === "admin"`，`roles: 1`，`permissions: 1`                                                      |
| 真实有效 token 路由      | `GET /system/menu/getRouters`（附带有效 JWT 与 `Clientid`）                                                                  | HTTP 200 `{ code: 200 }`，返回 9 条真实动态菜单路由                                                                                 |
| 错误 `Clientid` 校验拒绝 | `GET /system/user/getInfo`（有效 JWT + 错误 `Clientid: "invalid-client-id"`）                                                | RuoYi 返回 HTTP 200 `{ code: 401 }`；`createBusinessResponsePolicy` 识别为 `ApiAuthError`（`AUTH_REJECTED`），`toJSON()` 不含 token |
| 真实登出与失效复查       | 先调 `POST /auth/logout`（HTTP 200 `{ code: 200 }`），再用原失效 JWT 分别以 `responsePolicy: false` 与默认策略调用 `getInfo` | 原始模式返回 `{ code: 401 }`；策略模式抛出 `ApiAuthError`（`AUTH_REJECTED`），`toJSON()` 脱敏成立                                   |

## 复现命令

```sh
node scripts/verify-alpha12-ruoyi-live-v3.mjs
node scripts/record-alpha12-ruoyi-live-v3.mjs
```

执行完成后自动停止 Java 后端与本地代理并释放 8080 端口（已核对 `PORT_8080_FREE`）。

## 未验边界

本轮已在 macOS 本机补齐同一 `3.0.0-alpha.12` 真实 RuoYi 有效 token 鉴权与登出失效；`ruoyi-plus-soybean` 仅作客户端加密与 `Clientid` 参数来源参考，未使用原项目运行改造 UI。Windows 平台整套验收继续留到最后；Quasar `skipLibCheck: false` 上游 `@quasar/app-vite@3.10.2` 11 条 `TS2307` 与 Safari `iframe` DOM-only 历史边界保持原记录。无推送、发布或 CI。

## 修订记录

| 版本 | 日期       | 修订内容                                                                                                                                                 |
| ---- | ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| v1.0 | 2026-12-01 | 完成同一冻结 alpha.12 对接本地真实 RuoYi-Vue-Plus 后端的有效 token 鉴权、路由获取、Clientid 不一致拒绝与真实登出失效复查（8 HTTP，JWT 全程脱敏不落盘）。 |
