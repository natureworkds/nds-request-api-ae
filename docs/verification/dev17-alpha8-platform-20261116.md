# DEV-17 / DEV-16：alpha.8 SSR客户端与独立多应用bundle

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.0 | 2026-11-16 | 同归档新建真实Quasar SSR宿主，dev/production和独立三bundle实测；失败与后续缺口分开记录。 |

这份报告验证两件事：SSR宿主只在浏览器接管后启动AE，以及分别构建的应用如何借用生成API或管理私有实例。本机两项样例通过，首期范围仍不包含服务端SSR业务请求和特定微前端框架适配。不是完整E13/平台矩阵验收。

## 使用的版本与产物

同一3.0.0-alpha.8 tarball，SHA256 64d10ecb4776d363a10308613d741537810850e276d4b5a92689400e597e1499，未重打包或修改SDK。新宿主在AE根目录的`.workbuddy/platform-alpha8-20261116/SSR host with spaces`，实际file归档安装，非源码link；Quasar2.35.0/@quasar/app-vite3.10.2、Vue3.5.34、Node22.22.2/pnpm10.29.2。真实浏览器Chrome/157.0.8103.52，本轮未测试其他版本/平台。

宿主复用既有安装构造器、包内CLI/Orval和合成OpenAPI规范，生成8个operation，不手写DTO或业务path/method。pull/apply、宿主vue-tsc及生产SSR构建成功；三独立bundle另做strict tsc类型正反例。记录归档和实际runtime/boot/state模块摘要、宿主与部署依赖锁、真实生成文件、HTML与三份JS摘要，见[机器证据](dev17-alpha8-platform-20261116.json)。

## SSR：服务器先渲染，浏览器再请求

default模式由AE自动注册client-only boot；宿主只提供`src/nds-request.config.ts`，没有重复手动init。共享页面安全导入api/source/factory/DTO，服务端检查默认状态uninitialized且configure/凭据计数为0；调用仅在onMounted执行。路由在服务端用memory history、浏览器用web history，避免混入浏览器全局依赖。

| 模式 | 实际SSR HTML | 服务端AE协议请求 | 客户端初始化 | 客户端协议 |
| --- | --- | ---: | --- | --- |
| quasar dev -m ssr | 200，server-rendered/uninitialized | 0 | configure一次，凭据读取5次 | 6HTTP/1WS握手 |
| quasar build -m ssr后的真实生产服务 | 200，server-rendered/uninitialized | 0 | configure一次，凭据读取5次 | 6HTTP/1WS握手 |

两种模式都执行真实生成默认原体、withResponse、HTTP门面、422错误类型守卫、生成SSE及ticket/WS收发；最终活动HTTP/SSE/WS归零，服务/独立Chrome关闭。HTML无synthetic-global标记或实际格式实例ID，不序列化实例/凭据。没有hydration或JS异常；每模式保留一条**预期422**资源错误日志，不能误报为零浏览器日志。

另有Node22负向探针：安全导入7个公共入口、默认实例保持uninitialized；不伪造window时尝试createNdsAPI，得到API_PLATFORM_UNSUPPORTED，凭据读取和fetch均0。生成入口的实际服务端安全性由真实SSR页面导入与渲染验证。该负向诊断不等于服务端业务请求支持。

生产模板默认Helmet CSP仅允许同源连接，首轮确实阻断了本地跨端口夹具，浏览器日志和响应头均保留。最终**只为此本地宿主**配置connect-src允许self和9560/9561协议端口及9560 WS，保留其他Helmet策略；移除本地明文验收中的upgrade-insecure-requests。实际宿主应配置其运行环境/同源代理及相应CSP，本例的本地端口白名单不是SDK默认策略。SDK不会绕过CSP或CORS。

## 独立bundle：谁创建实例，谁清理

主应用shell和child-a/child-b分别执行生产库构建，各自包含SDK运行时，不共用一个打包出来的SDK chunk。共用的是同一已安装候选的依赖输入及真实生成定义；三个产物各自独立。子应用接收的是已绑定生成API，没有跨副本传递runtime再强行调用工厂。

| 产物 | 原始JS字节 | SHA256 | strict tsc退出码 |
| --- | ---: | --- | ---: |
| child-a | 160144 | 984c6130885a5c7d06707ae6bbb423c2a0086d3be9ce7e692d5bbe9cf3f0d324 | 0 |
| child-b | 160144 | 75ff2bdc89c94fbdb0e37d81bdcf0fea11376f933c314941e7fd97ae8ab6f6a2 | 0 |
| shell | 162182 | 076ab8e4f0bfb4a7e6b59cd2ea0b961d7d25093fe20d9f205795238fc84467e8 | 0 |

