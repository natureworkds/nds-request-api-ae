# Windows迁移交接包制作与本机复验记录

已制作不入Git的RuoYi私密迁移包，并改造两个真实联调入口。[操作说明](ruoyi-windows-migration.md)用于Windows接手；[机器摘要](ruoyi-windows-migration-20261201.json)保存包/JAR摘要、数据库恢复与本机实测结果。**Windows尚未实测**，DEV-17/18不关闭。

## 交付与隔离

包内包含同一 `ruoyi-admin.jar`（SHA256 `a76d16e31e88bd0e38a36f0cc98180dccae47a3c4fa7ce9a09cff6d4a93afd62`）、35表的MySQL逻辑备份、独立MySQL/Redis配置、匹配的Clientid/RSA测试配置、校验和恢复/启动脚本。文件位于AE `.workbuddy/windows-migration/`，ZIP及内容不入Git。ZIP未加密，应私密传输；实际账户和密码仅在本地包/config中。

使用新Compose项目、独立卷和回环13306/16379端口验证，未恢复到源库或覆盖其数据。Redis为新实例，不迁移JWT/登录会话。

## 本机真实结果

环境为macOS arm64、Node22.22.2、pnpm10.29.2、JDK21、Chrome158，同一冻结alpha.12包。先恢复后测试，使用包中同一JAR、SQL和外部properties配置：

| 项目 | 实测 |
| --- | --- |
| ZIP | 按manifest逐条核对压缩包内payload SHA256，校验无额外日志/profile进入包 |
| Compose | 配置校验及独立MySQL8.4.9/Redis8.6健康启动通过 |
| 恢复 | 35表；sys_user=3、sys_role=3、sys_client=2，与源库核心计数及中文角色名编码一致 |
| 覆盖保护 | 对已存在目标库再次恢复，按预期拒绝，未重放SQL |
| Node回归 | 三组通过，覆盖相对/空格路径、UTF-8 BOM、非法URL/输出/配置、旧证据不覆盖、external不销毁服务、占用端口不启动Java、缺失浏览器正常拒绝 |
| 真实生成API | 71模块与冻结包一致；实际pull/apply、strict类型、Chrome8次HTTP，验证有效鉴权、错误Clientid及登出失效，JWT不写结果 |
| templ | 隔离副本双UI生产构建；Naive/Antd各5次代理HTTP，均真实有效鉴权200，登出后AUTH_REJECTED；原宿主保持干净 |

测试使用新的结果目录保留原记录。生成API与templ结果分开采集；每次spawn后端由脚本拥有并清理，external模式的停止行为另用本地服务回归验证。

## 改造边界与保留失败

消除Mac绝对路径和旧SSR准备文件依赖：配置从私密JSON读取，路径相对该文件；Java/浏览器允许本机选择，输出限定AE/.workbuddy。Windows分支用junction连接安装依赖，pnpm通过Node启动pnpm.cjs。安装源码/冻结tarball不改，未重打SDK。

登录/RSA处理由两个探针共用，不再各自硬编码账户或读Mac的Soybean路径。后端共享所有权、JDK21、端口就绪和清理逻辑；历史固定结果采集器继续保留，新的结果目录不覆写历史验收文件。

本轮保留五类准备/测试问题：读取未过滤的Maven YAML及多文档YAML失败、Java版本正则的首次语法失败、沙箱Docker socket拒绝、切换宿主后旧vendor/request.tgz路径导致首次API准备失败，以及重复原地构建改写templ组件声明。前四项分别在配置整理、语法修正、受控本机执行和固定归档路径后解决；组件声明差异与首次失败日志保留，仅恢复本轮生成改动，改用隔离源码副本构建并复验通过。不把这些首轮失败改写成首轮通过。

提交前扫描还曾把原HEAD已公开的VITE_HEADER_FLAG协议头名误报为敏感值；按字段定位后，将公开协议标识与口令/RSA/数据库凭据区分，重新逐暂存文件核对通过。私密工件未进入暂存区。

## 待Windows执行

Windows PowerShell、原生Java21启动、Docker Desktop恢复、junction、pnpm进程及Chrome/Edge等原生浏览器尚未实测；本机Node回归和Mac真实请求都不能替代。源码新入口与配置支持已实现，不宣称Windows全部验收通过。

原Quasar上游完整声明11条TS2307、Safari仅DOM移除历史反例、lazy门槛延期及原Windows矩阵保持原边界。此轮不增加CI、不发布SDK。

## 修订记录

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.0 | 2026-12-01 | 私密迁移包、隔离数据库恢复、跨平台脚本改造及同JAR/同alpha.12本机真实复验，Windows保持未验证。 |
