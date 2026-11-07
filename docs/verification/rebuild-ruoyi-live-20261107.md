# RuoYi 恢复后的宿主真实补验

本页补齐DEV-15此前8080未启动而缺少的真实接口验证。启动前的HTTP000/独立夹具记录保留历史事实，不将旧结果改写为成功。

## 修订记录

| 版本 | 日期 | 修订内容 |
| --- | --- | --- |
| v1.0 | 2026-11-07 | 固定templ@4849d70a、同alpha.6及真实OpenAPI/两项生成调用、双UI类型/生产/策略证据，解除不可达限制，保留真实认证与平台未验范围。 |

AE实现仍为759c79c，归档仍是3.0.0-alpha.6，SHA256为26d7861cb78def5676684376d1c08836cfad3fd95b91fe462ca404badd384d97；本轮没有修改SDK、包内README或重打包。templ提交为4849d70a，原始记录在该仓库的docs/verification/ruoyi-live-20261107.md/.json、logs、UI JSON和截图；[本仓摘要](./rebuild-ruoyi-live-20261107.json)固定宿主提交及原始JSON摘要。

| 已验证内容 | 真实结果 | 限定 |
| --- | --- | --- |
| 服务与来源 | 8080真实OpenAPI3.1、288个path，原文摘要保存；实际pull/apply/Orval生成 | 只选择getCode/getInfo_6两个operation，不宣称全规范全部生成/调用通过 |
| 来源/路由分离 | source URL为8080，运行期origin为宿主/ruoyi代理 | servers不改写部署地址；Node QA代理真实转发，不伪造响应 |
| 类型与生产 | Naive/Ant各prepare、宿主/生成类型正反例、生产构建全部退出0；生产UI套件各8/8 | skipLibCheck保持；类型来自真实规范，无手写DTO补泛型；Vue宿主影响CLI仍单独提示不可用 |
| 认证缺失 | 没有securitySchemes；按运行包Authorization/Bearer配置origin fallback，公开验证码声明匿名 | 缺材料报AUTH_CREDENTIAL_MISSING且发网前拒绝，不根据路径猜匿名 |
| 真实响应 | 验证码HTTP200/code200；用户信息未登录HTTP200/code401 | 未用有效token，不代表鉴权成功或成功用户模型已验 |
| 宿主策略 | responsePolicy:false保留原体；source策略显式映射AUTH_REJECTED，保留HTTP200及code401 | SDK默认业务规则没有变化，恢复仍关闭 |
| 开发代理 | Naive的真实Vite/ruoyi路径重写通过 | Ant开发代理未额外实测 |

生产各3次真实请求；缺凭据/验证码/原体/策略4步计数0/1/2/3。开发首轮Resource Timing列表已满250条导致计数为0，独立网络日志已有3次请求；重置测量缓冲后显式重复3次，计数正常。生产6次＋开发6次（含复验）共12次浏览器读取，不是SDK自动重放。三个页面采集均Errors=0/Warnings=0。模板治理10/10、生成器5/5通过；完整新生成工程安装矩阵仍待验。

真实未登录体data:null，与规范200成功data引用UserInfoVo但未允许null、401错误体声明string不一致。本轮没有把该体作为成功用户资料消费，没有修改生成类型去掩盖后端差异。后端还需正确声明security/公开例外、错误状态及允许null的结构；这些不由SDK凭空推断。

当前8080不可达限制已解除。DEV-15已实现待验收，E4/E11/E15/E18及相关AC仅补部分证据，整轮E/AC/F不提前完成。有效token/登录/受保护成功与刷新、Windows/Linux/其他架构、最低及稳定浏览器矩阵、SSR客户端、完整生成器与后续流/投影仍未验证。

SDK448项回归未在本轮重跑；本仓只同步文档/台账并执行治理检查。测试服务/浏览器已关闭，用户启动的RuoYi8080和MySQL/Redis保持运行；没有CI、发布或推送。
