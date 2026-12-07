# alpha.13：实时日志分层校准与自然404复核

**实时日志渠道没有整体失效，但本机Networking进程的实时可见性仍未通过校准，底层原因未确认。** 本轮排除了输出格式、PTY和结束方式的单点解释；普通Safari主进程实时可见，Networking仅归档可见。不能用其他进程的阳性事件替代目标进程，也不能由缺日志断言自然404不存在原生加载对象。

## 修订记录

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.0 | 2026-12-07 | 分层验证格式、进程和选择器；12个普通响应归档直连、19条自然404复核仍缺直接身份；记录排除、同包稳定控制和未验证边界。 |

[机器证据](dev16-alpha13-safari-logstream-20261207.json)保存数值、脱敏关联、私有原件摘要和最终检查。原系统日志、账号字段、指针及完整Task会话GUID仅在忽略目录，不提交Git。[前轮自然失败](dev16-alpha13-safari-natural404-20261206.md)及其重叠/端口失败原样保留。

## 先推送，再验证同一候选

AE `846142e`、templ `68808c56`均已推送成功，两仓exit0，随后开始诊断。只使用命令级HTTP1.1，没有更改全局Git设置。

候选仍为3.0.0-alpha.13，SHA256 `5f6f94854fcb96e8b900cba8f90a78fdca3f5b420dc5e28b1b90155ee1e94cea`；两仓归档摘要一致。Node22.22.2、Safari27.2/WebKit21625.2.8.18.4；读取ps确认Safari486与Networking492均属当前UID501，进程未重启。本轮不创建WebDriver会话、不退出Safari、不重打包或修改SDK、templ源码/依赖/生成基线。

## 第一层：日志命令和输出方式能否工作

用三个新的非敏感logger标记，在2/5/8秒发送；四个读取器同时运行，独立比较输出格式、是否连接PTY，以及自然12秒结束与9秒SIGINT。每路都捕获同样三个唯一标记。这些是日志工具控制，不是Safari或SDK请求。

| 读取方式 | 精确标记事件 | 退出码 |
| --- | --- | --- |
| file-ndjson | 3 | 0 |
| file-json | 3 | 0 |
| interrupt-ndjson | 3 | 0 |
| pty-ndjson | 3 | 0 |

证据不能推出“Networking也可见”。PTY只验证标准输出终端特征，没有启动用户Terminal窗口。没有改日志策略。

## 第二层：目标进程能否被实时观察

第一窗口26.30秒，在3/12秒各运行一次普通MIME控制；第二窗口31.52秒，在5/20秒各一次。每次父页及两个iframe各发一个带唯一MIME的请求，两次200、一次预期404，均完成浏览器正文、状态和Server-Timing响应ID核对。共12个独立响应，8个200、4个合成404，不计入SDK调用或自然404。

| 组/选择器 | 全部实时事件 | Networking实时事件 | 控制实时可见 | 归档完整Page/Frame/Task |
| --- | --- | --- | --- | --- |
| elevated/pid | 2 | 0 | 0/6 | 6/6 |
| elevated/prefix | 2 | 0 | 0/6 | 6/6 |
| elevated/subsystem | 1108 | 0 | 0/6 | 6/6 |
| process-selectors/pid-debug | 0 | 0 | 0/6 | 6/6 |
| process-selectors/pid-default | 0 | 0 | 0/6 | 6/6 |
| process-selectors/name | 0 | 0 | 0/6 | 6/6 |
| process-selectors/path | 0 | 0 | 0/6 | 6/6 |

第一窗口pid、prefix流各两个事件均为独立logger标记；subsystem流另有1106条Safari主进程WebKit事件。Networking为0。第一窗口归档1193条、第二窗口1125条目标进程记录，各自六个控制都能直接绑定原生Page/Frame，再沿同进程/boot/四元身份连接完整Task。**归档阳性成立，实时目标进程校准失败。** 七路读取器全部exit0，stderr无错误；不能用exit0代替事件覆盖。

这排除了“所有WebKit实时事件都不可见”，也不支持“只写错一个PID谓词”或“只因debug级别”解释。它没有证明具体权限、系统日志策略或WebKit内部交付行为是哪一个根因。

本机log帮助列出process可查询level/persist/stream，但普通用户执行config --status要求root。非交互sudo只读查询又明确要求密码，未取得配置值。没有索取密码、设置stream:live、重置日志或改SIP。管理员配置与其因果作用仍**未验证**，不能写成“权限已经解决”。

## 第三层：已捕获自然404能否直连原生对象

按前轮实际日志窗口2026-12-06 22:50:28–23:01:22（Asia/Shanghai），对21个已有唯一标记重新做跨进程归档查询，包含19主样本和2条排除样本，不新增缺失路径请求。

