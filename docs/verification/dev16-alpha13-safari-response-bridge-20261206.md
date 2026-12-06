# alpha.13：直接响应关联校准与历史任务回溯边界

本轮验证了一条新的直接关联方法：**用每个响应唯一的MIME子类型标识，将浏览器文档、原生NetworkResourceLoader、Page/Frame和完整URLSession任务接起来。** 两个独立origin、父页及两个iframe共六个普通Fetch响应都通过，含200和404。

这并未恢复历史首次发网对象。历史响应没有该唯一标识，不能用新校准的Page/Frame补到旧Task2514/C3658或旧JS/CSS失败链上；旧URL散列与父页上下文仍只有佐证级别。本轮同包十UI全过、自然静态404为0，必须写成“未复现”，不是修复。[机器证据](dev16-alpha13-safari-response-bridge-20261206.json)保存直接关联和边界，[前轮失败及覆盖更正](dev16-alpha13-safari-ownership-20261206.md)不改写。

## 推送、候选与范围

先推送AE `aee861e`、templ `a09769d0`，两仓exit0，再开始调查。命令级HTTP1.1，无全局Git/网络设置变更。

仍为`3.0.0-alpha.13`，SHA256 `5f6f94854fcb96e8b900cba8f90a78fdca3f5b420dc5e28b1b90155ee1e94cea`，Node22.22.2、Safari27.2/WebKit21625.2.8.18.4，普通Safari486/Networking492。本轮未退出Safari、未创建WebDriver会话或附加调试器。既有69个安装文件、真实生成sample API和templ@8aba5b04双生产树逐次核验，没有重打包或改SDK、宿主源码/依赖/基线。

## 从响应标识直接连接原生对象

新无SDK校准使用随机回环origin，不占用9560，不请求既有静态入口。一个父页和两个同源iframe各取一次合成JSON，父页和iframe A返回200，iframe B返回404。404是预期的校准输入，不是SDK失败。

每个响应同时携带：正文中的角色/文档ID/响应ID、Server-Timing响应ID、`Content-Type: application/x-nds-<随机UUID>`。浏览器验证正文和性能资源响应ID一致，父页还核对postMessage的实际来源窗口及子文档身份。该MIME仅用于普通Fetch控制，body通过response.json读取；不作为正常JS/CSS的媒体类型约定。

Safari本机原生日志在`NetworkResourceLoader::didReceiveResponse`记录了同一MIME标识、HTTP状态、pageProxyID、webPageID、frameID及resourceID。解析器使用完整响应标识和相同process/boot/原生资源身份，再连接`startNetworkLoad`中的完整会话+任务标识和创建连接。**不使用URL散列、相近时间或相邻资源来认定精确关联。** 原始会话标识、boot、账号字段和指针不提交，只输出必要的脱敏身份和SHA。

| 轮次 | 文档角色 | HTTP | pageProxyID | frameID | Task尾号 | 连接 |
| --- | --- | --- | --- | --- | --- | --- |
| one | parent | 200 | 4241 | 4294967332 | 7700 | C11115 |
| one | a | 200 | 4241 | 317827579905 | 7703 | C11119 |
| one | b | 404 | 4241 | 317827579906 | 7704 | C11120 |
| repeat | parent | 200 | 4561 | 4294967333 | 8570 | C12419 |
| repeat | a | 200 | 4561 | 326417514497 | 8573 | C12423 |
| repeat | b | 404 | 4561 | 326417514498 | 8574 | C12424 |

每轮三个frameID不同，第二轮Page及frame身份也不同。六个响应各有一个原生owner及一个Task连接；子frame回传身份与浏览器实际窗口对应。这里识别的是这些受控响应的处理对象和消费frame，不能借用它们声称历史推测加载对象已被识别。

解析器拒绝：缺MIME标识、标识只出现在非MIME文本、HTTP状态冲突、多个frame共享同标识、缺process/boot来源；不同进程或boot的相同资源编号不能提供Task连接。重复同owner日志可去重，但不会挑选歧义中的任意一个。frame编号按字符串保留，避免64位精度丢失。

## 和历史JS/CSS失败链怎么拼接

前轮新复现中，响应`59772f3c…-3`（Ant JS）及`…-4`（Ant CSS）按Server-Timing精确关联到失败Ant根iframe文档`2fb1f4f0-c47f-46da-9bdb-efd1f4971f8c`，并有SCRIPT/LINK错误。该浏览器消费文档边继续有效。

但原生Task7231/7232与这两响应之间只有路径/父页URL散列佐证，没有相同唯一MIME标识。Task2514/C3658的Naive父页上下文，以及6750/C9730、6751/C9731的Ant上下文也没有变成直接响应标识。

