# 新实现工具链验证：DEV-02

用途：记录实际依赖安装和真实生成/比较结果，避免把设计声明当产品实现。Node22.22.2、pnpm10.29.2，在 AE 仓库根目录执行；不访问业务数据，不代表新 runtime、完整生成 API、E1–E26 或 templ 已验收。

## 文档修订记录

| 版本 | 日期 | 修订内容 |
| --- | --- | --- |
| v1.0 | 2026-11-05 | 锁定 Orval8.46.0/core8.46.0、Ky2.0.0、schemasafe1.3.0、oasdiff-js1.0.0/native1.15.0；实际生成分页/Blob 模型并比较删除 operation。记录安装链修复和待验边界。 |

## 实际结果与复现

```sh
pnpm install --frozen-lockfile
node scripts/probe-toolchain.mjs /tmp/nds-toolchain-result.json
node --test tests/hook-ownership.test.mjs
```

完整 frozen 安装/prepare 已实际退出 0。探针使用 Orval 的公开 custom client builder，读取已有脱敏 P0 规范，实际输出 api.ts：分页 success 模型为 OrderPageEnvelope，文件为 Blob，query/path 参数来自生成器。删除 /orders/page 后，平台原生 oasdiff 返回 api-path-removed-without-deprecation；调用和断言退出 0。结果见[JSON](./rebuild-toolchain-20261105.json)，没有保存引擎临时文件路径或真实凭据。

oasdiff 包通过精确 optionalDependencies 安装预编译二进制，本机不安装 Go/Docker，也不下载业务 servers。包装器版本 1.0.0 内含原生 1.15.0，不能把它说成上游最新版；本机 darwin-arm64 已执行，Windows/其他架构及全 F01–F38/方言/递归场景仍待 E17。引擎失败不能被当作“没有变化”，不支持/不确定的声明不得伪造兼容结论。

Orval 自定义 client 不需要宿主自行维护配置，其 public core API 已作为显式同版本依赖。此探针只输出并检查模型类型，没有生成或调用新 SDK 的完整操作门面；E4/E11/E12/E19/E21 仍须真实端到端证明。E1/E5 的真实后端/springdoc 实验、最低浏览器、跨平台、tarball 和 templ 均未因本记录通过。

## 安装链最小事件与修复

1. 过滤 add 使 playground 保留旧 peer 哈希链接，prepare 报 Quasar 模块不存在；add 生命周期失败又使 manifest 回滚而 lock 保留新依赖。根据实际 lock 恢复精确 manifest 后，完整 frozen 安装修复链接；未删 lock 或手改 node_modules。
2. 原 setup-hooks 只检查小写 simple-git-hooks 标记，已安装的 2.13.1 模板使用大写环境标记，被误认为未知 hook。现改为与安装包真实 prepend 模板及项目声明命令**完整匹配**，不靠标记猜归属；附加命令/自定义内容仍拒绝覆盖。回归含 CRLF、尾换行、任意追加内容及假标记，全部通过。

## 官方依据及限制

自定义生成入口见 [Orval output 配置](https://orval.dev/docs/reference/configuration/output/)；原生平台分发见 [oasdiff-js 源仓库](https://github.com/mattiacerutti/oasdiff-js/)。固定版本的本地声明和实际输出优先于网站未来版本。只承诺本页记录的本地事实，不将两条样本扩大为完整兼容/发布验收，不新增 CI。
