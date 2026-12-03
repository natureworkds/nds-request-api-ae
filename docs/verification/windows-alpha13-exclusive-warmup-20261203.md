# Windows 独立暖场复验

版本 v1.0，2026-12-03。复验上一轮Chrome119从未开启Network的长测，使用新输出目录和相同冻结alpha.13生产文件。

## 本轮结果

独立暖场已通过，完成209轮，实际180.71秒。正式观察中断，保存378轮、截至256.48秒的378个成功样本和1份堆快照。失败所在的下一轮未计入成功采样时长。

累计22323次HTTP、15276次WS握手，包含失败轮已发生的请求。结束时活动HTTP/SSE/WS均为0，浏览器和夹具服务已停止。浏览器记录ERR_CONNECTION_TIMED_OUT，SDK报API_NETWORK_FAILED。执行器退出码1。

## 环境与判定

启动前测试端口9560/9561/9562空闲，相关Node验证进程为0，Docker运行中容器为0。本轮由单个长测执行器顺序执行暖场、起始快照和观察，监测期间未启动其他验证负载。日常系统后台活动未做关闭，因此证据只说明本轮验证负载没有互相重叠。

浏览器实际报告Chrome119.0.6045.105。候选摘要为0bcf777d42a9f67596969454a161f8c599068bf412b97b5889f05851f1b34aff，本轮dist逐文件与上一轮一致，安装候选仍按既有执行器核对。联合窗口状态为insufficient-observation、insufficient-observation。

backingStorageSize有效样本为0。该旧版CDP缺少联合预算所需指标，完整长期内存预算继续待验。完整平台、Edge119最低版本和自然GC/RSS也保持未验证。

原始结果、profile、执行日志、快照和源码摘要见[机器证据](windows-alpha13-exclusive-warmup-20261203.json)。本轮消除的验证负载重叠问题见[上一轮报告](windows-alpha13-browser-docker-20261202.md)。
