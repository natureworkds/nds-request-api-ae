# DEV-16 · alpha.12 templ 双 UI 的 RL30 本机复验

同一冻结 alpha.12 在 Chrome119/158、Safari27.2、Firefox124/161 的 templ 双 UI 联合压力样例全部通过。五版、十组共360次协议HTTP、250次WS握手，结束时两端所测资源归零。[机器证据](dev16-alpha12-templ-rl30-20261127.json)保存实际版本、逐组返回值、生产文件和日志摘要。

**RL30 本机已达标，完整平台仍未验证。** [44项矩阵](dev16-alpha12-rl-matrix-20261127.md)纳入本轮证据后仍为43项达标、0项未达标、1项未验证；本轮360/250与原24组1233/101分别计数。

## 同包与宿主

alpha.12 SHA256为 `f612f3387fc3ec71e0f019d378a65e4eb35a06ca20f58908b4354fd931826590`。从templ提交 `efef21cc` 导出隔离副本，复用其实际安装依赖；69个客户端模块逐一核对归档。副本新增sample规范并实际pull/apply生成API，运行Vue类型检查与双UI生产构建，再注入既有压力组件。没有改宿主业务源码，没有重新打包，也不将复用依赖称作全新安装。

环境为macOS arm64、Node22.22.2。双UI生产目录在 `.workbuddy/dev16-alpha12-rl30-joint-20261127/`。每个浏览器均加载这两套相同生产字节，收集器核对入口HTML及完整资产摘要。

| 浏览器 | UI组数 | 每组HTTP / WS | 结果 |
| --- | --- | --- | --- |
| Chrome119.0.6045.105 | 2 | 36 / 25 | 通过 |
| Chrome158.0.8127.88 | 2 | 36 / 25 | 通过 |
| Safari27.2 | 2 | 36 / 25 | 通过 |
| Firefox124.0 | 2 | 36 / 25 | 通过，SSE首字节对照 |
| Firefox161.0 | 2 | 36 / 25 | 通过，SSE首字节对照 |

Firefox镜像重新核对已有官方SHA256与Mozilla签名后只读挂载，实际BuildID为20240311145044和20261118180411。Firefox协议服务立即发送合法SSE首字节，本轮没有重跑仅响应头对照，旧失败保留。Safari通过同源观测页运行实际生产组件，未使用模拟浏览器。

## 核对的资源与生命周期

- 同一实例16个连接额度由2条SSE和14条WS占满；第17条在ticket发出前拒绝，释放后复用。单连接16名消费者和实例64名消费者的上限成立。
- 实际生效的实例原始接收预算为32MiB，满额仍可用，多收256KiB时受影响句柄终止，健康同伴和另一实例继续，容量随后可复用。消费者显式配为64MiB，不能掩盖实例32MiB上限。
- 两个1B视图共享64B底层，只计64B；第一次释放后仍计64B，最后释放归零。两名WS消费者共享16B待取帧，释放一名后仍计16B。
- Vue卸载前，同一所有者持有在途HTTP、SSE和WS。卸载恰好执行一次，取消HTTP和待读取并销毁实例；客户端active/retained/sharedWork/connections/consumers/bytes及origin各项归零，服务端活动HTTP/SSE/WS均为0。
- 刷新样例中，原调用者取消后真实刷新工作继续占额；迟到等待者沿用原期限，回调最终结算前不归还名额。此处为合成凭据和受控回调，未验证真实后端刷新服务。

这是固定P0样例，不表示任意业务负载的生产容量已经校准，也不表示浏览器原生缓冲或宿主对象的堆大小精确可控。

## 如何复验

在AE根目录使用Node22.22.2，templ应已安装上述同摘要归档。输出目录必须为空，重跑时更换run名称。保持回环端口9560/9561空闲，各浏览器依次执行。

```sh
node scripts/run-templ-rl30-v3.mjs ../nds-web-templ joint-20261127 build-only alpha.12
node scripts/run-templ-rl30-chromium-v3.mjs chrome 158.0.8127.88 '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' joint-20261127 alpha.12
node scripts/run-templ-rl30-safari-v3.mjs joint-20261127 alpha.12
node scripts/run-templ-rl30-firefox-v3.mjs '/path/to/Firefox.app' 124.0 initial-byte joint-20261127 alpha.12
node scripts/record-alpha12-templ-rl30-v3.mjs
node scripts/record-alpha12-resource-matrix-v3.mjs
```

浏览器路径和版本须按实机核对。收集器核对本轮progress.json指向的原始目录，不会重启浏览器；新一轮需按实际路径更新输入。Git环境隔离复用既有本地白名单，只作用验收子进程，不改变SDK校验或全局配置。

## 保留的边界

Windows、Edge119/稳定版、Safari17.4等约定平台仍未验证，RL30整项保持未验证。Windows留到最后。Safari iframe DOM移除原反例保留；这里显式Vue卸载不证明仅移除iframe会自动清理。有效RuoYi token鉴权保持未验证，长期堆与生产入口预算仍待同包复验。没有推送、发布或加入CI。

## 修订记录

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.0 | 2026-11-27 | 登记同包五版双UI RL30本机通过，核对32MiB/共享存储/组件卸载；完整平台和真实鉴权仍待验。 |
