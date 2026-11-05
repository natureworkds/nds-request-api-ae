# R3-3：Fetch/Ky 与文档重定向协议验证记录

用途：保存 C39 论证时真正执行过的探针、原始结果和持久化后复验，供下一轮实现对照。**这些是原生协议与临时 Node 策略探针，不是新 AE SDK、CLI、生成 API、SSE 状态机、新包或 templ 验收。** 已确认算法见[重定向契约](../development/request-api-ae-redirect-policy-contract.md)，E26/AC-143–AC-154 仍待新实现本地验收，无 CI。

## 文档修订记录

| 版本 | 日期 | 修订内容 |
| --- | --- | --- |
| v1.0 | 2026-11-05 | 原样持久化临时探针原始 JSON，参数化并格式化复现脚本后重跑 Chrome/Node；保留两组版本/结果、源摘要和限制，区分已验证事实与未执行验收。 |

## 1. 环境和证据来源

全部时间按 Asia/Shanghai：原始论证在 2026-11-05 凌晨执行，持久化复验于同日执行。测试服务只绑定 127.0.0.1，三个随机端口代表 A/B/C 三个 origin；凭据、Cookie、请求体全部为 fixture-only 等虚构值，日志仅记录是否匹配和字节数。Chrome 使用新建隔离会话，无用户业务登录态；两轮测试服务和会话均已退出。

| 轮次 | Node | Chrome | Ky | 结果 |
| --- | --- | --- | --- | --- |
| 原始论证 | v22.22.2 | 156.0.8078.74 | 已安装 2.0.0 | 浏览器 22 个用例；Node 17 个用例，探针内断言及独立复核通过 |
| 仓库脚本复验 | v22.22.2 | 156.0.8078.80 | 已安装 2.0.0 | 浏览器 22 个用例；Node 17 个用例，探针与独立断言退出 0 |

使用 Playwright CLI 0.1.22 和本机现有 Chrome。本轮没有安装依赖；上轮包装器访问 npm 因 DNS 失败，转用本机已缓存的 CLI。两个 Chrome 小版本来自实际输出，不把它们说成同一浏览器二进制。探针只直接使用已安装 Ky，不导入 AE 产品源码；Node 策略是试验用最小模型，不作为 SDK 实现提交。

## 2. 真实观察到的行为

| 场景 | 浏览器/服务器观察 | 证据范围 |
| --- | --- | --- |
| manual，301/302/303/307/308，同源/跨源 POST | 10 种组合均返回 opaqueredirect、status=0、无可见 Location；服务器日志只有首跳 | 原生 Fetch 行为，不含 AE 安装或生成门面 |
| follow 跨源 307 对照 | 第二端点收到自定义 API key、23 字节 POST body 和匹配 Cookie；Authorization 被移除 | 同主机不同端口的跨 origin 对照；Cookie 不按端口隔离，不外推所有跨站 Cookie 都发送 |
| redirect:error | TypeError；没有第二跳 | 可安全拒绝，但不能仅靠这个异常识别重定向 |
| 跨源初始响应未满足 CORS | 简单 GET 首跳后为 TypeError；自定义认证头场景预检失败，实际 GET 未发出；目标均未收到跳转请求 | 不能据异常猜重定向/401；不是完整网络故障矩阵 |
| Ky manual 未加适配 | HTTPError/status=0 | 必须早于 Ky HTTP 错误处理识别 |
| 最终 Fetch 适配强制 manual | API_REDIRECT_BLOCKED；调用方传 follow 也没有第二跳 | 探针抛的是带 code 的普通 Error，不是已实现的 ApiAbortError/context/toJSON |
| 匿名 POST、SSE 风格 GET、带 query 的跳转目标 | manual 阻止第二跳 | SSE 用例只是 Fetch GET/Accept 行为，不包含 SSE parser、connect/重连或消费者终止 |
| 普通 200 JSON | 原正常返回保持 | 不证明 TypeScript 返回类型或 withResponse 端到端准确性 |

Node 17 个用例中，14 个访问本地 HTTP 夹具，覆盖五种默认拒绝、显式同源成功、跨源及 A→B→A 拒绝、userinfo/协议拒绝、循环/跳数、外部 ref 不重绑凭据和最终 URL 相对引用。另三项 HTTPS 降级、协议相对跨源、换端口只调用 URL 判定函数，**没有真实 TLS 服务**。通过不表示实现了完整解析器、来源授权、预算计量、引用图冻结或事务发布。

## 3. 文件、来源和可追溯性

| 文件 | 用途 |
| --- | --- |
| [redirect-fixture.mjs](./redirect-fixture.mjs) | 三个 loopback HTTP 端点及仅虚构值的服务器观察日志 |
| [redirect-browser-probe.js](./redirect-browser-probe.js) | Playwright CLI 回调，执行 22 个原生 Fetch/Ky 场景 |
| [redirect-node-probe.mjs](./redirect-node-probe.mjs) | 17 个独立读取策略场景及断言；不导入产品 |
| [redirect-assertions.mjs](./redirect-assertions.mjs) | 离线复核原始/复验 JSON，或复核新产生的探针结果 |
| [原始浏览器结果](./redirect-browser-probe-20261105.json)、[原始 Node 结果](./redirect-node-probe-20261105.json) | 从临时探针原样复制，未改字段值或伪造新 SDK 结果 |
| [复验浏览器结果](./redirect-browser-replay-20261105.json)、[复验 Node 结果](./redirect-node-replay-20261105.json) | 参数化/格式化后的仓库脚本重新实际运行所得，原始快照未覆盖 |
| [证据摘要](./redirect-evidence-20261105.json) | 原始临时脚本 SHA256、原始 JSON SHA256 及仓库复现脚本/四份结果的 SHA256；只保存文件名/安全元信息 |

