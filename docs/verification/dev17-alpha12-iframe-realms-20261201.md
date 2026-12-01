# DEV-17 · alpha.12 跨浏览器同源 iframe 与重连销毁复验

本轮使用同一冻结 `3.0.0-alpha.12`（SHA256 `f612f3387fc3ec71e0f019d378a65e4eb35a06ca20f58908b4354fd931826590`），复用已安装含空格 SSR 宿主（`.workbuddy/platform-alpha12-ssr-20261126/SSR host with spaces`），在 `tsc --strict`（`skipLibCheck: false`）通过与 69 个客户端模块摘要核对后构建 ES2022 生产 bundle，并在 macOS 五版真实浏览器完成同源 `iframe` 实例隔离、共享 SSE/WS 订阅释放、DOM 移除对照、重连期间消费者卸载与 `ticket` 在途销毁全部 4 组场景。5 版浏览器全部单次跑通（每版 19 次生成 HTTP、10–11 次 SSE GET、11 次 ticket POST、9 次 WS 升级，合计 95 次 HTTP、53 次 SSE GET、55 次 ticket POST、45 次 WS 升级），结束时所有服务端活动 HTTP/SSE/WS 与待结算 ticket 均为 0。[机器证据](dev17-alpha12-iframe-realms-20261201.json)保存每版详细阶段记录与原始回执摘要。

## 五版浏览器实测结果（macOS arm64 / Node 22.22.2）

| 浏览器                | 构建 / UA 标识                             | 协议 HTTP / SSE / ticket POST / WS 升级 | 四组套件               |            结束活动数 |
| --------------------- | ------------------------------------------ | --------------------------------------: | ---------------------- | --------------------: |
| Chrome 158.0.8127.89  | `HeadlessChrome/158.0.0.0`                 |                        19 / 11 / 11 / 9 | 全部通过               | HTTP 0 / SSE 0 / WS 0 |
| Chrome 119.0.6045.105 | `HeadlessChrome/119.0.0.0`                 |                        19 / 10 / 11 / 9 | 全部通过               | HTTP 0 / SSE 0 / WS 0 |
| Firefox 124.0         | BuildID `20240311145044`                   |                        19 / 11 / 11 / 9 | 全部通过               | HTTP 0 / SSE 0 / WS 0 |
| Firefox 161.0         | BuildID `20261118180411`                   |                        19 / 10 / 11 / 9 | 全部通过               | HTTP 0 / SSE 0 / WS 0 |
| Safari 27.2           | `Version/27.2 Safari/605.1.15`（直接打开） |                        19 / 11 / 11 / 9 | 1/1 单次通过（见边界） | HTTP 0 / SSE 0 / WS 0 |

四组场景覆盖：

1. **显式绑定与实例隔离（`result`）**：父页面与同源 `iframe`（独立 realm）双向调用 `createGeneratedApi(instance)` 与专属实例，A 取消并销毁专属实例后 B 继续可用，重挂载产生新实例 ID，`structuredClone` / `postMessage` / 序列化伪描述符与未初始化默认门面均按契约拒绝且零发网。
2. **共享 SSE/WS 消费者释放（`streams`）**：多同源 `iframe` 共用同一物理 SSE/WS 连接时，A 显式释放后 B 继续收发；最后一个实际订阅释放后物理连接关闭。仅移除 DOM 而不释放订阅的对照组保持显式生命周期边界，父实例销毁后资源归零。
3. **DOM 移除与在途 HTTP（`httpDom`）**：无 `signal` 与子页面 `signal` 两组对照确认仅移除 DOM 不隐式取消请求；父实例调用 `destroy()` 后剩余请求返回 `API_ABORTED` 且本次观测两端资源与活动连接归零。
4. **重连与 ticket 在途销毁（`reconnect`）**：共享 SSE/WS 进入重连阶段后，A 释放时 B 恢复收发、全部释放则取消重连；等待期间销毁父实例立即中止读取/发送；`ticket` 响应头到达前或部分响应体到达后销毁父实例均中止传输且无新增握手。

> [!IMPORTANT]
> Safari 27.2 本次 `1/1` 直接模式单次全过，但 `3.0.0-alpha.11` 上“仅移除同源 `iframe` DOM、未显式中止请求”场景曾出现 2 次清理超时与 1 次通过的间歇性反例（见[Safari 局部验证与反例](dev17-alpha11-safari-realm-20261126.md)与[Safari 同页正式路径](dev17-alpha11-safari-supported-20261126.md)）。本次未修改 SDK 源码或推断根因已变更，Safari 正式支持边界仍以显式同页卸载与主动取消为准。

## 复现与挂载清理

运行前对 Firefox 124.0 / 161.0 本地 DMG 仅以只读方式挂载；全部浏览器跑完后已立即卸载两份磁盘镜像并核对 `mount | grep firefox-rl30` 为空。

```sh
host=".workbuddy/platform-alpha12-ssr-20261126/SSR host with spaces"
node scripts/verify-alpha12-iframe-realm-v3.mjs "$host"
node scripts/verify-alpha12-iframe-realm-v3.mjs "$host" ".workbuddy/chrome119-20261125/extracted/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing"
node scripts/verify-alpha12-iframe-realm-v3.mjs "$host" --firefox .workbuddy/firefox-rl30-20261125/mount-124.0/Firefox.app
node scripts/verify-alpha12-iframe-realm-v3.mjs "$host" --firefox .workbuddy/firefox-rl30-20261125/mount-161.0/Firefox.app
node scripts/verify-alpha12-iframe-realm-v3.mjs "$host" --safari-direct
node scripts/record-alpha12-iframe-realms-v3.mjs
```

## 未验边界

本轮限于本机同源 `iframe` 固定夹具；跨源 `iframe`、真实 RuoYi 有效 token 鉴权保持未验证；Windows 留到最后；Edge 与 Safari 17.4 本机无环境。未重打归档，无推送、发布或 CI。

## 修订记录

| 版本 | 日期       | 修订内容                                                                                                                                                                                 |
| ---- | ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| v1.0 | 2026-12-01 | 完成同一冻结 alpha.12 在五版浏览器（Chrome 119/158、Firefox 124/161、Safari 27.2）的同源 iframe、共享流、DOM 对照与重连销毁复验；明确 Safari 历史 DOM-only 间歇边界并卸载 Firefox 镜像。 |