| 已保留边 | 证据级别 | 当前结论 |
| --- | --- | --- |
| 前轮JS/CSS响应ID → 失败Ant文档 | 精确ID及根HTML/实际iframe | 已验证 |
| 历史Task → 对应路径/父页URL | 散列正反校准 | 佐证，非Page身份 |
| 本轮合成响应ID → 原生loader/Page/Frame/Task | MIME标识及完整原生资源/任务连接 | 已验证，仅本轮控制 |
| 历史响应 → 历史上层对象/Page/Frame | 缺少唯一标记和创建调用栈 | 未验证，现存材料不能直接重建 |

不能把两条佐证边拼成一条“精确”边。历史五个主要响应的标记前置检查均为not-marked；这项检查只说明方法不适用，不冒充重新扫描日志后证明没有原生事件。先前活动ID为零、回溯仅单个记录点的边界继续保留。

```mermaid
flowchart LR
  A[前轮JS/CSS响应ID] -->|精确| B[失败Ant文档]
  C[历史Task] -. URL散列佐证 .-> A
  D[本轮唯一MIME响应] -->|精确| E[本轮原生Page/Frame]
  E -->|完整资源和任务标识| F[本轮Task]
  C -. 缺标识，不能回填 .-> E
```

## 为新的自然404预置诊断

增加显式`--trace-native-404`，必须同时启用静态、上下文和文档观察。只在夹具静态ENOENT的404响应中记录nativeMarker并改变MIME子类型；状态404、15字节Fixture failure正文、原响应ID及其他请求处理保持。默认仍text/plain。500及已发送响应头不标记。它是本地取证工具，不是SDK公共配置，也不能用于正常2xx模块/样式。

Node夹具已实际验证默认与诊断两种404、前置条件、标记和原正文；浏览器MIME控制也验证普通404可关联。**本轮真实SDK诊断组没有出现自然404，所以“真实静态预测404是否会在该原生日志路径暴露标记”仍未验证。** 未产生阳性时不把诊断开关运行成功当成上层归属成功。

未来若自然404出现，先按同一标识核对原生日志；如果有标记但没有匹配，记录missing，不据此认定一定是SpeculativeLoad。若标记只在后续消费出现，也只归属消费对象，不能自动归属首次发网者。

## 同一包的真实生成调用

| 条件 | UI通过/失败 | SDK HTTP/WS | 自然静态404 |
| --- | --- | --- | --- |
| 原MIME，Naive→Ant两轮 | 4/0 | 144/100 | 0 |
| 显式MIME诊断，Naive→Ant两轮 | 4/0 | 144/100 | 0 |
| 原稳定64资源对照，Ant→Naive | 2/0 | 72/50 | 0 |

总10UI、360HTTP/250WS。每UI继续执行生成API、32MiB接收预算、16连接/64消费者、共享64B及卸载归零断言；结束活动HTTP/SSE/WS均0。合成控制六个请求不计入SDK统计。标记开关通过profile实际传到夹具，但自然404分支未在浏览器SDK组得到阳性。

未重置Safari历史状态。新MIME校准使用独立origin，仍不宣称完全未干预的独立浏览器验收。当前全部成功不覆盖前轮反序失败、旧CSS未覆盖事实或RL30未达标。

## 复验步骤和职责

在AE根目录使用Node22.22.2，叶目录必须不存在：

```sh
mkdir -p .workbuddy/safari-bridge-next
node scripts/verify-native-mime-bridge-v3.mjs .workbuddy/safari-bridge-next/mime-calibration
node scripts/run-templ-rl30-safari-v3.mjs joint-20261204 alpha.13 --repeat=2 --trace-static --trace-context --trace-documents --trace-native-404
```

第一项是无SDK关联校准，自动打开普通Safari并移除自有子iframe，结束关闭回环服务；不退出现有窗口。第二项需要保留的冻结宿主。读取第一项起止时间内Networking日志后，调用`bridgeNativeResponses(rows,report.requests)`；真实静态404输入使用保存的staticResponses，nativeMarker字段由显式诊断生成。原日志留.workbuddy，不上传公开仓库。

本轮职责复核：文档/URL/Task相关身份解析复用native-url-attribution的四元标识；新native-response-bridge只做直接响应标识，和旧散列佐证保持独立，避免从后者提升精确性。新校准器复用native报告器。静态MIME标记集中fixture-static，CLI只管显式选择；未建立第二套SDK运行时。

## 台账及边界

42项相关Node回归通过，最终两仓治理及候选审计写入JSON finalChecks。台账v1.163；RL01–RL44仍43达标/1未达标，DEV-16/17/18开发中。MEM-0189保持第八次，不因当前成功或预期合成404增加/清零次数。

历史上层对象和Page/Frame、真实自然404的直接MIME关联、历史过期因果均未验证；旧Safari iframe、Firefox headers-only、lazy及前轮启动失败保留。Windows原生、完整平台、有效token鉴权及alpha.13长期堆/入口预算继续未验证，Windows最后。

## 修订记录

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.0 | 2026-12-06 | 六个普通响应直接绑定原生loader/Page/Frame/Task；预置显式404标记，十UI未复现，明确旧任务不可回填和自然404尚无阳性。 |
