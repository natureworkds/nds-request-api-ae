# alpha.13：Safari 固定 origin 的会话与重复对照

2026-12-05后续：f4c5945/ef7fc12c已推送；同alpha.13原生打开双UI两轮4次通过（144HTTP/100WS）。共享/新建驱动仍在POST /session超时；已定位AppIsReady之后的阻塞阶段，GUI bootstrap仅线索，严格会话对照未验证。旧反例及RL30未达标保留，Windows最后。 [新证据](dev16-alpha13-safari-driver-20261205.md) 本页旧JSON保持原字节，后续进展以新证据为准。

5f40b99/18463d1b已推送；同alpha.13固定origin重复41次UI，40通过/1失败（反转后Naive入口未挂载），1440HTTP/1000WS；WebDriver开关/认证已确认，重启前后POST会话均超时，严格会话对照未验证。旧失败保留，RL30仍未达标，Windows最后。 [机器记录](dev16-alpha13-safari-sessions-20261205.json)区分实际执行、预检未执行及待认证项。DEV-16/17/18保持开发中。

## 同包与原模式复验

本页的origin指协议、主机和端口组成的地址。WebDriver会话指测试工具与Safari之间的自动化控制连接；“原生打开”则是通过open命令让Safari打开验收页。

归档3.0.0-alpha.13，SHA256 `5f6f94854fcb96e8b900cba8f90a78fdca3f5b420dc5e28b1b90155ee1e94cea`。Node22.22.2、pnpm10.29.2、Safari27.2。继续复用templ@8aba5b04同一生成sample API、同一双UI生产文件树，69个已安装客户端字节匹配归档。没有重打包、改SDK、改宿主业务或采用基线。

本轮所有UI都使用固定origin http://127.0.0.1:9560，不改端口、不增加原15秒入口等待或100秒回传时限；22轮/41次UI尝试中40通过、1失败，实际协议1440HTTP/1000WS，结束活动HTTP/SSE/WS均0。通过轮继续核对32MiB、额外256KiB拒绝、16连接/64消费者、共享64B最后释放以及卸载前16B/卸载后六项归零。

| 对照 | 轮数 | UI顺序 | UI通过/失败 |
| --- | --- | --- | --- |
| native-normal | 5 | naive→antd | 10/0 |
| native-reverse | 3 | antd→naive | 5/1 |
| native-ant-only | 3 | antd | 3/0 |
| frame-observed-original | 3 | antd→naive | 6/0 |
| unique-fixed-origin | 5 | antd→naive | 10/0 |
| original-after-unique | 3 | antd→naive | 6/0 |

上述41次原生打开使用open -a Safari，没有主动退出Safari、清除缓存或关闭用户页面；因此不能把重复调用称为全新Safari进程/干净会话。unique-fixed-origin仅给父页和iframe URL追加唯一查询值，origin不变、生产文件不变。它的10次成功与随后原URL6次成功一起保留，不能据此把查询值当作已证实修复。

## 重新捕获的失败

反转顺序第一轮Ant通过、Naive失败：15秒后frame.contentWindow.runChecks仍undefined，Naive协议请求0；后续相同顺序两轮通过，原正常顺序5轮、Ant单独3轮均通过。这推翻了“问题仅属于Ant”的窄化理解，当前应称为固定origin切换启动问题。MEM-0189扩展为该现象并保持unknown/open。

失败时Naive根HTML响应摘要与原生产文件一致，同时存在对另一UI资源的404请求；这些服务端记录缺少浏览器请求发起者归属，不能证明失败iframe实际使用了哪个旧文档或模块。404修正后仍复现启动失败，不能把前轮夹具修正称为原Safari问题修复。

iframe DOM白名单快照在后续22次UI执行中才加入，记录readyState/visibility/scripts/preloads和runChecks类型，不读完整DOM、cookie或用户页面。该批全部通过，不能倒用其快照为先前失败作证。

## 原生会话对照：认证完成后仍未验证

准备了--webdriver-shared（同一个WebDriver会话复用页面）和--webdriver-fresh（每UI新建并释放自己会话），会话ID仅记录哈希；不会退出用户Safari或清理全局缓存。但首次创建明确拒绝Allow remote automation，用户选择启用后再试变为POST /session 30秒超时，均发生在SDK验收之前。它们是环境预检未通过，不算SDK资源断言失败，也不算会话对照通过。