仓库脚本把个人绝对路径和固定 /tmp 路径改为仓库相对定位及显式参数，格式化后重跑。原始源码摘要用于说明上轮证据来源，不将其冒充仓库脚本当前摘要；当前脚本和复验结果另外记录。

## 4. 如何复核与复现

工作目录为 nds-request-api-ae 仓库根目录，先按根 README 准备固定依赖，确认 node --version 为 v22.22.2。离线复核不发网络、不启动浏览器，预期输出 assertions:passed、22/17 及各自版本：

```sh
node docs/verification/redirect-assertions.mjs
node docs/verification/redirect-assertions.mjs docs/verification/redirect-browser-replay-20261105.json docs/verification/redirect-node-replay-20261105.json
```

离线通过仅证明保存的结果满足断言。需要重新产生结果时，终端一仍在仓库根目录：

```sh
mkdir -p /tmp/nds-redirect-reproduce
node docs/verification/redirect-fixture.mjs /tmp/nds-redirect-reproduce/origins.json
```

预期输出三个实际本地地址并持续运行。终端二在同一仓库根目录执行 Node 探针，待其结束后再启动浏览器探针；两者共用夹具日志，**不能并发运行**：

```sh
node docs/verification/redirect-node-probe.mjs /tmp/nds-redirect-reproduce/origins.json /tmp/nds-redirect-reproduce/node-results.json
```

预期 cases:17、allAssertionsPassed:true。浏览器复验还需要已有的 Playwright CLI 0.1.22、Chrome 和本地浏览器/端口权限；缺工具或权限时列为未验证，不把离线断言当作复验成功。以下命令使用已在 PATH 的 playwright-cli；本机实际调用的是已有缓存 CLI 的完整路径，没有新增全局安装。

```sh
redirect_repo="$PWD"
redirect_fixture_a=$(node -p 'JSON.parse(require("node:fs").readFileSync("/tmp/nds-redirect-reproduce/origins.json", "utf8")).a')
cd /tmp/nds-redirect-reproduce
playwright-cli -s=nds-redirect-reproduce open "$redirect_fixture_a/" --browser chrome
playwright-cli -s=nds-redirect-reproduce --raw run-code --filename "$redirect_repo/docs/verification/redirect-browser-probe.js" > browser-results.json
node "$redirect_repo/docs/verification/redirect-assertions.mjs" browser-results.json node-results.json
playwright-cli -s=nds-redirect-reproduce close
```

预期独立断言通过。浏览器控制台中的 CORS/重定向报错属于故意的负例；最终以结构化结果和服务器日志断言为准。测试异常也应关闭浏览器，并在终端一 Ctrl-C 停止夹具。不要覆盖日期快照；行为或依赖改变时追加带版本的记录。

## 5. 已验证和待验收边界

- **已验证**：本页所列版本的具体浏览器原生 Fetch/Ky 行为，Node 最小策略探针，以及持久化脚本能重新产生满足独立断言的 22/17 个结果。声明样本编译另在任务记录列明，不能与协议结果混算。
- **未验收**：新 AE 的最终适配不可绕过、公开 ApiError/序列化、准确生成类型、withResponse/batch、多实例、SSE/WS 生命周期与取消竞态、来源权限及预算、CLI 全引用冻结/无密落盘/事务保护、安装/新 tarball/templ、既定最低浏览器和 Firefox/Safari、真实 TLS/代理/Service Worker 边界。这些按 RD01–RD28/AC-143–AC-154/E26 实测。
- 探针不证明无限输入、任意网络时序或全部信息流无漏洞；首跳已经发出，阻断第二跳不保证业务未执行，也不能约束代理/Service Worker 内部自行请求。签名/格式/Markdown/离线断言通过均不提升 E26 状态，不进入 CI。

最小工具事件 V-RD-01：持久化后首次浏览器复验发现 CLI 0.1.22 不接受回调表达式经格式化产生的尾分号，报 Unexpected token ';'，尚未执行用例。改为格式化稳定的具名函数声明后，22 个用例与独立断言通过；此为探针工具输入问题，不是 SDK 缺陷，也未改写原始证据。后续修改回调需同样复验 CLI 入口。

## 6. 官方依据

浏览器 manual 响应过滤与 Location 不可读见 [Response.type](https://developer.mozilla.org/en-US/docs/Web/API/Response/type)；事后检查已晚于重定向见 [Response.redirected](https://developer.mozilla.org/en-US/docs/Web/API/Response/redirected)；原生 WS 握手使用 redirect:error 见 [WebSocket 标准](https://websockets.spec.whatwg.org/#opening-handshake)。固定历史 Ky 行为以本轮已安装 2.0.0 的实际探针为准，不用项目主分支 README 代表该版本。上述规范依据不能替代目标浏览器和新 SDK 验收。
