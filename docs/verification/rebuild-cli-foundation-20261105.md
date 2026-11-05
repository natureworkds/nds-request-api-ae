# CLI 计划、锁与恢复底座验证

底座 15 项的原始输出见 [TAP](./rebuild-cli-foundation-20261105.tap)；与先前 HTTP/source/实际生成回归合计 33 项通过，见[组合命令日志](./rebuild-cli-combined-20261105.txt)及[版本/源码摘要](./rebuild-cli-foundation-20261105.json)。

用途：记录 DEV-06/DEV-08 的内部底座，不把函数测试当作完整 CLI 验收。当前新参数层、planner 和事务模块尚未接管 bin；旧 CLI 不作为新实现回退。完整命令还需接入规范、报告、格式、manifest 与生成物硬检查。

## 文档修订记录

| 版本 | 日期       | 修订内容                                                                                                        |
| ---- | ---------- | --------------------------------------------------------------------------------------------------------------- |
| v1.0 | 2026-11-05 | 记录参数/选择/init、跨进程锁与文件事务的 15 项实际测试，包含子进程 SIGKILL 中断；明确文件层验证及剩余集成范围。 |

在 AE 根目录使用 Node22.22.2/pnpm10.29.2：

```sh
node --test tests/cli-plan-v3.test.mjs tests/project-lock-v3.test.mjs tests/transaction-v3.test.mjs
pnpm exec tsc --ignoreConfig --allowJs --checkJs --strict --noEmit --skipLibCheck --types node --target ES2022 --module NodeNext --moduleResolution NodeNext --lib ES2022,DOM,DOM.Iterable ae/src/cli/arguments.js ae/src/cli/source-plan.js ae/src/cli/init-config.js ae/src/cli/transaction.js ae/src/cli/transaction-recovery.js
```

两条命令已退出 0。4 项参数/计划/init、3 项锁、8 项事务测试共 15 项通过。它们是独立模块和真实文件/进程测试，尚未覆盖 CL01–CL40 的完整命令执行。新 test:rebuild 只汇总当前新实现测试，不把未实现的流/认证恢复或旧 API 用例冒充通过。

参数层拒绝未登记参数、错误组合、空/逗号/glob/位置选择，不做配置、环境变量或网络读取。planner 去重排序，区分请求集合、动作集合及跳过原因；显式多选有一项状态不符就失败，单 source JSON 规则独立验证。init 仅独占创建缺失模板，实际并发测试证明只有一个创建者；已有损坏内容也保留。

项目锁使用唯一参与记录和有序票号，在取得项目权后按 sourceId 顺序取得 source 锁。等待超时只移除等待者自身记录，不撤销仍存活或暂停的持有者。只有确认属于本机、格式已识别且 PID 已结束的记录才可忽略/清理；未知版本/所有权/权限与 symlink 路径停止并保留。初始记录用完整暂存文件加独占硬链接发布，避免其他进程看到半写 JSON。4 个真实进程、每个 8 次进入/退出检查互斥；另验证活跃持有者不被超时抢占、子进程被 SIGKILL 后可恢复、未知所有权不被清除。

事务统一记录文件旧/新 SHA256、存在性、暂存/备份、只读输入和安装进度。先全批准备，再安装输出/manifest，apply 最后推进 baseline；候选清理在提交后进行。未知目标文件或过期候选在正式写入前失败；新文件独占创建，已有文件先核对旧 hash。恢复逐路径观察真实字节，不按进度标记猜测。已知混合状态按规则回滚整旧；single-source apply 的新 baseline 已完整安装时，可校验暂存并补齐已知旧输出；全部新状态完成清理。multi-source apply 只由一个批次记录协调，测试证明两个 source 和共享输出一起回滚。

测试以子进程 SIGKILL 覆盖 PREPARED、输出已安装但 baseline 仍旧、baseline 已安装但提交标记未写、COMMITTED 后清理未完成。还覆盖未知正式字节、缺备份、未知日志版本、只读 baseline 被修改及候选输入过期。generate 的提交与恢复都不写 baseline，无法恢复时保留现场。诊断可带相对路径、观测/预期 hash 和材料位置，不能默认声称失败时什么都未发生。

文件层使用合成占位字节验证协议，**不是已完成的真实 API/manifest schema 或 CLI 采用测试**。源码输出的瞬时一致性仍非跨路径原子；保证以日志检测和恢复后的整体一致为目标。macOS 本机文件系统已验证，Windows/其他文件系统及完整 E6/E14/E22 保持未验证；源码/formal ownership、代码类型归因、根配置/格式变化再核对与实际七命令仍待集成。DEV-08 的完整协调继续依赖 DEV-06/DEV-07，不因底座先建而跳过报告或硬检查，不引入 CI。
