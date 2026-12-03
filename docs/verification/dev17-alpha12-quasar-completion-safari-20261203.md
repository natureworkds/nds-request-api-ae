# alpha.12 Quasar依赖补齐实验与Safari重复对照

已将 `3399ee8` 和 `fd5c4d0` 推送到 `origin/feat/nds-api-rebuild`，远端跟踪HEAD核对为 `fd5c4d08a09b8492659d67b04daec193e98b492f`。本轮继续使用冻结alpha.12，SHA256为 `f612f3387fc3ec71e0f019d378a65e4eb35a06ca20f58908b4354fd931826590`。[机器摘要](dev17-alpha12-quasar-completion-safari-20261203.json)记录安装前后诊断、依赖版本、Safari逐轮结果与证据SHA256。

## Quasar完整声明仍未达标

在macOS arm64、Node22.22.2、pnpm10.29.2、TypeScript6.0.3、`@quasar/app-vite@3.10.2`下，把同包已安装宿主克隆到新的含空格隔离目录。补齐依赖前后均审计71份SDK客户端/CLI文件，与冻结包逐字节一致。实验在独立目录内进行，两个源码仓库的产品源码保持原版本。

编译设置固定为strict/noEmit/skipLibCheck:false/types:[]，只加载被显式导入的声明。对照包含纯Quasar、AE与真实生成API、去除三个 `@ts-expect-error` 的反例。生成模型复用真实CLI产物，未手写DTO或给返回值补泛型。

| 对照 | 补齐前 | 补齐后 | 结论 |
| --- | --- | --- | --- |
| 仅导入Quasar BootCallback | 11条TS2307 | 69条错误 | 完整第三方声明未达标 |
| AE Quasar配置与真实生成API | 同样11条 | 与纯Quasar逐条相同的69条 | AE自有声明和宿主正例没有额外错误 |
| 三个类型反例 | 14条总诊断 | 72条总诊断 | 三个预期消费错误仍在对应行出现 |
| 非Quasar入口与生成API | 本轮补齐前未单独采样 | 0条 | 核心/认证/SSE/WS与生成参数、返回类型可独立严格编译 |
| 仅导入workbox-build | 未单独采样 | 67条 | 52条TS2411位于workbox-build类型，15条TS2304位于workbox-core的Worker全局类型引用 |
| 仅导入electron-builder | 未单独采样 | 2条 | 1条内部snapcraft声明路径TS2307，1条yargs缺声明TS7016 |

七项依赖取自本地已安装Quasar的peerDependencies与devDependencies清单。实际安装退出0、禁用安装脚本，解析版本如下。

| 依赖 | 实际版本 |
| --- | --- |
| workbox-build | 7.4.1 |
| vite-plugin-vue-devtools | 8.2.1 |
| electron-builder | 26.18.0 |
| builder-util | 26.16.0 |
| @electron/packager | 20.3.1 |
| pinia | 4.1.0 |
| @quasar/extras | 2.1.0 |

这组实验新增508个依赖包。安装还报告vue-router5.0.7要求pinia^3.0.4，与本次解析到的4.1.0不满足。安装成功没有消除完整声明错误；本轮组合只能作为失败复现，不能据此形成通用接入配置。宿主默认继续使用Quasar既有工程配置，AE自有声明仍须独立严格检查。

后续若处理完整第三方声明，需要针对已定位的Workbox、Electron Builder及依赖交集逐项验证；原11条失败和新增69条失败均保留，不能把补齐实验改记为通过。

## Safari27.2三轮重复对照

使用同一alpha.12，在原生Safari27.2串行执行三轮完整iframe套件。每轮新输出目录，均使用正式信号路径，未启用direct-owner-signal诊断覆盖。

| 轮次 | 生成HTTP | SSE GET | ticket POST | WS升级 | 结束SSE/WS/待决ticket |
| --- | --- | --- | --- | --- | --- |
| 1 | 19 | 10 | 11 | 9 | 0 / 0 / 0 |
| 2 | 19 | 10 | 11 | 9 | 0 / 0 / 0 |
| 3 | 19 | 10 | 11 | 9 | 0 / 0 / 0 |

三轮均退出0，覆盖实例双向绑定、共享消费者、仅移除DOM的在途HTTP对照、父实例销毁、重连及ticket读取中止。当前有限样本为3/3通过，alpha.11历史间歇反例继续保留，正式宿主仍应显式卸载和主动取消。该结果不证明历史根因已消除。

## 复现与边界

依赖实验仅在新的隔离宿主执行。先保存原始锁文件和11条诊断，再按上表实际版本安装七项devDependencies并禁用脚本。保持编译设置不变，分别编译 `import type {BootCallback} from '@quasar/app-vite'`、AE配置与生成API、`typeof import('workbox-build')` 和 `typeof import('electron-builder')`。使用本次锁文件SHA及机器摘要核对组合；上表仅记录此次解析结果，不宣称所有满足Quasar宽范围的版本都会产生相同诊断。

Safari在AE根目录执行以下命令三次，各次执行器会创建新结果目录。

```sh
node scripts/verify-alpha12-iframe-realm-v3.mjs '<同包已安装SSR宿主>' --safari-direct
```

原始失败位于 `.workbuddy/quasar-completion-20261203/before.json`、`after.json`，独立归因位于 `classification.json`，完整依赖安装日志为 `install.log`。Safari结果路径及摘要见机器记录。SDK未修改，不生成新候选。

治理门禁和10项治理单测通过，保留4项既有拆分提示；台账v1.144的144个证据路径零缺失，25项导出及8份声明与冻结包一致。

Windows原生执行、Edge及Safari17.4继续未验证，Firefox headers-only历史反例和lazy延期保留。RL30完整平台仍为43项达标、0项未达标、1项未验证；本轮上游类型失败单独记录。DEV-11/16/17/18保持开发中。

## 修订记录

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.0 | 2026-12-03 | 记录双提交推送、七项依赖补齐未达标及独立上游归因，Safari三轮通过并保留原反例，Windows继续未验证。 |
