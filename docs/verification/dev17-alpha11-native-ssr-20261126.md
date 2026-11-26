# DEV-17 · 四个本机浏览器的 SSR 客户端接入

同一 alpha.11 在 Safari 27.2、Firefox 124.0、Firefox 161.0 和 Chrome 119.0.6045.105 完成 SSR 开发与生产双模式验证，共 8 个通过场景、48 次协议 HTTP 和 8 次 WS 握手。每个场景结束时服务端活动 HTTP/SSE/WS 均为 0。[逐阶段结果与首轮失败](dev17-alpha11-native-ssr-20261126.json)

SSR 指服务端先渲染 HTML，再由浏览器接管页面。本轮验证宿主只在浏览器初始化 AE 和调用业务 API。服务端预取业务数据仍在首期范围外。

## 同包和观测方式

复用[原含空格路径的独立宿主](dev17-alpha11-platform-20261125.md)，运行本机 Node 22.22.2、pnpm 10.29.2、macOS 26.7.3。归档 SHA256 为 `55dbee45ed2f32efcbd19243aa26128ec3373c5431adc9c3f76e4a83dcf1e850`。每轮重新比对 69 个已安装客户端模块，启动 Quasar SSR 开发服务器与此前构建的生产服务器。未重做安装、生产构建或生成类型检查；这些步骤的来源仍为原宿主记录。

浏览器经本机 9570 观测代理访问 9572 的 SSR 服务。代理提供同源外部观测脚本，读取宿主已有检查页面的状态、错误、警告和结果，再向本轮回环服务报告。请求业务数据仍由实际自动 boot 与生成 API 完成。生产 CSP 原样保留；后两轮为观测 HTML 增加 no-store 并移除其 ETag，避免缓存影响，原始 HTML 摘要和生产入口摘要保存在机器记录中。

## 八个场景的共同结果

| 观察点 | 各浏览器的开发、生产模式 |
| --- | --- |
| Node 安全导入 | 7 个 SDK 入口和 4 个生成入口可导入。默认实例 uninitialized，凭据读取 0、I/O 0；服务端尝试创建实例报 API_PLATFORM_UNSUPPORTED。 |
| 服务端 HTML | HTTP 200，含 uninitialized 和 server-rendered，未序列化测试凭据或实例 ID。获取 HTML 前后，协议服务的业务请求计数未增加。 |
| 浏览器接管 | 默认实例 ready；宿主 configure 执行 1 次，合成凭据读取 5 次。普通 SSR 宿主使用自动客户端 boot。 |
| 实际调用 | 默认生成 API、显式实例工厂、withResponse 和 http 门面均取得预期数据；422 错误体通过生成错误模型识别；SSE 收到标记，WS 完成回显。 |
| 诊断和关闭 | 观测到的 JavaScript 异常、未处理拒绝和 console 警告/错误均为空。每模式 6 次协议 HTTP、1 次 WS 握手；流释放后服务端活动 HTTP/SSE/WS 均为 0。 |

浏览器原生网络面板的预期 422 资源提示不属于上述 console 方法采集，不能据此声称所有浏览器日志完全为空。凭据为本地合成样本，真实 RuoYi 有效 token 鉴权保持未验证。

## 首轮失败与修正

Safari 首轮开发模式通过，生产模式等待报告超时。实际生产响应的 CSP 包含 `script-src 'self'`，拦截了探针的内联观测代码。已保存响应头、代理 HTML 摘要和首轮结果。

将观测脚本改为同源外部文件后，Safari 双模式完成，随后 Firefox 124、161 和 Chrome 119 双模式均完成。未修改宿主生产 CSP 或更换 SDK。Firefox 复用了本机已下载并重新校验、签名验证后只读挂载的浏览器镜像，版本及 BuildID 来自实际进程报告。

## 复现与未验证范围

在 AE 根目录使用 Node 22.22.2、pnpm 10.29.2，保持 9560、9561、9570、9572 空闲。Firefox 参数指向已核对的真实 Firefox.app；CHROME119 指向本机最低版可执行文件。

```sh
prepared=.workbuddy/platform-alpha11-ssr-20261125/prepare.json
pnpm test:ssr-native "$prepared"
pnpm test:ssr-native "$prepared" --firefox .workbuddy/firefox-rl30-20261125/mount-124.0/Firefox.app
pnpm test:ssr-native "$prepared" --firefox .workbuddy/firefox-rl30-20261125/mount-161.0/Firefox.app
pnpm test:ssr-native "$prepared" --chrome "$CHROME119"
```

每轮创建独立输出目录，保存启动日志、原始 HTML 和 result.json。Safari 使用直接打开原生浏览器并由页面报告的方式，当前 WebDriver 未开启的记录继续保留。

本轮只覆盖上述四个实际版本及固定 SSR 样例。Safari 17.4、Edge、其他平台的 SSR、其余平台的能力屏蔽和分页/下载等 E13/AC-26–AC-30 组合仍待验；Windows 留到最后。Safari iframe 透明 DOM 移除的[原始反例](dev17-alpha11-safari-realm-20261126.md)及[后续取消诊断](dev17-alpha11-safari-supported-20261126.md)继续保留，根因未确认。DEV-17 开发中。

分页与文件的后续固定样例见[五版响应验证](dev17-alpha11-browser-responses-20261126.md)，完整平台范围继续待验。

## 修订记录

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.2 | 2026-11-26 | 关联后续五版分页、文件及完整响应固定样例。 |
| v1.1 | 2026-11-26 | Safari/Firefox 能力诊断已在[后续固定样例](dev17-alpha11-native-capabilities-20261126.md)补验，完整平台仍待验。 |
| v1.0 | 2026-11-26 | 登记四浏览器、八场景的 SSR 客户端验证及内联观测被生产 CSP 阻止的首轮失败。 |
