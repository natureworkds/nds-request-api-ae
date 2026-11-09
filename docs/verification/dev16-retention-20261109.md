# DEV-16：32MiB总接收预算与默认30秒停滞

## 修订记录

| 版本 | 日期 | 内容 |
| --- | --- | --- |
| v1.1 | 2026-11-09 | 后续已取得三份真实堆快照，关联新记录并保留本次采集时未执行的历史事实；旧JSON/日志不重写。 |
| v1.0 | 2026-11-09 | 实际同包Chrome验证32MiB精确边界和无覆盖30秒停滞/空闲对照；堆快照进程因自动审批额度失败未执行，保留链不计通过。 |

本记录接续[实验输入](dev16-retention-budget-20261109.md)，将“已实际验证”与“只准备了驱动”分开。原始数据见[JSON](dev16-retention-20261109.json)、[浏览器与编译日志](dev16-retention-20261109.txt)。SDK、候选默认值和首期暂缓lazy的决定均未修改。

## 已验证：32MiB总预算

同一alpha.7归档SHA256为`bcb193e88e369fad6a0bce87ea2ba466a6c74c7270926b0c5cc521efba0a5328`，复用templ真实安装依赖；包内CLI生成、严格TypeScript和生产构建均通过。执行环境为Node22.22.2、真实Chrome156；不是新候选安装或全平台验收。

实例接收总预算保持默认33554432字节。测试句柄的消费者限制显式设为64MiB/256条，防止先触发默认1MiB/128条限制；因此不能称整个配置都使用默认值。

真实peer发送129个独立262144字节二进制帧：第一个交付宿主，其余128个由慢消费者留存，恰好32MiB。快速监听者已观察129帧，连接仍open且无错误。再追加一帧后，实际错误为API_STREAM_BUFFER_OVERFLOW，scope=instance、limit/current=33554432、attempted=262144、gapPossible=true；第130帧没有交付宿主，受影响句柄关闭。

同实例健康连接、另一实例均可继续echo；新建连接也能复用释放的容量。它验证SDK原始接收留存的计量和作用域，不等于JavaScript堆大小或浏览器瞬态分配不超过32MiB。首帧已归宿主所有，不冒充仍由SDK留存。

## 已验证：默认30秒，空闲流不误判

生成SSE调用没有limits覆盖。130个小事件使消费者积压后，以页面单调时钟观测约30002.1ms收到API_STREAM_CONSUMER_STALLED；resource.limit/current=30000、unit=milliseconds、gapPossible=true，sourceId=sample、operation=events。

30个逐秒检查点显示，约29秒时积压通道仍open，约30秒时closed；同时已订阅但无数据的空闲流一直open，最后收到marker。这里验证前台本机默认期限，不能外推后台标签页、休眠或所有浏览器的硬实时时序。reconnect:false为显式实验配置，不能将本用例单独当成全部默认重连策略的验收。

合计6次协议HTTP、4次原生WS握手；结束后服务活动HTTP/SSE/WS为0，控制台0错误/警告。协议计数不含控制请求和静态资源，原始消息/凭据/票据不入库。

## 当轮未执行：堆保留链

后续已完成[三快照与选定保留路径分析](dev16-heap-20261109.md)；以下为本记录形成时的事实，不能解释为现在仍无快照。旧JSON/txt保持当时内容，后续分析使用新的analyze-entry-heap-v3.mjs，不重跑旧采集器覆盖历史。

已准备同产物快照驱动：2轮暖场后、再4轮工作后，以及清理调试控制台/Log/Resource Timing后三份快照；原始堆只拟存放忽略目录，Git只保存摘要/hash/筛选路径。**该驱动没有执行，没有生成任何.heapsnapshot，也没有完成GC根或保留对象分析。**

启动时自动审批返回“usage limit”，明确表示未执行进程、不是安全性判断，并要求不要绕过审批。该受阻动作未通过其他通道重试；之前32MiB/30秒进程已完成并收尾。已有堆正增量仍未归因，不能推定SDK泄漏，也不能声称无泄漏。

分析方法核对了[Chrome官方堆快照说明](https://developer.chrome.com/docs/devtools/memory-problems/heap-snapshots)：应比较快照并检查引用路径，浅大小与retained size不同。这个方法来源不构成本仓库已完成分析的证据；未来必须实际取得快照，再报告强引用路径、对象结构识别与分析限制。

## 重现与继续点

在AE仓库、Node22环境执行`node scripts/prepare-entry-runtime-v3.mjs ../nds-web-templ tests/fixtures/entry-retention-profile-v3.json`；随后运行`node scripts/run-profile-browser-v3.mjs tests/fixtures/entry-retention-profile-v3.json tests/fixtures/entry-retention-driver-v3.txt retentionlimits`。该工具使用Playwright CLI缓存、自动启动本机服务、保存结果并在finally收尾；正常用例约30秒，不使用假的时钟加速。

`node scripts/record-entry-retention-v3.mjs`核对容量/时钟/空闲对照、网络与无快照事实，以及实际调用元信息和执行时夹具hash后生成JSON/txt；随后用`pnpm exec oxfmt docs/verification/dev16-retention-20261109.json`统一归档格式。重新测量应隔离旧日志，不覆盖已冻结历史证据。

当时继续点：审批服务恢复后，才可启动已准备的`entry-heap-server-v3.json`/`entry-heap-snapshot-v3.txt`。需要先验证驱动的Node文件导入和CDP快照方法，再解析图结构；当前这两项运行能力也未验证。快照可能含合成票据与环境路径，原始文件不得直接提交。

本轮AR-03评估：既有临时编排多次重复且曾漏收尾，提取scripts/run-profile-browser-v3.mjs统一CLI缓存、快照、执行、日志及finally服务/浏览器关闭；本轮30秒进程实际使用它。服务仍复用既有profile，只增加两种有界budget帧命令。无SDK私有调试入口或第二套runtime。新增命令的全部异常分支、旧流工作量回归和堆驱动未因静态检查被宣称完成。

任务矩阵保持开发中：本机选定32MiB和默认30秒有证据；当轮未完成的堆保留链现见后续记录，长期混合压力、目标浏览器/Windows/SSR客户端及真实后端仍未验。无CI、发布或推送；当时堆动作需先恢复自动审批可用性。

## 本轮收尾检查

Node22下采集器重跑通过；实际浏览器调用记录、驱动/页面夹具hash与templ归档SHA逐项相符。三个新增/修改脚本经`node --check`，两个CLI驱动只做函数语法解析；后者不证明堆驱动的文件导入或CDP方法可运行。变更范围内7个脚本/JSON的Oxfmt检查通过，`pnpm check:governance`硬门禁通过（3条既有拆分提示保留）。已核对本轮文档证据链接存在、LF换行及所有E/AC状态与原状态一致，`git diff --check`通过。SDK未改，不重复全SDK回归；上述静态检查不替代浏览器、堆或平台验收。
