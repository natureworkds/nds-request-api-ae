# Git 文本规则与生成事务验证

用途：让受管 API、基线和报告在 Git 检出后仍保持 LF，避免“生成时没有差异，新克隆却全部变成 CRLF”。本轮接续 DEV-08/Q9；只记录本机源码实现和验证，不代表新安装包或完整跨平台验收。

## 修订记录

| 版本 | 日期       | 修订内容                                                                                                              |
| ---- | ---------- | --------------------------------------------------------------------------------------------------------------------- |
| v1.0 | 2026-11-06 | 实现项目内持久化规则与当前工作树双检查、属性快照/生成profile/事务约束，验证真实Git检出和无Git恢复，修复FIFO读取阻塞。 |

## 1. 宿主需要做什么

在宿主根目录确认 `git --version` 可运行，并审阅后将以下规则合并进自己的 `.gitattributes`：

```gitattributes
src/api/** text eol=lf
.nds-api/baseline/** text eol=lf
.nds-api/reports/** text eol=lf
```

output 使用其他目录时，对该目录配置相同规则。共享 src/api 入口/manifest、被选 source 的基线和实际内容地址报告都按最终路径检查；不因只配置源码目录而漏掉状态文件。已有等效规则可以复用，例如 text=auto eol=lf；只设置 core.autocrlf 或本机私有规则不能替代可随项目保存的属性。

有全局过滤器、ident 或编码转换时，可为受管范围审阅增加 `!filter !ident !crlf !working-tree-encoding`，清除这些转换；不要整体改掉其他业务文件的规则。显式 UTF-8 编码可用。当前严格检查拒绝 -filter 等存在输出歧义的写法，建议用 !filter 重置；这是工具受控文本边界，不是声称 Git 无法关闭 filter。

