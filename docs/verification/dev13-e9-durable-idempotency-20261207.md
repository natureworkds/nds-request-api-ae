# Phase 1 · `E9` 双进程 + 持久化文件幂等模拟夹具实测（D3 = A）

本记录按 [rc1-closure-plan.md](../tasks/rc1-closure-plan.md) 已批准决策 **D3 = A**，新增轻量本地“双服务工作进程 + 持久化文件锁/账本/业务日志”幂等模拟夹具并接入全量回归，补齐 `E9` 在重试、并发竞争、故障断流、进程崩溃与租约过期场景下的跨进程实测闭环。[机器摘要](dev13-e9-durable-idempotency-20261207.json)

## 夹具设计与文件职责

| 文件                                                                                           | 行数 | 职责说明                                                                                                                                                                                                            |
| ---------------------------------------------------------------------------------------------- | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [idempotency-durable-worker-v3.mjs](../../tests/fixtures/idempotency-durable-worker-v3.mjs)    | 189  | 独立 HTTP 工作进程：使用 `open(..., 'wx')` 原子租约锁（带 `leaseTtlMs` 超时回收）、写临时文件 `rename` 原子持久化幂等记录与仅追加 `effects.jsonl` 业务日志；通过 `/_admin/arm` 注入服务端故障（不篡改客户端请求头） |
| [idempotency-dual-harness-v3.mjs](../../tests/fixtures/idempotency-dual-harness-v3.mjs)        | 146  | 启停多工作进程（`Instance A` / `Instance B` / 重启进程）与本地故障切换代理                                                                                                                                          |
| [helpers-idempotency-durable-v3.test.mjs](../../tests/helpers-idempotency-durable-v3.test.mjs) | 186  | `E9` 双进程持久幂等回归测试，已纳入 `package.json` 的 `test:helpers` 与 `test:rebuild`                                                                                                                              |

## 实测场景与验证结果

- **`pnpm test:helpers`**：`35/35` 通过（`0` 失败、`0` 跳过）。
- **`pnpm test:rebuild`**：`670/670` 通过（`0` 失败、`0` 跳过），包含 `build:client`、`check:source`、`check:cli`、`check:integration` 及全部 670 项协议/CLI/运行时用例。

| `E9` 验证项                          | 双进程 / 故障条件与实测结果                                                                                                                                                                                                                                                                                              |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 并发锁竞争、body 冲突与新 key        | `A` 持锁耗时 `150ms` 期间 `B` 收到 `409 IDEMPOTENCY_IN_PROGRESS`（`effects=0`）；`A` 完成后 `B` 复放 `Idempotency-Replayed: true`；篡改 body 触发 `409 IDEMPOTENCY_KEY_CONFLICT`；不同上下文新建执行 `effects=2`                                                                                                         |
| 写入后断流与崩溃切换                 | `post-commit-drop` 与 `post-commit-crash`（`exit 99`）均令客户端进入 `ctx.state === 'unknown'`，切流至 `B` 及重启后的 `A2` 复放返回 `A` 原始 `handledByPid`，`effects` 不增；`202 /async-write` 跨进程复放相同 `jobId`                                                                                                   |
| 写入前崩溃租约回收                   | `A2` 在 `pre-commit-crash` 持锁退出后，立即重试见 `409 IDEMPOTENCY_IN_PROGRESS`；越过 `leaseTtlMs`（`200ms`）后 `B` 回收过期租约并精准执行 `1` 次                                                                                                                                                                        |
| 主体刷新、`sessionEpoch` 与过期/清理 | 同主体认证刷新（`user-a-v1` → `user-a-v2`）跨进程复放成功；跨主体（`user-b-v1`）返回 `403 IDEMPOTENCY_SUBJECT_MISMATCH`（`ApiAuthError`）且零数据泄露；`sessionEpoch` 变更前阻断且不轮换 `key`；`409 IDEMPOTENCY_KEY_EXPIRED` 不自动换 key；`/_admin/purge` 验证记录清理后重放执行风险；普通无上下文 POST 断网不自动重试 |

## 后续边界

本夹具使用本机多进程与持久文件模拟共享幂等账本，已验证双进程一致性；最终交付阶段将于 Wave A 在冻结 `3.0.0-rc.1` 安装包上连同 `E6` / `E16` / `E19–E22` / `E26` 同步复核。

## 修订记录

| 版本 | 日期       | 修订内容                                                                                                |
| ---- | ---------- | ------------------------------------------------------------------------------------------------------- |
| v1.0 | 2026-12-07 | 按 D3=A 新增 E9 双进程持久化文件幂等夹具与回归测试（test:helpers 35/35、test:rebuild 670/670 全通过）。 |
