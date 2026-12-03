# Windows 浏览器版本与 Docker 服务对照

版本 v1.1，2026-12-03。修订补入长测终态、三组真实SDK结果和缺失指标修正。验证于2026-12-02开始，在同一台 Windows 主机上使用独立浏览器资料目录。Docker Desktop 使用本地 Linux x86-64 引擎 29.10.1 和已缓存的 Node 22.22.2 镜像。Hyper-V 查询返回零台已注册虚拟机，Windows 沙盒处于禁用状态。

| Windows 浏览器 | 合成服务运行位置 | 原生压力结果 |
| --- | --- | --- |
| Edge 158.0.4370.33 | Windows | 成功握手 394 次后，第 16 轮建连失败。NetLog 记录 Winsock 10060 |
| Chrome 119.0.6045.105 | Windows | 150 轮通过，3900 次握手 |
| Firefox 124.0 | Windows | 150 轮通过，3900 次握手 |
| Firefox 161.0 | Windows | 150 轮通过，3900 次握手 |
| Edge 158.0.4370.45 | Docker Linux | 成功握手 126 次后，第 5 轮的第 3 个数据连接失败。服务端拒绝 0 次，活动连接归零 |

每组都调用已有的浏览器压力函数，沿用 150 轮目标、每轮 26 次连接以及原收发大小。Firefox 通过本轮页面执行相同函数并上报结果。Edge 旧补丁的版本由浏览器自身报告。Docker 对照只挂载运行所需的合成服务和 ws 依赖。Windows 浏览器通过 Docker Desktop 发布在本机回环地址的端口访问容器。此组观察到浏览器 WebSocket 错误，具体底层错误码未采集。[Docker 端口转发说明](https://docs.docker.com/desktop/features/networking/)

## 冻结候选与测量方法

Chrome 119 SDK 长测复用上一轮已构建的 alpha.13 生产文件和安装目录，各组使用新的输出目录。正式设置为每组暖场 180 秒、采样 720 秒。首次建依赖目录联接遇到拒绝访问，两次启动在读取 profile 时退出。其日志以 `formal119-` 开头。依赖准备成功后实际执行的结果以 `chrome119-sdk-` 开头。

Network 开启组在暖场报 `API_NETWORK_FAILED`，浏览器记录 `ERR_ADDRESS_IN_USE`。服务端累计 2005 次 HTTP、1375 次 WS 握手，活动 HTTP、SSE、WS 均归零。本次未取得将该错误关联到 TIME-WAIT 的 ETW 数据。上一轮相同主机的证据见[连接超时诊断](windows-alpha13-etw-20261202.md)。

Chrome 119 的 CDP 堆采样只返回 JS 的 usedSize 和 totalSize。本轮给窗口计算补上缺失指标判定，并用这一规则重新核对保留的样本。旧判定器的输出保留在原始运行目录。首次 Docker 原生对照与 Chrome 119 从未开启 Network 组的暖场曾在同一主机上同时运行，因此这个组不适合进行排他性能比较。

## 长测终态与 SDK 对照

Chrome119 从未开启 Network 组完成252轮暖场，实测180621.70ms，继而完成1011轮正式观察，实测720064.62ms。全程47994次HTTP、32838次WS握手，三份堆快照已保存，活动HTTP/SSE/WS均归零，浏览器和服务停止。两个固定窗口重新计算均为 `insufficient-observation`，原因为 `missing-heap-metric`。所有1011份样本的 backingStorageSize 都缺失，联合内存预算保持未验证。原始运行使用修正前的判定器，因此原始JSON仍保存当时的 `not-stable-in-window`，本次机器记录另外保存重算结果和运行时源码快照。

| Windows 客户端与服务组合 | SDK 循环 | HTTP | WS 握手 | 活动 HTTP/SSE/WS |
| --- | ---: | ---: | ---: | --- |
| Firefox124 → Windows Node | 12 | 456 | 312 | 0/0/0 |
| Firefox161 → Windows Node | 12 | 456 | 312 | 0/0/0 |
| Firefox161 → Docker Linux Node | 12 | 456 | 312 | 0/0/0 |

三组均使用已有alpha.13生产bundle，核对真实配额拒绝、消费者限制、SSE大小与静默关闭、WS接收超限、发送排空/超限以及HTTP/SSE/WS共享认证恢复断言。每轮断言38次HTTP、26次WS握手及资源归零。容器组把已有协议夹具复制到只读挂载目录，将监听地址设为容器内可发布地址，使用本机回环9560/9561端口。本轮临时容器均由执行器停止并自动删除。

本轮修改长测执行器，允许通过profile的 `browserExecutable` 选定已安装浏览器。窗口判定增加缺少JS或backing storage指标时的“数据不足”状态。8项窗口回归通过，包括新增的旧CDP缺字段反例。候选、生产文件、实际浏览器版本及证据摘要见[机器记录](windows-alpha13-browser-docker-20261202.json)。

当前 Docker 提供 Linux 服务端验证路径。Windows操作系统版本对照仍需要另一个Windows环境。Edge119最低版本、双组完整长期内存预算、自然GC/RSS和完整平台验收继续待验。执行器、原生回环函数、Firefox适配页和容器夹具的实际文件摘要均保存在机器记录，原始失败目录保留。

最终15项相关回归通过，治理硬门禁通过并保留4项已有拆分提示，差异空白检查通过。69个客户端模块及123个CLI文件与冻结alpha.13归档逐字节一致。同级templ仓库干净。本轮端口9560/9561/9562监听清理完成，收尾记录和最终核对保存在本地 `.workbuddy/windows-version-comparison-01/`。