最初执行safaridriver --enable遇到认证，非TTY中断字节被当作输入拒绝，失败保留。随后用户已在本机终端完成管理员认证，CUA只读核对“允许远程自动化和外部代理”Value=1，未切换其他设置，也未将用户书签或完整界面树写入仓库。认证后驱动/status返回ready:true，但POST /session仍30秒超时，未取得可用会话ID。真实创建、复用、新建与DELETE/窗口回收仍未验证。

新会话帮助函数仅接入显式RL30试验；原有native-iframe-browser/SSR入口没有改动。不能以未验证的新传输冒充历史入口回归。

进一步对照：独立Node HTTP连接（Connection:close）同样/status 200而POST /session超时；这未支持“HTTP连接复用导致阻塞”的猜测，不能上升为已排除所有客户端问题。用户随后明确授权退出重开Safari一次；UI观察到新窗口，允许的只读进程核对显示PID97268启动于12月5日10:32:31，晚于重启前探针10:30:13。退出瞬间isRunning:false未捕获，不能称为清空缓存或消除所有残留。重开后的首次会话仍超时，驱动报告ready:true并记录自身进程已停止；没有因结果不理想而删除证据。

该会话工具阻塞发生在SDK测试开始之前，不能与已捕获的固定origin页面挂载失败合并认定一个根因。无需用户重复已完成的开关或认证步骤，当前严格会话对照受驱动响应阻塞。

## 状态和复现

原JSON、失败日志/摘要及前轮隔离成功证据均保留。RL01–RL44主状态仍43已达标/1未达标（RL30）；该项内严格会话对照、Windows原生及完整平台未验证。原Safari DOM-only iframe、Firefox headers-only与lazy预算失败继续保留。alpha.13长期堆/入口预算及真实RuoYi/token未在本轮重验。

在AE根目录使用Node22.22.2，复用冻结的joint-20261204输入：

```sh
node scripts/run-templ-rl30-safari-v3.mjs joint-20261204 alpha.13 --repeat=5 --trace-static
node scripts/run-templ-rl30-safari-v3.mjs joint-20261204 alpha.13 --repeat=3 --antd-first --trace-static
node scripts/run-templ-rl30-safari-v3.mjs joint-20261204 alpha.13 --repeat=5 --antd-first --unique-navigation --trace-static
# 认证已完成，但驱动仍超时；以下严格会话对照尚未完成验收
node scripts/run-templ-rl30-safari-v3.mjs joint-20261204 alpha.13 --webdriver-shared --repeat=3 --trace-static
node scripts/run-templ-rl30-safari-v3.mjs joint-20261204 alpha.13 --webdriver-fresh --repeat=3 --trace-static
```

输出目录每次独立创建；总CLI退出1时仍需逐轮检查summary，不能把后续通过轮误记失败。收集器现可核对多次运行与预检无会话两种情况，继续共用RL30资源/生产树断言，不另写SDK实现。

## 工具事件

MEM-0107第十四次记录格式化后旧补丁锚点失效，工具拒绝且未写文件，读取实际块后修正；只读进程枚举被沙箱拒绝（MEM-0195），不据此宣称进程数或窗口归零。MEM-0196记录非TTY密码提示的中断字节不是终止信号，后续系统认证由用户终端完成。上述工具事件不计SDK失败。

最终检查：Node22执行器15/15、两仓治理测试各10/10通过；台账v1.153的153份唯一验收证据路径断链0，alpha.13归档、25个导出目标和8份公共声明审计通过。旧失败/隔离JSON摘要未变。上述工具检查不代替真实WebDriver会话验收。templ本轮摘要已形成本地提交 `ef7fc12c`，尚未推送。

## 修订记录

| 版本 | 日期 | 内容 |
| --- | --- | --- |
| v1.1 | 2026-12-05 | 关联驱动阶段诊断和新原生打开控制，不改历史机器证据或升级RL30状态。 |
| v1.0 | 2026-12-05 | 记录固定origin重复中的Naive失败、原生会话预检与待认证边界，不覆盖旧证据。 |
