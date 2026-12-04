# Quasar完整声明处理方案与复验

2026-12-04：[受控配置SSR复验](dev17-quasar-strict-ssr-20261204.md)已补Chrome/Safari双模式。dist/ssr没有packageManager，须在生产目录核对实际pnpm10.29.2；离线缓存失败与初次10.29.3记录保留，最终显式10.29.2重装及浏览器复验通过。Windows原生继续未验证。

后续已完成[审计配置往返与失败对照](dev17-quasar-profile-guards-20261204.md)：已提交文件重新安装通过，缺补丁、补丁校验变化和重复输出均明确拒绝。Windows原生执行继续未验证。

**有条件可行。** 使用版本锁定、缺失依赖定向补齐和两份声明补丁，可在独立审计宿主中保持strict与skipLibCheck:false，完成Quasar、AE及生成API检查。`c61b082`已推送。本轮冻结alpha.12继续使用SHA256 `f612f3387fc3ec71e0f019d378a65e4eb35a06ca20f58908b4354fd931826590`。[机器证据](dev17-quasar-strict-solution-20261204.json)记录全过程和失败摘要。

## 原因与处理

| 原69条诊断 | 原因 | 已验证的处理 |
| --- | --- | --- |
| Workbox Build 52条TS2411 | WorkboxPackageJSON以interface继承带JSON索引签名的PackageJson，触发可选字段冲突 | 仅将该声明改为PackageJson与workbox配置的交叉类型，保留字段与JSON约束 |
| Workbox Core 15条TS2304 | 构建配置声明引用Service Worker的ExtendableEvent，DOM编译环境缺少该全局 | 在Workbox类型模块内声明Event及waitUntil(Promise<unknown>)实例契约，避免污染宿主全局 |
| Electron Builder 1条TS2307 | 26.18.0发布包缺少SnapOptions引用的内部Snapcraft声明 | 固定Electron Builder、dmg-builder、Squirrel Windows为26.0.12，保持依赖组一致 |
| Electron Builder 1条TS7016 | yargs17运行依赖缺少类型包 | 明确加入@types/yargs17.0.35 |

另外把Pinia固定在锁文件中的3.0.4以满足Vue Router5的约束，给workbox-build7.4.1定向补type-fest5.10.0依赖。SSR验证宿主明确声明@types/express5.0.6，与其Express5运行环境对应。所有实际版本、integrity、现有Quasar工具链补丁及两份Workbox补丁都在[审计配置](../../tests/fixtures/quasar-full-types-profile/README.md)中保存。

