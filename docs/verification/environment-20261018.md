# 2026-10-18 环境补验结果

本次利用已安装的 Docker Desktop 与 WSL2，完成固定 Node 22.22.2、pnpm 10.29.2 的 Linux 容器验收。无需用户另装 Linux 测试机；公开发布仍需完成原有门禁。

最新结果：用户已明确批准约定的模型外发只读验证；Codex 根/子目录两个独立会话实际完成，AE 子目录检索 MEM-0003 正确；OpenCode 新增政策情景复核完成。Cursor 受自动化输入限制未能提交提示。以下“待授权”属于之前快照，详见 [原生工具记录](native-tools-20261018.md)。

同日后续：请求包 --worktree 元数据预检、候选 SHA256/包入口审计和 4 个新增提交的规范检查通过；修正上一轮生成的 Linux 摘要格式。宿主生成器测试的 Windows 长短路径断言已修复，Windows 默认临时目录、Linux 均 4/4。Cursor 本地工程已通过 CLI 打开，但未提交模型提示。新的 Codex 只读会话被自动审批拒绝，原因是向外部模型发送私有项目文件缺少具体内容与目的地授权；未执行被拒绝的会话或借其他工具绕过。两仓库完整原生模型场景保持待授权，不能记作全部通过。细节及精确待授权内容见宿主同名记录的“同日后续补验”。

- Linux：frozen 安装、19 项运行时、公开/CLI/playground 类型、6 项治理回归、治理检查和构建通过。
- 使用 Windows 验收的同一 SHA256 候选包，独立含空格宿主安装、exports/types、重复 invoke、浏览器 HTTP/SSE/WS、销毁/HMR、uninvoke 留包、remove 后文件/共享依赖保留及构建通过。
- Windows：本次 19 项运行时、6 项治理回归、类型及治理检查通过；沙箱内回环网络失败后获准沙箱外重跑成功。
- OpenCode 2.0.28：使用桌面版自带 CLI，在 ae 子目录新会话读取上级入口及详细 MEM-0003，能指出独立次数为三次、根因未知。只读任务通过不等于全部治理情景完成；自动注入来自模型自述，部分 AR 编号叙述不准确，需按源码核对。
- Cursor 3.24.18 已实测安装与界面启动，规则加载未完成：Computer Use 无法可靠定位文件夹对话框控件。Codex 根/模块独立会话本轮未测，不能宣称三工具全部通过。
- GitHub 托管 CI、registry 安装、npm/OIDC 发布未执行；本次不创建远端、不 push、不发布。

机器可读结果见 [Linux 摘要](acceptance-linux.json)、[工具加载结果](tool-loading.json)。详细命令、失败处理、宿主双库/生成器及性能见工作区 nds-web-templ/docs/verification/environment-20261018.md；原始证据在工作区 .workbuddy/nds-execution/environment-20261018/。

Linux 容器源码只读挂载后复制执行，已自动移除；写回本机的是完整命令日志与结果摘要，容器内截图/trace/生成工程未归档。Docker Desktop 保持运行。复核需固定工具版本及现有 Docker 引擎，不能把后续托管 CI 或发行记作已通过。