工具不会修改宿主 `.gitattributes`、Git配置、索引或 hooks，不会替宿主 init/add/commit。项目尚未初始化 Git 时，只在私有预览中建立检查环境验证项目规则，不初始化宿主；项目已是工作树时还会检查真实有效规则，包括更高优先级的 info/attributes。Git规则优先级与跨机器持久化的区别见 [gitattributes](https://git-scm.com/docs/gitattributes)。

原命令和采用权不变：

```sh
nds-api pull --source orders
nds-api diff --source orders --code
nds-api apply --source orders
nds-api generate --source orders --preview
nds-api generate --source orders
```

check/pull、普通diff、discard不依赖Git文本检查。代码预演/apply/generate才要求工具和属性可用；ae-default只选择格式器，不能绕过文本规则。缺失规则不产生半套正式文件，候选保留供修正后重试。

## 2. 两层检查及实际生成路径

```mermaid
flowchart TD
  A[未来正式路径] --> B[冻结宿主根以内的属性文件及不存在位置]
  B --> C[隔离Git环境 仅使用项目属性]
  C --> D[验证可版本化的LF/UTF8规则]
  D --> E{宿主当前在Git工作树内}
  E -->|是| F[只读查询真实最终路径的有效规则]
  E -->|否| G[只确认项目规则 不初始化宿主]
  F --> H[受控格式化 / 类型硬检查 / 宿主影响]
  G --> H
  H --> I[复核工具/属性/工作树状态]
  I --> J[沿原事务提交；项目属性摘要逐路径校验]
```

使用本机 Git 的 `check-attr --all -z --stdin` 解析宏、引号、Unicode、空格和嵌套优先级，不维护近似 glob 解析器。[官方机器输出说明](https://git-scm.com/docs/git-check-attr)指出某些字面值与状态显示有歧义；--all 可确认属性是否真正缺省，存在且可能改写文本的转换不被猜成“已关闭”。

项目内证明只读取宿主根及目标祖先的属性，隔离外部/个人规则；monorepo仅靠宿主根外的规则也不作为本轮可持久化证明。现有工作树再只读核对真实规则。状态文件保持既有稳定JSON序列化，不套宿主源码格式器；只有文本约束共享。未选source的源码/profile不被悄悄重生成。

项目内属性文件的原始字节摘要、连同尚不存在的属性路径，加入既有事务readOnly。预览使用冻结内容；新增/修改属性、有效规则、Git版本/路径或工作树状态变化时停止提交。代码profile记录Git版本、相关有效属性及规范化配置摘要；仅规则注释改变、代码字节未变时，真实CLI报告METADATA_ONLY并只更新manifest，不伪装成代码或格式变化。

事务恢复仍只使用既有日志、备份与已准备字节，不重新运行Git、格式器或远端拉取。属性原字节已改变时保留现场并停止；使用者恢复日志预期输入后才能继续恢复。本轮实测恢复可在没有Git的进程环境中完成。外部info/个人规则采用预演及提交前复核，其他进程之后再改配置不属于跨路径原子性保证；不声称持续锁定所有外部配置。

## 3. 失败提示

| code                              | 表示什么 / 处理                                                               |
| --------------------------------- | ----------------------------------------------------------------------------- |
| FORMAT_GIT_UNAVAILABLE            | Git缺失、工作树损坏/不可查询或版本不能确认；先运行git --version并核对本机仓库 |
| FORMAT_GIT_LF_REQUIRED            | 最终路径缺少项目LF规则，或实际规则冲突；按相对路径增加例外                    |
| FORMAT_GIT_CONVERSION_UNSUPPORTED | filter/ident/遗留crlf或未支持编码转换；审阅路径规则及info/attributes          |
| FORMAT_GIT_QUERY_FAILED           | Git警告、查询失败、超时/超限或输出异常；底层敏感文本不直接透传                |
| FORMAT_GIT_ENV_UNSUPPORTED        | 当前进程用Git目录、索引或配置环境变量覆盖；在普通开发终端重试，不读取另一索引 |
| FORMAT_INPUT_CHANGED              | 预览期间工具/项目属性/有效规则变化；重新预演，不安装过期结果                  |
| CLI_FILE_INVALID                  | 属性/状态输入不是普通文件或超过预算；不把FIFO/设备当规范文件读取              |

查询仅接受路径，不运行shell、下载命令、过滤器或fsmonitor；Git二进制从工程外PATH解析，排除项目/npm shim。子进程仅保留必要系统环境，不继承下载凭据、Git目录/索引/配置注入或Node预载。每次查询默认10秒/8MiB输出，路径最多4096个/1MiB（含全部NUL终止符），属性单文件2MiB、合计8MiB；这些是实现预算，不是所有平台/进程树故障均已压测的结论。

## 4. 本轮验证及复验

在AE根目录使用Node22.22.2/pnpm10.29.2和本机Git2.50.1（Apple Git-155）：

```sh
pnpm test:rebuild
pnpm check:cli
pnpm check:governance
```

最终完整组合回归 **137/137 通过**，包含重建运行时与严格CLI/Worker JSDoc。新增git-text-v3/git-text-cli-v3共16项测试；[完整日志](./rebuild-git-text-20261106.txt)及[版本/源摘要/真实样本](./rebuild-git-text-20261106.json)保存最终结果。

- 路径输入恰好1MiB时接受，多一个字节时以FORMAT_GIT_LIMIT拒绝；使用实际Git查询验证边界。
- 真实Git验证宏、引号/Unicode/空格路径、嵌套与info覆盖、不可持久化规则、转换及字面值歧义、警告、符号链接和Git环境注入。
- 临时仓库设置autocrlf=true/eol=crlf后，实际add/commit/checkout-index的TS/JSON字节仍完全一致；这是macOS下的真实Git转换试验，不代替Windows操作系统验收。
- 当前Git索引和宿主属性在generate前后不变；基线和源码零变化、仅Git规则注释变化的manifest更新得到实际METADATA_ONLY结果。
- check/pull/普通diff在无Git环境工作；代码/基线/实际报告路径缺LF分别失败；真实采用中属性漂移导致停止，恢复未知输入继续阻断，恢复原输入后无Git回滚成功。
- 原读取器对FIFO的隔离子进程探针需SIGKILL才结束；修复为打开前检查普通文件，并以NONBLOCK/NOFOLLOW保护可用平台上的打开窗口。新子进程回归得到CLI_FILE_INVALID；Windows不支持该POSIX夹具的部分明确留待单独验收。

两次原型测试假设错误已修正：空Git模板不会自动提供info目录；generate没有--format参数，元信息分类应读既有文本输出。没有改产品行为迁就测试。分别记录最小事件，FIFO问题另记实际修复，不把重复读取日志累计为多次故障。

职责评估：格式器与Git检查复用最终路径祖先枚举；原生进程能力、Git文本规则、既有格式器和状态序列化各守边界。三处宿主夹具共用LF规则常量，避免第三份配置副本；没有复制Git匹配算法或事务恢复器。

## 5. 尚未验收

完整E6/E14/AC31–36仍包括Windows、跨平台相同候选包和更广环境/中断矩阵，本轮不标全部完成。Git预算、非法仓库及复杂环境仍需更全面故障注入；这里不承诺全进程树绝对有界。工具版本检查不是对所有Git实现的等价证明。

完整媒体/参数编码、方向性规则、Vue宿主检查、认证恢复、流/helper/投影、安装自动boot和templ仍待完成；无新3.0.0-alpha.1 tarball、最低浏览器或有效真实后端认证验收。既有手改/CRLF受管文件仍按所有权hash保护处理，工具不为修复LF绕过未知文件检查。本轮不推送、不发布、不引入CI/watch/自动采用。
