# DEV-13：批量、显式去重与幂等上下文的源码验证

## 修订记录

| 版本 | 日期 | 内容 |
| --- | --- | --- |
| v1.0 | 2026-11-08 | 新运行时、生成codec/幂等注入槽与严格宿主/HTTP验证；保存认证反例及修复、资源计量和未验边界。 |

本轮基于AE `feat/nds-api-rebuild@5c93240`继续开发，源码包版本仍为`3.0.0-alpha.7`。未打新tarball、未发布/推送、未改templ；templ仍使用此前alpha.6。这里是源码阶段局部证据，DEV-13/E9仍为开发中。签名与服务端协议的唯一来源是[公共契约§0.9/§15](../development/request-api-ae-api-surface-contract.md)，资源规则见[资源契约](../development/request-api-ae-resource-limits-contract.md)。

## 已实现的调用链

三个能力分别解决不同问题：batch编排多个任务；dedupe合并明确相同的活动请求；操作上下文将多次尝试关联为一次业务意图。它们均不会替代后端事务或持久化。

```mermaid
flowchart TD
  A[宿主调用生成API] --> B[生成codec搬运path/query/header/body]
  C[可选allSettledLimited<br/>保序与启动并发] --> A
  D[可选操作上下文<br/>固定生成函数身份、输入和key] --> B
  B --> E[每个调用接纳与取消/期限]
  E --> F[校验上下文及认证来源/会话]
  F --> G{显式dedupe}
  G -->|关闭或新flight| H[同一HTTP/Ky队列与安全重放链]
  G -->|一致的join| I[加入活动flight<br/>独立等待者]
  G -->|冲突或reject| J[发网前配置错误]
  I --> H
  H --> K[服务端按可信作用域与key处理]
  K --> L[原始响应或八类AE错误]
  L --> M[独立结果交付<br/>成功/失败/未知结果状态]
```

- **batch**：包根导出`allSettledLimited`。默认返回保序settled元组；`failFast:true`返回值元组，首失败保留原reason并取消其他任务。动态boolean保留联合类型；默认不额外收紧并发。父取消不再启动任务，忽略signal的迟到工作不能恢复交付；不声称撤销服务器副作用。
- **dedupe**：请求选项显式`{key,mode:'join'|'reject'}`，默认关闭，只共享活动工作。匹配实例、实际地址/操作、认证材料与快照、输入、解码器/策略、超时/重试及返回模式；冲突用`API_DEDUPE_CONFLICT`。每人独立数据/错误/Headers；不能独立复制的自定义decoder产物明确报能力缺失。已完成结果不缓存。
- **操作上下文**：包根导出`createOperationContext`。随机key不从body哈希派生；快照、操作身份、实例、主体/目标标签固定。生成函数通过私有Symbol codec复用真实序列化，宿主不用重写URL/method；原生成产物缺codec时要求重新generate。自由HTTP显式给身份和请求内容对象。
- **生成幂等槽**：Swagger2、OAS3.0/3.1的`Idempotency-Key`由同一槽从上下文或手动headers提供，不再生成第二个必填业务参数。必填但两者都没有、key冲突或schema约束不满足均发网前失败；canonical保留完整原声明。首期槽支持simple字符串及minLength/maxLength/enum/const/pattern；组合/非字符串等不能可靠适配的形状明确生成失败，不丢约束后继续。它不是通用请求DTO校验器。
- **错误/恢复**：受控400/409幂等code保持`kind:'http'`及原始响应，不把任意409归类成幂等。`IDEMPOTENCY_IN_PROGRESS`/结果未知需要查询或显式恢复；已知过期阻止复用。添加key不会自动允许POST认证重放；显式安全许可下保持同一个key/body，仍只允许既定一次重放。

## 宿主如何使用

以下`api`必须是当前源码生成、已绑定同一实例的函数。真实编译/网络样例在`tests/helpers-generated-v3.test.mjs`及`tests/fixtures/helpers-generated-usage.ts.txt`。普通自动boot宿主可在boot就绪后用`getNdsRequest()`取得现有实例；这里不要求再初始化默认实例。

```ts
import { allSettledLimited, createOperationContext, getNdsRequest } from 'quasar-app-extension-nds-request-api';

// api.write的输入与响应来自OpenAPI；示例body包含name。
const submission = createOperationContext(getNdsRequest(), {
  operation: api.write,
  input: { name: 'example' },
  subject: opaqueCurrentSubject,
  target: 'orders-production'
});
const send = () => api.write(submission.input, submission.requestOptions);
try {
  const body = await send(); // 规范中的完整业务响应体，字段类型保留
  console.log(body);
  submission.release(); // 本地成功处理完成后释放，不撤销远端操作。
} catch (error) {
  // unknown表示结果未定：查询原业务；允许恢复时显式复用send，不换key。
  // 错误从unknown收窄；不把401、超时或取消等同于服务端未执行。
  console.error(error);
}
// 结果未知时保留submission供查询/恢复，业务确认结束后才释放。

const result = await allSettledLimited([
  signal => api.read({ signal }),
  signal => api.read({ signal, withResponse: true })
] as const, { concurrency: 2 });
if (result[0].status === 'fulfilled') console.log(result[0].value);
```

