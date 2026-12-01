# DEV-17 · alpha.12 五版浏览器 23 项能力诊断

本轮使用同一冻结 `3.0.0-alpha.12`（SHA256 `f612f3387fc3ec71e0f019d378a65e4eb35a06ca20f58908b4354fd931826590`），复用已安装含空格 SSR 宿主（`.workbuddy/platform-alpha12-ssr-20261126/prepare.json`）完成 macOS 五版真实浏览器 23 项能力诊断复验。5 个浏览器共 115 项能力场景全部通过。[机器证据](dev17-alpha12-capabilities-20261201.json)保存逐项观测、浏览器 UA、产物与日志摘要。

## 实测结果（macOS arm64 / Node 22.22.2）

| 浏览器                | 构建 / UA 标识                 | 场景通过 | 协议 HTTP / WS 握手 | 结束活动数 |
| --------------------- | ------------------------------ | -------: | ------------------: | ---------: |
| Chrome 158.0.8127.89  | `HeadlessChrome/158.0.0.0`     |  23 / 23 |              17 / 4 |          0 |
| Chrome 119.0.6045.105 | `HeadlessChrome/119.0.0.0`     |  23 / 23 |              17 / 4 |          0 |
| Firefox 124.0         | BuildID `20240311145044`       |  23 / 23 |              17 / 4 |          0 |
| Firefox 161.0         | BuildID `20261118180411`       |  23 / 23 |              17 / 4 |          0 |
| Safari 27.2           | `Version/27.2 Safari/605.1.15` |  23 / 23 |              17 / 4 |          0 |

每版均覆盖：完整浏览器正向 HTTP/SSE/WS（1 项）、缺 HTTP 必需能力初始化前阻断 `API_CAPABILITY_MISSING`（14 项，凭据读取/发网/建 WS 均为 0）、缺 SSE/WS 必需能力时普通 HTTP 成功而流创建局部阻断（5 项，该创建阶段凭据读取/发网为 0），以及分别屏蔽 `EventSource`、`AbortSignal.any`、`Promise.withResolvers` 仍完成 HTTP/SSE/WS（3 项）。Firefox 与 Safari 使用同源 iframe 共享同一生产构建（`dist/probe.js` SHA256 `e0270b0a94ced48979cc45b224e027f6f914f6f4f8b787eae1503f2f112e912f`）运行。

## 复验命令

```sh
pnpm test:platform-capabilities --prepared .workbuddy/platform-alpha12-ssr-20261126/prepare.json --strict --run 20261201-c158
pnpm test:platform-capabilities --prepared .workbuddy/platform-alpha12-ssr-20261126/prepare.json --strict --run 20261201-c119 --chrome "<Chrome119>"
node scripts/verify-alpha12-native-capabilities-v3.mjs .workbuddy/platform-alpha12-ssr-20261126/prepare.json .workbuddy/platform-alpha12-capabilities-20261201-c158 --firefox .workbuddy/firefox-rl30-20261125/mount-124.0/Firefox.app
node scripts/verify-alpha12-native-capabilities-v3.mjs .workbuddy/platform-alpha12-ssr-20261126/prepare.json .workbuddy/platform-alpha12-capabilities-20261201-c158 --firefox .workbuddy/firefox-rl30-20261125/mount-161.0/Firefox.app
node scripts/verify-alpha12-native-capabilities-v3.mjs .workbuddy/platform-alpha12-ssr-20261126/prepare.json .workbuddy/platform-alpha12-capabilities-20261201-c158
node scripts/record-alpha12-capabilities-v3.mjs
```

## 未验边界

本轮限于上述 23 项能力屏蔽与本地协议夹具。真实 RuoYi 有效 token 鉴权保持未验证；Windows 留到最后；Safari iframe DOM 移除反例与同包跨浏览器响应/iframe 矩阵另文验证。未重打归档，无推送、发布或 CI。

## 修订记录

| 版本 | 日期       | 修订内容                                                                                                  |
| ---- | ---------- | --------------------------------------------------------------------------------------------------------- |
| v1.0 | 2026-12-01 | 补齐同一冻结 alpha.12 在五版浏览器（Chrome 119/158、Firefox 124/161、Safari 27.2）共 115 项能力诊断复验。 |
