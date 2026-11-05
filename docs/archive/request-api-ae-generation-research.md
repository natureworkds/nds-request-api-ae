# 生成工具对比与早期提案差异（历史资料）

- 资料版本：v1.0；归档日期：2026-11-02。
- 来源：完整保留公共 API 面契约 v2.17 的原 §10、§12，正文中的“当前”、版本和待定结论均按当时语境理解，不作为新实现要求。
- 阅读入口：[当前架构基线](../development/request-api-ae-target-architecture-proposal.md)；新运行时/生成 API 的唯一契约仍在活跃文档。以下编号保留原编号供追溯，§0–§9 等引用指向原公共契约语境。

## 资料修订记录

| 版本 | 日期 | 内容 |
| --- | --- | --- |
| v1.0 | 2026-11-02 | 从活跃公共契约归档早期 v2.1 差异表与 Pont 调研；保留原文/事实与来源，仅调整跨目录相对链接；后续现行决策不回填历史正文。 |

## 10. 与提案 v2.1 的差异

| 提案位置 | 提案现状 | 本契约 |
| --- | --- | --- |
| §1 示例 | `api.orders.getById({ id })`（两层、对象参数） | `api.ruoyi.system.sysUserAdd(...)`（三层、位置参数） |
| §3.1 配置 | 只有 `tags` 筛选 | 增加 `grouping.aliases` / `operationAliases`，但二者是**可选覆盖**（§9.1） |
| §3.1 产物 | `src/api/<sourceId>/` 未细化 | 增加 barrel `index.ts`：键映射 + `bind` 元数据绑定 |
| §4.2 | `configureNdsRequest`，且未区分构建期/运行期 | 统一为 `initNdsRequest`；两份配置的分工见 §0.1 |
| §6.1 | 以 operationId 为身份 | 身份改为 `method + path`，operationId 仅展示 |
| §12 验收 | 未覆盖命名空间 | 增加 AC-01 ~ AC-15 |

## 12. 对照：Pont 是怎么做的，本设计是否合适

按 Q10/§1.1，下文仅解释产品设计参考，不是旧调用兼容或迁移映射；不得据此恢复已撤销的 A8/codemod 工作。

调研对象是 `zy-api` 里真实跑出来的 Pont 产物，加 `pont-engine` 源码（master）。结论先给：**三层命名空间成立，但 §7 的"barrel 只做键映射"必须改（已改，见 §7.0）；另外吸收 Pont 两处命名规则（§3.3、§4）和一处基线做法（§12.3③）。**

### 12.1 Pont 的分层：origin → mod → interface，第三层恒名

实证（`zy-api` 仓库）：

```text
pont-config.json   origins[] = temple / templelocal / testAuthApi，各有 basePath ./t1 ./t2 ./t3
src/api/index.js   window.API = { temple, templelocal, testAuthApi }
src/api/temple/index.js   export const dataSourceName = 'temple'
src/api/temple/mods/index.js   export const temple = { change, test, upload }
src/api/temple/mods/change/index.js   export { changeCode, changeStatus, changeTimeout }
src/api/temple/mods/change/changeCode.js   export function request(params, options)
```

调用形态：

```js
API.temple.change.changeCode.request(params, options)
//  ↑origin  ↑mod    ↑interface    ↑ 恒为 request
```

叶子函数体（原样，`zy-api/src/api/temple/mods/change/changeCode.js`）：

```js
export function request(params, options = {}) {
  return PontCore.fetch(
    PontCore.getUrl('./t1/change/code', params, 'GET'),
    { method: 'GET', ...options },
    dataSourceName,
    'changeCode',
  );
}
```

| 层 | Pont 的来源 | 本契约 | 是否一致 |
| --- | --- | --- | --- |
| 第一层 | `pont-config.json` 的 `origins[].name` | `nds-api.config.json` 的 `sources[].id` | 一致 |
| 第二层 | 根 `tags[]`（**不是 path 首段**，见 12.2） | `operation.tags[0]` + 别名 | 来源同类，本契约多一层别名 |
| 第三层 | 每个接口一个文件，函数名**恒为 `request`** | `operationId` 或稳定别名 | **本契约的核心改进** |

注意第三层：`zy-api` 里 15 个接口就是 15 个叫 `request` 的函数，调用点必须写 `.request(...)`。这一层**不携带任何信息**，等于把"哪个接口"退回到目录名/文件名去猜。用户要的"调用点读出哪个接口"，Pont 做不到。

