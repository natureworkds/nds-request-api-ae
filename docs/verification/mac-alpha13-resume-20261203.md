# Mac 接续 alpha.13 验证

版本 v1.0，2026-12-03。用途是在Mac拉取Windows验证分支后，以相同冻结候选继续通用协议和长期观察。当前Windows独立暖场已通过，后续观察仍因WS连接超时中断。完整状态见[当前任务](../tasks/current.md)和[独立暖场结果](windows-alpha13-exclusive-warmup-20261203.md)。

推送前在Windows执行完整重建回归，667项通过、0失败、1跳过；额外15项窗口/ETW/日志隐私回归通过。源码、CLI、集成类型检查和治理硬门禁通过，治理保留4项已有拆分提示。Mac执行结果待接续机器实测。

## 拉取与候选

分支为 `feat/windows-verification`。在工作区已保存的情况下，从仓库根目录执行。

```bash
git fetch origin
git switch --track origin/feat/windows-verification
node --version
pnpm --version
shasum -a 256 artifacts/quasar-app-extension-nds-request-api-3.0.0-alpha.13.tgz
pnpm install --frozen-lockfile
```

如果本地已存在该分支，使用 `git switch feat/windows-verification`，然后 `git pull --ff-only`。运行要求为Node22.22.2、pnpm10.29.2，以及安装在标准Applications目录的Google Chrome。固定候选SHA256应为 `0bcf777d42a9f67596969454a161f8c599068bf412b97b5889f05851f1b34aff`。归档直接复制自Windows已经测试的包，大小257706字节。

归档以交接输入的用途显式加入Git，普通本地打包产物仍按仓库忽略规则管理。RuoYi私密ZIP、SQL、密钥、账户配置和Windows浏览器profile保留在原机器。需要真实RuoYi联调时，沿用[私密配置说明](ruoyi-windows-migration.md)，并在Mac本地另行恢复。

## 构建同包宿主并准备长测

以下命令沿用现有准备器。平台准备器建立新的含空格SSR宿主，安装上述归档并完成生成、类型和构建步骤。所有输出写入新的 `.workbuddy/mac-alpha13-*` 目录。Mac上的实际执行和结果需要落盘确认，以下步骤尚未在本台Windows机器上以Mac环境运行。

```bash
pnpm exec node scripts/prepare-platform-v3.mjs --platform-profile tests/fixtures/mac-alpha13-platform-v3.json

pnpm exec node scripts/prepare-entry-runtime-v3.mjs \
  ".workbuddy/mac-alpha13-platform-20261203/SSR host with spaces" \
  tests/fixtures/mac-alpha13-network-v3.json

pnpm exec node scripts/prepare-entry-runtime-v3.mjs \
  ".workbuddy/mac-alpha13-platform-20261203/SSR host with spaces" \
  tests/fixtures/mac-alpha13-never-network-v3.json
```

预期每组输出 `prepare.json`，归档与安装模块摘要一致，生产文件位于各组的dist目录。遇到失败先保留输出和日志，使用新目录继续排查。重复运行已有输出目录会触发保护检查。

## 串行执行两组

确保本次验证没有其他压力脚本同时运行，回环9560、9561可用。每组暖场180秒、观察720秒，依次执行。

```bash
pnpm exec node scripts/run-long-profile-v3.mjs tests/fixtures/mac-alpha13-network-v3.json
pnpm exec node scripts/run-long-profile-v3.mjs tests/fixtures/mac-alpha13-never-network-v3.json
```

检查两组 `run.json` 中的浏览器实际版本、`completed`、`failure`、`serviceStopped` 和 `browserStopped`。观察成功时应有三份堆快照、720秒以上样本和两个固定窗口。当前版本Chrome应核对是否返回 `backingStorageSize`，缺指标时联合预算为数据不足。任一组失败需要保留该组终态，不能将另一组的通过替代它。

Mac上的结果记录为macOS证据。Windows浏览器版本矩阵、原生文件锁/路径和Windows长期性能仍按各自平台状态核对。Windows报告中的 `.workbuddy` 原始快照/日志和临时脚本没有纳入Git，仓库保留脱敏摘要、复用工具及文件摘要。
