# alpha.13：SSR 客户端与 templ 双 UI 复验

431c59c 已推送到 origin/feat/nds-api-rebuild，实际输出为 f7dbac0..431c59c。本轮补验安装、真实生成、类型、构建及浏览器调用；没有修改 SDK。逐条命令、结果与原始证据摘要见[机器记录](dev17-alpha13-client-hosts-20261204.json)。

唯一候选为 `3.0.0-alpha.13`，SHA256 为 `5f6f94854fcb96e8b900cba8f90a78fdca3f5b420dc5e28b1b90155ee1e94cea`。Node 22.22.2、pnpm 10.29.2；没有重打归档、发布 npm 或使用 SDK 源码 link。归档内 README 停在 v1.29，源码 README v1.30，仍按冻结字节审计，不为文档重打包。旧 alpha.12 归档保留。

## SSR：服务器渲染，客户端请求

全新含空格路径宿主从空 node_modules 冻结离线安装，首次 prepare、SSR 模式装配、invoke、pull/apply、Vue 类型检查与生产构建通过；生产依赖安装也明确使用 pnpm 10.29.2。使用现有 prepare:platform、test:platform、test:ssr-native 执行器，没有临时模拟 boot。

Chrome 158.0.8127.107、Safari 27.2 的开发/生产四组均通过，共24 HTTP/4 WS。服务器安全导入7个SDK入口、4个生成入口，保持 uninitialized，发网0、凭据读取0；主动在Node发请求得到 API_PLATFORM_UNSUPPORTED。HTML 不含实例或夹具凭据。客户端每组只 configure 一次，默认响应体、完整响应、http、422错误、SSE、WS 全通过；结束 activeHttp/activeSse/activeWs 均0。Chrome预期422资源警告保留，不当作额外SDK失败。

独立真实生成调用探针使用 strict 与 skipLibCheck:false：正例0错，虚拟移除两处 @ts-expect-error 后仅得到 TS1360/TS2345，两条对应真实返回字段与必填参数。没有手写DTO或 any 补洞；这不等于全量Quasar第三方声明审计。本轮没有宣称支持服务端SSR请求。

## templ：安装、两源生成和双 UI

从 templ@2c6cb43a 的受控源码副本验证，同包安装、demo/ruoyi generate、宿主/API类型、两套生产构建和6项生成器检查通过。按各自 UI_LIB 重新 quasar prepare 后分别运行两种类型检查，六条命令均0。Chrome生产页面每套UI通过8/8原有用例，并各完成4次真实生成请求：业务原体、withResponse 的200/header、422结构化异常和29字节文件，共8 HTTP。文件夹具文字仍为alpha.6，不作为安装版本证据。

再把验证过的四份集成文件和同归档提升到实际templ：package.json、pnpm-lock.yaml、tools/create/options.mjs、src/api/nds-api.manifest.json 与 vendor 包。实际工作树冻结安装、两源generate、两种类型检查五命令退出0。六份采用基线、九份生成TS字节不变，锁与受控副本一致，安装的260份CLI/client代码逐字节匹配归档。manifest仅生成元信息变化。生产构建和浏览器执行位置为受控副本，不冒称实际工作树重复构建。集成与验收已形成templ本地提交 `8aba5b04`，尚未推送。

额外全新含空格templ宿主没有复制 node_modules：离线 frozen install 首次prepare与API类型检查通过，锁不变，260代码文件一致。普通宿主类型脚本保留 skipLibCheck；不以此替代严格第三方声明矩阵。

## 原失败和检测限制

首次受控templ离线安装因 store 缺包失败（ERR_PNPM_NO_OFFLINE_TARBALL），原日志和code1保留。补齐缓存后再跑，全新空安装才通过，不能将首次结果改写为成功。MEM-0125记录第二次同根因；只读路径误选合并MEM-0112第二十七次。

实际安装后 tools/create/index.mjs 出现内容不变的0644→0755变化，已保存原diff并只恢复该位；精确触发根因未验证，不归咎SDK。不改全局core.filemode、hooks或构建脚本白名单。

demo generate 仍报告 HOST_VUE_CHECKER_PENDING；ruoyi另有 CLIENT_TYPE_PROBE_LIMIT，analysis/client为partial。独立vue-tsc通过与CLI兼容性分析不是同一结果，不清除警告。

## 未验证与下一步

Windows原生执行继续未验证，留到最后；alpha.13完整资源矩阵、长期/性能预算、最低及其他浏览器和真实RuoYi/token未在本轮重测。alpha.12真实token成功记录按原版本保留。Safari原DOM-only iframe反例、Firefox headers-only失败及lazy体积未达标不被本轮覆盖。DEV-11/15/16/17/18均不因此标为整项完成。

复验时在AE根使用机器记录中的profile与原执行器；.workbuddy原始日志仅本机保存，入Git的是脱敏结果、命令和摘要。templ候选包随其vendor提交；新机器须先核验SHA，不重打同版本。下一步按alpha.13逐项复验本机资源/平台缺口，不能继承alpha.12状态。

收尾文档回归首次生成器5/6：可复制目录指南带本仓库专有验收链接，真实overlay中的断链被治理阻断。移除链接和固定候选身份后6/6；原失败/恢复日志分别保留，templ MEM-0023第二次登记。此处是文档引入问题，不清除既有SDK或平台反例。

最终检查：两仓治理硬检查及治理测试各10/10通过，templ生成器6/6通过；指定alpha.13归档的审计核对25个导出目标、8份公共声明和150份唯一验收证据路径，断链0。命令日志与摘要保存在机器记录的finalChecks/evidence，不代替未执行的平台验收。

## 修订记录

| 版本 | 日期 | 内容 |
| --- | --- | --- |
| v1.0 | 2026-12-04 | 记录同一alpha.13的SSR/双UI结果、首次安装失败及未验边界。 |