### 12.2 Pont 的分组来源是 tag：RuoYi 上两个实测缺陷 + 一个机制风险

源码 `packages/pont-engine/src/compiler/swagger/SwaggerV3.ts`：

```ts
// L64-66：operation 没有 tags 时补默认模块
if (_.isEmpty(inter.tags)) inter.tags = [DEFAULT_MODULE_NAME];   // 'defaultModule'

// L96-110：mod 完全由根 tags 生成，operation 靠 tags 匹配归入
const mods = (swagger.tags || []).map((tag) => {
  const modInterfaces = allSwaggerInterfaces.filter((inter) =>
    inter.tags.includes(tag.name) || inter.tags.includes(tag.name.toLowerCase()) || ...);
  ...
});

// L132-145：tag 名含中文时，用 description 当 mod 名
if (hasChinese(tag.name)) return new Mod({ description: tag.name, name: transformCamelCase(tag.description) });
```

拿 RuoYi 真实快照（`.nds-api/snapshots/ruoyi_local/…json`，313 个 operation）逐条套：

| 缺陷 | 机制 | 实测后果 |
| --- | --- | --- |
| **① 静默丢接口** | mod 只从根 `tags[]` 建；operation 的 tag 不在根 `tags[]` 里就匹配不到任何 mod，被 `.filter(mod => mod.interfaces.length)` 丢掉 | 根 `tags[]` 有 49 项，operation 的 tag 并集有 52 项，差 3 项：`snail-ai-chat-gateway-controller`（15）、`warm-flow-controller`（16）、`warm-flow-ui-controller`（1）→ **32 / 313 个接口不会出现在生成代码里**，且不报错 |
| **② mod 名退化成整段 Javadoc** | 中文 tag 走 `transformCamelCase(tag.description)`，而 RuoYi 顶层 tag 的 `description` 是**完整类 Javadoc**（`ClassTagOperationCustomizer` 里 `.description(javadocProvider.getClassJavadoc(...))`） | `优先队列 演示案例` 的 mod 名变成 90 字符的 `优先队列演示案例\n<p>\n轻量级队列…`；`mqtt 演示案例` 变成 **217 字符、含 `<a href="…">`**。这个字符串要当目录名用 |
| **③ 多 tag 会重复进多个 mod** | `inter.tags.includes(tag.name)` 是"包含即归入"，不是"取首个" | 同一接口出现在两条路径下，改哪个、日志记哪个都没有答案。本契约 R2 明确只取 `tags[0]`。注：RuoYi 快照实测多 tag 的 operation 为 **0**，这条是机制风险，不是本快照的实际故障 |

第 ② 条还牵出一个本契约必须保留的设计：**分组名只能来自"人能定的东西"**（别名表），不能来自"规范里恰好存在的东西"。Pont 试图自动派生，结果在真实中文规范上产出不可用的目录名——这正是 §3.2 说"group 的稳定性不能依赖后端自觉"的实证。

第 ① 条则验证了 R1 的选择是对的：本契约用 `operation.tags[0]`，不用根 `tags[]`，所以那 32 个接口不会丢。但它们占 10%，说明"tag 不在根 `tags[]`"不是笔误级别的边角情况（来源是第三方 starter 自带的注解式 Controller），§6 的报告提示要按"第三方 tag"归类，而不是当笔误。

### 12.3 Pont 值得吸收的三处做法

**① 无 `operationId` 时的派生命名**（`compatible/utils.ts` 的 `getMaxSamePath` + `getIdentifierFromUrl`）

```ts
// 先算同组所有 path 的最长公共前缀，再按段拼接；{x} → ByX
export function getIdentifierFromUrl(url, requestType, samePath = '') {
  const currUrl = url.slice(samePath.length).match(/([^\.]+)/)[0];
  return requestType + currUrl.split('/').map((str) => {
    if (str.includes('-')) str = str.replace(/(\-\w)+/g, (_m, p1) => p1.slice(1).toUpperCase());
    if (str.match(/^{.+}$/gim)) return 'By' + toUpperFirstLetter(str.slice(1, str.length - 1));
    return toUpperFirstLetter(str);
  }).join('');
}
```

它比"把 path 拍平成 `get_orders_id`"可读得多，已并入 §3.3。注意 `samePath` 的作用：`zy-api` 的 mod `change` 里有 `GET /change/code` 和 `GET /change/status`，公共前缀是 `/change`，所以**没有 operationId 时**派生结果是 `getCode` / `getStatus`，不是 `getChangeCode`——**同组内不重复组名**，这个取舍是对的（组名已经在调用路径上）。

