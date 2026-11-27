# DEV-17 · alpha.12 公共签名与真实生成类型消费

本轮在全新含空格路径的JS/TS宿主中，使用同一冻结alpha.12继续核对宿主实际能获得的类型提示。核心与生成API消费样例通过；Quasar完整依赖声明检查未达标，不能把整个E18标为完成。

[机器证据](dev17-alpha12-signatures-20261127.json)保存编译选项、每个反例位置和原始诊断；[日志](dev17-alpha12-signatures-20261127.txt)保留首次环境拒绝、初步检查、完整声明检查失败及后续拆分结果。日志汇编仅对根路径脱敏并规范行末空白，未改本地原日志，原文件SHA另行保存。

## 使用条件与本机结果

macOS arm64、Node22.22.2、pnpm10.29.2、TypeScript6.0.3。实际安装templ保存的 `3.0.0-alpha.12` tarball，SHA256为 `f612f3387fc3ec71e0f019d378a65e4eb35a06ca20f58908b4354fd931826590`，没有重新打包或源码link。两宿主各69份已安装客户端文件均与归档逐字节一致。

既有安装器完成首次prepare、invoke文件保护、真实pull/apply生成、类型样例与生产构建。新增专项结果如下，两个宿主相同：

| 消费样例 | 编译设置 | 有效消费诊断数 | 反例数及结果 |
| --- | --- | ---: | --- |
| 公共核心契约 | strict，skipLibCheck:false | 0 | 30条均在预期行报错 |
| 实际生成API与自由HTTP | strict，skipLibCheck:false | 0 | 9条均在预期行报错 |
| Quasar配置 | strict，skipLibCheck:true，与宿主设置一致 | 0 | 3条均在预期行报错 |
| Quasar完整依赖声明 | strict，skipLibCheck:false | 11 | 配置反例仍成立，但完整检查未达标 |

每宿主42个成功核对的反例，共84次反例观察；不是84个不同场景。正常消费保留 `@ts-expect-error`，再去掉该指令重编译，逐行核对诊断；前三组没有非预期行错误。这能防止“反例其实没产生错误”的假通过。

JS项目同样用TS消费者检查包声明与提示，不代表已完成checkJs、所有JS编辑器或其他TypeScript版本验收。

## 本轮确实检查了什么

核心样例复用[契约示例](../development/request-api-ae-public-api.examples.ts)，仅将本地设计声明的模块地址改成安装包公开入口；原示例不改。覆盖HTTP未知返回、decoder、完整响应重载、相关状态收窄和错误模型守卫、认证凭据形状、同步业务策略、批量结果、流未知消息、资源和重定向选项边界。它含有用于抽象契约检查的 `declare` 操作与模型，不是从接口规范生成的业务API，也没有执行网络请求。

另一个独立样例只消费真实安装包生成的 `src/api` 文件，不手写DTO或伪造operation。使用类型相等断言核对默认/false返回、完整HTTP响应的body/data和200状态、动态withResponse联合，以及总入口、source工厂、完整实例工厂的一致性；反例拒绝错误字段类型、覆盖origin/method/body、未声明错误状态、缺失/待初始化实例和私自替换实例。自由HTTP默认unknown，完整响应的body也不能凭空访问字段。

Quasar配置样例核对configure的实际context/signal，以及default必须配置、manual禁止configure、返回值必须是运行期配置。以上均为纯编译，不执行示例函数，不新增真实HTTP、SSE/WS或浏览器调用。

## 保留的未达标与环境失败

初步按宿主设置跳过依赖声明检查时，合并样例通过。改为 `skipLibCheck:false` 后，两宿主均在 `@quasar/app-vite@3.10.2` 的声明中得到11条TS2307，涉及7个模块：workbox-build、vite-plugin-vue-devtools、@quasar/extras、electron-builder、builder-util、@electron/packager、pinia。完整原始诊断保留，未补伪造声明，也未为通过检查安装与当前消费场景无关的整套工具链。

随后将核心/实际生成消费与Quasar消费拆开：前两组完整声明检查通过；Quasar按宿主既有skipLibCheck配置的消费检查通过，但同一Quasar样例的完整声明检查仍重复得到11条错误。拆分帮助定位，不表示这些错误已修复。完整Quasar声明检查明确记为**未达标**，不是未验证。

首次安装还在分配回环端口时被沙箱以listen EPERM拒绝，尚未进入安装和SDK协议验收；取得本机执行权限后重试成功，原日志保留。收尾加断言的首次补丁使用了格式化前的锚点，被工具拒绝且未写入；读取实际代码后修正。环境/工具事件与SDK验收分别登记。

## 收尾与复验

首次卸载在沙箱内使用了与本机安装不同的pnpm store，报ERR_PNPM_UNEXPECTED_STORE，TS宿主已uninvoke但包尚未移除。收集器因session仍为prepared拒绝生成成功记录。保留失败，恢复测试Home消费者与invoke登记，再在与安装相同的本机执行环境重试，不修改全局pnpm配置。最终对本轮宿主真实uninvoke/remove，显式迁移演示消费者后构建通过，各20个受保护文件不变；上一轮finished宿主各20文件也未改变。卸载器不自动迁移宿主业务引用，本轮未执行卸包后的全工程类型检查。

在AE根目录使用上述Node/pnpm及同SHA归档，备份已完成的session指针，确认没有运行中测试，再执行：

```sh
pnpm test:install ../nds-web-templ/vendor/nds-request-api-3.0.0-alpha.12.tgz
node scripts/verify-alpha12-signatures-v3.mjs
pnpm finish:install
node scripts/record-alpha12-signatures-v3.mjs
```

执行器固定本轮输出目录；新一轮应分配新目录并保存previous-session.json，禁止覆盖原失败记录。安装与卸载须使用同一pnpm store和执行环境。核对器要求prepared状态，收集器要求finished状态。核对器退出0仅表示前三组专项通过；必须同时阅读 `fullQuasarDeclarations` 字段，当前值为“未达标”。

本轮不等于全部公共签名的双向结构比较或所有函数行为验收。真实生成样例只有本次单operation，复杂参数、多状态/媒体与错误体的既有证据保持原版本，不自动升级。完整E18/平台继续开发中，RL01–RL44矩阵不变。Safari iframe原反例保留，有效token鉴权未验证，Windows最后。没有推送、发布、重打归档或新增CI。

## 修订记录

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.0 | 2026-11-27 | 同alpha.12补齐公共核心/真实生成/Quasar消费反例，保留完整Quasar声明未达标与环境拒绝，明确纯编译及平台边界。 |
