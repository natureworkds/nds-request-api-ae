# DEV-17 · alpha.11 独立安装、SSR 客户端接入与同页多应用

同一 alpha.11 在本机通过三个固定场景。普通 SSR 宿主使用自动 boot；同页多应用由主应用持有共享实例，子应用借用绑定好的生成 API，并在卸载时释放自己的等待者和消费者。开发与生产 SSR、独立应用、共享刷新和物理连接的详细观测均保存在[本轮机器记录](dev17-alpha11-platform-20261125.json)。

| 场景 | 实际安装与执行 | 协议服务观测 |
| --- | --- | --- |
| SSR 仅客户端 boot | 含空格的全新 `SSR host with spaces` 路径。冻结安装、invoke、pull/apply、类型检查及生产构建；分别启动开发和生产服务器 | HTML 返回 200，服务端默认实例未初始化，业务请求 0。浏览器接管后每种模式 configure 1 次，实例 ready；两组合计 12 HTTP、2 WS 握手 |
| 同页独立应用 | shell、child-a、child-b 分别冻结安装、生成、类型检查和构建，在同页加载三个生产 bundle | 9 HTTP。A 卸载取消自己的请求和订阅，B 继续；私有 A 销毁后原 API 拒绝调用，重新挂载得到新实例。共享实例销毁后 B 私有实例仍可调用 |
| 共享所有权 | 另建 shell、child-a、child-b 三个独立安装，实际调用生成 API；保留旧版模块绑定负例 | 11 HTTP、1 WS 握手。刷新、共享流、卸载与实例销毁的断言均通过 |

候选 SHA256 为 `55dbee45ed2f32efcbd19243aa26128ec3373c5431adc9c3f76e4a83dcf1e850`。使用 macOS arm64、Node 22.22.2、pnpm 10.29.2、Chrome 158.0.8127.88，复用本机依赖缓存。七处当前候选安装的实际模块目录各自独立，每处 69 个客户端 JS 均与同一 tarball 匹配。各组最终活动 HTTP/SSE/WS 均为零。

## 卸载时谁有权取消什么

三种刷新场景都由两个生成调用携旧凭据得到 401，再通过宿主回调暂停和释放刷新。每种仅执行一次回调。此计数衡量 SDK 合并等待者的行为，服务端使用合成凭据。

| 刷新尚未返回时的操作 | 随后实际发生的事 |
| --- | --- |
| 仅 A 卸载 | A 收到 API_ABORTED，B 继续等待，凭据更新到版本 1，B 成功重放一次 |
| A、B 都卸载，主应用保留共享实例 | 两个原请求都取消。刷新完成并发布版本 1，随后所有者主动发起的新请求成功 |
| 主应用销毁共享实例 | 两个请求都取消；迟到回调观察到 aborted 且上下文已失效。凭据保持版本 0，使用新凭据的发网次数为 0 |

流测试由主应用创建一条 SSE、一条 WS。A 卸载后 B 继续收消息，两个借用者的回调计数为 1 和 2；B 也卸载后主应用仍保有物理连接，所有者释放后归零。服务端全程只观察到一次 SSE 建连和一次 WS 握手。

## 负例与验收边界

SSR 的服务端导入探针记录凭据读取 0、I/O 0；尝试在服务端执行请求得到 API_PLATFORM_UNSUPPORTED。浏览器端保留了预期 HTTP 422 与订阅取消的观测。旧版真实模块的三次绑定和三次序列化绑定均被拒绝，非法绑定发网 0。构建日志保留 inlineDynamicImports 弃用提示。[此前 alpha.10 环境失败及验收记录](dev17-alpha10-ownership-20261119.md)

本轮使用本地协议夹具。共享连接一次断线后的恢复和卸载已补验，见[双版本重连对照](dev17-alpha11-shared-reconnect-20261126.md)。同源 iframe 的两版 Firefox 已补验，见[本机 Firefox 记录](dev17-alpha11-firefox-realm-20261126.md)。真实后端 token/ticket 与完整平台仍待验，Windows 留到最后。服务端发起 SSR 业务请求在首期范围外。DEV-17 保持开发中。

## 复验方法

在 AE 仓库根目录使用 Node 22.22.2 和 pnpm 10.29.2。平台配置中的 artifact 须指向同摘要归档；已有 templ 的宿主可将 vendor 中的 alpha.11 文件复制到该相对路径。锁文件已随仓库保存。旧版本绑定负例依赖所有权配置中指定的真实 2.0.0 测试归档。重跑时先复制两份配置并分配新的 output，保留此前采集目录；需要本机 Chrome 及空闲的回环端口 9560、9561、9570。

```sh
platform=tests/fixtures/platform-alpha11-profile-v3.json
owner=tests/fixtures/platform-owner-alpha11-profile-v3.json
pnpm prepare:platform --platform-profile "$platform"
pnpm test:platform --platform-profile "$platform"
pnpm test:platform-bundles --platform-profile "$platform"
pnpm test:platform-bundles "$owner" --platform-profile "$platform"
```

## 修订记录

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.2 | 2026-11-26 | 关联 Firefox 124/161 的同包 iframe 局部验收。 |
| v1.1 | 2026-11-26 | 关联同包共享连接重连与卸载的后续证据。 |
| v1.0 | 2026-11-25 | 登记七处同包安装、服务端与客户端观测、共享刷新三种卸载时序、同一物理流和绑定负例。 |
