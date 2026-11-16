# DEV-17：alpha.9 SSR 客户端与独立多应用

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.1 | 2026-11-16 | 关联后续同包共享刷新/物理连接与旧版本拒绝本机通过，保留本组原始JSON时点，不合并请求计数。 |
| v1.0 | 2026-11-16 | 同归档完成全新 SSR dev/production、三个独立安装/生成/构建的应用和 Chrome 调用；保留 registry404、缺 LF 规则及恢复证据，完整矩阵未验。 |

本轮验证两件事：SSR（服务端先输出页面）宿主能否只在浏览器接入 AE；同一页面的主应用与两个子应用能否各自安装、生成，再按明确所有权使用实例。实际观察见[JSON](dev17-alpha9-platform-20261116.json)，安装、生成、类型和失败原文见[日志](dev17-alpha9-platform-20261116.txt)。它们是本机局部验收，不是整项 DEV-17 完成。

## 候选、工具与安装边界

使用既有 `3.0.0-alpha.9`，SHA256 `0f5471891c0ac7cb6e639f99d05a4366911bc6854b3e3bdad5b823479f9c905b`。SDK 源码、归档与 templ 均未修改，alpha.8 历史证据保留。Node22.22.2、pnpm10.29.2、macOS arm64、实际 Chrome157.0.8103.52。三个应用使用各自安装的 Vite8.3.8 构建，不能把它当作此前 Vite8.3.4 的同工具性能对照。

SSR 首次无锁安装时，npm 对 `@scalar/types@0.29.0` 返回404，依赖链为 Orval8.46.0 → @scalar/openapi-parser0.29.23；原失败目录和日志保留。主验收改用此前真实 alpha.9 安装的锁文件，随后完成 SSR 模式依赖装配。三个应用各自复制该测试依赖配置及锁文件，以 frozen install 建立自己的 node_modules，再各自 pull/apply；没有 symlink 到 SSR 宿主依赖或仓库源码。这里验证的是独立的安装与生成，不只复制生成代码后分包。

初始锁快照已脱敏保存为 `tests/fixtures/platform-alpha9-install-lock.yaml`，与本轮实际使用的先前安装锁字节相同，SHA256 `bb14555221313e9c244aaca58c37453123e2a33faff76545af013e0037bb2d8e`；相对 tarball 路径仍为各宿主 vendor/request.tgz。它是验证夹具，不是 AE 自动给普通宿主管理的业务锁文件。

稍后独立复查该 tarball 地址恢复200；在原失败目录重新执行无锁 install、invoke、pull/apply、类型和 SPA 构建，六条命令全部成功。该恢复样例没有再次执行 SSR/浏览器，不能与主验收混算；也不能将首次404断言为永久下架或已知 SDK 根因。

## SSR：服务端不执行，浏览器接管

全新含空格路径宿主实际安装同包、invoke、由包内 CLI 生成八 operation 的规范，类型检查和 SSR 生产构建通过；生产输出另外安装部署依赖后再启动。自定义 CSP 仅允许测试端点，未取消安全策略来掩盖连接问题。

| 阶段 | 结果 |
| --- | --- |
| Node 安全导入 | 7 个 SDK 入口 + 生成 api/factory/source/模型四入口可导入，默认状态 uninitialized |
| 服务端误调用防护 | 显式创建实例得到 API_PLATFORM_UNSUPPORTED，凭据读取0、I/O0 |
| dev 与 production 服务端 HTML | 两阶段均200、uninitialized/server-rendered；没有实例 ID 或测试凭据，协议请求增量0 |
| 浏览器接管 | 两阶段各 configure1/凭据读取5；生成原始 body、withResponse、自由 http、HTTP422 错误、生成 SSE、WS ticket/send/接收均通过 |
| 协议与收尾 | 合计12HTTP、2WS握手；活动HTTP/SSE/WS最终全0，服务/Chrome均停止 |

原有 Quasar 客户端 boot 负责初始化，宿主业务只在 onMounted 内调用生成 API，服务器渲染路径不调用。生产与开发各有一次主动422资源日志，Runtime exception为空；不宣称控制台全零错误。Node 的生成 TS 入口由宿主实际依赖里的 tsx 加载器导入，SDK仍来自该宿主实际安装目录，不借用仓库源码。

