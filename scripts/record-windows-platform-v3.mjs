import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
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
  const absolute = path.resolve(root, file);
  const relative = path.relative(root, absolute).replaceAll('\\', '/');
  assert.ok(!relative.startsWith('../') && relative !== '..');
  const bytes = await readFile(absolute);
  files[relative] = hash(bytes);
  return bytes;
}
const executions = JSON.parse(await pin(profile.execution));
const retries = JSON.parse(await pin(profile.retries));
const rows = [];
for (const entry of profile.results) {
  const { kind, browser, file, executionId } = entry;
  const run = [...executions, ...retries].find(row => row.id === executionId);
  assert.ok(run && (run.code ?? run.exitCode) === 0, executionId);
  await pin(run.file);
  const result = JSON.parse(await pin(file));
  assert.equal(result.sha256 ?? result.archiveSha256, candidate.sha256);
  if (kind === 'capabilities') {
    assert.ok(result.completed);
    assert.equal(result.cases.length, 23);
    assert.ok(result.cases.every(row => row.passed));
  }
  if (kind === 'ssr') {
    assert.ok(result.completed);
    assert.equal(result.phases.length, 2);
    assert.equal(result.serverProbe.io, 0);
    for (const phase of result.phases) {
      assert.equal(phase.serverProtocolCalls, 0);
      assert.equal(phase.result.state, 'ready');
      assert.equal(phase.result.configure, 1);
    }
  }
  if (['bundles', 'ownership'].includes(kind)) {
    assert.ok(result.completed);
    assert.equal(result.builds.length, 3);
    assert.ok(result.builds.every(row => row.types.code === 0));
    if (kind === 'ownership') assert.ok(result.omittedLegacy);
  }
  if (kind === 'responses') {
    assert.ok(result.completed);
    assert.equal(result.requests.length, 11);
    assert.equal(result.active, 0);
  }
  if (kind === 'iframe') {
    assert.ok(result.strictTypes);
    assert.equal(result.diagnosticSignalOverride, false);
    assert.deepEqual(result.streamWire.active, { sse: 0, ws: 0 });
    assert.equal(result.streamWire.pendingTickets, 0);
  }
  let network = result.network;
  if (kind === 'responses')
    network = {
      requests: result.requests,
      upgrades: 0,
      activeHttp: result.active,
      activeSse: 0,
      activeWs: 0
    };
  if (!network && kind === 'ssr') {
    network = {
      requests: result.phases.flatMap(p => p.network.requests),
      upgrades: result.phases.reduce((n, p) => n + p.network.upgrades, 0),
      activeHttp: 0,
      activeSse: 0,
      activeWs: 0
    };
    for (const phase of result.phases)
      assert.deepEqual([phase.network.activeHttp, phase.network.activeSse, phase.network.activeWs], [0, 0, 0]);
  }
  if (network) assert.deepEqual([network.activeHttp, network.activeSse, network.activeWs], [0, 0, 0]);
  rows.push({
    kind,
    browser,
    status: 'passed',
    file,
    executionId,
    actualBrowser: result.browser,
    cases: result.cases?.length,
    http: network?.requests.length,
    ws: network?.upgrades,
    legacy: result.omittedLegacy,
    result
  });
}
for (const kind of ['ssr', 'capabilities', 'responses', 'iframe', 'bundles', 'ownership']) {
  const group = rows.filter(row => row.kind === kind);
  assert.equal(group.length, 5);
  assert.equal(new Set(group.map(row => row.browser)).size, 5);
}
const preservedFailures = [];
for (const run of executions.filter(row => row.code !== 0)) {
  await pin(run.file);
  const supplement = profile.results.find(row => row.executionId.startsWith(run.id + '-retry'));
  preservedFailures.push({
    ...run,
    supplement: supplement?.executionId,
    classification:
      run.id === 'ssr-f124' ? 'Firefox tab/socket subprocess launch failure; SDK result absent' : 'See original log'
  });
}
for (const file of profile.supportingFiles ?? []) await pin(file);
await pin(process.argv[2]);
await pin('scripts/record-windows-platform-v3.mjs');
const record = {
  version: '1.0',
  date: profile.date,
  candidate,
  environment: { node: process.version, platform: process.platform, arch: process.arch },
  scope: 'Five available Windows browser versions, same frozen candidate, six suites per browser',
  browserSuites: rows.length,
  rows,
  preservedFailures,
  files,
  limitations: [
    'Edge 119 unavailable; no substitution by Edge 158.',
    'Original frozen 2.0.0 archive unavailable; legacy compatibility subcase explicitly unverified.',
    'Other OS/architectures and Safari on alpha.13 remain separate acceptance work.',
    'Some raw fixture metadata retains its original date/name; execution timestamps identify this run.'
  ]
};
const stem = path.resolve(root, profile.report);
assert.ok(stem.startsWith(path.join(root, 'docs/verification') + path.sep));
await writeFile(stem + '.json', JSON.stringify(record, null, 2).replaceAll(root, '<AE>') + '\n');
await writeFile(
  stem + '.md',
  `# Windows ${candidate.version} 平台验证\n\n版本 v1.0，${profile.date}。` +
    '五种现有浏览器各执行 SSR、能力诊断、响应模型、同源 iframe、三应用隔离、共享归属六套验证，共 30 个浏览器套件。\n\n' +
    '| 套件 | 浏览器 | HTTP | WS | 状态 |\n| --- | --- | --- | --- | --- |\n' +
    rows
      .map(r => `| ${r.kind} | ${r.browser} | ${r.http ?? '单列原始结果'} | ${r.ws ?? '单列原始结果'} | ${r.status} |`)
      .join('\n') +
    '\n\nFirefox 124 首次 SSR 因 tab/socket 子进程启动失败超时，原日志保留；独立新目录复测通过。未删除或改写首次失败。\n\n' +
    record.limitations.map(s => '- ' + s).join('\n') +
    `\n\n候选 SHA256：\`${candidate.sha256}\`。机器证据及原始文件摘要见同名 JSON。DEV-17/18完整平台状态保持开放。复现使用同一宿主、候选及 profile，重跑改用新目录；收集命令为 \`node scripts/record-windows-platform-v3.mjs <profile.json>\`。\n`
);
console.log(JSON.stringify({ browserSuites: rows.length, preservedFailures: preservedFailures.length }));
