# DEV-16：alpha.10 ticket满额结算修复

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.0 | 2026-11-18 | 源码修复、满额回归先失败后通过；31项WS与659项完整回归通过，新候选安装/浏览器待执行。 |

用途：修复[alpha.9反例](dev16-alpha9-rl09-10-20261118.md)中8个ticket已占满共享工作时，内部判定再次申请许可的问题。alpha.9归档及其未达标结论保留。

固定票据协议分类进入core响应处理，只识别已解码401中的AUTH_EXPIRED；不再将内部纯规则伪装成宿主ResponsePolicy。宿主回调、刷新回调、非法异步策略仍按实际Promise结算保守记账；没有提高默认8或提前释放ticket。私有协议标记不属于HttpRequestOptions，公开传入会在发网前拒绝。

Node22.22.2/pnpm10.29.2：新增回归在修复前3项中2失败/1通过；修复后`pnpm test:ws`31项通过；`pnpm test:rebuild`659项通过、0失败/0跳过。日志暂存本机.workbuddy/alpha10-control-{before,ws,rebuild}-20261118.log，待候选验证时合并持久化并记录摘要。源码测试不代替新tarball、浏览器、templ或平台验收。

当前3.0.0-alpha.10为待打包版本；新包安装、生成API/类型/生产及Chrome RL09/10仍待执行。MEM-0159仍等待候选确认，不把源码通过回写成alpha.9通过。完整DEV-16/17和180项E/AC状态不升级，无CI/推送/发布。
