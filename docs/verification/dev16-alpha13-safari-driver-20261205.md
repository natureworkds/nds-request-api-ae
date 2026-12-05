# alpha.13：Safari 驱动会话超时定位与对照

后续实测：同alpha.13实际连接用户Terminal驱动：8次创建均HTTP500，45秒观测窗口确认驱动自身约30秒创建超时，真实会话行为未验证。原生控制固定origin为1通过/1失败，独立origin两UI通过，合计108HTTP/75WS；失败首次有Naive正确入口DOM和静态200证据。RL30仍未达标，Windows最后。 [新记录](dev16-alpha13-safari-terminal-20261205.md) 本页JSON仍保留原字节，历史“待启动”状态以本轮已执行记录接续。

AE `f4c5945`、templ `ef7fc12c` 已推送。本轮将阻塞定位到驱动已发现 Safari、进入 `AppIsReady` 并请求原生自动化会话之后；仍未取得可用会话 ID，精确根因未确认。[机器证据](dev16-alpha13-safari-driver-20261205.json)保留成功、失败、环境预检和日志摘要，旧 JSON 不覆盖。

本页的 WebDriver 会话是验收工具与 Safari 之间的控制连接；它不是 AE 请求实例。共享会话复用同一控制连接，每 UI 新会话则应分别创建并删除控制连接。只有真正取得会话 ID、运行页面并完成释放，才算完成这两种方式的比较。

## 同包身份与结果

继续使用 `3.0.0-alpha.13`，SHA256 `5f6f94854fcb96e8b900cba8f90a78fdca3f5b420dc5e28b1b90155ee1e94cea`。Node 22.22.2、Safari 27.2，驱动版本 `21625.2.8.18.4`；未重打包、改 SDK、宿主业务或基线。69 个已安装客户端文件、真实生成 sample API 和 templ@8aba5b04 的双 UI 生产文件树仍与冻结样本一致。

| 对照 | 实测 | 验收含义 |
| --- | --- | --- |
| 固定 origin，原生打开，Ant→Naive 两轮 | 4 次 UI 全通过，144 HTTP / 100 WS，结束活动连接均 0 | 本轮可执行的生成 API、共享缓冲与卸载断言通过；不是全新 Safari 进程 |
| 自建驱动，共享会话 | `/status` 200、ready=true；首次 `POST /session` 30 秒超时，自建驱动停止 | 没进入 UI，严格共享会话验收未验证 |
| 自建驱动，每 UI 新会话 | 首轮两 UI 均在创建时超时；结构化记录显示 created=false、driverStopped=true，协议请求 0、夹具关闭后 active 全 0 | 两次 UI 预检未验证，不计 SDK 断言失败 |
| 首次每 UI 新会话执行，未补结构化诊断前 | 两轮共四次创建超时，真实协议 0，结束 active 全 0 | 原始日志、summary 和哈希另存 initialFresh，不覆盖或补造早期诊断 |
| 普通权限，browserName=safari | `/status` 200；`POST /session` 30002 ms 超时 | 失败保留 |
| 普通权限，额外 platformName=mac | `/status` 200；`POST /session` 30000 ms 超时 | 未支持“显式平台即可修复”的猜测 |
| mac 加 safari:useSimulator=false 的负对照 | HTTP 500，明确报告 macOS 与该能力不兼容 | 不是可采用的解决方案，也不是 SDK 缺陷 |
| Terminal 启动官方驱动 | 未执行，等待用户手动启动 | 启动环境因果对照未验证 |

本轮合并计数为 3 个有 summary 的轮次、6 次 UI 尝试：4 次通过、2 次预检未验证；另有共享入口在创建 summary 前失败。首次四次新会话失败与能力探针独立保留，不混入通过次数。普通权限与提升本任务执行权限的路径均失败，因此不能把问题简单归因于沙箱。

通过轮保持原 15 秒入口等待、100 秒回传时限与固定 `http://127.0.0.1:9560`。核对 32 MiB 默认接收上限、额外 256 KiB 拒绝、16 连接、64 消费者、共享底层存储 64 B 最后释放，以及卸载前保留 16 B、卸载后六项资源归零。复验成功不撤销[此前 40 通过 / 1 失败](dev16-alpha13-safari-sessions-20261205.md)中的固定 origin 切换反例。

## 驱动日志的定位范围

仅给本轮三次能力探针使用官方 `--diagnose` 参数。依据本机 `man safaridriver`，它为该次驱动运行生成诊断日志，没有修改全局诊断设置。日志文件使用 HTTPService 进程 PID；包装进程与服务进程 PID 不同。最初按包装 PID 查找得到空列表，不能据此声称驱动未产生日志；补充映射和原日志 SHA 已保存在 capabilityProbes。

读取范围仅限三个自有 HTTPService PID。原始系统日志留在被 Git 忽略的 `.workbuddy/alpha13-safari-driver-20261205/`；入库 JSON 只保存路径、SHA256、大小和脱敏片段，不提交整个系统日志或真实会话 UUID。

