# Windows 本机连接事件跟踪

版本 v1.0，2026-12-02。用途：对本轮拥有的浏览器、网络子进程及 Node 服务收集 Windows 事件跟踪（ETW）元数据，定位 TCP 建连失败。它不属于 SDK，不参与发布归档，也不能代替正式长观察。

## 前提与构建

需要 Windows 管理员令牌、.NET SDK 10.0.301，以及固定的 Microsoft.Diagnostics.Tracing.TraceEvent 4.0.2。SDK 选择按当前目录查找 `global.json`，因此在本目录执行构建。依赖和编译中间文件只写仓库 `.workbuddy`；已经使用的构建输出不要覆盖。

```powershell
# 在仓库根目录执行；这里只准备构建目录和进程环境，不修改系统网络配置。
$repo = (Get-Location).Path
$env:DOTNET_CLI_HOME = "$repo\.workbuddy\etw-build\dotnet-home"
$env:NUGET_PACKAGES = "$repo\.workbuddy\etw-build\packages"
$env:DOTNET_CLI_TELEMETRY_OPTOUT = '1'
Push-Location scripts\windows-etw
try {
  dotnet build NativeEtw.csproj -c Release -p:RestoreLockedMode=true `
    "-p:BaseIntermediateOutputPath=$repo\.workbuddy\etw-build\obj\" `
    -o "$repo\.workbuddy\etw-build\v1"
  if ($LASTEXITCODE -ne 0) { throw 'Build failed' }
} finally { Pop-Location }
```

预期生成 `NativeEtw.dll`。先等待命令终态，再开始探针。NuGet 的 NU1900 表示漏洞元数据未取到，不能把它报告为依赖安全检查通过。本机实际构建成功，但该网络警告仍存在。

## 执行与停止

在 AE 根目录使用固定 Node22.22.2，沿用 `verify-native-ws-pressure-v3.mjs <profile.json>`。每个 profile 必须使用新的 `.workbuddy` 输出目录；`traceEventTool` 指向上面生成的 DLL。`etwRelisten:true` 在开始压力前重建本轮监听器，便于收集监听事件；原始默认 profile 不启用这些诊断选项。

Node 握手层使用本轮浏览器根 PID 找到自己的网络子进程，传给收集器。会话名为随机 `NdsWs-...`；停止时先停止并刷新会话，等待消费端排空，再释放对象。异常收尾仅可停止本轮已知会话，不能停止其他跟踪。

内核提供程序不能使用 EnableTraceEx2 的 PID 范围过滤器，因而采用实时消费端过滤：无关事件在内存中丢弃，不写原始 ETL。仅保留拥有进程的数值状态、回环地址/端口和加盐对象摘要，不保存 URL、票据、头、载荷或外部 IP。最多保留最后 20,000 行，`discarded` 是主动丢弃的旧行；它与 ETW 的 `lost` 不同。`lost=0` 不能证明完整运行历史仍在。

`analyze-native-etw-v3.mjs` 只关联同 PID、同四元组和同一最近连接生命周期；内核 TCB（TCP 连接控制块）及 AFD endpoint 地址会被复用，不能把同一摘要的所有历史拼为一次连接。缺少 request 时明确不关联。`native-etw-analysis-v3.test.mjs` 覆盖地址复用、后台错误、无地址丢弃事件与 AFD 生命周期边界。

本轮 [实测报告](../../docs/verification/windows-alpha13-etw-20261202.md) 保存工具构建摘要、有效/无效尝试和证据限制。官方依据：[ETW 过滤器限制](https://learn.microsoft.com/en-us/windows/win32/api/evntprov/ns-evntprov-event_filter_descriptor)、[微软 TCP 排查](https://learn.microsoft.com/en-us/troubleshoot/windows-client/networking/tcp-ip-connectivity-issues-troubleshooting)、[TraceEvent 官方包](https://www.nuget.org/packages/Microsoft.Diagnostics.Tracing.TraceEvent/4.0.2)。
