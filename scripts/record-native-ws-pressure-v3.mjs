import assert from 'node:assert/strict';
import { readFile, writeFile, access } from 'node:fs/promises';
import path from 'node:path';
import { selectMatrixCandidate, hash, auditMatrixHost } from './resource-matrix-candidate-v3.mjs';

assert.equal(process.version, 'v22.22.2');
const root = path.resolve(import.meta.dirname, '..');
const json = async file => JSON.parse(await readFile(path.resolve(root, file), 'utf8'));
const profile = await json(process.argv[2]);
const candidate = selectMatrixCandidate(profile.candidate);
await auditMatrixHost(profile.host, candidate);
const files = {};
async function pin(file) {
  const full = path.resolve(root, file),
    relative = path.relative(root, full).replaceAll('\\', '/');
  assert.ok(relative !== '..' && !relative.startsWith('../'));
  const bytes = await readFile(full);
  files[relative] = hash(bytes);
  return bytes;
}
async function checkSources(record, directory) {
  for (const [file, expected] of Object.entries(record.scripts)) {
    const bytes = await readFile(path.resolve(root, file));
    if (hash(bytes) === expected) {
      await pin(file);
      continue;
    }
    const saved = JSON.parse(await pin(directory + '/sources.json'))[file];
    assert.equal(saved.sha256, expected);
    assert.equal(hash(await pin(saved.snapshot)), expected);
  }
}
const rows = [];
for (const directory of profile.batches) {
  const execution = JSON.parse(await pin(directory + '/execution.json'));
  for (const run of execution) {
    const input = JSON.parse(await pin(run.file));
    const record = JSON.parse(await pin(input.output + '/result.json'));
    await pin(run.log);
    assert.deepEqual(record.profile, input);
    assert.equal(record.node, 'v22.22.2');
    assert.equal(record.result.ok ? 0 : 1, run.exitCode);
    assert.equal(record.counts.rejected, 0);
    assert.equal(record.counts.accepted, record.counts.closed);
    assert.equal(record.activeWs, 0);
    assert.ok(!record.result.toolError, JSON.stringify(record.result));
    if (record.result.ok) {
      assert.equal(record.result.cycles, input.cycles);
      assert.equal(record.result.completed, input.cycles * 26);
    }
    await checkSources(record, directory);
    if (input.connectLog) {
      assert.equal(record.connectLog.rawRetained, false);
      assert.ok(!record.connectLog.failed);
      await assert.rejects(access(path.resolve(root, input.output, 'native-netlog.private.json')), { code: 'ENOENT' });
    }
    rows.push({
      id: run.id,
      profile: input,
      file: input.output + '/result.json',
      status: record.result.ok ? 'finite-native-case-passed' : 'native-pressure-failed',
      browser: record.browser,
      result: record.result,
      counts: record.counts,
      pressure: record.pressure,
      diagnostic: record.diagnostic,
      connectLog: record.connectLog,
      diagnosticTiming: record.result.beforeTeardown
        ? 'Failure and shutdown diagnostics separated'
        : 'Includes shutdown events; ECONNRESET alone does not identify the failure cause'
    });
  }
}
const sdk = JSON.parse(await pin(profile.sdk));
await pin(profile.sdkLog);
assert.equal(sdk.sha256, candidate.sha256);
assert.ok(sdk.completed && sdk.cases.length === 23 && sdk.cases.every(row => row.passed));
assert.equal(sdk.types.code, 0);
assert.deepEqual([sdk.network.activeHttp, sdk.network.activeSse, sdk.network.activeWs], [0, 0, 0]);
const packet = profile.packet;
const packetRun = JSON.parse(await pin(packet + '/execution.json'));
assert.equal(packetRun.capturedBytesPerPacket, 40);
const packetResult = JSON.parse(await pin(packet + '/edge/result.json'));
assert.equal(packetResult.connectLog.rawRetained, false);
assert.ok(!packetResult.result.ok);
await assert.rejects(access(path.resolve(root, packet, 'edge/native-netlog.private.json')), { code: 'ENOENT' });
await checkSources(packetResult, packet);
const textBytes = await pin(packet + '/headers.txt');
const text =
  textBytes[0] === 0xff && textBytes[1] === 0xfe
    ? textBytes.subarray(2).toString('utf16le')
    : textBytes.toString('utf8');
