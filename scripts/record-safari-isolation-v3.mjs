import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { auditClientTarball } from './distribution/audit.mjs';
import { alpha13, hash } from './resource-matrix-candidate-v3.mjs';
import { assertRl30UiResult, checkRl30ProductionTree, readRl30ProductionTree } from './resource-matrix-rl30-v3.mjs';

assert.equal(process.version, 'v22.22.2');
const [base, source, stem] = process.argv.slice(2);
assert.match(base, /^\.workbuddy\/alpha13-safari-isolation-\d{8}$/u);
assert.match(source, /^\.workbuddy\/dev16-alpha13-rl30-[a-z0-9-]+$/u);
assert.match(stem, /^docs\/verification\/dev16-alpha13-safari-isolation-\d{8}$/u);
const json = async file => JSON.parse(await readFile(file, 'utf8'));
const digest = async file => hash(await readFile(file));
const archive = await auditClientTarball('../nds-web-templ/vendor/nds-request-api-3.0.0-alpha.13.tgz');
assert.equal(archive.sha256, alpha13.sha256);
for (const [file, expected] of Object.entries(archive.hashes))
  assert.equal(await digest(path.join(source, 'host/node_modules/quasar-app-extension-nds-request-api', file)), expected);
const candidate = await json(source + '/candidate.json');
assert.equal(candidate.sha256, alpha13.sha256);
assert.equal(candidate.generated, await digest(source + '/host/src/api/sample/sample.ts'));
const builds = {};
for (const ui of ['naive', 'antd']) builds[ui] = await readRl30ProductionTree(source + '/' + ui + '/dist');
const runs = [], totals = { cases: 0, uiRuns: 0, http: 0, ws: 0, freshOriginUiRuns: 0 };
const freshOrigins = new Set();
for (const entry of await json(base + '/progress.json')) {
  const log = await readFile(entry.log, 'utf8');
  const directory = log.split('\n').find(line => /^\.workbuddy\/dev16-rl30-safari-[a-zA-Z0-9]+$/u.test(line));
  assert.ok(directory);
  const file = directory + '/summary.json', summary = await json(file);
  assert.deepEqual(summary.candidate, candidate);
  const files = {};
  for (const [ui, row] of Object.entries(summary.runs)) {
    if (entry.code === 0) assertRl30UiResult(row, ui);
    const tree = await readRl30ProductionTree(directory + '/' + ui + '/dist');
    row.probeSha256 = checkRl30ProductionTree(builds[ui], tree, ui);
    const networkFile = directory + '/' + ui + '/network.json';
    const net = await json(networkFile);
    files[networkFile] = await digest(networkFile);
    const profile = directory + '/' + ui + '/profile.json';
    files[profile] = await digest(profile);
    assert.deepEqual([net.activeHttp, net.activeSse, net.activeWs], [0, 0, 0]);
    if (summary.freshOrigin) {
      assert.notEqual(row.origin, 'http://127.0.0.1:9560');
      assert.ok(!freshOrigins.has(row.origin)); freshOrigins.add(row.origin);
      totals.freshOriginUiRuns++;
    }
    totals.uiRuns++; totals.http += net.requests.length; totals.ws += net.upgrades;
  }
  totals.cases++;
  runs.push({ ...entry, file, sha256: await digest(file), logSha256: hash(log), files, ...summary });
}
const original = 'docs/verification/dev16-alpha13-rl-matrix-20261204.json';
const record = {
  version: '1.0', date: '2026-12-04', candidate, source,
  environment: { node: process.version, platform: process.platform, arch: process.arch, safari: '27.2' },
  totals, runs, builds: Object.fromEntries(Object.entries(builds).map(([ui, files]) => [ui, { files: files.length, sha256: hash(JSON.stringify(files)) }])),
  original: { file: original, sha256: await digest(original), scope: '旧失败/诊断/控制原始JSON不修改；仅追加新证据' },
  findings: {
    reproducedFixtureDefect: 'Pre-fix Ant-first shared-origin trace contains ENOENT static assets returned as200; corrected to404 before response headers.',
    safariRootCause: 'unconfirmed; controls passed before static fix, so404 fix cannot be claimed as root cause or SDK fix',
    boundedScope: 'Fresh origin per UI, both orders and Ant-only; all production bytes/candidate unchanged, budgets retained.',
    overallRl30: 'Conservative retained failed status for unresolved original shared-origin failure; this isolated profile passed locally. Windows/full platform unverified.'
  },
  limitations: ['未证明Safari原启动失败已修复或缓存是根因；旧反例保留。', '未清除用户Safari页面/缓存、未更改系统默认设置。', 'Windows原生、完整平台、alpha.13长期堆/入口预算及真实token本轮未验。'],
  revisionHistory: [{ version: '1.0', date: '2026-12-04', summary: '同alpha.13完成Safari顺序/origin对照与夹具404修复验证，不将推断写为根因。' }]
};
await writeFile(stem + '.json', JSON.stringify(record, null, 2) + '\n', { flag: 'wx' });
console.log(JSON.stringify(totals));
