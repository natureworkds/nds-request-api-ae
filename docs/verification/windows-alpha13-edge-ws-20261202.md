# Windows Edge 与原生 WS 压力拆解

版本 v1.0，2026-12-02。本机 Edge158.0.4370.45 可以参与验证，本轮默认配置重新通过同一冻结alpha.13的23项真实SDK能力检查，17HTTP/4WS，活动连接最终为0。它不替代缺少的Edge119最低版本验证。

## 本轮实际结果

共18个独立原生对照，2通过、16失败。通过的是Chrome158与Edge158仅接收组，各150轮、3900次连接。加入大消息发送后，未暂停、暂停、排空后关闭、禁用HTTP复用、服务端主动关闭及单进程端口随机化开关对照均未建立可持续通过。诊断配置结果不计为默认浏览器验收。

| 对照 | 结果 | 完成轮/目标轮 | 成功握手 | 最后阶段 |
| --- | --- | ---: | ---: | --- |
| edge-combined | 失败 | 23/150 | 575 | occupancy-15-3 |
| chrome-receive | 通过有限对照 | 150/150 | 3900 | close-data-5 |
| chrome-send | 失败 | 19/150 | 470 | occupancy-15-2 |
| chrome-paused | 失败 | 31/150 | 797 | occupancy-5-2 |
| chrome-drained | 失败 | 17/150 | 435 | occupancy-5-4 |
| edge-receive | 通过有限对照 | 150/150 | 3900 | close-data-5 |
| edge-paused | 失败 | 4/150 | 95 | occupancy-5-2 |
| edge-drained | 失败 | 5/150 | 121 | occupancy-5-2 |
| edge-http-close | 失败 | 11/150 | 264 | occupancy-15-4 |
| chrome-http-close | 失败 | 9/150 | 209 | occupancy-15-1 |
| edge-port-control | 失败 | 60/300 | 1546 | occupancy-15-12 |
| edge-default-after | 失败 | 40/150 | 1027 | occupancy-15-13 |
| edge-port-repeat | 失败 | 159/300 | 4116 | occupancy-15-8 |
| chrome-port-control | 失败 | 1/300 | 6 | occupancy-15-6 |
| edge-server-close | 失败 | 14/150 | 357 | occupancy-5-4 |
| chrome-server-close | 失败 | 8/150 | 199 | occupancy-5-2 |
| edge-connect | 失败 | 3/150 | 58 | occupancy-15-6 |
| chrome-connect | 失败 | 25/150 | 637 | occupancy-15-13 |

每轮保持15个与5个并发连接，再开6个单连接，共26次；接收条件为130×8B、7×200000B及262145B消息，发送条件为4×262144B。暂停与排空、关闭发起端、HTTP连接复用分别作为对照变量。Native脚本不导入SDK，不替代原长观察中的SSE和鉴权恢复负载。单次通过仅代表这150轮有限样例。

## 已确认的故障层与未确认根因

Edge和Chrome各自的NetLog均捕获`TCP_CONNECT_ATTEMPT.os_error=10060`及`TCP_CONNECT.net_error=-118`，发生在TCP建连阶段，尚未进入服务端HTTP/WebSocket升级。本次不存在票据拒绝：全部原生组rejected=0。部分Edge组还观察到`ERR_NO_BUFFER_SPACE`，但没有取得该次错误对应的原始Winsock数字码，不把10055写作本机已捕获值。具体Windows/浏览器/驱动原因仍未确定。

Chromium实现会把Windows建连超时映射为浏览器超时，并在TCP_CONNECT_ATTEMPT结束记录原始os_error：[官方源码](https://chromium.googlesource.com/chromium/src/+/refs/heads/main/net/socket/tcp_socket_win.cc)。端口随机化的实现与版本条件见[官方声明](https://chromium.googlesource.com/chromium/src/+/refs/heads/main/net/base/features.h)，本机禁用对照仍失败，不能以相似问题报告直接认定其为根因。

动态端口49152–65535、系统排除范围和TCP状态的只读快照已保存；它们不是故障瞬间的端口分配证明。[微软排查说明](https://learn.microsoft.com/en-us/troubleshoot/windows-client/networking/tcp-ip-port-exhaustion-troubleshooting)明确指出TIME_WAIT数量多不足以单独证明端口耗尽。没有调整动态端口、TIME_WAIT、代理、防火墙、网卡或日常浏览器配置。

## 包头捕获与证据边界

另在默认Edge复现一次，919次握手成功后中断；NetLog再次取得10060。PacketMonitor只过滤127.0.0.1:9562，设置每包前40字节、16MB上限；本次只取得系统跟踪头，包事件为0，不能据此判断SYN重传或丢包位置。开始前无捕获/过滤器，结束后均恢复为空。

NetLog只在独立测试用户目录生成，提取回环TCP错误码后删除原始日志；报告不保存URL、请求头、票据或帧载荷。关闭测试浏览器后出现的ECONNRESET单列为收尾事件，不直接当作建连失败根因。历史执行器源码按对应SHA保存快照，避免后续诊断扩展覆盖首次证据。

## 下一步与复现

下一步需要按测试进程采集Windows Winsock/AFD/TCPIP连接事件，将10060关联到具体失败尝试，继续区分Windows传输、浏览器网络进程与过滤驱动。当前包头捕获不足，不能宣称问题已修复。本轮未重启正式长观察，需先解除传输阻塞；原180秒暖场/720秒采样预算、Edge119、长期窗口和自然GC/RSS等门禁保持开放。

在AE根目录使用Node22.22.2运行 `scripts/verify-native-ws-pressure-v3.mjs <profile.json>`，每次改用新output目录；mode支持occupancy/receive/send/paused-send/combined/combined-drained，closeOwner为client/server，httpClose控制诊断服务响应。connectLog仅用于隔离本地诊断。汇总运行 `scripts/record-native-ws-pressure-v3.mjs <evidence-profile.json>`；原profile与日志摘要见同名JSON。完整SDK平台/资源结论仍见[上一轮](windows-alpha13-next-20261202.md)。
