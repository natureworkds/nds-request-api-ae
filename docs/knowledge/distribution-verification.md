# 独立分发验收与协议重试经验

2026-10-16，Node 22.22.2/pnpm 10.29.2/app-vite 3.10.2/ky 2.0.0。升级后失效重验。

- CLI 与浏览器入口分别验：main 的 JS 不等待首次 prepare 生成的 tsconfig，ESM/声明只能依赖真实 tarball；boot 子路径显式 exports。根 prepare 先 build client 再准备 playground。
- 包根/core/sse/ws 必须在 workspace 外宿主自己的 node_modules 解析。含空格路径、实际协议/CSP/HMR、invoke 幂等、uninvoke 留包、remove 用户文件摘要及共享依赖比“构建成功”覆盖更多边界。
- 测试 consumer 的迁移由驱动显式执行；不能以 uninstall 删除用户代码来造成功卸载。直接 Node CLI 避免 Windows cmd 包装层对执行链的误判。
- 格式化 CLI/README/package metadata 也会改变 tarball SHA。冻结供给后保持同 archive：CI 一次打包，双平台下载并校验，不能只比较版本字符串。
- ky 2.0.0 将实际网络故障包装为 NetworkError；只识别 TypeError 会漏掉 GET 重试。真实拒绝连接先红后绿；未因此放开 POST/上传默认重试。
- WS 的 onopen 立即清重试预算，会使“握手后立刻关闭”无限重连。以实际消息/心跳应答作为恢复证据，连接未稳定时预算仍递增；真实 WS 服务回归先红后绿。
- 官方 playground 的 CSP 不允许任意跨端口请求；测试采用同源 /protocol 代理到 mock，不关闭浏览器安全策略。浏览器实际观察连接在 destroy/HMR 后归零。
- 验证程序也要看公开接口/序列化事实：版本单/双引号不代表值不同；NdsAPI 没有公开 name 属性。审计脚本错误与运行时缺陷分别记忆，不靠修改 SDK 迎合错误断言。

证据：tests/http.test.ts、tests/streams.test.ts、tests/browser-runtime.mjs、scripts/distribution、.github/workflows/quality.yml；日志 delivery-runtime-tests / formatted-shared-archive 等。官方：[ky v2 README](https://github.com/sindresorhus/ky/blob/v2.0.0/readme.md)、[SSE](https://html.spec.whatwg.org/multipage/server-sent-events.html)、[WebSocket](https://websockets.spec.whatwg.org/)、[Node exports](https://nodejs.org/api/packages.html#package-entry-points)。

2026-10-18 补验：利用已有 Docker Desktop/WSL2，源码只读挂载后复制进一次性 Linux 容器，使用 Node 22.22.2/pnpm 10.29.2 安装自身依赖；与 Windows 相同 SHA256 的 tarball 完整生命周期通过。不要复用 Windows node_modules 或将 Docker 引擎访问拒绝误记为未安装。OpenCode 桌面版可有不在 PATH 的内置 CLI，需检查实际安装位置；版本可读取不等于规则已生效。环境、命令、证据与未验收项见 [本轮记录](../verification/environment-20261018.md)。换版本/环境后重验。
