# DEV-17：alpha.10 SSR仅客户端与独立多应用

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.0 | 2026-11-19 | 同alpha.10新SSR宿主dev/production与三个独立安装/生成/构建应用通过；完整平台、共享刷新/物理流及资源矩阵未完成。 |

**本轮指定的本机固定样例通过，DEV-16/17仍开发中。** 采集于2026-11-18开始，2026-11-19收敛文档；文件名保留采集批次日期。 本文验证SSR（服务端先输出HTML，再由浏览器接管）能否只在浏览器使用AE，以及三个分别构建的同页应用能否按实例所有权调用生成API。它没有实现服务端SSR请求，也没有把templ工程改成SSR。

[机器结果](dev17-alpha10-platform-20261118.json)、[安装/生成/类型/构建/浏览器日志](dev17-alpha10-platform-20261118.txt)。原[alpha.9平台记录](dev17-alpha9-platform-20261116.md)及其他历史证据不改写，不因本轮通过而升级旧版本范围。

## 候选和安装条件

使用原`3.0.0-alpha.10` tarball，SHA256 `0f7f1fff3412c83fe524033fd27f680434151b99ff473977f4d6c40c07fe2c40`；修复源码e87b1f9，本轮验证起点b272b04。没有重新打包、改SDK或更换templ依赖。

Node22.22.2、pnpm10.29.2、macOS arm64、实际Chrome157.0.8103.79。SSR宿主位于新的含空格路径，主应用shell、child-a、child-b再分别建立自己的node_modules；四个安装均核对同归档全部69客户端JS。没有链接到AE源码或借用SSR的node_modules。三个应用各用自身安装中的Vite8.3.8构建。

首次冻结安装使用真实alpha.10 TS宿主的锁快照[platform-alpha10-install-lock.yaml](../../tests/fixtures/platform-alpha10-install-lock.yaml)，SHA256 `a9e00c78acbcee33f660c3a42bf8a1f92a7c175b8e7c2438b46f682f9929f3fc`；与该原安装锁逐字相同，相对归档仍为vendor/request.tgz。锁中没有个人绝对路径。这是验收夹具，不是AE替普通宿主管理业务锁。

SSR模式装配会增加Express等依赖，SSR生产输出另做部署依赖安装；这些步骤不是“全程冻结安装”。三个应用复用SSR最终依赖配置与锁，以冻结安装控制实验条件，并各自运行包内CLI pull/apply。生成API来自同一8-operation规范，配置为single分组；不是手写DTO或仅复制SSR已生成代码。

## SSR：服务端保持空状态，客户端接管

| 阶段 | 实际结果 |
| --- | --- |
| Node安全导入 | 7个SDK入口、生成api/factory/source/模型4入口可导入，默认状态uninitialized |
| 服务端误用 | 显式createNdsAPI得到API_PLATFORM_UNSUPPORTED，凭据读取0、SDK网络I/O观测0 |
| dev / production HTML | 两种模式均200、uninitialized/server-rendered，无实例ID或测试凭据；渲染阶段协议请求增量0 |
| 浏览器接管 | 每模式configure1、凭据读取5；生成原体、withResponse、自由http、422类型错误、生成SSE、WS取票/send/接收通过 |
| 协议与清理 | 总12 HTTP、2 WS握手，最终活动HTTP/SSE/WS均0，服务和Chrome停止 |

Node探针在SDK导入前给fetch设置计数/拒绝观察点；应用服务器正常读文件、渲染HTML不属于这里的“SDK网络I/O”。7个入口及生成TS来自该宿主实际安装与tsx加载器，不使用仓库源码代替包。

Quasar的AE客户端boot负责初始化，业务在onMounted中调用生成API；服务器渲染不调用接口，也不读取浏览器凭据。测试CSP只允许本机协议端点，没有直接移除安全策略。每模式主动触发一次422，Runtime异常为空；不把预期HTTP错误说成控制台全零错误。

这仅验证首期“SSR宿主仅客户端接入”。服务端请求、SSR数据预取、跨入站请求的实例及自动水合数据缓存均不属于本次能力。

## 三个独立应用：生成能力复用与资源隔离

shell、child-a、child-b各自真实冻结安装、pull/apply、严格类型检查、独立生产构建。安装目录互不相同，输入/锁/生成物和实际模块摘要核对；三套关键生成API与SSR同源一致。子应用类型反例覆盖查询参数类型和返回字段类型，SSR还有必填参数与原体/full类型检查；没有用any或手写模型掩盖生成缺口。

