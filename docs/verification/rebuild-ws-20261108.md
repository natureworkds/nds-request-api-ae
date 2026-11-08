# DEV-12：WS/ticket 源码闭环验证

用途：说明本轮实际新增的能力、宿主如何接入及仍未验收的部分。实现遵循既定A6、Q3、C37–C39；没有新增CI、透明连接池或自动业务重放。

## 修订记录

| 版本 | 日期 | 修订内容 |
| --- | --- | --- |
| v1.0 | 2026-11-08 | 新增/ws、独立ticket与控制请求、消息/心跳/恢复；真实生成宿主与Chrome、28专项/515回归及失败修复证据持久化。 |

## 1. 版本与证据边界

起点AE `feat/nds-api-rebuild@32720b5`，源码版本 `3.0.0-alpha.7`；Node22.22.2、pnpm10.29.2、TypeScript6.0.3、Orval8.46.0、Ky2.0.0，macOS/arm64。本轮没有打包、发布或推送；templ仍使用原alpha.6，不把该包视为已经具备新/ws能力。

真实执行与源码摘要见[JSON记录](rebuild-ws-20261108.json)，原始失败/最终摘要及脱敏Chrome日志见[文本证据](rebuild-ws-20261108.txt)。详细运行日志与截图保留在本机 `.workbuddy/rebuild-ws-v3`；仓库内三份记录是可随Git交接的证据。

| 验证 | 实际结果 |
| --- | --- |
| pnpm test:ws | 28项通过，0失败、0跳过；包括严格源码检查及真实生成宿主类型/协议 |
| pnpm test:rebuild | 515项通过，0失败、0跳过；包含全部新WS用例及既有HTTP/SSE/认证/CLI/生成/事务 |
| 最终Chrome源码宿主 | 7组流程通过；普通/过期/握手拒绝/关闭码/实例销毁均为真实浏览器网络 |
| pnpm typecheck / pnpm build | 均退出0；完整SDK/playground类型与生产构建通过 |
| pnpm check:governance / pnpm test:governance | 均退出0；治理10项通过，保留3项既有拆分提示 |

CLI浏览器会话显式使用本机Chrome，未设置设备或UA模拟。观测到的UA为HeadlessChrome/156；它不代表Chrome119、Edge、Firefox124、Safari17.4或验收时稳定版的完整矩阵。Node协议用例显式设置location shim，发送缓冲压力用受控native替身，两者都不冒充浏览器结果。

## 2. 实现与宿主调用

公开入口是 `quasar-app-extension-nds-request-api/ws` 的 `createWsClient`。WS消息不是普通OpenAPI HTTP operation，因而不从HTTP schema猜出WS通道或DTO；宿主集中配置一次通道路径与ticket位置，后续通过句柄发送/订阅。普通HTTP和SSE继续用生成API，减少路径、method与参数搬运。

```ts
import { createWsClient } from 'quasar-app-extension-nds-request-api/ws';
// instance是当前应用拥有的已ready实例；其origin也可使用宿主代理地址。
const channel = createWsClient(instance, {
  origin: 'backend', path: '/notifications',
  ticket: { origin: 'backend', path: '/auth/ws-ticket', audience: 'notifications' },
  decoder(value) {
    if (typeof value !== 'string') throw new Error('Expected a text message');
    return value;
  },
  reconnect: { limit: 2, baseDelayMs: 1000, maxDelayMs: 5000 }
});
const offError = channel.onError(error => observeError(error.toJSON()));
const offMessage = channel.onMessage(text => consumeText(text));
try {
  await channel.connect();
  await channel.send('hello');
} catch (error) {
  showFailure(error);
}
// 所有者结束时：offMessage(); offError(); channel.close();
```

上例的observeError/consumeText/showFailure由宿主实现。没有decoder时消息类型为unknown；没有encoder时仅接收原生string/ArrayBuffer/view/Blob发送输入，不替宿主JSON.stringify任意对象。`send`成功不是业务ACK。

