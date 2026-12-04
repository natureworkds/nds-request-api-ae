# alpha.13：公开枚举常量值空间比较

后续补验：[本轮同包实测](dev17-alpha13-client-hosts-20261204.md)已完成同包SSR客户端与templ双UI；下文“未验证”及templ未改为本专项原始时点，后续结果按新记录范围使用。

本轮已推送 `f7dbac0`，并修复[alpha.12 已确认的枚举常量漏报](dev17-alpha12-enum-extensions-20261204.md)。生成类型中的 `'off' | 'on'` 没变，并不代表宿主仍能读取 `PayloadState.Disabled`。alpha.13 会单独比较可导入常量对象的成员和值，无需宿主先写消费代码。

**本机已达标：**改名、删除、无宿主消费、新增与重排对照、真实旧调用、同包安装和浏览器请求。**未验证：**Windows 原生执行和新候选完整资源/跨浏览器/SSR/templ/真实 RuoYi 矩阵。旧候选的失败、通过记录均按原版本保留，不自动转移。[机器记录](dev17-alpha13-enum-values-20261204.json)保存 SHA256、逐场景结果、报告及失败证据摘要。

## 唯一新候选

- 版本：`3.0.0-alpha.13`。
- 归档：`artifacts/quasar-app-extension-nds-request-api-3.0.0-alpha.13.tgz`。
- SHA256：`5f6f94854fcb96e8b900cba8f90a78fdca3f5b420dc5e28b1b90155ee1e94cea`。
- 环境：macOS arm64、Node 22.22.2、pnpm 10.29.2、TypeScript 6.0.3、Orval 8.46.0、Chrome 158.0.8127.107。

只制包一次。原 alpha.12 的 SHA256 仍为 `f612f3387fc3ec71e0f019d378a65e4eb35a06ca20f58908b4354fd931826590`，templ 的归档和依赖未改。新候选没有发布到 npm，也没有替换旧包。

artifacts 归档为本机产物，不随本轮 Git 提交分发。跨机接入时单独拷贝同一归档并核对摘要，不能在另一台机器重打同版本冒充同包。

## 修复边界

比较器同时读取真实 before/after 生成模块的类型空间与值空间。`public-value` 是 reportVersion=1 中新增的 evidence.facet，复用 `CLIENT_OUTPUT_CHANGED`、`CLIENT_EXPORT_REMOVED/ADDED`，不改已有必填字段或 CLI 命令。

公开常量按“新值能否满足旧读取”的方向比较。改名、删成员、同名成员字面量变化可产生 BREAKING；新增成员在该读取面为 INFO；映射等价的重排不产生值空间 finding。其他参数、返回体和 DTO 仍独立判断，所以“常量新增 INFO”不代表整个接口兼容。

私有类型探针只引用真实生成常量，分别编译前后成员读取，附实际 TypeScript 诊断与成员路径。不执行生成模块，不需要宿主文件，不把 DTO 联合类型作为值对象形状。operation 和内部 builder 单独排除；let/var 等不支持的导出声明保留 `CLIENT_TYPE_VALUE_UNSUPPORTED/partial`。现有预算、未知结构、宿主错误不阻断自主采用等规则保持。

实现位于 client-type-surface/compare/probes/report，共用原 checker、结构指纹和消费探针。没有改 HTTP、SSE、WS 请求内核或增加宿主配置。

## 同一 tarball 的安装

两份全新含空格路径的 TS/JS 宿主，均从空 node_modules 离线安装同一归档，真实执行首次 prepare、重复 invoke、pull/apply、类型检查及生产构建。共 16 条命令退出 0。每份宿主审计 261 个已发布客户端/CLI/README 文件，与归档逐字节一致，无 SDK 源码 link。

专用生成矩阵再审计 75 份客户端与关键 CLI 文件，使用其中 TS 宿主实际安装的 CLI、编译器和生成器。普通宿主构建使用自身 Quasar 类型配置；专项探针明确 `skipLibCheck:false`，不以普通构建替代完整第三方声明检查。

## 8 组真实变更与旧调用

每组先真实 pull/apply 基线，保留当时生成字节，再改规范执行 pull/diff --code。报告后确认基线和正式代码未变，才显式 apply。旧消费代码采用前均严格编译 0 错误。

| 场景 | diff 时已有消费文件 | 值空间 finding | 采用后旧调用 |
| --- | --- | --- | --- |
| 字符串/数字枚举成员改名 | 有 | 2 BREAKING | 2 条 TS2339 |
| 删除字符串/数字枚举成员 | 有 | 2 BREAKING | TS2339/TS2322，共3条 |
| 同样的成员改名 | 无 | 2 BREAKING | 报告后补旧调用，2条 TS2339 |
| 同样的成员删除 | 无 | 2 BREAKING | 报告后补旧调用，共3条 |
| 新增常量成员 | 无 | 1 INFO | 仍0错误 |
| 成员名不变、字面量变化 | 无 | 1 BREAKING | 2条 TS2322 |
| 名字和值成对重排 | 无 | 0 | 仍0错误 |
| 删除未被接口使用的枚举导出 | 无 | 1 BREAKING/CLIENT_EXPORT_REMOVED | TS2305 |

