# DEV-16 · alpha.11 在 templ 的同包复验

AE 实现提交 `1be13a1`，templ 接入提交 `8306788185b3089ac14b757f759b48ec8e9a0890`，归档 SHA256 为 `55dbee45ed2f32efcbd19243aa26128ec3373c5431adc9c3f76e4a83dcf1e850`。templ 仓库在 `docs/verification/request-api-alpha11-20261124.json` 保存每个页面的请求、结果、安装模块及命令摘要，记录文件 SHA256 为 `e4472361b753ed253f91d24b4ae417a0189ba87fa5a11743728769ae9a1da324`。

- Node 22.22.2 / pnpm 10.29.2 在实际 templ 冻结安装，核对全部 69 个客户端 JS。demo、ruoyi 仅用已采用基线重新生成。6 份基线、9 个 TypeScript 生成文件与 Git 起点一致，manifest 更新了工具信息。
- 两项类型检查、Naive UI 和 Ant Design Vue 生产构建及生成器 6 项通过。Chrome 157.0.8103.80 加载两份独立生产产物，每套通过 8 项 UI 测试。每套另有 4 次 GET，分别验证业务数据、带状态和响应头的完整响应、带字段提示的 422 错误、29 B 文件下载，服务端均未收到认证头。
- 仅测试 templ 时，浏览器脚本直接校验本次 templ 构建记录与 vendor 归档，独立宿主会话属于单独验证路径。两组生成的 Vue 影响分析提示 HOST_VUE_CHECKER_PENDING；ruoyi 还报告 CLIENT_TYPE_PROBE_LIMIT。
- RuoYi 的本机 8080 端口拒绝连接，真实鉴权未验证。RL13/14/33 的资源结果见[独立候选实测](dev16-alpha11-rl33-20261124.md)。本轮未执行 templ 联合压力、完整资源和平台矩阵。

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.0 | 2026-11-24 | 记录同一 tarball 的双宿主 UI 调用、提交和证据摘要。 |