返回的一条记录来自/usr/bin/log自身，是前次查询文字，不是原生响应。解析器要求NetworkResourceLoader响应MIME字段、状态与来源身份，不能把查询文字、URL片段或邻近日志算作命中。19条主响应再次全部missing、owners为空；仍为7条消费文档已验、12条未归属。普通控制自己的Page/Frame/Task只属于这些控制，绝不分配给自然失败请求。

因此“仅等待归档落盘就能补上目标标记”在本次延后查询中没有得到支持；永久缺失、首次发网者、指定SpeculativeLoad对象、历史Task2514/C3658等身份与缓存过期因果仍未验证。旧7条响应/文档ID和旧失败证据不改写。

## 同候选真实SDK控制

确认没有其他native批次运行后，串行执行冻结生产树的稳定64资源模式，Naive和Ant各通过36HTTP/25WS，合计72HTTP/50WS。共享backing两视图按64B只计一次，32MiB预算、连接/消费者限制和显式卸载继续按原断言执行；两端retained/active/connections/consumers/bytes及各origin资源归零。稳定资源摘要仍为`2145ac06f104f83e5d6eef8474319b532610bc5ee0cb3f2aa897e0f708cccb45`。

这是独立稳定托管控制，不覆盖原固定origin切换模式的启动失败。目标实时渠道未校准前，本轮没有继续堆叠原模式404压力样本，也不将普通fetch控制冒充生成API测试。

## 校准工具与失败证据

新增scripts/native-log-quality-v3.mjs，只负责离线诊断质量。复用native-response-bridge的MIME匹配规则，分开记录日志命令事件、目标PID事件、精确控制MIME和归档完整绑定；不进入SDK发布产物。不完整NDJSON抛错，过滤说明和完成统计不是事件。实时可见MIME与完整原生身份分开，不因校准阳性就宣布目标阴性成立。

职责复核：第三次同类实时采集核对提取到离线质量模块，响应标记正则继续共用，不再复制到临时分析脚本；运行编排和系统权限仍在验证层。新增测试覆盖错误PID、其他进程、查询文字、状态冲突、缺boot、部分控制、退出失败和截断记录。

本轮保留以下边界，不能合并为SDK失败：

- 有意运行沙箱负对照：三个log进程exit64，两个本地控制因listen EPERM退出，0SDK执行；沙箱外新目录再运行，原件不覆盖。
- 首轮归档时间参数误用ISO形式，exit64。按已安装工具要求改为明确转换后的本地YYYY-MM-DD HH:MM:SS，新输出exit0；拒绝不能算空归档。
- 首次10项单测9过1败：测试错误预期截断文本在第6行，实际第5行；解析器已正确拒绝。修正测试行号后相关49项回归全过，保留首轮摘要。
- 一次只读猜测旧脚本persist.py失败；从rg实际清单发现write-evidence.py后读取，没有SDK副作用。
- 首次提交钩子继承全局Node25并给出引擎警告；独立验证此前已在Node22通过。保留偏差摘要，显式导出Node22 PATH后重新检查并保存修订，不把钩子结果作为Node25验收。

普通MIME控制服务及本轮自有log读取器均已结束，无Safari退出/重启或其他进程终止。具体命令、窗口、原件SHA和同包审计见机器证据；原系统日志不入Git。

## 复验入口与状态

在AE根目录使用Node22.22.2；确认无其他native执行器后，每次换新的输出目录：

```sh
node scripts/verify-native-mime-bridge-v3.mjs .workbuddy/<new-run>/mime-calibration
node scripts/run-templ-rl30-safari-v3.mjs joint-20261204 alpha.13 --stable-assets --trace-static --trace-context --trace-documents --trace-native-404
node --test tests/native-log-quality-v3.test.mjs tests/native-response-bridge-v3.test.mjs
```

第一项本地服务/原生浏览器需要对应执行权限，不能在沙箱拒绝后计作已验证。日志只读采集可用`log stream --style ndjson --level debug --timeout 30 --process <当前NetworkingPID>`；须先用同一窗口的已知响应校准。进程ID从当前ps读取，不照抄486/492。若要继续查进程日志策略，由具备管理员认证的本机操作者仅执行`sudo /usr/bin/log config --status --process <当前PID>`，保留输出并先脱敏；本轮没有执行成功，也不建议未经证据更改策略。

台账v1.165；RL01–RL44仍43达标/1未达标（RL30），DEV-16/17/18继续开发中。MEM-0215登记本轮第二次独立调查，多个控制/读取器不重复计数；MEM-0189启动失败次数仍9，仅补跟进。

**未验证：**Networking实时不可见的底层原因、19条自然404原生加载对象/Page/Frame/Task直接身份、12条其他消费文档、历史首次发网及过期因果；有效token鉴权、alpha.13长期堆/入口预算、完整平台和Windows原生仍未验，Windows留到最后。旧Safari iframe、Firefox headers-only、lazy反例与前轮重叠/端口错误继续保留。两仓治理和候选审计见JSON finalChecks，文档通过不替代运行验收。