每个生产bundle都包含SDK状态标记，SDK没有被external成一个共享模块；shell只把子应用作为模块加载。浏览器完成9次HTTP，4个实例ID（共享主实例、私有A/B、重挂载A）互不相同：

- 主应用持有共享实例，把已绑定生成API交给A/B。A卸载只取消自身在途请求、关闭自己的SSE句柄；共享实例仍ready，B订阅及带合成认证的请求继续。
- A/B通过各自createGeneratedApi绑定私有实例，同名origin可映射不同地址和凭据来源。A销毁后旧API报API_INSTANCE_DESTROYED，B继续；A重挂载取得新实例ID。
- 共享所有者销毁后旧门面拒绝调用，不回退到默认实例；B私有实例仍可调用。三个bundle均未开启默认boot，默认状态始终uninitialized，误用默认API为API_DEFAULT_NOT_READY。

最终活动HTTP/SSE/WS为0，Runtime异常0。普通单宿主仍优先用自动boot和静态API；显式实例工厂用于这里的高级多应用所有权场景，不要求普通开发者为每个接口创建实例。

本组的A/B SSE是两个句柄各自的物理连接；不是共享同一物理连接的消费者租约。`sharedAuthContinues`证明借用生成API后的合成认证请求仍正常，不是刷新single-flight测试。共享刷新期间卸载、共享物理流所有权、旧版本/其他realm拒绝仍需同alpha.10后续样例，不能继承alpha.9结果。

## 证据、复核与剩余边界

输出位于新的.workbuddy/platform-alpha10-ssr-20261118；SSR原始网络另存ssr-network.json，后续多应用服务不会覆盖该12请求记录。所有旧输出目录、锁夹具和归档保留。三个自有端口9560/9561/9570已重新短暂绑定并释放，验证无残留监听。

profile显式固定日期、归档、锁来源和输出；日期不再误用旧记录的11-16，默认历史alpha.8 profile不改。旧收集器保留原404/缺LF等历史前提，本轮使用新的只读收集器，不把旧失败搬成新失败，也不掩盖它们。本轮有只读文件定位失误，按MEM-0112第十八次同任务事件记录；文档收尾Python stdin在写入前编码失败，按MEM-0067第四次记录，改用落盘Node完成。安装/生成/运行验收没有新增SDK失败。

最终五个工具脚本语法检查、Node22治理检查通过；治理保留三项既有拆分提示，不把提示说成失败或零提示。实际治理日志与本轮脚本摘要一并进入机器记录和文本日志。SDK未改，本轮不重复整套659源码回归，也不将旧源码通过代替新包浏览器验收。

收尾逐一重算机器记录内129个文件摘要全部相等；AE归档与templ中同版vendor归档字节一致，锁快照仍与真实alpha.10原宿主一致。对比b272b04，原已跟踪验证证据和ae/源码无修改，templ工作树干净；26个E与154个AC的ID/状态与原表完全相同，只附加本轮局部证据。新增收集器223非空行，相关文本为LF，报告链接可定位。

在AE根目录/Node22.22.2，有同归档和缓存/依赖源时，新一轮为profile设置**新output**后执行：

```sh
pnpm prepare:platform --platform-profile tests/fixtures/platform-alpha10-profile-v3.json
pnpm test:platform --platform-profile tests/fixtures/platform-alpha10-profile-v3.json
pnpm test:platform-bundles --platform-profile tests/fixtures/platform-alpha10-profile-v3.json
pnpm exec node scripts/record-platform-hosts-v3.mjs --platform-profile tests/fixtures/platform-alpha10-profile-v3.json
```

前三条会安装、生成、构建并运行自有服务/浏览器，已有目录会拒绝覆盖；不能对本轮目录直接重跑。最后一条在保留本机原始产物时只读复核四套安装、模块/类型/HTML/网络/文件摘要，不重新发请求，不重新安装或发布。

下一优先级为同alpha.10共享认证刷新和共享物理流所有权，再核对剩余资源/profile与外部环境。Windows、最低/稳定Chrome/Edge/Firefox/Safari矩阵、Safari原生自动化、自然GC/整夜/后台/RSS、真实后端token/ticket/持久化幂等仍未验证；本轮不连接RuoYi，不外推上轮可达或失败状态。服务端SSR请求、特定微前端框架完整适配、跨窗口透明共享仍在首期范围外。180项完整E/AC与DEV-16/17状态不升级，无CI、推送或npm发布。
