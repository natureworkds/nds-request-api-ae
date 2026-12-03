# Windows 验证工具与证据边界

用途：在 Windows 复用现有浏览器、资源和性能验证脚本时，避免把工具差异或输入错误记成 SDK 结论。版本 v1.4，2026-12-03。适用于 Node 22.22.2、pnpm 10.29.2 和冻结 alpha.13；换候选时必须重新核对归档与安装模块摘要。

v1.4修订：独立暖场先保存运行前测试进程、端口和容器数量，再由同一执行器顺序执行180秒暖场与原预算观察。暖场通过和后续观察失败分别留证，失败轮前的成功采样时长不等同于失败发生的精确时间。[本次实测](../verification/windows-alpha13-exclusive-warmup-20261203.md)。

v1.3 修订。用 Windows 浏览器访问 Docker 服务时，记录浏览器实际报告的版本、Docker 引擎系统和镜像 ID。本机已有的 Linux Node 镜像可以直接承载合成服务，仅挂载用例需要的文件并将端口发布到回环地址。这个组合覆盖 Windows 浏览器到 Linux 服务的路径。详情见[浏览器与 Docker 实测](../verification/windows-alpha13-browser-docker-20261202.md)。

Chrome 119 的长期采样实测返回 `usedSize` 与 `totalSize`。联合预算还需要 `backingStorageSize`。按实际返回字段保存样本，最终统计窗口缺少必需指标时标记为“数据不足”。使用 `browserExecutable` 可以在长测 profile 中选定具体浏览器，运行后通过 `run.json` 的 `browser.product` 核对。

v1.2修订：增加ETW消费尾部排空、内核对象复用、同四元组TIME-WAIT实证与独立.NET反证；工具构建错误与SDK结论分列。

## 原始规范与规范化基线

`.nds-api/baseline` 是 CLI 输出的规范化基线，内部引用可包含 `urn:nds-api:source:<id>#...`。它与原始 OpenAPI 文件的用途不同，不能直接改名当作普通本地文件再拉取。

本次性能输入没有单独保存原始服务响应，因此从既有完整基线构造本地自包含输入：仅把本文件的 `$ref` 前缀 `urn:nds-api:source:ruoyi#` 恢复为 `#`，其他值保持不变。先断言所有引用都属于该前缀；遇到外部引用必须停止。保存源文件摘要、派生文件摘要和替换次数，仍核对 288 路径、313 操作。该转换是输入准备，不是 SDK 放宽访问限制。

性能消费夹具调用 `full.auth.getCode`，配置必须按路径分组；误用单组生成 `full.default` 会被真实类型检查拒绝。保留错误目录，使用新目录重建，不修改类型断言来掩盖配置差异。

## SSE 就绪字节与精确长度

通常的跨浏览器 SSE 服务立即发送就绪注释；Firefox 需要正文到达后才交付 Fetch Response。精确输入分块探针则不能额外接收未计入预期的注释。`entry-matrix-parser-storage-v3.json` 显式设置 `initialSseByte:false`，只在 Chrome 执行该精确字节场景，原分块、消息大小和共享 backing 断言保持不变。它不证明 Firefox 的 headers-only 能建连。

`a`/`b` 单 LF 场景的预发送与控制确认继续统一计量。不能在 reader 中悄悄丢弃额外首帧以制造边界通过。首次失败和新目录复验结果见 [资源矩阵](../verification/windows-alpha13-rl-matrix-20261202.md)。

## 进程与结果

Windows 的测试服务通过 IPC 消息结束并等待 close，让服务先写完协议统计。仅在限时退出失败后终止本次拥有的 PID 树，禁止按浏览器或 Java 镜像名称批量终止。

生产入口使用已安装 Playwright 库控制实际浏览器，结果标明 `playwright-node`、浏览器版本及真实 JSON；旧 CLI 输出仍由原解析路径读取。不能把库调用伪装成执行过 CLI 的日志。

长观察记录的 JS/backing 窗口与浏览器 Network 记录分列。失败时保存有界原生错误诊断与服务端握手拒绝分类计数，不保存带票据的 URL；预期的取消/401 不能填满诊断后遮住最后一个实际错误。`API_NETWORK_FAILED` 本身不能说明责任在 SDK、浏览器或操作系统，需原生 WebSocket 对照及协议证据。

