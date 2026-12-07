# alpha.13：管理员只读日志查询交接

用于取得日志策略输出，继续排查历史PID492归档可见、实时缺失的问题。**本轮仅完成指定推送和查询前置核对，管理员结果尚未取得，根因未验证。**

## 修订记录

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.0 | 2026-12-07 | 核对两仓推送及旧PID不在，提供分层只读查询；配置结果待返回，不回填历史身份。 |

## 已完成与当前边界

AE e92385b、templ cb7e147a已推送至各自feat/nds-api-rebuild，两个git push均exit0；本地HEAD与origin跟踪头逐字一致。候选仍alpha.13，SHA256 `5f6f94854fcb96e8b900cba8f90a78fdca3f5b420dc5e28b1b90155ee1e94cea`，两仓归档相同，未重打包。

本轮ps -p486,492仅返回标题、exit1；全进程comm清单未匹配Safari或com.apple.WebKit.Networking。只能确认本次未观察到这些进程；退出时间、原因和历史配置未知。不能将新进程的PID或当前全局配置归给旧492。没有启动、退出或重启Safari。

## 在Mac终端执行

在任意目录逐条执行下列命令，按终端提示完成管理员认证。它们只有--status读取，没有--mode或--reset，不设置stream:live。保留每条对应输出；默认/未配置/错误结果也原样记录。

```sh
sudo /usr/bin/log config --status
sudo /usr/bin/log config --status --subsystem com.apple.WebKit
sudo /usr/bin/log config --status --subsystem com.apple.WebKit --category Network
sudo /usr/bin/log config --status --subsystem com.apple.network
```

依次对应全局、WebKit子系统、WebKit的Network类别和底层com.apple.network子系统。依据是本机已安装log help config的scope/options，帮助文本SHA见[机器记录](dev16-alpha13-admin-log-query-20261207.json)。不要将读取配置权限与先前diagnosticd已允许的流准入混为一谈。

请回传各条的完整配置状态或错误；无关用户名、路径可以脱敏，不发送管理员密码。当前没有已核对的存活目标，因此本轮不提供直接执行--process492的命令。若用户随后正常启动Safari，先重新核对进程身份及启动时间，再给出新PID的只读查询；它只作为新对照，不补写旧492。

## 结果返回后的步骤

1. 保存脱敏原输出及时间，区分全局、子系统/类别和仍未取得的进程级策略。当前状态不能直接证明旧492当时配置。
2. 保留先前100秒与单PID对照、宽读取器丢2387/879688条及明确准入证据。没有新证据前，不把其中一项提升为完整根因。
3. 需要新进程实验时另记新PID/启动时间/读取器PID及argv；使用同alpha.13，先通过已知MIME阳性控制再判断观测范围，不回填历史Task/Page/Frame。
4. 同步台账、MEM-0215、宿主摘要及修订记录；未达标与未验证分开，Windows最后。

[前轮交付对照](dev16-alpha13-safari-log-delivery-20261207.md)和[自然404原件](dev16-alpha13-safari-natural404-20261206.md)保持原字节。本轮0SDK请求、0新日志流、0自然404；MEM-0215只跟进，不增加独立复现次数。台账v1.167，RL仍43达标/1未达标，DEV-16/17/18开发中。有效token、完整平台、alpha.13长期堆/入口和Windows原生仍未验证。
