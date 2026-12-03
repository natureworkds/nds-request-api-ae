import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { selectMatrixCandidate, hash, auditMatrixHost } from './resource-matrix-candidate-v3.mjs';
import { verifyPreparedProfile } from './candidate-profile-evidence-v3.mjs';

assert.equal(process.version, 'v22.22.2');
const root = path.resolve(import.meta.dirname, '..');
const json = async file => JSON.parse(await readFile(path.resolve(root, file), 'utf8'));
const profile = await json(process.argv[2]);
const candidate = selectMatrixCandidate(profile.candidate);
const base = profile.base;
const files = {};
async function pin(file) {
  const absolute = path.resolve(root, file);
  const relative = path.relative(root, absolute).replaceAll('\\', '/');
  assert.ok(relative !== '..' && !relative.startsWith('../'));
  const bytes = await readFile(absolute);
  files[relative] = hash(bytes);
  return bytes;
}
await auditMatrixHost(profile.host, candidate);
const designFile = 'docs/development/request-api-ae-resource-limits.examples.json';
const mappingFile = 'docs/verification/dev16-alpha11-rl-matrix-20261124.md';
const design = JSON.parse(await pin(designFile)).cases;
const lines = (await pin(mappingFile))
  .toString()
  .split('\n')
  .filter(line => /^\| RL\d+/u.test(line));
assert.equal(lines.length, 44);
const rows = lines.map((line, index) => {
  const [id, , keys, criterion] = line
    .split('|')
    .slice(1, -1)
    .map(cell => cell.trim());
  assert.equal(id, design[index].id);
  return { id, label: design[index].label, keys: keys.split(','), criterion };
});
const special = ['parser', 'node', 'templ', 'safari', 'firefox', 'chromium'];
const evidence = {},
  failures = {};
let http = 0,
  ws = 0;
