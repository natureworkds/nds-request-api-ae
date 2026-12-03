# Windows 3.0.0-alpha.13 平台验证

版本 v1.0，2026-12-02。五种现有浏览器各执行 SSR、能力诊断、响应模型、同源 iframe、三应用隔离、共享归属六套验证，共 30 个浏览器套件。

| 套件 | 浏览器 | HTTP | WS | 状态 |
| --- | --- | --- | --- | --- |
| ssr | c158 | 12 | 2 | passed |
| ssr | c119 | 18 | 3 | passed |
| ssr | e158 | 18 | 3 | passed |
| ssr | f124 | 18 | 3 | passed |
| ssr | f161 | 18 | 3 | passed |
| capabilities | c158 | 17 | 4 | passed |
| capabilities | c119 | 17 | 4 | passed |
| capabilities | e158 | 17 | 4 | passed |
| capabilities | f124 | 17 | 4 | passed |
| capabilities | f161 | 17 | 4 | passed |
| responses | c158 | 11 | 0 | passed |
| responses | c119 | 11 | 0 | passed |
| responses | e158 | 11 | 0 | passed |
| responses | f124 | 11 | 0 | passed |
| responses | f161 | 11 | 0 | passed |
| iframe | c158 | 单列原始结果 | 单列原始结果 | passed |
| iframe | c119 | 单列原始结果 | 单列原始结果 | passed |
| iframe | e158 | 单列原始结果 | 单列原始结果 | passed |
| iframe | f124 | 单列原始结果 | 单列原始结果 | passed |
| iframe | f161 | 单列原始结果 | 单列原始结果 | passed |
| bundles | c158 | 9 | 0 | passed |
| bundles | c119 | 9 | 0 | passed |
| bundles | e158 | 9 | 0 | passed |
| bundles | f124 | 9 | 0 | passed |
| bundles | f161 | 9 | 0 | passed |
| ownership | c158 | 10 | 1 | passed |
| ownership | c119 | 10 | 1 | passed |
| ownership | e158 | 10 | 1 | passed |
| ownership | f124 | 10 | 1 | passed |
| ownership | f161 | 10 | 1 | passed |

Firefox 124 首次 SSR 因 tab/socket 子进程启动失败超时，原日志保留；独立新目录复测通过。未删除或改写首次失败。

- Edge 119 unavailable; no substitution by Edge 158.
- Original frozen 2.0.0 archive unavailable; legacy compatibility subcase explicitly unverified.
- Other OS/architectures and Safari on alpha.13 remain separate acceptance work.
- Some raw fixture metadata retains its original date/name; execution timestamps identify this run.

候选 SHA256：`0bcf777d42a9f67596969454a161f8c599068bf412b97b5889f05851f1b34aff`。机器证据及原始文件摘要见同名 JSON。DEV-17/18完整平台状态保持开放。复现使用同一宿主、候选及 profile，重跑改用新目录；收集命令为 `node scripts/record-windows-platform-v3.mjs <profile.json>`。
