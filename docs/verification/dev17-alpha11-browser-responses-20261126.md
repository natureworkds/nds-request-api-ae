# DEV-17 · 五版浏览器的分页、文件与完整响应

同一 alpha.11 在 Safari 27.2、Firefox 124.0/161.0、Chrome 119.0.6045.105/158.0.8127.88 完成真实生成 API 的响应样例，各 11 次协议 HTTP，共 55 次。每版结束时活动 HTTP 均为 0。[生成、类型与浏览器机器记录](dev17-alpha11-browser-responses-20261126.json)

## 从规范到准确类型

在含空格路径的新隔离宿主中配置 OpenAPI 3.0.3，通过已安装候选的实际 nds-api pull/apply 生成 5 个 operation。复用[此前实际安装的同一候选](dev17-alpha11-platform-20261125.md)，通过软链接使用其 node_modules，未重新安装或改写 tarball。归档 SHA256 为 `55dbee45ed2f32efcbd19243aa26128ec3373c5431adc9c3f76e4a83dcf1e850`。准备阶段核对 69 个客户端 JS 和两个 CLI 文件，各浏览器运行前再次核对客户端、生成文件及同一生产 bundle 摘要。

TypeScript strict 检查使用真实生成模型，准确相等断言覆盖 Page、Item[]、string/null/undefined、Blob、void、字面量 HTTP 200、200/201 与响应体关联、404 Problem。4 个负例验证缺必填 page、把字符串 id 当数字、错误的路径参数类型以及把成功状态当错误状态都会被编译器拒绝。类型测试没有手写 DTO 或给生成调用补泛型。随后以 ES2022 目标构建同一生产 bundle 给五版浏览器使用。

## 运行结果

| 样例 | 每版实际核对 |
| --- | --- |
| 分页 | page/pageSize 正确序列化。默认保留 code/rows/total 整体 envelope；null 与未提供的 note 可区分。完整响应的 body/data 是同一对象，状态和自定义响应头可读。 |
| 二进制文件 | 默认及完整响应均取得 Blob，内容为 8 个指定字节，包含 0、255、128。完整响应保留 Content-Disposition。带重音字符、空格的文件 ID 正确编码并到达服务端。 |
| Blob URL | 创建对象 URL，通过浏览器读取后字节一致，再 revoke。实际字节 SHA256 与预期文件一致。未执行操作系统“另存为”交互。 |
| 204 | 默认数据为 undefined；完整响应 status 为 204，body/data 均为 undefined。 |
| 多状态 | 同一生成 operation 的 200 返回 Page，201 返回 Item，与类型窄化一致。 |
| JSON 错误 | 普通实体和二进制接口的 404 都以生成错误守卫取得准确 Problem，kind 为 http，code/message 保留。文件接口的错误体仍是 JSON 模型。 |
| 手写 http | 无接口元数据、无认证策略时 AUTH_REQUIREMENT_UNRESOLVED，未发网；显式 auth 为 none 后完整响应成功，响应体类型从 unknown 开始。 |

服务端逐项断言实际 method、路径、page/pageSize 和请求总数。浏览器创建 Blob URL 时的 fetch 不经过协议服务。测试凭据和真实 RuoYi token 均未使用。

## 保留的准备失败

- 首次 apply 报 FORMAT_GIT_ENV_UNSUPPORTED。工具终端注入了 Sites 服务的 Git 配置。准备器沿用已有验证方式，仅在隔离子进程中校验并移除已识别的 Sites 配置条目，未知注入仍拒绝；未改变调用进程或个人 Git 配置。
- 下一轮 apply 报 FORMAT_GIT_LF_REQUIRED。隔离宿主缺少持久化 LF 规则，补上原宿主的 .gitattributes 后完成生成、类型检查与构建。
- Safari 首轮已完成 10 次生成 API 调用，手写 http 未声明匿名策略，被认证要求链拒绝。最终样例将该拒绝保留为负例，并以显式匿名策略完成正例。原失败与其生成产物摘要继续保留。

这些记录都在机器台账中，没有用后续通过覆盖。SDK 及候选版本保持相同。

## 复现与范围

在 AE 根目录使用 Node 22.22.2、pnpm 10.29.2 和上述已安装宿主。准备命令输出新的 .workbuddy/platform-responses-*，浏览器命令输出新的 .workbuddy/browser-responses-*；prepared 改为本次实际路径。Firefox 参数指向已核对的真实应用，CHROME119/CHROME 指向相应可执行文件。

```sh
pnpm prepare:platform-responses ".workbuddy/platform-alpha11-ssr-20261125/SSR host with spaces"
prepared=.workbuddy/platform-responses-Gx9PXE/prepare.json
pnpm test:platform-responses "$prepared" --safari
pnpm test:platform-responses "$prepared" --firefox .workbuddy/firefox-rl30-20261125/mount-124.0/Firefox.app
pnpm test:platform-responses "$prepared" --firefox .workbuddy/firefox-rl30-20261125/mount-161.0/Firefox.app
pnpm test:platform-responses "$prepared" --chrome "$CHROME119"
pnpm test:platform-responses "$prepared" --chrome "$CHROME"
```

本轮是规范驱动的固定响应样例，不包含真实后端分页/下载、操作系统保存文件、上传、大文件压力、所有媒体/状态组合或完整平台。Edge、Safari 17.4、Windows 及有效 token 鉴权仍未验证，Windows 留到最后。Safari iframe 反例继续保留，DEV-17 开发中。

## 修订记录

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.0 | 2026-11-26 | 登记同包真实生成、类型正反例、五版响应验证及 Git/LF/手写认证策略的准备失败。 |