| 部分 | 已实现行为与来源 |
| --- | --- |
| 取票 | 每次连接独立POST，复用HTTP/Ky认证、超时、取消、最终Fetch重定向阻断；不共享ticket，不经过通用业务策略；`streams/ws-ticket.ts` |
| 控制通道 | 每origin最多2个ticket主任务、实例共享工作上限仍生效；控制项排在尚未发送的普通项前面，但共用origin网络并发；外部provider/adapter子回调独立接纳至实际结算；`core/control-work.ts`、`queue.ts` |
| 原生连接 | 每句柄独立连接；open前error直接network/handshake，不猜HTTP401/403、不等待不一定出现的CloseEvent；有限握手期限；`ws-connection.ts` |
| 认证恢复 | ticket仅401/AUTH_EXPIRED可进入现有single-flight；open后4401同句柄最多一次恢复/新票/重连，4403终止；会话/版本围栏、取消及实际工作draining复用现有协调器；`ws.ts`、`core/recovery.ts` |
| 接收 | 每迭代器有界队列、一个待next，延后解码并共享原始帧；无订阅不保存历史；慢消费者局部终止，连接级/实例预算失败仅终止该连接；`ws-messages.ts`、`consumers.ts` |
| 发送/心跳 | UTF-8/view/Blob长度，先完成编码/有界快照，再在无await/宿主回调的临界步骤核对OPEN和bufferedAmount并原生send；无发送等待队列；ping也受同一额度，局部发送压力不伪造pong超时；`ws-data.ts`、`ws-heartbeat.ts` |
| 生命周期 | close/abort/destroy先失效交付再清理；最后数据消费者退出关闭句柄，error监听不独占维持；idle error监听释放解除signal/disposable登记；不同实例不互相销毁；`ws.ts` |

网络重连缺省关闭；显式配置后有上限，每次重新取票，不自动重发已send的业务消息。业务ACK、重复处理与恢复检查点由宿主/服务端协议决定。服务端详细要求见[WS服务端契约](../development/request-api-ae-websocket-server-contract.md)。

## 3. 真实生成与严格宿主验证

`tests/ws-v3-generated.test.mjs` 从真实OpenAPI3.1生成HTTP和SSE的静态/source/工厂产物，使用实际Orval与生成物合法性检查，再以严格宿主类型正反例和真实网络调用验证：

1. 通过 `createGeneratedApi(instance)` 调用生成read及watch.stream，不手写这两个接口的path/method。
2. 生成read的默认数据、withResponse的body/data/status保持真实模型提示；把string字段当number会产生预期类型错误。
3. SSE不把HTTP schema猜成事件DTO；WS默认unknown，显式decoder返回number则消费获得number，encoder要求{text:string}时错误输入无法编译。没有任意握手headers选项。
4. 生成HTTP、生成SSE和两个WS ticket同时得到过期响应，只运行一次凭据刷新；两WS分别签发、分别消费票据，不能拿“共享refresh”当作“共用ticket”。

宿主类型输入为 `tests/fixtures/ws-generated-usage.ts.txt`，接口类型来自实际生成链。该临时宿主链接源码包是生成/调用验证，不是独立tarball安装验收。

## 4. Chrome 实际结果

通过 `playwright` 技能的CLI打开独立Vite宿主，页面执行真实原生WS及生成HTTP/SSE，结果如下；最终轮使用计时与观察回调关闭修复后的SDK构建。

| 流程 | 观测 |
| --- | --- |
| 生成HTTP/SSE + 两WS首次过期 | 4个过期HTTP响应；共用1次凭据刷新，各WS分别取票 |
| 文本、二进制view及async观察者 | 正常收发；无未处理Promise拒绝 |
| 原生握手HTTP拒绝 | SDK为network/handshake，不带伪造HTTP status，不刷新 |
| open后4401 | 1次refresh→新ticket→重连；同句柄第二次4401终止 |
| open后4403 | forbidden并终止，不刷新 |
| 宿主onError主动关闭 | 回调观察到reconnecting，随后close保持终态，不再刷新/取票 |
| 销毁和独立实例 | 被销毁实例的SSE/WS结束，另一实例继续通信；最终WS/SSE活动数均0 |

最终协议统计：12次业务/控制HTTP请求、签发6张票据、5次成功升级与1次故意拒绝；握手query均只有ticket/connectionId，没有Authorization header。总refresh为2次：首次四路过期共用1次，后续4401再1次，不是每条消息都刷新。

