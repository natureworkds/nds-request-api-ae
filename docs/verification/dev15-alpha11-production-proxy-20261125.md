# DEV-15 · 同包生产反向代理验收

同一 alpha.11 的 Naive UI 和 Ant Design Vue 生产页面通过本机 Apache 反向代理访问真实 RuoYi。两套各 3 次上游请求，缺凭据检查各 0 次发网；原始 HTTP 200 / 业务 401 与宿主 AUTH_REJECTED 提示均已核对。

机器记录位于同级 nds-web-templ 的 docs/verification/dev15-alpha11-production-proxy-20261125.json，SHA256 为 `a7f2ca37634e33ac3f53cd797b894ba3330920c1cca8ce2603c843eab3d94c36`。浏览器、Apache 与上游 HTTP 状态及生产文件摘要逐项对应。有效 token、外部 TLS/网关及 Windows 继续待验。

## 修订记录

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.0 | 2026-11-25 | 登记两个生产宿主的代理调用与错误提示。 |