## 职责与复现

平台、资源收集器只读取并核对本次输出；资源判据沿用已审核的 44 行映射，不继承旧候选的状态。`record-windows-platform-v3.mjs` 与 `record-resource-matrix-v3.mjs` 分别负责平台套件和资源行，版本选择共用 `resource-matrix-candidate-v3.mjs`。入口性能仍由原构建、采样和预算收集器负责。

重新运行需新建输出目录，先准备再采样，终态后固定 SHA256。现有五版浏览器不替代缺少的 Edge 119、其他系统/架构或原始 2.0.0 兼容归档。具体结果见 [平台验证](../verification/windows-alpha13-platform-20261202.md) 与同名机器证据。

## 当前版本Edge与TCP故障定位（v1.1）

本机Edge158.0.4370.45可参与当前版本验证，已在默认配置重新通过23项真实SDK能力检查；不能据此补记Edge119最低版本通过。原生拆分把问题缩小到包含大消息发送的组合，Edge/Chrome均捕获TCP_CONNECT_ATTEMPT的os_error10060；尚未定位具体Windows/驱动原因，不把它自动包装为SDK版本缺陷或端口耗尽。见[实测与官方来源](../verification/windows-alpha13-edge-ws-20261202.md)。

将失败前诊断与浏览器停止后诊断分开，停止时出现的ECONNRESET不能倒推为建连原因。NetLog只对新测试浏览器采集，native-connect-errors仅输出回环TCP事件数字错误码，提取成功或JSON无效均删除原始文件；不保存URL、头或载荷。日志原始文件已删除，因此后续只能验证白名单摘要与采集代码，不能重新解析原始NetLog。

本机PacketMonitor的默认etl2txt输出是UTF-16LE，按BOM解码后实际只有系统跟踪头，回环包事件为0；不能把编码中的NUL或系统元数据计为包事件。40字节截断和端口过滤也不能保证一定能观察到该回环路径。

单进程TcpPortRandomizationWin禁用对照未解除故障，不作为解决方案。CDP助手保留显式诊断参数以复现负例，默认调用不带该参数。测试前后的PacketMonitor状态及过滤器必须核对，已有用户捕获不得接管。

## ETW与同四元组复用（v1.2）

本机Chrome和Edge取得同一四元组的`TIME-WAIT TCB`丢弃，随后约1秒RTO超时及`0xC00000B5`。独立.NET不加载浏览器/Node/SDK：1MiB发送后立即复用同四元组3次均达到5秒观察期限，小数据/新四元组/复位对照均连通。TIME-WAIT本身不必然阻塞，固定源端口50260/50465独立可用；不能把这些结果改写为“端口耗尽”或“SDK内存泄漏”。序号空间重叠仍是未抓包确认的解释。见[本轮证据](../verification/windows-alpha13-etw-20261202.md)。

内核ETW提供程序不能使用EnableTraceEx2的PID过滤器，按本轮进程及已知对象实时过滤，不保存原始ETL。停止会话后必须等待消费端排空再Dispose；读取`lost`与主动移除旧行的`discarded`时分别说明。关联必须限制最近一次request生命周期、PID与四元组，不能仅按内核地址摘要拼接历史。工具入口及固定依赖见[构建说明](../../scripts/windows-etw/README.md)。

编译依赖当前工作目录选择`global.json`；`dotnet build`用`RestoreLockedMode=true`，`--locked-mode`是restore选项。始终先等待编译终态，再以独立版本输出目录启动，保存实际加载DLL摘要；不能只保存后来磁盘上被覆盖的DLL。NuGet漏洞数据网络警告不等于编译失败，也不代表安全审计通过。

IPv6、另一个回环地址、探针Socket时间戳本轮均未解除故障。复位关闭只是因果对照；在正式压力中改变RST、消息大小或自动重试会改变验证语义。系统参数不先行修改，先以最小复现核对隔离环境/版本修正，再恢复同候选原预算观察。