浏览器原生控制台6条错误分别是4个故意401、1个故意握手拒绝及favicon404；不能写作“控制台零错误”。页面没有未处理拒绝。原生握手拒绝日志会显示query ticket，SDK无法改写DevTools；仓库文本证据已脱敏。SDK公开错误不保存含票据的原生事件/URL，toJSON不输出票据。

## 5. 失败、复盘与修复

| 实际发现 | 触发与修复 | 留证 |
| --- | --- | --- |
| 错误观察回调主动close | 回调前未写reconnecting，回调关闭后又覆盖终态；先变更状态再通知，并在通知后复查取消，不启动刷新/取票 | MEM-0080，真实网络/4401两分支反例及专项 |
| 首次6项类型诊断 | reconnect的false推宽、重复limit和内部迭代器return形状；改为准确字面量/外部消费类型 | MEM-0074及文本原始诊断 |
| async观察拒绝未被吸收 | onMessage适配层丢弃返回Promise；透传返回值给有限即时观察器，不建await池 | MEM-0075，Node/Chrome复验 |
| 合法ticket被小消息限额误拒 | 使用消息maxMessageBytes限制ticket；改为独立4096字节候选上限 | MEM-0076；小消息上限及wire边界用例 |
| 解码错误漏onError | 先return触发最后消费者正常关闭，覆盖错误终态；先结束同一错误再释放迭代器 | MEM-0077；一次错误、后续next完成 |
| 握手error后等待close超时 | Node原生端已error但没有随后CloseEvent；直接按可见error结束，不猜HTTP状态 | MEM-0078；真实Node/Chrome |
| idle error监听留登记 | 职责复盘发现unsubscribe未解除无数据句柄的signal/disposable；补最后idle观察者释放 | MEM-0079；50次登记/释放后计数0 |
| 长重连延迟变成1ms | MAX_SAFE_INTEGER合法等待触发平台溢出，30ms内3次请求；共用deadlineTimer分段 | MEM-0051第二次事件；前后反例 |
| 长控制队列提前失败 | 同一平台溢出也出现在队列等待；分段后保持queued，槽位释放才执行；同步耗尽时不登记失效entry | 同轮queue前后反例，不重复累加独立故障次数 |

首次队列反例工具调用曾因自动审批服务额度不足而未执行；用户继续后重试，实际失败/修复/通过才计入证据。没有绕过审批或把拒绝当测试结果。

AR-02/03职责评估：HTTP、SSE、ticket第三种执行入口共享 `request-input.ts` 预检/快照与 `request.ts` 最终Fetch/认证/恢复；ticket的控制许可与标准分类为私有执行参数，不开放宿主优先级。SSE可以暂停物理读取、WS必须同步分发，故共享消费者和存储计量、保留不同接纳行为；即时观察器独立处理回调返回值。WS配置/票据/单次native连接/消息/心跳按生命周期拆分，未增加500行豁免。HTTP退避、SSE延迟、WS重连和队列统一复用单调时钟分段计时器，避免继续复制平台上限处理。

## 6. 仍未验收及接续

- DEV-12与相关E/AC继续开发中；AC-125/126/127/146有新局部实现，从待开发转开发中，没有任何E/AC因本轮测试数量而整项验收。
- alpha.7未打包；templ仍alpha.6。新tarball、完整安装导出面、templ双UI流接入须单独复验，不能用源码链接/本页截图替代。
- 真实RuoYi是否提供此ticket服务、有效登录/刷新、生产代理及多节点原子票据消费未验证。本轮不以启动HTTP文档服务替代这些后端能力。
- 资源profile是有限候选，不是生产压测默认；完整RL/E24/E25、最低/稳定浏览器、Windows/Linux/其他架构、SSR客户端宿主仍未完成。
- 接续DEV-13批量/去重/幂等与DEV-14高级投影，再用统一候选完成宿主/资源/平台验收；残余协议边界仍按E/AC补证，不从最终要求删除。

标准依据：[WHATWG WebSockets](https://websockets.spec.whatwg.org/)；SDK现状的证据以本轮真实命令/网络/类型及仓库文件为准。