（`zy-api` 实际产物里这两个接口叫 `changeCode` / `changeStatus`，那是走了 operationId 分支，不是这个函数。）

**② operationId 里的语言关键字**（`getIdentifierFromOperatorId`）

```ts
const TS_KEYWORDS  = ['delete', 'export', 'import', 'new', 'function'];
const REPLACE_WORDS = ['remove', 'exporting', 'importing', 'create', 'functionLoad'];
```

两个信息：一是 springfox 的 operationId 形如 `addUsingPOST`，Pont 会剥掉 `Using…` 后缀；二是"operationId 撞语言关键字"是真实存在的问题，不是理论洁癖。本契约的禁用键表（§4）是它的超集，但处理方式不同——Pont 静默改名，本契约**报错并要求配别名**，因为静默改名会让"看代码就知道接口"这个前提失效。

**③ 基线**：Pont 的 `api-lock.json` 随仓库提交（`spiltApiLock: true` 时按 origin 拆成多份），存的是**完整模型**（`interfaces[].parameters / response` + 全量 `baseClasses`），不是指纹。这印证了 P0-2 的自纠：基线必须存全量，否则做不出行级 diff。

### 12.4 Pont 的 diff 为什么不够用（反向验证 P0-2）

`compatible/diff.ts` 的做法：

```ts
function analyWithName(pre, next) {
  return {
    newEntities:      _.differenceBy(next, pre, 'name'),   // 身份 = name
    deletedEntities:  _.differenceBy(pre, next, 'name'),
    modifiedEntities: _.intersectionBy(pre, next, 'name'),
  };
}
// 字段级差异只有一句中文摘要
if (!_.isEqual(preInter.response, nextInter.response)) updateMsgs.push(`${label} 的返回类型有更新！`);
```

三个限制：

| 限制 | 后果 |
| --- | --- |
| 身份按 `name` 比对 | 后端改一次 operationId，diff 报成"删除 N 个 + 新增 N 个"，真正的变化被噪音埋掉 |
| 粒度只到"参数 X 信息有更新" | 看不到 `maximum 200 → 100`、`enum 新增 archived` 这类**决定会不会挂**的变化 |
| 只有 add/delete/update 三类 | 没有 BREAKING / REVIEW / INFO 分级，人还是得逐条判断 |

这正是 P0-2 判定"人工看不现实"的那一层。所以本契约坚持：规范化快照 + 行级 diff + 分级（P0-2），并用 `method + path` 而不是 name 作身份（§5）——后者恰好同时修掉了 Pont diff 的噪音问题。

### 12.5 结论

**三层命名空间合适，保留；但有四处要刻意与 Pont 不同，一处要修实现定义。**

| 项 | Pont | 本契约 | 判断 |
| --- | --- | --- | --- |
| 层数 | 3（origin/mod/interface） | 3（source/group/operation） | 同构，**保留** |
| 第三层命名 | 恒为 `request` | operationId 或稳定别名 | **必须不同**，否则第三层白给 |
| 分组来源 | 根 `tags[]` 自动派生 | `operation.tags[0]` + 别名表 | **必须不同**，否则 RuoYi 丢 32 个接口 + 中文目录名 |
| 多 tag | 重复进多个 mod | 只取首个 | **必须不同**，否则二义性 |
| 缺 tag | 归 `defaultModule` | path 首段 → `default` | 不同，path 兜底信息量更大 |
| 无 operationId | `getIdentifierFromUrl` 派生 | 同规则（§3.3） | **吸收** |
| 运行时身份 | 模板里硬写 `dataSourceName` + 接口名 | mutator 拿不到 operationId → 在 barrel 里 `bind` | **改实现**（§7.0） |

关于"是否合适"的直接回答：**命名空间的形状合适**（Pont 证明了 origin→group→interface 这个深度够用，再多一层就是 `x-tagGroups` 那种膨胀），**但 Pont 把第三层做成恒名 `request`，恰好丢掉了用户最想要的那层信息**。本契约保留同样的三层骨架，让每层都携带信息，这是对 Pont 的正确修正，不是另起一套。

唯一需要警惕的是：**三层要求后端规范至少有 tag 或可用 path**。RuoYi 上成立（0 个 operation 无 tag），但纯手写规范可能两者都缺，那时会退化成 `api.x.default.getFoo`——仍然可用，仍然稳定，只是可读性靠别名补。这是可接受的降级，不是设计缺陷。