Workbox官方7.4.1包清单未声明type-fest，其构建仓根清单仅将旧版本列作开发依赖。本轮单纯补旧版本未解决严格声明检查，最终采用版本限定的依赖扩展及声明修复。[包清单](https://raw.githubusercontent.com/GoogleChrome/workbox/v7.4.1/packages/workbox-build/package.json) · [构建仓清单](https://raw.githubusercontent.com/GoogleChrome/workbox/v7.4.1/package.json)

事件实例契约以TypeScript6.0.3的Worker声明为依据，Promise结果使用unknown。实际验证了真实Worker事件可传给Workbox回调、错误waitUntil参数被拒绝、DOM全局没有新增ExtendableEvent。两份补丁只涉及.d.ts，采用pnpm的版本限定补丁机制。[TypeScript Worker声明](https://raw.githubusercontent.com/microsoft/TypeScript/v6.0.3/src/lib/webworker.generated.d.ts) · [pnpm patch](https://pnpm.io/cli/patch)

## 方案选择及适用范围

仅补依赖的方案已失败，保留69条记录；尝试旧type-fest和Electron26.17的方案变为75条错误，也保留。当前选择锁文件与两份小补丁，已在新宿主验证。等待上游发布修复的方案可减少本地补丁维护，但对应新版本尚未验证。

此配置用于维护者的完整第三方声明审计，独立于普通宿主的日常Quasar接入。原始无补丁安装仍保留11条缺模块失败，七依赖对照的69条也保留；本轮通过条件是这套明确的审计配置。SDK源码、tarball及A6公共类型关系保持冻结。

升级Workbox、Electron、Quasar或TypeScript时，应先在新目录复验，再更新补丁和锁文件。补丁若不再匹配版本，安装或检查应失败，旧结果不能直接用于新依赖组。Electron原生打包和Windows进程行为仍需各自平台测试。

## 实际验证

环境为macOS arm64、Node22.22.2、pnpm10.29.2、TypeScript6.0.3、Chrome158.0.8127.107。

| 阶段 | 结果 |
| --- | --- |
| 最初缺依赖 | Quasar/AE各11条，原证据保留 |
| 七项依赖补齐 | Quasar/AE各69条，原证据保留 |
| 元数据与26.17实验 | 各75条，包含旧type-fest递归深度错误及版本交叉 |
| Electron组对齐、Workbox未补丁 | 各67条，Electron相关错误消除 |
| 两份补丁后 | Quasar及AE/生成API正例均0条，原3个反例准确报错 |
| 精确补丁检查 | DOM正例0条、Worker正例0条，11个反例全部命中，覆盖生成参数、业务体、完整响应、错误模型、JSON约束和waitUntil |
| 空node_modules复现 | 冻结锁文件离线安装退出0，71份SDK文件逐字节核对通过；同样0正例错误/11反例 |
| 宿主正常入口 | Quasar prepare、Vue类型检查、生产构建全部退出0 |
| 真实Chrome调用 | 新安装宿主生成API完成19HTTP、10SSE GET、11ticket、9WS，活动SSE/WS及待决ticket归零 |

## 失败与恢复

除上述声明失败外，补丁辅助脚本曾在执行前因正则语法错误退出，日志保留。pnpm patch-commit重解析旧Electron依赖时尝试Git SSH取源码，发生host key verification失败；没有关闭主机校验。改为同一Git提交的官方HTTPS tarball引用，锁文件保留integrity。离线恢复也曾明确报告Squirrel26.0.12缓存缺失，随后从npm获取固定版本并重跑。

首次空安装暴露SSR宿主未声明Express类型，Vue检查失败；补齐@types/express后，在另一份全新宿主复验通过。类型检查执行器随后改用内存探针，避免在宿主留下故意失败的反例文件。全部失败路径及摘要记录在机器证据中，原目录未覆盖。

## 复现

按[审计配置说明](../../tests/fixtures/quasar-full-types-profile/README.md)准备独立sample宿主、复制元数据和补丁、放入冻结vendor/request.tgz，再从空node_modules执行冻结安装。

```sh
pnpm test:quasar-declarations --host '<独立宿主>' --output .workbuddy/quasar-audit-new-run
```

输出目录必须是新的AE/.workbuddy子目录。结果保留在result.json，任何正例错误、未命中的反例或候选不匹配都会失败。检查代码位于scripts/verify-quasar-declarations-v3.mjs，声明源不使用空模块占位或关闭第三方检查。

治理门禁和10项治理单测通过，保留4项既有拆分提示；台账v1.145的145个证据路径零缺失，25项入口和8份声明与冻结包一致。

Windows原生执行继续未验证，DEV-11/16/17/18保持开发中。原Safari间歇反例、Firefox headers-only、lazy延期和完整平台资源矩阵边界继续保留。本轮不等同于Electron运行时打包验收。

## 修订记录

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.2 | 2026-12-04 | 关联SSR新依赖组合双浏览器复验，强调生产目录实际pnpm版本和缓存前提；Windows保持未验证。 |
| v1.1 | 2026-12-04 | 关联已提交配置的重建和失败检测实测，保留原始失败及Windows边界。 |
| v1.0 | 2026-12-04 | 固定依赖组、Workbox声明补丁和可复现审计配置；新安装、11个类型反例、正常构建和真实生成调用通过，保留各阶段失败。 |
