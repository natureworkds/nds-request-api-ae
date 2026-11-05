# R3-2 收敛方案：有限模型与原生 SSE 反例记录

状态：2026-11-04 用户采纳 C38 后，持久化并重新执行设计验证；**不是新 AE/runtime/Ky/浏览器/templ 验收，不是绝对无缺陷证明**。上游唯一算法见[资源契约 v1.1](../development/request-api-ae-resource-limits-contract.md)，实际实现验收 E25 尚未执行。

## 文档修订记录

| 版本 | 日期 | 修订内容 |
| --- | --- | --- |
| v1.0 | 2026-11-04 | 持久化四轮收敛检查的有限模型、原生解析反例、命令/实际结果和源摘要，区分模型覆盖与未实现验证，无 CI。 |

## 1. 如何复现

在 nds-request-api-ae 仓库根目录，使用 Node v22.22.2；脚本只依赖 Node 标准库，无 AE/宿主导入，不访问外部网络，也不修改产品文件。输出为 stdout JSON，可重定向到临时目录，不覆盖这里的日期快照。

```sh
node docs/verification/resource-convergence-model.mjs
node --experimental-eventsource docs/verification/sse-comment-probe.mjs
```

本机实际使用 /Users/bobliuhuan/.nvs/node/22.22.2/arm64/bin/node 执行，两条命令退出 0。第二条发出 Node 的实验性 EventSource 提示，这是原生解析器对照实验；不能把它外推为目标浏览器或 SDK 已通过。

## 2. 四轮检查及实际结果

| 轮次 | 试验范围 | 实际输出 |
| --- | --- | --- |
| 协议/计量 | 大量完整注释后接 data，UTF-8/CRLF/BOM/字段序列在每个字节位置切分、超长行/数据 | 92 种两段字节切分一致；28 万字节注释后只交付 ok；超长行/数据触发模型断言 |
| 终止范围 | 消费者失败、登记、发送拒绝、连接失败、关闭及迟到 data/open | 深度 5，枚举 66430 条含前缀轨迹；错误的 blanket-close 变异被反例捕获 |
| 共享工作 | 3 个 context ID，调用者上限 2，记录上限 2，未结束工作上限 1；取消/超时/版本前进/epoch 变化/迟到完成/销毁 | 深度 8，34580 个去重状态、130036 次迁移；提前归还和失败记录删除变异均被捕获 |
| 边界复核 | 底层共享存储引用、忽略取消信号的 Promise、旧 401 对当前失败版本的决策 | 最后引用释放才归还计量；abort 不强制 Promise settle；当前已失败版本不盲目重放 |

原生探针通过 data URL 输入，无真实服务端：注释 280000 字节，事件数据 2 字节，块总输入超过候选消息限额 262144，Node 原生 EventSource 接受并分发 ok。这证明输入可由标准解析器接受，不证明新 AE 当前存在误拒实现。

模型 sse.retainedStatePeakBytes=8 是模型计量函数的抽象状态数值，**不是 Node 堆、底层解码器或真实 SDK 的内存峰值**。模型的 starts 历史仅为测试仪器，用来判定重复刷新；产品只保存固定大小恢复决定，不能把该历史列表复制成无限运行期缓存。

## 3. 能证明什么、不能证明什么

这些检查只证明：在脚本明确建模的事件与受限深度/规模内，所列不变量未出现反例；故意恢复旧错误规则能触发断言。模型不模拟真实 JS 调度器、任意网络时序、完整 SSE parser、Ky/Quasar 装配、宿主任意回调或所有错误归一；它不能证明目标系统所有输入都安全。

真实实现必须补 RL01–RL44、AC-119–AC-142/E24/E25 的协议与故障注入：回调真实未结束时占额、迟到发布、队列/消费者登记竞态、切片/解析预算、原始 HTTP 失败保留、宿主提示及既定最低浏览器。参数 8/64 等仅候选 profile，不由模型小规模通过推定性能。未执行范围保持未验证，不进入 CI。

## 4. 源文件与结果快照

JSON 快照仅作受控排版，字段值与命令实际输出一致；比对复现结果时按 JSON 值比较。快照是本次日期证据，修改模型应新增修订/日期记录，不悄悄改写本次结论。

| 文件 | SHA256 |
| --- | --- |
| [resource-convergence-model.mjs](./resource-convergence-model.mjs) | `9d5b4f7a82278b3b4d7b9dd23d4a9ece8d2b4a33ed3ebd00796d0c843422f274` |
| [resource-convergence-coordinator.mjs](./resource-convergence-coordinator.mjs) | `feceada97d1a7526b941ac5a8ca1291e029c8c79fc177c6f043e464fdaf3e3b3` |
| [sse-comment-probe.mjs](./sse-comment-probe.mjs) | `531ca48257324da73f26b7d4cf805704316887b46243d2e49aaa2e4ebe20b123` |
| [resource-convergence-model-20261104.json](./resource-convergence-model-20261104.json) | `caa42109dc6013c0aa657d7c3aadb8792c974ec2850c0214bba4f7af4bcb3835` |
| [sse-comment-probe-20261104.json](./sse-comment-probe-20261104.json) | `cee438d32f5408adcf74884e2cde38b856a3f8c30c70b2be0fc07b86462f0901` |
