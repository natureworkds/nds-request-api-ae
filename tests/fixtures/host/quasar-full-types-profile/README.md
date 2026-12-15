# 完整声明审计配置

2026-12-15 v1.1 随宿主夹具移入 `tests/fixtures/host/`，仅更新导航，保留依赖与补丁。

2026-12-04：[受控配置SSR复验](../../../../docs/verification/dev17-quasar-strict-ssr-20261204.md)已补Chrome/Safari双模式。dist/ssr没有packageManager，须在生产目录核对实际pnpm10.29.2；离线缓存失败与初次10.29.3记录保留，最终显式10.29.2重装及浏览器复验通过。Windows原生继续未验证。

本配置已完成从提交文件重建、补丁撤回/恢复、冻结校验及结果防覆盖对照。 [实测记录](../../../../docs/verification/dev17-quasar-profile-guards-20261204.md)。

此目录是维护者独立验证宿主的依赖快照，面向Node22.22.2、pnpm10.29.2、TypeScript6.0.3及冻结alpha.12。它包含公开依赖元数据、锁文件和版本限定补丁。SDK归档由调用者从templ/vendor复制，SHA256须为 `f612f3387fc3ec71e0f019d378a65e4eb35a06ca20f58908b4354fd931826590`。

先按仓库SSR准备流程生成一个sample宿主，其中src/api/sample/default组应具有echo接口。复制该宿主源码、src-ssr、public、quasar.config.ts、quasar.extensions.json、tsconfig.json、nds-api.config.json、api-spec.json、.nds-api、.gitattributes与vendor到新的独立目录，保持node_modules、dist和.quasar为空。只对这个新宿主复制本目录package.json、pnpm-lock.yaml、pnpm-workspace.yaml及patches；原业务宿主继续使用自身配置。

在新宿主放置vendor/request.tgz后执行以下命令。首次联网安装去掉offline，缓存齐备时可加offline；本轮实际完成了空依赖目录的离线安装。

```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm exec quasar prepare
pnpm typecheck
pnpm build
```

再回AE根目录运行 `pnpm test:quasar-declarations --host '<新宿主>' --output .workbuddy/quasar-full-new-run`。预期Quasar、AE/生成模型和Worker正例均0错误，11个反例命中，71份SDK文件与冻结包一致。每次使用新output，旧结果不覆盖。

workspace中的packageExtensions修复Workbox未声明的type-fest依赖；patchedDependencies包含现有Quasar跨平台工具链补丁和两份Workbox纯声明补丁。Electron组及Pinia由锁文件确定。HTTPS源码地址固定到原Git提交，避免Git SSH取源码；没有修改全局Git配置或主机校验。

此组合已验证声明、SPA构建、已测生成请求，以及上述Chrome/Safari的SSR开发/生产客户端接入。Electron原生打包、其他依赖版本、Windows原生执行仍未验证。完整原因、失败对照和本机证据见[处理报告](../../../../docs/verification/dev17-quasar-strict-solution-20261204.md)。升级依赖时重新验证锁文件和补丁匹配。

## 修订记录

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.2 | 2026-12-04 | 关联SSR新依赖组合双浏览器复验，强调生产目录实际pnpm版本和缓存前提；Windows保持未验证。 |
| v1.1 | 2026-12-04 | 补充配置往返及失败检测实测链接，Windows原生仍待验。 |
| v1.0 | 2026-12-04 | 固化独立审计宿主依赖与补丁，提供冻结安装和精确类型验证步骤。 |