for (const group of new Set(rows.flatMap(row => row.keys))) {
  if (special.includes(group)) continue;
  const directory = profile.groupDirectories?.[group] ?? base + '/' + group;
  try {
    const checked = await json(directory + '/checked.json');
    const { prep, capture } = await verifyPreparedProfile(root, directory + '/profile.json', candidate);
    assert.deepEqual(checked.candidate, candidate);
    assert.deepEqual(checked.result, capture.result);
    assert.deepEqual(checked.generated, prep.generated);
    assert.deepEqual(capture.exceptions, []);
    for (const [name, expected] of Object.entries(checked.raw))
      assert.equal(hash(await pin(directory + '/' + name)), expected);
    const net = await json(directory + '/network.json');
    assert.deepEqual([net.activeHttp, net.activeSse, net.activeWs], [0, 0, 0]);
    assert.equal(net.requests.length, checked.requests);
    assert.equal(net.upgrades, checked.upgrades);
    if (group === 'rl44') {
      const heap = JSON.parse(await pin(directory + '/heap-analysis.json'));
      assert.equal(heap.distinctPositiveIds, 89);
      assert.equal(heap.presentAfterRelease, 0);
      assert.equal(heap.presentAfterDestroy, 0);
      checked.heap = heap;
    }
    if (group === 'parser-storage')
      for (const sample of capture.result.shared) {
        assert.equal(sample.peak, sample.requiredPeak);
        assert.deepEqual(sample.charges, [64, 0]);
      }
    await pin(directory + '/checked.json');
    evidence[group] = { directory, ...checked };
    http += net.requests.length;
    ws += net.upgrades;
  } catch (error) {
    let failedCapture = false;
    if (error.code === 'ENOENT') {
      try {
        failedCapture = Boolean((await json(directory + '/capture.json')).failure);
      } catch (missing) {
        if (missing.code !== 'ENOENT') throw missing;
      }
    }
    failures[group] = {
      message: error.message,
      status: error.code === 'ENOENT' && !failedCapture ? '未验证' : '未达标'
    };
  }
}
const parserFile = base + '/components.json';
const parser = JSON.parse(await pin(parserFile));
assert.equal(parser.sha256, candidate.sha256);
assert.ok(parser.componentOnly);
evidence.parser = { file: parserFile, result: parser };
const node = JSON.parse(await pin(base + '/node-lifecycle/checked.json'));
assert.equal(node.sha256, candidate.sha256);
assert.equal(node.passed, 55);
assert.equal(hash(await pin(base + '/node-lifecycle/passed.tap')), node.tapSha256);
for (const [file, digest] of Object.entries(node.files)) assert.equal(hash(await pin(file)), digest);
evidence.node = node;
const rl30 = JSON.parse(await pin(profile.rl30));
assert.equal(rl30.candidate.sha256, candidate.sha256);
for (const entry of rl30.rawEvidence) assert.equal(hash(await pin(entry.path)), entry.sha256);
// The older mapping names describe platform requirements, not interchangeable browser results.
evidence.templ = { file: profile.rl30, scope: 'Same frozen candidate, five available Windows browsers and both UIs' };
evidence.firefox = evidence.templ;
evidence.chromium = evidence.templ;
for (const row of rows) {
  row.missing = row.keys.filter(key => !evidence[key]);
  if (row.id === 'RL30') row.missing.push('Edge 119 and remaining contracted platforms');
  row.failed = row.keys.filter(key => failures[key]?.status === '未达标');
  row.status = row.failed.length ? '未达标' : row.missing.length ? '未验证' : '已达标';
}
const counts = Object.fromEntries(
  ['已达标', '未达标', '未验证'].map(s => [s, rows.filter(r => r.status === s).length])
);
await pin(process.argv[2]);
await pin('scripts/record-resource-matrix-v3.mjs');
const record = {
  version: '1.0',
  date: profile.date,
  candidate,
  environment: { node: process.version, platform: process.platform, arch: process.arch },
  mappingSource: { file: mappingFile, scope: 'Only criteria and keys reused; no inherited pass status' },
  counts,
  browserGroups: Object.keys(evidence).filter(k => !special.includes(k)).length,
  preservedFailures: profile.preservedFailures ?? [],
  http,
  ws,
  nodeTests: node.passed,
  rows,
  evidence,
  failures,
  files,
  limitations: [
    'Canonical 24 resource groups use Chrome 158; this is not a five-browser resource sweep.',
    'RL30 local Windows five-browser result is separate; Edge 119, Safari and full contracted platform matrix remain unverified.',
    'Finite generated resource cases do not establish production capacity, natural-GC stability or process RSS.'
  ]
};
const stem = path.resolve(root, profile.report);
assert.ok(stem.startsWith(path.join(root, 'docs/verification') + path.sep));
const clean = value => value.replaceAll(root, '<AE>');
await writeFile(stem + '.json', clean(JSON.stringify(record, null, 2)) + '\n');
await writeFile(
  stem + '.md',
  `# Windows ${candidate.version} 资源矩阵\n\n` +
    `版本 v1.0，${profile.date}。按历史审核映射重新验证 RL01–RL44，已达标 ${counts['已达标']}，未达标 ${counts['未达标']}，未验证 ${counts['未验证']}。\n\n` +
    `本次 ${record.browserGroups} 组 Chrome 158 生产场景，共 ${http} HTTP、${ws} WebSocket 握手；另有解析器组件与 ${node.passed} 项安装包 Node 用例。只纳入原始摘要、候选与活动连接核对成功的证据。\n\n` +
    `| 规则 | 状态 | 证据键 | 缺项或失败 |\n| --- | --- | --- | --- |\n` +
    rows
      .map(r => `| ${r.id} | ${r.status} | ${r.keys.join(',')} | ${[...r.missing, ...r.failed].join(',') || '—'} |`)
      .join('\n') +
    '\n\n' +
    record.limitations.map(s => '- ' + s).join('\n') +
    `\n\n候选 SHA256：\`${candidate.sha256}\`。完整原始摘要见同名 JSON。重跑需使用新输出目录，先 prepare 再 capture；收集命令为 \`node scripts/record-resource-matrix-v3.mjs <profile.json>\`。\n`
);
console.log(JSON.stringify({ counts, groups: record.browserGroups, http, ws }));
