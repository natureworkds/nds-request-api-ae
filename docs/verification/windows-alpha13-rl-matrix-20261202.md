# Windows 3.0.0-alpha.13 资源矩阵

版本 v1.0，2026-12-02。按历史审核映射重新验证 RL01–RL44，已达标 43，未达标 0，未验证 1。

本次 24 组 Chrome 158 生产场景，共 1207 HTTP、101 WebSocket 握手；另有解析器组件与 55 项安装包 Node 用例。只纳入原始摘要、候选与活动连接核对成功的证据。

| 规则 | 状态 | 证据键 | 缺项或失败 |
| --- | --- | --- | --- |
| RL01 | 已达标 | admission-idle | — |
| RL02 | 已达标 | admission-idle | — |
| RL03 | 已达标 | admission-idle,total | — |
| RL04 | 已达标 | rl04 | — |
| RL05 | 已达标 | rl05-07 | — |
| RL06 | 已达标 | rl06-08 | — |
| RL07 | 已达标 | rl05-07,rl26 | — |
| RL08 | 已达标 | rl06-08 | — |
| RL09 | 已达标 | rl09 | — |
| RL10 | 已达标 | rl10 | — |
| RL11 | 已达标 | rl11 | — |
| RL12 | 已达标 | parser,node | — |
| RL13 | 已达标 | parser-storage,parser | — |
| RL14 | 已达标 | parser-storage | — |
| RL15 | 已达标 | parser,mixed-stream | — |
| RL16 | 已达标 | stream-budget,node,mixed-stream | — |
| RL17 | 已达标 | admission-idle | — |
| RL18 | 已达标 | mixed-stream | — |
| RL19 | 已达标 | rl19,ws-next | — |
| RL20 | 已达标 | mixed-stream,rl19,ws-next | — |
| RL21 | 已达标 | ws-next | — |
| RL22 | 已达标 | rl22-23-34 | — |
| RL23 | 已达标 | rl22-23-34 | — |
| RL24 | 已达标 | rl24-25 | — |
| RL25 | 已达标 | rl24-25 | — |
| RL26 | 已达标 | rl26 | — |
| RL27 | 已达标 | rl27 | — |
| RL28 | 已达标 | rl28 | — |
| RL29 | 已达标 | rl29 | — |
| RL30 | 未验证 | templ,mixed-stream,stream-budget,total,safari,firefox,chromium | safari,Edge 119 and remaining contracted platforms |
| RL31 | 已达标 | parser,mixed-stream | — |
| RL32 | 已达标 | parser | — |
| RL33 | 已达标 | parser-storage,parser,node | — |
| RL34 | 已达标 | rl22-23-34 | — |
| RL35 | 已达标 | rl35 | — |
| RL36 | 已达标 | rl36,node | — |
| RL37 | 已达标 | rl37 | — |
| RL38 | 已达标 | node,total,rl37 | — |
| RL39 | 已达标 | total,node | — |
| RL40 | 已达标 | total,node | — |
| RL41 | 已达标 | node | — |
| RL42 | 已达标 | rl42,node | — |
| RL43 | 已达标 | node,rl28,total | — |
| RL44 | 已达标 | rl44,rl26 | — |

- Canonical 24 resource groups use Chrome 158; this is not a five-browser resource sweep.
- RL30 local Windows five-browser result is separate; Edge 119, Safari and full contracted platform matrix remain unverified.
- Finite generated resource cases do not establish production capacity, natural-GC stability or process RSS.

候选 SHA256：`0bcf777d42a9f67596969454a161f8c599068bf412b97b5889f05851f1b34aff`。完整原始摘要见同名 JSON。重跑需使用新输出目录，先 prepare 再 capture；收集命令为 `node scripts/record-resource-matrix-v3.mjs <profile.json>`。
