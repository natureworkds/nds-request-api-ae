# 当前实施状态

## 2026-10-18：架构图解

- 已完成 [配套架构图解](../knowledge/architecture-reading.md)：插件安装/构建/运行接入时序与 HTTP 内部调用，连同宿主整体/启动图共四图；源码溯源与 Chrome 图表检查通过。本次没有据此重记协议测试或发布验收。

- HTTP/SSE/WS、配置/初始化、取消/销毁/资源池及双入口已实现；19项运行时/配置/生命周期、公开类型和CLI checkJs/playground类型通过。
- 最终2.0.0 archive在Windows独立含空格宿主的实际安装/prepare/exports/types/build、重复invoke、浏览器三协议/destroy/HMR、uninvoke留包、remove文件/依赖保留及构建通过；见../verification/acceptance-windows.json。
- CI一次pack/双平台共享archive/核验SHA256已配置，真实GitHub Actions和Linux未执行。
- main/dev仅本地，未创建GitHub仓库或联系AE远端；未push/npm发布。OIDC只有未启用模板，首版仍需维护者登录与2FA。
- V1不保留PontCore/旧业务模板，直接HTTP不依赖Pont；见ADR-0002。源仓库只读，未给旧仓库修复/回写。
- 下一阶段为Linux、权属/公开内容、账户/2FA、真实CI、首版及registry/后续OIDC；统一用户准备清单在工作区docs。

本地实现提交：76756ea914b1fc8bfedf9a00a19ae8de41b72d17（dev）；main保留初始化种子，未合入本候选/创建发布tag。详见../verification/checkpoints.json。

## 2026-10-16：A 方案历史清理

目标历史已按用户授权完成清理和逐提交核对；原始六仓库只读，不创建远端、不推送、不发布。AR-08 已加入入口/规范/模板，所有新写或修改文档须新手友好。范围、签名限制、复核与后续步骤见 [历史清理记录](../verification/history-cleanup.md)。Linux/托管 CI 等原有门禁仍待完成。
