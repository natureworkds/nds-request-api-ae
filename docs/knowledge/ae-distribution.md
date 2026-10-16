# App Extension 双入口的最小分发验证

基线：create-quasar 5.0.32、Node 22.22.2、pnpm 10.29.2、app-vite 3.10.2 + 路径补丁、Quasar 2.35.0、Vue 3.5.34。

1. 官方生成器的 defaults 会触发安装，且没有 --no-install 选项。本地用固定版本同一 createProjectFolder 入口设置 install=false，先生成，再固定依赖和补丁。此导出属于版本绑定的内部创建入口，不能声称未来版本兼容。
2. CLI main 与应用 exports 分工：本项目 CLI 为 src/index.js；包根 exports 指向 dist/client/index.js 和声明。最小候选原为版本标记；当前源码已实现请求内核，完整候选已在Windows独立验收，Linux待执行。
3. exports 存在后，boot 的源文件子路径也必须显式导出；仅把文件放入 files 不足以让 Vite 解析。
4. 官方 TS CLI entry 在 workspace 内 prepare/build 可通过，但独立干净宿主首次 prepare 会由 jiti 读取尚不存在的 .quasar/tsconfig。JavaScript CLI + JSDoc/checkJs 保留类型约束并消除该循环。
5. 验证必须使用真实 tarball。当前 Windows 含空格、workspace 外宿主已从空 node_modules/.quasar 安装 JS CLI 候选并通过 prepare；最小候选独立 typecheck/build/dev/重复 invoke/uninvoke/remove 后构建及文件保留已通过；早期cmd尾部警告已用直接Node CLI在完整候选中复核，未再出现；Linux未验证。

证据：src/index.js、ae/package.json、ae/tsconfig.json、ae-independent-install/ae-independent-js-install 等实际日志。日志和候选 SHA-256 在工作区本地保存。

官方依据：[Index API](https://quasar.dev/app-extensions/development-guide/index-api/)、[Node package exports](https://nodejs.org/api/packages.html#package-entry-points)。具体 jiti 行为以固定 CLI 的 lib/app-extension/AppExtensionInstance.js 为准；不从 workspace 成功推断独立分发成功。

内核、包清单/LICENSE/NOTICE及Windows完整候选已有实测；权属、Linux/真实CI及发布身份待就绪。本记录不表示已发布 2.0.0。
