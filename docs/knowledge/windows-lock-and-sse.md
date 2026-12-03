# Windows 项目锁与 SSE 服务契约

用途：解释 alpha.13 对 Windows 并发 CLI 和跨浏览器 SSE 建连的处理方式。适用于本地文件系统、Node22 与支持 Fetch 流式响应的浏览器。版本 v1.1，2026-12-02。

## Windows 锁文件

项目锁允许多个进程使用独立票号竞争同一个项目。Windows 下其他进程读取期间，锁文件原子替换可能暂时报 EPERM；替换或删除交错时，读取也可能暂时报 EPERM。原实现立即失败，且读取异常被包装为 CLI_LOCK_UNKNOWN，掩盖了系统错误。

alpha.13 在 `project-lock-io.js` 定义唯一重试策略：仅 Windows 的 EPERM/EACCES/EBUSY，最多8次短等待，每次不超过10ms。读取、锁状态原子替换使用同一策略；每次重试重新校验路径，获取锁时重试计入原始总期限，并响应取消。永久权限错误到达上限后仍失败。普通输出、baseline和事务日志没有自动重试。

未知格式、JSON损坏、符号链接、所有权或版本不匹配均不被当作瞬时冲突。释放锁时重新确认当前记录确实属于本进程。取消或超时后的自有记录清理使用独立的短预算，以免信号已经取消导致无法清理；不按等待超时抢占活跃进程。

Windows 的句柄共享、删除等待语义见[微软文件接口](https://learn.microsoft.com/en-us/windows/win32/api/fileapi/nf-fileapi-createfilea)。当前定位确认了 EPERM open/rename，并未用内核跟踪区分具体句柄冲突和扫描软件介入，不能把所有 EPERM 都视为安全可忽略。

## SSE 首帧

SSE 是服务端持续发送文本事件的 HTTP 响应。本仓 SDK 是客户端，不负责部署真实后端。服务端应在响应头之后立即发送并刷新注释，例如 `: ready\n\n`。以冒号开头的注释不会产生业务事件。[SSE标准](https://html.spec.whatwg.org/multipage/server-sent-events.html)同时建议通过周期性注释保持连接。

本机最小对照证明 Firefox124/161 的 Fetch 会等待首个正文数据后才交付 Response；Chrome/Edge在仅响应头条件下即可交付。测试若等待 connect 完成后才允许服务端发第一段数据，会在 Firefox形成互相等待。发送首个注释解决该问题，SDK仍需收到真实Response并完成状态/认证检查后才能报告连接成功。

实际后端实施步骤：

1. 设置 `Content-Type: text/event-stream` 和不缓存响应的配置。
2. 建立连接立即写入并刷新 `: ready\n\n`，不等第一条业务数据。
3. 空闲时周期发送注释心跳；若有反向代理，确认其不缓冲首帧和后续事件。
4. 以浏览器实际收到Response、业务事件及断线回收为准，不能仅凭服务器flush方法返回断言成功。

验证服务 `serve-entry-runtime-v3.mjs` 的压力模式默认发送首帧，精确字节边界样例继续按预发送LF计量。精确输入分块的parser-storage探针显式关闭初始字节，以保持原始分块和消息大小断言；该探针只验证Chrome。显式 `initialSseByte:false` 同时保留headers-only负例，具体用途由profile说明。该负例在Firefox上应在原有期限内返回API_TIMEOUT；保留超时和取消保护，不能改成提前报告成功。需要模拟无数据停滞的测试不应启用周期心跳。

## 验证命令

在AE根目录，使用Node22.22.2/pnpm10.29.2：

```powershell
pnpm test:rebuild
# 必须提供独立安装候选的宿主，内含vendor/request.tgz；浏览器使用实际路径。
pnpm test:sse-handshake '<宿主目录>' firefox '<Firefox目录>'
pnpm test:sse-handshake '<宿主目录>' chrome '<chrome.exe路径>'
```

SSE专项重新审计归档及安装模块，真实编译探针并运行浏览器。它核对注释不交付为业务事件、立即/延迟首帧、Firefox静默超时和活动SSE归零。实际结果与新候选摘要见后续验证记录，本文不替代候选或跨平台验收。

## 修订记录

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.1 | 2026-12-02 | 区分精确输入分块探针与Firefox headers-only负例；引用Windows工具证据边界。 |
| v1.0 | 2026-12-02 | 记录Windows锁重试边界、后端SSE首帧/心跳要求与真实验证入口。 |
