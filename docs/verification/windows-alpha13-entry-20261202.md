# Windows alpha.13 生产入口冷暖验证

版本 v1.0，2026-12-02。static 与 source 的原体积和延迟预算通过，实验 lazy 体积未达标，继续延期。

冻结候选 SHA256 `0bcf777d42a9f67596969454a161f8c599068bf412b97b5889f05851f1b34aff`。完整 288 路径/313 操作加 3 个 demo 操作，重新生成和真实类型检查；Windows Chrome158、Playwright库控制实际浏览器。三入口、两种调用顺序、冷暖各30次，共360导航、732请求。原始数据、工具版本与摘要见[机器证据](windows-alpha13-entry-20261202.json)。

| 入口 | 首屏增量 B | 首次最大新增gzip B | 最慢首次P95 ms | 体积 | 延迟 |
| --- | ---: | ---: | ---: | --- | --- |
| static | 28233 | 6875 | 6.9 | true | true |
| source | 8780 | 26737 | 21.4 | true | true |
| lazy | 666 | 35756 | 27.4 | false | true |

门槛沿用[原预登记](dev16-alpha12-entry-budget-20261127.md)：初始增量和首次新增各不超过32768B，首次结果P95不超过500ms；lazy相对source须同时节省至少8192B和20%。本次lazy节省8114B（26.86%），少78B，且首次新增35756B超过上限，不修改阈值。

输入来自完整规范化基线，仅把本文件内部URN引用恢复为本地自引用，源/派生摘要和转换次数保存在 `.workbuddy/e13-input-v3/provenance.json`；不宣称原始HTTP响应字节完全一致。按路径分组匹配既有 `full.auth.getCode` 消费；错误输入与单组配置的首次失败均保留。见[工具说明](../knowledge/windows-verification-tools.md)。

本次是协议夹具的单机性能，真实后端、完整浏览器性能矩阵与自然GC/RSS另验。实验lazy还缺完整语义等价验收；不输出正式lazy入口，不发布。复核在AE根目录使用Node22.22.2执行 `scripts/record-entry-full-v3.mjs .workbuddy/e13-v3-profile.json .workbuddy/e13-host-v3`。重采样需新目录。
