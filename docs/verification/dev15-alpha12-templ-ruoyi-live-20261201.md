# DEV-15 · alpha.12 templ 双 UI 真实 RuoYi 有效 token 联调

本轮使用同一冻结 `3.0.0-alpha.12`（SHA256 `f612f3387fc3ec71e0f019d378a65e4eb35a06ca20f58908b4354fd931826590`），在不修改同级宿主仓库 `../nds-web-templ` 源码的前提下，核对其已安装的 71 份包模块与产物哈希并构建 Naive UI / Ant Design Vue 两套 SPA，分别通过同源 `/ruoyi/` 代理对接本机真实 `../RuoYi-Vue-Plus/ruoyi-admin/target/ruoyi-admin.jar`（SHA256 `a76d16e31e88bd0e38a36f0cc98180dccae47a3c4fa7ce9a09cff6d4a93afd62`），在 Chrome `158.0.8127.89` 上直接点击页面按钮完成“公开验证码 -> 缺凭据前置拒绝 -> 原始业务 401 -> 策略拦截 -> 真实加密登录 JWT 注入 -> 真实用户 `admin` 鉴权通过 -> 真实登出后拒绝 `AUTH_REJECTED`”全链路联调。[机器证据](dev15-alpha12-templ-ruoyi-live-20261201.json) · [摘要日志](dev15-alpha12-templ-ruoyi-live-20261201.txt)

## 前提与隐私边界

- **同级仓库零改动**：构建与测试期间未修改 `../nds-web-templ`、`../RuoYi-Vue-Plus` 或 `../ruoyi-plus-soybean` 任何受版本控制文件；`sessionStorage['nds-access-token']` 与加密登录仅在运行期内存中短暂使用。
- **零 JWT 落盘**：所有代理请求记录只保留 `{ method, path, hasAuthorization, hasClientid, status, businessCode, userName }`，并在保存前校验 JSON 与页面输出均不含原始 token 或 `eyJ` JWT 模式。

## 双 UI 实测结果（macOS arm64 / Node 22.22.2 / Chrome 158）

| UI 变体                 | 公开 `getCaptcha`        | 空 token 前置阻断                   | 匿名原始 / 策略                         | 注入有效 JWT 后 `getCurrentUser`                                                   | 真实登出后再次请求             |
| ----------------------- | ------------------------ | ----------------------------------- | --------------------------------------- | ---------------------------------------------------------------------------------- | ------------------------------ |
| Naive UI (`naive`)      | HTTP 200 `{ code: 200 }` | `AUTH_CREDENTIAL_MISSING`（0 发网） | 原始 `code: 401` / 策略 `AUTH_REJECTED` | `Authorization: Bearer <redacted>` -> HTTP 200 / `code: 200` / `userName: "admin"` | `code: 401` -> `AUTH_REJECTED` |
| Ant Design Vue (`antd`) | HTTP 200 `{ code: 200 }` | `AUTH_CREDENTIAL_MISSING`（0 发网） | 原始 `code: 401` / 策略 `AUTH_REJECTED` | `Authorization: Bearer <redacted>` -> HTTP 200 / `code: 200` / `userName: "admin"` | `code: 401` -> `AUTH_REJECTED` |

## 复现命令

```sh
node scripts/verify-alpha12-templ-ruoyi-live-v3.mjs
node scripts/record-alpha12-templ-ruoyi-live-v3.mjs
```

执行完成后自动清理 Chrome、本地静态/代理服务与 Java 进程，释放 8080 端口（已核对 `PORT_8080_FREE`）并校验 `git -C ../nds-web-templ status --short` 为空。

## 未验边界

本轮针对 `nds-web-templ` 双 UI 的 `RuoyiRequestDemo` 页面完成 macOS Chrome 158 实测；Windows 平台整套验收继续留到最后，无推送、发布或 CI。

## 修订记录

| 版本 | 日期       | 修订内容                                                                                                                                              |
| ---- | ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| v1.1 | 2026-12-01 | 修正文首JAR摘要抄录错误，按实际JAR与机器记录核对；原实测结果不变。新跨平台复验另见Windows迁移记录。 |
| v1.0 | 2026-12-01 | 完成同一冻结 alpha.12 在 nds-web-templ Naive/Ant Design Vue 双 UI 生产包与真实 RuoYi-Vue-Plus 的有效 token 鉴权及登出失效联调（JWT 全程脱敏不落盘）。 |
