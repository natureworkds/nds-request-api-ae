# DEV-17 · alpha.12 Quasar 完整声明 11 条依赖错误归属定位

2026-12-04补充[受控完整声明方案](dev17-quasar-strict-solution-20261204.md)：锁定依赖、Workbox补丁与独立审计配置完成空安装、0正例/11反例及生成调用验证。c61b082已推送；原始无补丁失败和Windows原生未验证状态保留。

2026-12-03已进一步验证七项依赖补齐，完整声明变为69条上游错误，原11条失败保留。 [后续诊断](dev17-alpha12-quasar-completion-safari-20261203.md)。

本记录承接[公共签名与真实生成类型消费](dev17-alpha12-signatures-20261127.md)保留的 `MEM-0171` 未达标证据，使用同一冻结 `3.0.0-alpha.12` 归档（未重打、未伪造声明或补装无关包），在全新含空格 JS/TS 宿主中定位并证明 11 条 `TS2307` 的精确来源边界。

原失败记录 [dev17-alpha12-signatures-20261127.md](dev17-alpha12-signatures-20261127.md)、[机器证据](dev17-alpha12-signatures-20261127.json) 与 [日志](dev17-alpha12-signatures-20261127.txt) 完整保留不变；本轮独立保存于[机器记录](dev17-alpha12-quasar-deps-20261201.json)与[脱敏日志](dev17-alpha12-quasar-deps-20261201.txt)。

## 定位结论

在干净 SPA 宿主（`strict: true`、`moduleResolution: Bundler`、`skipLibCheck: false`）中，11 条 `TS2307` **全部位于 `@quasar/app-vite@3.10.2/types/**` 内部，AE 自有全部 8 个公共入口声明文件均为 0 错误\*\*：

1. **AE 公共契约引用**：按冻结 A6 契约 `ae/dist/client/quasar.d.ts` 与 `quasar-boot.d.ts` 导入 `import type { BootCallback } from '@quasar/app-vite'`；其余 6 个非 Quasar 入口（`.`、`/core`、`/generated`、`/auth`、`/sse`、`/ws`）在 `skipLibCheck: false` 下均为 **0 错误**。
2. **上游桶导出链路**：`@quasar/app-vite@3.10.2` 的主入口 `.` 指向 `types/index.d.ts`（无 `BootCallback` 独立子路径导出），该桶文件无条件 `export *` 全量模式类型；即使 `types/boot.d.ts` 自身也直接导入 `./ssg/index.d.ts`（链路含 `electron-builder`、`workbox-build`）和 `./store.d.ts`（含 `pinia`）。
3. **7 个缺失模块属性**：11 条 `TS2307` 涉及 7 个模块，其中 6 个在 `@quasar/app-vite@3.10.2/package.json` 的 `peerDependenciesMeta` 标为 `optional: true`（`workbox-build` ×4、`electron-builder` ×2、`builder-util` ×1、`@electron/packager` ×1、`vite-plugin-vue-devtools` ×1、`pinia` ×1），另 1 个（`@quasar/extras` ×1）仅声明在其自身 `devDependencies` 中。
4. **宿主实际配置**：Quasar CLI 在宿主生成的 `.quasar/tsconfig.json` 明确默认设置 `"skipLibCheck": true`，宿主真实 `pnpm typecheck`（`vue-tsc --noEmit`）校验 `src/nds-request.config` 与 `QuasarRequestContext` 均退出码 0。

## 对照实测结果（两宿主相同）

macOS arm64、Node `22.22.2`、pnpm `10.29.2`、TypeScript `6.0.3`、`@quasar/app-vite@3.10.2`。安装与卸载均在同一本机执行上下文及同一 pnpm store 下完成，两宿主各 69 份客户端 JS 与冻结归档逐字节一致（SHA256 `f612f3387fc3ec71e0f019d378a65e4eb35a06ca20f58908b4354fd931826590`）。

| 对照项                                                    | 编译设置                                            | AE 自有声明错误 |        上游 `@quasar/app-vite` 错误 | 结论                                                         |
| --------------------------------------------------------- | --------------------------------------------------- | --------------: | ----------------------------------: | ------------------------------------------------------------ |
| `quasarOnlyFull`（仅导入 `@quasar/app-vite`，零 AE 导入） | `strict`, `skipLibCheck: false`                     |               — |            11 条 `TS2307`（7 模块） | 独立复现全部 11 条上游缺模块错误                             |
| `aeAllEntriesFull`（AE 全 8 入口 + Quasar 3 正/反例）     | `strict`, `skipLibCheck: false`                     |               0 | 11 条 `TS2307`（与上逐条 1:1 相同） | 消费正例 0 错、3 反例均在预期行报错；11 条全属上游           |
| `aeNonQuasarFull`（AE 6 个非 Quasar 公共入口）            | `strict`, `skipLibCheck: false`                     |               0 |                                   0 | 非 Quasar 完整声明检查完全通过                               |
| `hostRealQuasarConfig`（`pnpm typecheck` / `vue-tsc`）    | 宿主 `.quasar/tsconfig.json` (`skipLibCheck: true`) |               0 |                                   0 | 实际 `defineNdsRequestConfig` 与 `QuasarRequestContext` 通过 |

## 卸载与保留边界

本轮在同安装上下文完成 `pnpm finish:install` 真实 `uninvoke/remove` 与 `postRemoveBuild`，上一轮与本轮受保护文件各 20 项摘要不变。

- **未隐瞒上游限制**：`skipLibCheck: false` 下的完整 Quasar 声明检查仍受 `@quasar/app-vite@3.10.2` 上游可选依赖约束而未能 0 错误通过，不以 `skipLibCheck: true` 掩盖，也不在未重打归档或修改冻结 A6 契约的前提下删除 `BootCallback` 引用。
- **未验范围保持**：本轮仅核对声明归属与宿主 `vue-tsc` 编译；真实 RuoYi 有效 token 鉴权保持未验证；Windows 留到最后；Safari `iframe` 旧反例仍待同包复验；无推送、发布或 CI。

## 如何复验

```sh
mkdir -p .workbuddy/alpha12-quasar-deps-20261201
cp .workbuddy/install-v3/session.json .workbuddy/alpha12-quasar-deps-20261201/previous-session.json
pnpm test:install ../nds-web-templ/vendor/nds-request-api-3.0.0-alpha.12.tgz
node scripts/verify-alpha12-quasar-deps-v3.mjs
pnpm finish:install
node scripts/record-alpha12-quasar-deps-v3.mjs
```

## 修订记录

| 版本 | 日期       | 修订内容                                                                                                                                 |
| ---- | ---------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| v1.2 | 2026-12-04 | 关联完整声明的受控审计配置及可复现验证，保留原始失败与平台边界。 |
| v1.1 | 2026-12-03 | 补充依赖齐备后的上游声明失败证据，原归属与原始失败保持。 |
| v1.0 | 2026-12-01 | 使用同一冻结 alpha.12 对照证明 11 条 TS2307 1:1 源自 `@quasar/app-vite@3.10.2`，AE 自有全部入口声明 0 错误，保留原 2026-11-27 失败证据。 |