实际生产浏览器执行9次HTTP，以下检查均通过：

- shell/A/B三个默认实例都保持uninitialized；默认API调用明确API_DEFAULT_NOT_READY且不发网。主应用显式创建共享实例并注入已绑定API。
- A/B各持自身取消信号和SSE句柄。A卸载后，其hold调用API_ABORTED、自身SSE释放；共享实例仍ready，B还能收事件并完成带认证请求。
- 各子应用用自己SDK副本创建专属实例、用自己工厂绑定，相同origin tag不串用。销毁A取消A pending，重复销毁安全；旧API返回API_INSTANCE_DESTROYED，B继续请求。
- A重新挂载创建新ID/新门面。主应用最终销毁共享实例后旧共享API失败，另一私有实例仍能调用。四个实例ID均不同，最终连接归零。

这验证了模块与实例所有权，不是特定微前端框架接入。未验证卸载期间仍在执行的共享刷新、共享物理连接的多个消费者、跨版本不兼容runtime/工厂组合或跨realm传递，不能把本例提升为完整AC-29/30。

## 保留的失败与纠正

1. 离线安装缺少缓存Quasar tarball：保留原目录/日志，改正常安装；不是SDK失败。
2. prepare误带-m ssr：真实CLI拒绝参数；改按help执行quasar prepare，SSR模式只用于dev/build。
3. 未安装dist/ssr声明的生产依赖导致express找不到：补独立部署依赖，记录其安装和锁文件。
4. 默认CSP阻断跨端口请求：保留浏览器拒绝和CSP响应头，明确允许本地夹具地址后重建，不吞异常。
5. 将预期422的资源日志误当意外console错误：只放行这条精确预期日志，所有其他警告/JS异常继续阻断。
6. 私有实例夹具没有Bearer provider，未到达服务端而等待超时：旧生产bundle负向探针得到AUTH_PROVIDER_MISSING且I/O=0；补自有provider后重跑三个bundle。该Node location shim只用于失败诊断，不冒充SSR或浏览器验收。

安装/CSP/认证等失败均留原始证据，最终成功组另存；路径定位失误另按MEM-0112记录。打包工具另保留inlineDynamicImports弃用提示，不计SDK运行错误。

## 复现和证据边界

从AE根目录、Node22/pnpm10执行：

```sh
pnpm prepare:platform
pnpm test:platform
pnpm test:platform-bundles
node scripts/record-platform-v3.mjs
```

准备命令要求新的空实验目录，既有输出应先另存。`pnpm prepare:platform --rebuild`只重建现有临时宿主及部署依赖，`--production-deps`只补部署依赖；新候选必须另开输出名/记录，不覆盖此alpha.8归档。浏览器服务用9560/9561/9570，仅关闭脚本自身拥有的进程，不碰RuoYi或templ。

[命令输出](dev17-alpha8-platform-20261116.txt)保留安装/生成/类型/构建、首轮失败和最终通过。收集器只核对已完成实验及实际归档/文件hash，不在记录阶段重新发请求。生产部署依赖、CSP和provider属于宿主；请求/生成运行时未改。复用既有主机构造器、命令执行器、协议服务与CDP工具，四脚本分别准备/SSR/独立bundle/只读留证；协议夹具仅补受限loopback客户端origin与OPTIONS，未再建一套业务后端。

当前本机子目标完成，DEV-16/17及完整E/AC保持开发中。下一步补卸载时共享刷新/共享流消费者与多副本错误边界；最低/稳定浏览器、Windows、真实后端、整夜/自然GC/后台/RSS仍明确未验证。SSR服务端请求/预取及特定框架完整适配继续在首期范围外。无CI、发布或推送。

收尾：Node22下收集器再次通过归档/模块/原始规范/生成/夹具/生产文件核对，SSR与bundle活动连接均0；11项留存脚本/夹具摘要与工作树一致。格式检查和git diff --check通过，治理硬检查通过（128条错误记忆，3项既有测试文件规模提示）；180项E/AC的id/status与本轮前提交逐项相同。SDK源码与归档未改、templ工作树干净，版本矩阵未因本机通过而升级为完成。
