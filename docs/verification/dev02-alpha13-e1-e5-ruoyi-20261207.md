# Phase 1 · `E1` 与 `E5` 真实 `RuoYi-Vue-Plus` 隔离实测

本记录在 `../RuoYi-Vue-Plus`（`9227f626a`，Spring Boot `4.1.1` / springdoc `3.1.1`）的隔离共享克隆 `.workbuddy/ruoyi-e1-e5-20261207` 上，以 JDK `21.0.10-tem` 编译并通过冻结 `3.0.0-alpha.13` CLI（SHA256 `5f6f94854fcb96e8b900cba8f90a78fdca3f5b420dc5e28b1b90155ee1e94cea`）在全量 `280 KB` RuoYi `/v3/api-docs` 规范上一次性实测闭环 **`E1`** 与 **`E5`**。[机器证据](dev02-alpha13-e1-e5-ruoyi-20261207.json)

## 用途与前提

- **零污染同级仓**：所有后端代码修改与 `mvn package`（35 个模块编译）均在 `.workbuddy/ruoyi-e1-e5-20261207` 内完成；`../RuoYi-Vue-Plus` 工作区零改动，基准与变更后 `/v3/api-docs` 均在 `127.0.0.1:18080` 采集并已释放端口。
- **同包全量 CLI**：在隔离 TS 宿主 `.workbuddy/e1-e5-run-20261207/host` 中直接接入 `alpha.13` 安装包（全量导入 RuoYi 规范，未配任何 `responseType: "blob"` 覆盖），严格开启 `tsc --strict`（`skipLibCheck: false`）。

## `E1` 实测结果：新增同名 `add` 对编号与命名锁的影响

在隔离副本新增 `AaaExperimentAddController#add()`（`POST /experiment/e1/add`）后：

| 接口键                         | 基线 `operationId` | 变更后 `operationId` | `nds-api` 表现与生成导出                                                                                                                                                                            |
| ------------------------------ | ------------------ | -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /experiment/e1/add`      | —（新增）          | `add_17`             | 未配别名时因锁定接口已占 `default.add_17`，触发 `GENERATION_NAME_CONFLICT` 拒绝静默覆盖；配置别名 `experimentE1Add` 后正常导出为 `api.ruoyi.default.experimentE1Add`（内部绑定 `operations.add17`） |
| `POST /demo/batch/add`         | `add_17`           | `add_18`             | `pull`/`diff` 报 `REVIEW OPERATION_ID_CHANGED`；`apply` 后 `$meta.operation` 保持 **`add_17`**，`index.ts` 稳定导出 `add_17: operations.add18`                                                      |
| `GET /demo/queue/priority/add` | `add_18`           | `add_19`             | `pull`/`diff` 报 `REVIEW OPERATION_ID_CHANGED`；`apply` 后 `$meta.operation` 保持 **`add_18`**，`index.ts` 稳定导出 `add_18: operations.add19`                                                      |

- **结论**：Springdoc 在真实工程中确实会因新增同名 `add` 方法使后续 `add_*` 编号整体后移（19 项增至 20 项，`add_17`/`add_18` 后移至 `add_18`/`add_19`）；同时实测证明 AE 命名锁完全按 `METHOD + path` 保持已采用导出名（`add_17` / `add_18`）不变，并对同源同名新增接口执行 `GENERATION_NAME_CONFLICT` fail-closed 保护。

## `E5` 实测结果：`ResponseEntity<Resource>` + `produces` 对下载类型推导的影响

将隔离副本 `SysUserController#export` 从 `void export(..., HttpServletResponse)` 改为 `@PostMapping(value = "/export", produces = MediaType.APPLICATION_OCTET_STREAM_VALUE)` + `public ResponseEntity<Resource> export(SysUserBo user)`：

| 阶段                                     | `/v3/api-docs` `responses["200"]`                                                               | 未配 `responseType` 时生成产物（`POST /system/user/export`）                                                                                                         |
| ---------------------------------------- | ----------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **基线（`void`）**                       | `{"description": "OK"}`                                                                         | `HttpResult<void, void, 200>`（`responses['200']: [{ mediaType: '', kind: 'void' }]`）                                                                               |
| **变更后（`ResponseEntity<Resource>`）** | `{"content": {"application/octet-stream": {"schema": {"type": "string", "format": "binary"}}}}` | `HttpResult<Blob, Blob, 200>`（`responses['200']: [{ mediaType: 'application/octet-stream', kind: 'blob' }]`），`tsc --strict --noEmit`（`skipLibCheck: false`）通过 |

- **结论**：springdoc `3.1.1` 在后端返回 `ResponseEntity<Resource>` 并声明 `produces = "application/octet-stream"` 时，确实生成规范的 `format: binary` schema，AE 无需任何 `responseType: "blob"` 即可自动推导出 `Blob` 返回类型；若后端仍保留 `void` + `HttpServletResponse`，则前端配置 `responseType: "blob"` 仍为必需项。

## 修订记录

| 版本 | 日期       | 修订内容                                                                                                                                                              |
| ---- | ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| v1.0 | 2026-12-07 | 在真实 RuoYi-Vue-Plus 隔离克隆与冻结 alpha.13 全量 CLI 上完成 E1（operationId 平移、命名锁保护与冲突防护）及 E5（ResponseEntity&lt;Resource&gt; 自动生成 Blob）实测。 |