六组“无消费”报告生成时，目录中既无 old-host.ts，也无 tsconfig.json，hostImpact 明确 unavailable；独立 clientComparison 仍 complete，并产生表中事实。随后才补旧调用做正反例，不倒用宿主错误当独立比较证据。未使用导出的 operationKeys 为空，不捏造接口关联。

57 条矩阵子命令均符合预期退出码。真实生成代码的采用前/后版本一起通过严格编译和生产打包，在 Chrome 完成32次 POST，核对旧常量读取、默认业务体、完整响应及200状态。实例显式 destroy，结束服务端 active 为0。

## 从 alpha.12 实际 G 升级的对照

另建隔离副本，直接复制首轮 alpha.12 失败目录的实际正式 G 与历史状态，没有重新生成旧规范来冒充旧代码。复制前后所有生成文件摘要一致，manifest 的 before profile 为 alpha.12。

alpha.13 对其执行 diff --code，给出2条值空间 BREAKING，clientComparison 标记 actual-formal-bytes/complete。diff 不改正式代码；apply 后旧调用由0错变为2条 TS2339。旧G与新G又一起严格编译、生产打包并完成4次真实浏览器请求。原 alpha.12 证据目录摘要未变。

合计本轮36次浏览器 HTTP。该跨候选比较使用共同的当前依赖环境，不宣称重放历史 SDK 声明或完成跨版本所有平台验收。

## 回归及失败保留

- 针对性20/20通过；完整重建667项通过，包含源码、CLI及集成类型检查。
- 新审计参数的1项测试通过，覆盖显式归档/摘要、错摘要、缺参数及旧输出防覆盖。
- 首轮针对性19/20保留：测试把方括号读取缺失属性的 TS7053 误写成点访问的 TS2339。修正断言后20/20；真实旧宿主点访问另验 TS2339，未放宽 SDK。
- 私有安装编排首轮被 pnpm run 上下文检查拒绝，尚未安装。改成正式 `prepare:enum-values` 入口，未伪造 npm_execpath，成功结果另存。
- 制包前中文 Python stdin 文档写入失败，后续 shell 已生成归档。保留错误摘录，alpha.13包内README v1.29保持冻结；源码README随后v1.30，不重打归档。编码根因仍未确认。
- 首次治理检查拒绝故障记录的次数与事件数不一致。修复说明并回原故障事件，不把修复虚增成一次故障；首次治理日志和最终结果分开保留。

原 alpha.12 的0事实反例及此前 reviewing/生成夹具失败也保留。MEM-0186 仅针对 alpha.13 的上述范围记为解决，不改写 alpha.12 失败结果。

最终治理硬门禁和10项治理单测通过，保留4项既有拆分提示；831个本地文档链接和全部引用证据摘要核对通过。新候选25项入口、8份公开声明及260个发布代码文件与工作区一致，台账v1.149的149个唯一证据路径零缺失。README版本差异按前述冻结记录单独处理。

## 本机复现

在 AE 根目录先切到 Node22.22.2/pnpm10.29.2，准备上面的同一归档。下面 output 须是不存在的新目录：

```sh
pnpm prepare:enum-values --artifact artifacts/quasar-app-extension-nds-request-api-3.0.0-alpha.13.tgz --sha256 5f6f94854fcb96e8b900cba8f90a78fdca3f5b420dc5e28b1b90155ee1e94cea --output .workbuddy/enum-value-new-hosts
pnpm test:enum-values --host '.workbuddy/enum-value-new-hosts/Independent TS host with spaces' --sha256 5f6f94854fcb96e8b900cba8f90a78fdca3f5b420dc5e28b1b90155ee1e94cea --output .workbuddy/enum-value-new-matrix
```

预期 installed.json/result.json 为 completed，矩阵逐项符合上表，浏览器32次请求完成。输入规范和调用代码由 tests/fixtures/enum-extensions-v3.mjs 生成。运行前准备依赖缓存；offline 首次缺缓存时记录实际失败，不伪造离线通过。

一致性审计沿用原工具名。默认仍审计历史 alpha.12；审计新候选须显式指定归档及摘要，工作区必须与所选候选一致：

```sh
node scripts/audit-dev18-alpha12-v3.mjs --artifact artifacts/quasar-app-extension-nds-request-api-3.0.0-alpha.13.tgz --sha256 5f6f94854fcb96e8b900cba8f90a78fdca3f5b420dc5e28b1b90155ee1e94cea --output .workbuddy/enum-value-new-audit.json
```

## 仍待验收

Windows 原生安装、文件/进程行为和浏览器矩阵继续未验证。alpha.13 的 Firefox/Safari/最低浏览器、完整RL01–RL44、长期堆、性能入口、SSR、templ双UI和真实RuoYi同包复验尚未执行。alpha.12的43/0/1资源矩阵保留原版本，不作为alpha.13结论。

Safari DOM-only iframe 原反例、Firefox headers-only 失败及 lazy 延期继续保留。DEV-02/07/11/16/17/18 未整项验收，没有新增 CI、自动采用、自动推送或 npm 发布。

## 修订记录

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.1 | 2026-12-04 | 关联同alpha.13的SSR/templ后续实测，原专项失败和原始范围保留。 |
| v1.0 | 2026-12-04 | alpha.13补公开枚举值空间比较，20/667回归、双宿主安装、8组变更及真实alpha.12 G对照/36HTTP通过；保留工具与旧候选失败，完整平台未验。 |