const packetEvents = text.split(/\r?\n/u).filter(line => line.trim() && !line.includes('[MSNT_SystemTrace]')).length;
const after = (await pin(packet + '/status-after.txt')).toString();
const filtersAfter = (await pin(packet + '/filters-after.txt')).toString();
assert.match(after, /没有运行|not running/u);
assert.match(filtersAfter, /(?:^|\n)\s*(?:无|None)\s*(?:\r?\n|$)/u);
for (const file of [
  'profile.json',
  'headers.etl',
  'probe.log',
  'capture-start.txt',
  'capture-stop.txt',
  'filter-add.txt',
  'filter-remove.txt',
  'status-before.txt',
  'filters-before.txt'
])
  await pin(packet + '/' + file);
const system = JSON.parse(await pin(profile.system));
await pin(process.argv[2]);
await pin('scripts/record-native-ws-pressure-v3.mjs');
const passed = rows.filter(row => row.result.ok).length;
const record = {
  version: '1.0',
  date: profile.date,
  candidate,
  edge: {
    browser: sdk.browser,
    sdkCases: 23,
    sdkPassed: 23,
    http: sdk.network.requests.length,
    ws: sdk.network.upgrades,
    file: profile.sdk
  },
  finiteNative: { total: rows.length, passed, failed: rows.length - passed, rows },
  packetTrace: {
    ...packetRun,
    packetEvents,
    failedProbe: packetResult.result,
    connectLog: packetResult.connectLog,
    activeWs: packetResult.activeWs,
    counters: packetResult.counts,
    stopped: true,
    filtersRestored: true,
    limitation: 'No loopback packet events obtained; cannot infer SYN loss/retransmission from this capture'
  },
  system,
  files,
  conclusion:
    'Native TCP connect failure confirmed at Winsock 10060 in isolated Edge and Chrome. Specific OS/browser cause remains undetermined.',
  limitations: [
    'Existing Edge version participates in current-version verification; does not substitute for Edge119.',
    'Raw native tests do not import the SDK and are not SDK acceptance or long-window stability results.',
    'Default, HTTP-close, drained, server-close and port-randomization-control failures are retained; no workaround established.',
    'Port/state snapshots alone do not prove ephemeral-port exhaustion; global system network settings remain unchanged.'
  ]
};
const stem = path.resolve(root, profile.report);
assert.ok(stem.startsWith(path.join(root, 'docs/verification') + path.sep));
await writeFile(stem + '.json', JSON.stringify(record, null, 2) + '\n');
const table = rows
  .map(
    row =>
      `| ${row.id} | ${row.result.ok ? '通过有限对照' : '失败'} | ${row.result.cycles}/${row.profile.cycles} | ${row.counts.accepted} | ${row.result.last.stage} |`
  )
  .join('\n');
