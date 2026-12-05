# alpha.13：Safari Ant 启动隔离对照

后续：[固定origin与原生会话记录](dev16-alpha13-safari-sessions-20261205.md)在原固定origin反转后复现Naive启动失败，41次40通过1失败；严格WebDriver会话受本机认证阻塞未验证，原JSON不改。

e6181d7/01c0e1f9已推送；同alpha.13的Safari隔离11组/21次UI均通过（756HTTP/525WS），12次独立origin；修正夹具缺资源仍200的问题。原Safari根因未确认、反例保留，RL30整项仍未达标，Windows未验。 [机器记录](dev16-alpha13-safari-isolation-20261204.json)包含每轮origin、版本/UA、协议计数、静态响应摘要和生产文件树核对。DEV-16/17/18继续开发中，没有将新成功覆盖旧失败。

## 固定输入与实测

候选3.0.0-alpha.13，SHA256 `5f6f94854fcb96e8b900cba8f90a78fdca3f5b420dc5e28b1b90155ee1e94cea`；Node22.22.2、pnpm10.29.2、Safari27.2。复用此前templ@8aba5b04的同一双UI生产构建与实际生成sample API，不重打包、不替换SDK、不修改业务源码/基线；69份安装客户端字节匹配归档。每个浏览器副本的生产文件树与原构建逐字节相同；只允许另外创建指定UI的验收探针页并单独存摘要。

11组、21次UI执行全部通过，共756HTTP/525WS；其中12次UI执行使用独立回环origin，包含修正前/后及两种顺序。每次UI36HTTP/25WS，结束活动HTTP/SSE/WS均0。所有组保持实际32MiB、额外256KiB拒绝、16连接/64消费者、共享64B最后释放、卸载前16B及卸载后六项计数归零的原断言；不是只验证页面能打开。

| 对照 | UI顺序 | origin | 静态响应 | 本轮结果 |
| --- | --- | --- | --- | --- |
| fresh-first | naive → antd | 每UI独立 | 修正前 | 通过 |
| ant-only | antd | 固定9560 | 修正前 | 通过 |
| ant-first | antd → naive | 固定9560 | 修正前 | 通过 |
| fresh-second | naive → antd | 每UI独立 | 修正前 | 通过 |
| fresh-third | naive → antd | 每UI独立 | 修正前 | 通过 |
| fresh-reverse | antd → naive | 每UI独立 | 修正前 | 通过 |
| fixed-after-fresh | naive → antd | 固定9560 | 修正前 | 通过 |
| fixed-404-normal | naive → antd | 固定9560 | 404修正后 | 通过 |
| fixed-404-reverse | antd → naive | 固定9560 | 404修正后 | 通过 |
| fresh-404-normal | naive → antd | 每UI独立 | 404修正后 | 通过 |
| fresh-404-reverse | antd → naive | 每UI独立 | 404修正后 | 通过 |

独立origin仍然是父验收页与其内部同源iframe一起运行，未将iframe改为跨源，也未改变实例工厂、认证、服务器路由或资源上限。服务仅绑定127.0.0.1，由系统分配端口；control仍为9561。没有清除用户Safari缓存/页面、退出Safari或修改个人浏览器设置。

## 已确认的夹具问题

两轮反转顺序的Naive阶段均记录到来自Ant构建的缺失资源请求，共4条：修正前2条错误返回200，修正后同样2条返回404，均可与另一构建文件对应。旧夹具先发送200再读文件，ENOENT后只能把Fixture failure当作成功响应体发出。该错误由静态响应status/error/hash确认，不是推测。

现在先读取成功才发送200；缺文件返回404/text/plain/no-store，其他读错误为500。新增真实双回环测试验证相互隔离、自身资源正确、兄弟资源不可见、缺文件404、正确CORS及最多256条诊断；非法端口/CLI参数在发网或打开Safari前拒绝。14项执行器回归通过。

这项修正不能宣称解决Safari根因：修正前对照已通过，并且原200错误也出现在一轮成功样例中。尚未证明浏览器缓存、旧标签页、WebKit调度或SDK中的哪一项导致原挂载失败，不凭一次隔离成功作因果结论。

## 原失败与验收边界

原Safari Ant两次100秒无回传、15秒后runChecks缺失及最终诊断失败均按原日志/JSON保留；原机器记录摘要不变。MEM-0189仍open、cause unknown。本轮只证明列出的隔离及顺序样例通过。原固定origin间歇失败未可靠复现/归因，所以RL01–RL44保守维持43已达标、1未达标（RL30）；RL30内Windows和完整平台同时未验证。

原Safari DOM-only iframe反例、Firefox headers-only失败及lazy预算失败不被本轮覆盖。Windows原生最后；alpha.13长期堆、入口性能、真实RuoYi/token未在本轮重验。下一步应做原失败模式的重复/原生会话归属对照，不将扩大等待时间作为修复。

## 推送和复现

两仓先后多次网络超时，官方API可达而主站443不可达，精确网络根因未确认；最后有界重试成功：AE071d4be..e6181d7，templ8aba5b04..01c0e1f9。没有改远端地址、系统DNS、全局代理或TLS校验。相关失败/成功分列机器记录。

在AE根目录使用Node22.22.2。以下命令复用已冻结的joint-20261204生产输入；若原构建缺失，应重新准备并作为新构建单独留证，不能冒充本轮字节。

```sh
node scripts/run-templ-rl30-safari-v3.mjs joint-20261204 alpha.13 --antd-only --trace-static
node scripts/run-templ-rl30-safari-v3.mjs joint-20261204 alpha.13 --antd-first --trace-static
node scripts/run-templ-rl30-safari-v3.mjs joint-20261204 alpha.13 --fresh-origin --trace-static
node scripts/run-templ-rl30-safari-v3.mjs joint-20261204 alpha.13 --fresh-origin --antd-first --trace-static
```

不加--fresh-origin保留原固定origin模式；--diagnostics才注入页面阶段观测，本轮网格未打开该选项。--trace-static只增加有界服务端观测。所有新运行使用独立输出目录，不覆盖旧失败；通用RL30资源/文件树断言由共用模块核对。

最终检查：执行器14/14、两仓治理测试各10/10；台账v1.152的152份唯一验收证据路径断链0，alpha.13导出目标25项与公共声明8份审计通过。原失败JSON摘要与冻结归档均未变；检查结果和日志摘要在机器记录finalChecks中，不替代Windows验收。templ本轮记录已形成本地提交 `18463d1b`，尚未推送。

## 修订记录

| 版本 | 日期 | 内容 |
| --- | --- | --- |
| v1.1 | 2026-12-05 | 关联固定origin重复新反例与会话未验边界，原始数据保留。 |
| v1.0 | 2026-12-04 | 记录Safari隔离/顺序网格、夹具404修复及推送重试；原失败根因仍未知，平台未验。 |