这证明首期“SSR宿主仅客户端接入”，不是服务端请求、预取、跨请求实例或水合数据缓存支持。

## 同页多应用：独立安装与真实跨 bundle

主应用 shell、child-a、child-b 分别以同一 tarball 实际安装、运行包内 CLI pull/apply、生成 API；每个安装路径都落在自身 node_modules 中，安装模块/输入/生成物/锁摘要均复核。三套生成 API 的实际代码与 SSR 宿主同源一致，保留准确参数、原体与完整响应类型；严格正反例和三次生产构建均通过。每个产物内都包含 SDK 状态标记，没有通过 external 共享同一个 SDK 模块。依赖配置复用是控制实验条件，不是要求生产子应用照搬整个 SSR 工具依赖。

真实浏览器完成9HTTP，四个实例ID互不相同：

- 主应用拥有共享实例，将已绑定生成 API 传给两子应用。A 的在途请求和 SSE 订阅由 A 卸载取消/释放；共享实例保持 ready，B 的订阅和认证请求继续。
- A、B 各自通过 createGeneratedApi 绑定专属实例。A 销毁取消其在途工作，旧 API 永久报 API_INSTANCE_DESTROYED；B 继续请求，A 重新挂载取得新 ID。
- 销毁共享所有者后，共享旧门面拒绝调用，专属 B 仍工作。三个 bundle 的默认状态始终 uninitialized，误用默认 API 得到 API_DEFAULT_NOT_READY，没有隐式回退。

最终活动HTTP/SSE/WS为0。这里的 SSE 是各自句柄的订阅隔离，不冒充共享同一物理连接的消费者卸载验收。共享刷新在途卸载、共享物理流和旧版本/其他 realm 拒绝仍需同 alpha.9 的下一组样例。

## 复核方式

执行目录为 AE 根目录，前提是已有同 SHA 的 alpha.9 tarball、仓库补丁与锁快照；命令创建新证据目录，已有目录会拒绝覆盖，应为新轮分配新的 output。profile 固定归档/输出，默认 alpha.8 的历史路径不改写。

```sh
pnpm prepare:platform --platform-profile tests/fixtures/platform-alpha9-profile-v3.json
pnpm test:platform --platform-profile tests/fixtures/platform-alpha9-profile-v3.json
pnpm test:platform-bundles --platform-profile tests/fixtures/platform-alpha9-profile-v3.json
pnpm exec node scripts/record-platform-candidate-v3.mjs --platform-profile tests/fixtures/platform-alpha9-profile-v3.json
```

本轮 SSR 网络原始记录另存 ssr-network.json，避免后续 bundle 协议服务覆盖同目录统计。只读收集器核对归档、各自安装、生成/构建文件、类型正反例、HTML和协议快照，不重新模拟浏览器；首次失败与恢复目录也作为这次固定证据的前提，不能把收集器成功等同于重新验收。

首轮多应用夹具没有复制 .gitattributes，apply 按既定 FORMAT_GIT_LF_REQUIRED 拒绝；失败目录完整保留。复制宿主已有 LF 规则后，在新目录重做三应用安装/生成/构建/浏览器通过，没有放松生成门禁或改 SDK。

## 状态及下一步

后续[同alpha.9共享所有权](dev17-alpha9-ownership-20261116.md)已完成本机样例，新增11HTTP/1WS单独计数；本组JSON保留采集时点的pending清单，以下原待验项以该接续记录为准。

本轮指定的 SSR 客户端/三个独立应用本机样例完成，DEV-16/17 和180项完整E/AC状态保持。下一优先级按台账补同 alpha.9 的共享认证刷新/共享物理连接所有权，再复验迟到认证响应、完整资源/profile。

Windows、最低/稳定版 Chrome/Edge/Firefox/Safari 矩阵、Safari原生自动化、自然GC/整夜/后台/RSS、真实后端token/ticket/持久化幂等仍未验证；本轮没有重新连接RuoYi，不将历史可达或失败外推为现在。服务端SSR请求、框架专用微前端适配和跨窗口透明共享仍在首期范围外。无 CI、推送或 npm 发布。