await writeFile(
  stem + '.md',
  `# Windows Edge 与原生 WS 压力拆解\n\n版本 v1.0，${profile.date}。本机 Edge158.0.4370.45 可以参与验证，本轮默认配置重新通过同一冻结alpha.13的23项真实SDK能力检查，${sdk.network.requests.length}HTTP/${sdk.network.upgrades}WS，活动连接最终为0。它不替代缺少的Edge119最低版本验证。\n\n` +
    `## 本轮实际结果\n\n共${rows.length}个独立原生对照，${passed}通过、${rows.length - passed}失败。通过的是Chrome158与Edge158仅接收组，各150轮、3900次连接。加入大消息发送后，未暂停、暂停、排空后关闭、禁用HTTP复用、服务端主动关闭及单进程端口随机化开关对照均未建立可持续通过。诊断配置结果不计为默认浏览器验收。\n\n` +
    '| 对照 | 结果 | 完成轮/目标轮 | 成功握手 | 最后阶段 |\n| --- | --- | ---: | ---: | --- |\n' +
    table +
    '\n\n每轮保持15个与5个并发连接，再开6个单连接，共26次；接收条件为130×8B、7×200000B及262145B消息，发送条件为4×262144B。暂停与排空、关闭发起端、HTTP连接复用分别作为对照变量。Native脚本不导入SDK，不替代原长观察中的SSE和鉴权恢复负载。单次通过仅代表这150轮有限样例。\n\n' +
    `## 已确认的故障层与未确认根因\n\nEdge和Chrome各自的NetLog均捕获\`TCP_CONNECT_ATTEMPT.os_error=10060\`及\`TCP_CONNECT.net_error=-118\`，发生在TCP建连阶段，尚未进入服务端HTTP/WebSocket升级。本次不存在票据拒绝：全部原生组rejected=0。部分Edge组还观察到\`ERR_NO_BUFFER_SPACE\`，但没有取得该次错误对应的原始Winsock数字码，不把10055写作本机已捕获值。具体Windows/浏览器/驱动原因仍未确定。\n\n` +
    'Chromium实现会把Windows建连超时映射为浏览器超时，并在TCP_CONNECT_ATTEMPT结束记录原始os_error：[官方源码](https://chromium.googlesource.com/chromium/src/+/refs/heads/main/net/socket/tcp_socket_win.cc)。端口随机化的实现与版本条件见[官方声明](https://chromium.googlesource.com/chromium/src/+/refs/heads/main/net/base/features.h)，本机禁用对照仍失败，不能以相似问题报告直接认定其为根因。\n\n' +
    '动态端口49152–65535、系统排除范围和TCP状态的只读快照已保存；它们不是故障瞬间的端口分配证明。[微软排查说明](https://learn.microsoft.com/en-us/troubleshoot/windows-client/networking/tcp-ip-port-exhaustion-troubleshooting)明确指出TIME_WAIT数量多不足以单独证明端口耗尽。没有调整动态端口、TIME_WAIT、代理、防火墙、网卡或日常浏览器配置。\n\n' +
    `## 包头捕获与证据边界\n\n另在默认Edge复现一次，${packetResult.counts.accepted}次握手成功后中断；NetLog再次取得10060。PacketMonitor只过滤127.0.0.1:9562，设置每包前40字节、16MB上限；本次只取得系统跟踪头，包事件为${packetEvents}，不能据此判断SYN重传或丢包位置。开始前无捕获/过滤器，结束后均恢复为空。\n\n` +
    'NetLog只在独立测试用户目录生成，提取回环TCP错误码后删除原始日志；报告不保存URL、请求头、票据或帧载荷。关闭测试浏览器后出现的ECONNRESET单列为收尾事件，不直接当作建连失败根因。历史执行器源码按对应SHA保存快照，避免后续诊断扩展覆盖首次证据。\n\n' +
    '## 下一步与复现\n\n下一步需要按测试进程采集Windows Winsock/AFD/TCPIP连接事件，将10060关联到具体失败尝试，继续区分Windows传输、浏览器网络进程与过滤驱动。当前包头捕获不足，不能宣称问题已修复。本轮未重启正式长观察，需先解除传输阻塞；原180秒暖场/720秒采样预算、Edge119、长期窗口和自然GC/RSS等门禁保持开放。\n\n' +
    '在AE根目录使用Node22.22.2运行 `scripts/verify-native-ws-pressure-v3.mjs <profile.json>`，每次改用新output目录；mode支持occupancy/receive/send/paused-send/combined/combined-drained，closeOwner为client/server，httpClose控制诊断服务响应。connectLog仅用于隔离本地诊断。汇总运行 `scripts/record-native-ws-pressure-v3.mjs <evidence-profile.json>`；原profile与日志摘要见同名JSON。完整SDK平台/资源结论仍见[上一轮](windows-alpha13-next-20261202.md)。\n'
);
console.log(
  JSON.stringify({
    edgeSdkCases: 23,
    nativeCases: rows.length,
    passed,
    failed: rows.length - passed,
    packetEvents,
    rawConnectCodes: rows.flatMap(row => row.connectLog?.errors ?? [])
  })
);