同一探针日志依次出现：

1. `Server root port lookup error - bootstrap: not privileged`。
2. 原生窗口前置请求 `bringForwardRequest` 失败。
3. 状态 `WaitingForAppLaunch --> AppIsReady`。
4. `requesting new automation session` / `Requesting New Session`。

HTTP 日志确认驱动收到 `POST /session`；在客户端 30 秒上限内没有成功响应。日志中的内部跟踪 UUID 不是客户端已取得的可用 WebDriver 会话，不能据此填写 sessionCreated=true。GUI bootstrap 表示进程访问图形会话服务的启动环境；上述错误与超时同时出现，只能作为调查线索，不能直接认定根因。

本机 8080 监听检查当时无监听结果，未发现 RuoYi 占用这一端口；没有据此改后端端口。之前的远程自动化开关、用户本机认证、独立 HTTP 客户端和获准重启一次的对照都保留，不要求重复认证，也没有再次退出 Safari。

## Terminal 启动对照与复验步骤

电脑控制工具明确拒绝操作 `com.apple.Terminal`，因此未创建窗口、未输入命令，Terminal 启动方式暂未验证。为验证 GUI 启动环境这一假设，已请求用户在本机 Terminal 的新窗口执行：

```sh
/usr/bin/safaridriver -p 9588 --diagnose
```

这是官方驱动，不需要 sudo 或再次变更权限。保持该专用窗口运行；如果报端口占用，先报告错误，不终止未知进程。驱动启动后，在 AE 根目录使用 Node 22 执行以下两组，串行运行：

```sh
node scripts/run-templ-rl30-safari-v3.mjs joint-20261204 alpha.13 --webdriver-shared --repeat=2 --trace-static --webdriver-endpoint=http://127.0.0.1:9588
node scripts/run-templ-rl30-safari-v3.mjs joint-20261204 alpha.13 --webdriver-fresh --repeat=2 --trace-static --webdriver-endpoint=http://127.0.0.1:9588
```

这些命令依赖本机已保留的冻结生产样本 `.workbuddy/dev16-alpha13-rl30-joint-20261204`，并非 Windows 交接入口。不得把它当作新克隆后即可运行的完整安装命令。

外部驱动地址只允许带显式端口的 `http://127.0.0.1` origin，不接受凭据、外部主机、路径、查询或片段。没有自动回退；普通模式仍自行创建驱动。工具仅删除自己实际取得 ID 的会话，不停止外部驱动，不删除未知会话。成功后应核对：共享组各 UI 的 ID 哈希相同；新建组每 UI 哈希不同；各自 DELETE 成功；驱动仍由启动者持有。关闭专用驱动应由启动者在该 Terminal 窗口 Ctrl+C，不能用全局 kill。

如果创建又超时，没有返回 ID，工具无法安全删除未知会话。应先保留日志，由启动者结束该专用驱动后再安排下一组，不把该状态当作已清理或继续重复试探。这些真实创建、复用、DELETE 和外部驱动退出结果目前均未验证。

## 工具验证与未完成边界

外部驱动接入的 3 项协议夹具检查通过：地址限制、导航/观察、只删除自有会话、stop 幂等、创建被拒时不删未知会话且外部服务仍活着。它们是受控 HTTP 协议测试，不是 Safari 真机会话验收。首次沙箱监听 EPERM 的 1 通过 / 2 环境失败日志保留，提升本任务回环执行权限后 3/3 通过。

最终 Node 22 执行器回归 16/16、两仓治理测试各 10/10 通过。台账 v1.154 的 154 份唯一证据路径缺失 0；冻结候选的 25 个导出目标、8 份公共声明一致，旧机器证据与 AE/templ 两份归档 SHA 不变。以上工程检查不替代真机会话验收。

严格会话比较仍未验证；驱动超时根因未确认。RL01–RL44 继续 43 已达标 / 1 未达标（RL30），其中 Windows 原生、完整平台仍未验证。DEV-16/17/18 继续开发中。保留原 Safari DOM-only iframe、Firefox headers-only 和 lazy 预算失败；alpha.13 长期堆、入口预算与真实有效 token 鉴权本轮未重验。Windows 留到最后。

templ 本轮文档摘要已保存为本地提交 `88a37a8b`，尚未推送；它绑定本页 JSON 的精确 SHA256。用户指定的前一批 `f4c5945` / `ef7fc12c` 已推送，两批交付状态分开记录。

## 修订记录

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.1 | 2026-12-05 | 关联Terminal已执行与客户端竞争修正，历史机器证据不覆盖，RL30状态不升级。 |
| v1.0 | 2026-12-05 | 记录同包驱动阶段诊断、自建共享/新建预检、两轮原生对照、外部驱动所有权和待执行步骤；失败证据保留。 |
