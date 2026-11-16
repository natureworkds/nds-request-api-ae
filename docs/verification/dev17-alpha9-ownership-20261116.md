# DEV-17：alpha.9 共享刷新与物理流所有权

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.0 | 2026-11-16 | 接续SSR/独立应用阶段，三应用独立安装生成、四bundle、三种刷新卸载/共享物理流/真实旧版本负例本机通过；完整平台未验。 |

接续[SSR与三应用独立接入](dev17-alpha9-platform-20261116.md)，该阶段已保存为 `b3f8d1d`。本页进一步验证主应用与子应用共享资源时的卸载责任，不重新计算SSR结果。精确实例ID/协议/回调观察和模块摘要见[JSON](dev17-alpha9-ownership-20261116.json)，安装/生成/严格编译命令见[日志](dev17-alpha9-ownership-20261116.txt)。

候选仍为同一 `3.0.0-alpha.9`，SHA256 `0f5471891c0ac7cb6e639f99d05a4366911bc6854b3e3bdad5b823479f9c905b`。Node22.22.2、macOS arm64、实际Chrome157.0.8103.52。SDK、归档和templ不改，无CI/推送/发布。

## 独立接入和真实生成

为这一新组的shell、child-a、child-b分别建立自己的安装目录，以同一tarball和已记录锁文件实际frozen安装、CLI pull/apply、生成API。三套生成物与SSR组输入同源，均经严格正反例检查和生产构建。每个新SDK产物独立包含状态标记，未external共享SDK。另从保存的真实2.0.0归档提取旧模块，作为第四bundle的拒绝负例；它借用同版本Ky2.0.0依赖闭包，不冒充新安装2.0宿主，也不引入旧SDK兼容目标。

四个生产bundle和类型检查全部通过。浏览器协议共11HTTP/1WS握手、四个新实例ID；最终活动HTTP/SSE/WS全0、服务与Chrome均停止，未捕获Runtime exception。

## 刷新协作：每次只有一个物理刷新

每个场景由两子应用各发一次真实生成API请求，服务返回认证失败；用受控Promise暂停宿主refresh，再执行卸载/销毁。所有场景只观察到一次refresh回调，初始old凭据请求各2条。

| 场景 | 实际结果 | 语义 |
| --- | --- | --- |
| A卸载、B仍等待 | A得到API_ABORTED；刷新signal未取消/current为true，发布版本1，B只重放一次成功 | 借用者卸载不销毁共享所有者或其他等待者 |
| A/B均卸载、主应用仍拥有实例 | 两原请求API_ABORTED且不重放；刷新仍有效并发布版本1，主应用新的调用成功 | 已取消的逻辑请求与仍属于所有者的物理刷新寿命分开；后续请求不是原请求自动复活 |
| 主应用销毁所有者 | 两请求API_ABORTED；迟到回调看到aborted/current=false，凭据版本仍0，fresh发网0 | 不能在实例销毁后发布或重放；本例宿主遵守signal/isCurrent协作契约 |

本组仅是合作的宿主回调，没有证明任意不遵守协作契约的第三方代码也无法在自己的外部store写值；跨实例共享旋转refresh token、不安全写重放不在这组验证内。

## 共享物理连接与错误绑定

主应用创建一条SSE和一条WS，持有自己的消费者，再让A/B各借用消费者及WS监听。三轮交付中，A卸载后，B与主应用继续；B也卸载后，主应用仍继续。两次统计均为activeSse1/activeWs1，整个样例仅一条SSE请求和一次ticket/WS握手。A的回调停在1、B停在2，卸载者的迭代器保持done，不再接收后续消息。最后仅由主所有者关闭连接。

三个alpha.9工厂分别拒绝真实2.0.0实例和序列化的新实例，共6次API_INSTANCE_INVALID，拒绝期间新增协议请求0，旧实例活动0；随后正常所有者还能调用生成API。三个bundle默认运行时始终uninitialized，没有回退默认实例。旧归档摘要和提取模块字节独立核对，不用伪造version字符串代替旧版本负例。

## 复核与状态

执行目录为AE根目录；前提是先完成本轮SSR prepare并保存真实旧归档。输出到新的ownership目录，已有证据不覆盖：

```sh
pnpm test:platform-ownership --platform-profile tests/fixtures/platform-alpha9-profile-v3.json
pnpm exec node scripts/record-platform-ownership-v3.mjs --platform-profile tests/fixtures/platform-alpha9-profile-v3.json
```

本机本组通过，不将历史alpha.8结果自动移到alpha.9。DEV-16/17与180项完整E/AC状态保持，下一优先级为同alpha.9迟到认证响应隔离、资源与堆/profile复验。

其他不兼容版本/任意realm、框架专用微前端、跨窗口共享、Windows/最低稳定浏览器、自然GC/整夜/后台/RSS、真实后端token/ticket/持久化幂等仍未验；服务端SSR请求仍在首期范围外。本轮不重新探测RuoYi，不声明真实鉴权成功。
