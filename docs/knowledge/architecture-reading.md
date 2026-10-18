# 从图解理解请求扩展

适用：第一次阅读独立请求包，或需要理解它怎样接入宿主。源码基线为 0dfd442bc4a7672e2dffe4c5661f1ec1606b4f03；升级入口、协议或生命周期后重新追踪。

本次与宿主一起生成了四张 Archify 图，入口放在配套仓库 nds-web-templ/docs/architecture/index.html，新手指南在同目录 README.md。当前工作区入口完整路径为 F:\frameupdate\nds-web-templ\docs\architecture\index.html。只下载本仓库时需另取宿主的图解目录；本页不依赖跨仓库相对链接。

优先阅读“插件接入时序”和“HTTP 内部时序”：

- ae/package.json 的 main 面向 Quasar CLI，exports 面向浏览器。先看 ae/src/index.js，再看 ae/src/runtime/boot.register.ts；后者只提供版本标记，不自动初始化业务实例。
- 初始化由宿主显式调用 init；销毁接宿主卸载和 HMR。入口见 ae/src/client/runtime.ts。安装、构建和运行是不同阶段。
- HTTP 从 ae/src/client/http.ts 进入 core/api.ts，经过并发队列、可选策略与 transport.ts，最后由 response.ts 解析/解包；失败和取消的处理不同。
- SSE/WS 按需显式创建与连接，不随首屏自动发生。示例和资源归属见 [请求运行时契约](request-runtime.md) 与 [包 README](../../ae/README.md)。

验证：四图通过 Archify 3.1.0 的源码溯源、严格产物检查和真实 Chrome 浏览器检查。原始记录、固定提交、分发校验与视觉审阅说明都在宿主图解目录的 evidence 中；这是文档验证，不代表本次重跑了协议测试或公开发行验收。
