# DEV-17 · alpha.12 五版浏览器生成响应与错误模型

本轮使用同一冻结 `3.0.0-alpha.12`（SHA256 `f612f3387fc3ec71e0f019d378a65e4eb35a06ca20f58908b4354fd931826590`），复用已安装含空格 SSR 宿主（`.workbuddy/platform-alpha12-ssr-20261126/prepare.json`）通过 `nds-api pull` / `nds-api apply` 重新生成 5 个真实 HTTP operation，并在 `tsc --strict`（`skipLibCheck: false`，含 4 个 `@ts-expect-error` 类型反例）通过后构建同一 ES2022 生产 bundle，在 macOS 五版真实浏览器完成全量验证。每版执行 11 次真实 HTTP 请求（5 版合计 55 次），结束活动请求数均为 0。[机器证据](dev17-alpha12-browser-responses-20261201.json)保存每次浏览器运行摘要、生成文件 SHA256 与 55 条请求明文记录。

## 前提与准备步骤

1. 在仓库根目录使用 Node `v22.22.2`、pnpm `10.29.2`，复用已完成安装与 69 客户端文件审计的含空格宿主 `.workbuddy/platform-alpha12-ssr-20261126/SSR host with spaces`。
2. `scripts/prepare-alpha12-responses-v3.mjs` 在含空格目录 `.workbuddy/platform-alpha12-responses-20261201/Response host with spaces` 中生成配置并运行 `pnpm exec nds-api pull` 与 `pnpm exec nds-api apply`。
3. 以 `tsc --noEmit --strict`（`skipLibCheck: false`）校验 [客户端测试夹具](../../tests/fixtures/platform-responses-client-v3.ts.txt) 与生成模型，并以 Vite（target `es2022`）产出单一 `dist/probe.js`（SHA256 `495d29f28413c3163d70a31de478120d63a36a2b878733c7937a5ef20edd5c5b`）。

## 五版浏览器实测矩阵（macOS arm64）

| 浏览器                | 构建 / UA 标识                 | 真实 HTTP 请求 | 下载 Blob SHA256                                                   | 结束活动数 |
| --------------------- | ------------------------------ | -------------: | ------------------------------------------------------------------ | ---------: |
| Chrome 158.0.8127.89  | `HeadlessChrome/158.0.0.0`     |             11 | `db1ec9e87e278ce37d9e298305db4dff469819c86bf6b649007caebfc7d9ef1d` |          0 |
| Chrome 119.0.6045.105 | `HeadlessChrome/119.0.0.0`     |             11 | `db1ec9e87e278ce37d9e298305db4dff469819c86bf6b649007caebfc7d9ef1d` |          0 |
| Firefox 124.0         | BuildID `20240311145044`       |             11 | `db1ec9e87e278ce37d9e298305db4dff469819c86bf6b649007caebfc7d9ef1d` |          0 |
| Firefox 161.0         | BuildID `20261118180411`       |             11 | `db1ec9e87e278ce37d9e298305db4dff469819c86bf6b649007caebfc7d9ef1d` |          0 |
| Safari 27.2           | `Version/27.2 Safari/605.1.15` |             11 | `db1ec9e87e278ce37d9e298305db4dff469819c86bf6b649007caebfc7d9ef1d` |          0 |

每版均实际核对：

- **分页与可空差异**：`listItems` 保留完整 `{ code, rows, total }` 原始 envelope，`note: null` 与缺失字段 `note` 可严格区分，`withResponse: true` 下 `body === data` 且可读取自定义响应头 `x-response-case`。
- **二进制与编码路径**：`getFile('résumé 01')` 正确编码并取得 8 字节 `Blob`（含 `0 / 255 / 128`）、保留 `Content-Disposition` 响应头，且浏览器 `createObjectURL` + `fetch` 后 `revokeObjectURL` 验证字节 SHA256 与服务端一致。
- **204 与多状态窄化**：`getEmpty` 返回 `undefined`（完整响应 `status: 204` 且 `body === undefined`）；`getResult` 在同一生成 operation 上根据 `200 / 201` 分别返回 `Page` 与 `Item`。
- **声明错误守卫与手写 HTTP 策略**：`getItem('missing')` 与 `getFile('missing')` 的 404 均通过 `operation.isError(error, 404)` 取得强类型 `Problem`（`kind: 'http'`）；手写 `createHttp(instance).get('/items')` 缺策略时初始化后在 I/O 前拒绝 `AUTH_REQUIREMENT_UNRESOLVED`，显式 `auth: 'none'` 后正常请求并取得响应。

## 复现命令

```sh
node scripts/prepare-alpha12-responses-v3.mjs
node scripts/verify-platform-responses-v3.mjs .workbuddy/platform-alpha12-responses-20261201/prepare.json
node scripts/verify-platform-responses-v3.mjs .workbuddy/platform-alpha12-responses-20261201/prepare.json "" ".workbuddy/chrome119-20261125/extracted/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing"
node scripts/verify-platform-responses-v3.mjs .workbuddy/platform-alpha12-responses-20261201/prepare.json --firefox .workbuddy/firefox-rl30-20261125/mount-124.0/Firefox.app
node scripts/verify-platform-responses-v3.mjs .workbuddy/platform-alpha12-responses-20261201/prepare.json --firefox .workbuddy/firefox-rl30-20261125/mount-161.0/Firefox.app
node scripts/verify-platform-responses-v3.mjs .workbuddy/platform-alpha12-responses-20261201/prepare.json --safari
node scripts/record-alpha12-responses-v3.mjs
```

## 未验边界

本轮基于固定 OpenAPI 夹具与本地回环 HTTP 协议服务验证生成响应与错误模型；不包含表单/多部件请求编码、SSE/WS/辅助类型、真实 RuoYi 有效 token 鉴权（保持未验证）或 Windows 环境（留到最后）。未重打归档，无推送、发布或 CI。

## 修订记录

| 版本 | 日期       | 修订内容                                                                                                                               |
| ---- | ---------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| v1.0 | 2026-12-01 | 补齐同一冻结 alpha.12 在五版浏览器（Chrome 119/158、Firefox 124/161、Safari 27.2）共 55 次生成响应与错误模型验证，严格全声明编译零错。 |