单参数的`input`直接放参数值；多参数放元组并展开调用；零参数用undefined。自由HTTP的input是`{query?,headers?,json?,body?}`，再展开到请求选项；不会猜任意对象就是JSON body。

`subject`/`target`由宿主对应实际业务主体/环境，不能放token。AE不解析JWT、猜租户或替宿主证明这两个标签；在首次认证解析时固定provider的context来源及id/epoch，后续凭据版本刷新仍可协作。宿主在当前会话内创建并管理意图，切换登录/环境时处理原业务结果，不能拿旧key直接当新主体操作。匿名服务允许显式匿名协作；需要认证却缺连贯快照、手工Authorization或更换认证来源时发网前失败。

`succeeded`表示SDK已成功交付响应，默认不判断body.code；宿主可选策略明确拒绝才是failed。只要已发送后遇到断线/取消等不确定结果，状态保持unknown；后续发网前失败不能把它洗回ready。release/destroy使上下文不能新提交，但release不取消已执行中的请求。

## 已验证与复盘

Node **22.22.2**、pnpm **10.29.2**、TypeScript **6.0.3**、Orval **8.46.0**、Ky **2.0.0**，本机macOS/arm64。Node Fetch配显式location shim，仅用于协议测试；真实生成的临时宿主通过本地symlink找到当前AE，不当作tarball安装证明。

- `pnpm test:helpers`：32项专项通过，先运行client构建、严格source/CLI检查。包含批量保序/取消/首失败/返回模式、join数据和错误所有权/冲突/取消/实例/凭据隔离、留存上限和原请求期限、快照限制及release/destroy、未知结果复用和显式安全刷新重放。
- 真实Orval/完整性检查/严格TS宿主：原始响应、完整body/data、200状态关联、409错误模型、batch元组和动态boolean正反例；必填业务参数没有被幂等槽削弱。实际HTTP中首次业务写入后丢响应，复用原key返回原结果、执行计数仍1；新意图产生新key。多参数codec及Swagger2实际调用、OAS3.0/3.1产物均验证。
- `auth-guard-before.log`在加固前已编译产物上明确复现2个缺少拒绝：手动Authorization伪装匿名；另一个provider给相同id/epoch标签。最终源码同时核对可用快照与context来源对象，2个反例已纳入32项专项并通过。这个有意的失败探针与最终回归分开保存。
- 初次完整回归543通过/2失败，断言错误地假定并发摘要先完成者就是先调用者。调整夹具为先确认物理flight，再加入第二等待者；不改变产品调度保证。之后545项通过，再将上述认证加固纳入最终检查。
- Node22原生`Blob.slice()`产物原型与全局Blob.prototype不一致的实测暴露了快照重复复制问题；改成标准Blob构造快照，仍拒绝自定义子类，原生二进制/表单/Blob样例通过。不是放宽任意宿主类接入。

最终完整回归、构建和治理结果以[机器证据](./rebuild-helpers-20261108.json)和[命令输出](./rebuild-helpers-20261108.txt)为准。

最终加固版本：**32项专项、547项完整回归、10项治理用例通过**；SDK/playground生产构建及整项目严格类型检查通过。最终治理/格式/暂存差异检查另按同名机器证据记录。

## 尚未验收

- E9的服务端持久化、关键事务边界崩溃、双服务实例并发/处理中租约及真实后端异步查询。协议夹具是单进程内存台账，只证明明确覆盖的协议行为，不能证明跨进程原子性/落盘恢复。RuoYi的幂等支持本轮未验证，不改造或操作真实业务数据。
- 同一新tarball的干净JS/TS安装、templ双UI helper调用、浏览器/SSR客户端及跨平台矩阵；本轮没有新的浏览器验收。当前alpha.6没有这些新增函数的运行时实现。
- 上下文候选限额和完整E24/E25压力：每份快照4MiB/10000节点/64层、实例128份/32MiB，摘要材料32MiB，均不是压测默认值或JS堆用量。任意类/访问器/循环/稀疏数组/流体不隐式缓冲。
- DEV-14高级unwrap生成及精确投影后续实施；主线默认继续保留完整业务响应体。E/AC无整项在本轮标记已验收，无CI、自动采用或发布。
