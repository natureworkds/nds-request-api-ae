import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { auditClientTarball } from '../../../distribution/audit.mjs';
import { alpha13, hash } from '../../resources/resource-matrix-candidate-v3.mjs';
import { assertRl30UiResult, checkRl30ProductionTree, readRl30ProductionTree } from '../../browser/resource-matrix-rl30-v3.mjs';

assert.equal(process.version, 'v22.22.2');
const [base, source, stem] = process.argv.slice(2);
const study = /^\.workbuddy\/(alpha13-safari-[a-z][a-z0-9-]*-\d{8})$/u.exec(base)?.[1];
assert.ok(study, 'Invalid Safari evidence directory');
assert.match(source, /^\.workbuddy\/dev16-alpha13-rl30-[a-z0-9-]+$/u);
assert.equal(stem, 'docs/verification/dev16-' + study, 'Evidence filename must match the actual study');
const day = base.slice(-8);
const date = day.slice(0, 4) + '-' + day.slice(4, 6) + '-' + day.slice(6);
const json = async file => JSON.parse(await readFile(file, 'utf8'));
const digest = async file => hash(await readFile(file));
const archive = await auditClientTarball('../nds-web-templ/vendor/nds-request-api-3.0.0-alpha.13.tgz');
assert.equal(archive.sha256, alpha13.sha256);
for (const [file, expected] of Object.entries(archive.hashes))
  assert.equal(
    await digest(path.join(source, 'host/node_modules/quasar-app-extension-nds-request-api', file)),
    expected
  );
const candidate = await json(source + '/candidate.json');
assert.equal(candidate.sha256, alpha13.sha256);
assert.equal(candidate.generated, await digest(source + '/host/src/api/sample/sample.ts'));
const builds = {};
for (const ui of ['naive', 'antd']) builds[ui] = await readRl30ProductionTree(source + '/' + ui + '/dist');
const runs = [],
  totals = {
    cases: 0,
    uiRuns: 0,
    http: 0,
    ws: 0,
    freshOriginUiRuns: 0,
    passedUiRuns: 0,
    failedUiRuns: 0,
    unverifiedUiRuns: 0
  };
const freshOrigins = new Set();
const unavailable = [];
for (const entry of await json(base + '/progress.json')) {
  const log = await readFile(entry.log, 'utf8');
  const directories = log.split('\n').filter(line => /^\.workbuddy\/dev16-rl30-safari-[a-zA-Z0-9]+$/u.test(line));
  if (!directories.length) {
    assert.notEqual(entry.code, 0);
    unavailable.push({
      ...entry,
      logSha256: hash(log),
      failure: log.slice(-4096),
      status: '未验证：未取得可用会话，未执行SDK验收'
    });
  }
  for (const directory of directories) {
    const file = directory + '/summary.json',
      summary = await json(file);
    assert.deepEqual(summary.candidate, candidate);
    const files = {};
    for (const [ui, row] of Object.entries(summary.runs)) {
      const preflight = row.sessionPreflight;
      if (preflight) {
        assert.ok(row.failure && !row.result && !preflight.lifecycle.created);
        assert.deepEqual(preflight.lastCommand, { method: 'POST', route: '/session' });
        assert.equal(preflight.lifecycle.deleted, false);
        assert.equal(preflight.lifecycle.driverStopped, preflight.lifecycle.driverOwnership !== 'external');
        assert.deepEqual([row.fixtureNetworkAtStop.requests.length, row.fixtureNetworkAtStop.upgrades], [0, 0]);
        totals.unverifiedUiRuns++;
      } else if (!row.failure) {
        assertRl30UiResult(row, ui);
        totals.passedUiRuns++;
      } else totals.failedUiRuns++;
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
        assert.ok(!freshOrigins.has(row.origin));
        freshOrigins.add(row.origin);
        totals.freshOriginUiRuns++;
      }
      totals.uiRuns++;
      totals.http += net.requests.length;
      totals.ws += net.upgrades;
    }
    if (summary.transport !== undefined) {
      assert.ok(['native-open', 'webdriver-shared', 'webdriver-fresh'].includes(summary.transport));
      const cleanupFile = directory + '/session-cleanup.json';
      const cleanup = await json(cleanupFile);
      files[cleanupFile] = await digest(cleanupFile);
      summary.cleanup = cleanup;
      if (summary.transport === 'native-open') assert.equal(cleanup.sessions.length, 0);
      else
        for (const session of cleanup.sessions) {
          assert.ok(session.created && session.deleted);
          if (summary.driverOwnership === 'external') {
            assert.equal(session.driverOwnership, 'external');
            assert.equal(session.driverStopped, false);
          } else assert.ok(session.driverStopped);
        }
    }
    totals.cases++;
    runs.push({
      ...entry,
      file,
      sha256: await digest(file),
      logSha256: hash(log),
      files,
      ...summary,
      outcome: Object.values(summary.runs).some(row => row.failure && !row.sessionPreflight)
        ? 'failed'
        : Object.values(summary.runs).some(row => row.sessionPreflight)
          ? 'unverified-preflight'
          : 'passed'
    });
  }
}
const original = 'docs/verification/dev16-alpha13-rl-matrix-20261204.json';
const sessionStudy =
  runs.some(row => row.transport !== undefined) ||
  unavailable.some(row => row.flags?.some(flag => flag.startsWith('--webdriver-')));
const record = {
  version: '1.0',
  date,
  candidate,
  source,
  environment: { node: process.version, platform: process.platform, arch: process.arch, safari: '27.2' },
  totals,
  runs,
  unavailable,
  builds: Object.fromEntries(
    Object.entries(builds).map(([ui, files]) => [ui, { files: files.length, sha256: hash(JSON.stringify(files)) }])
  ),
  original: { file: original, sha256: await digest(original), scope: '旧失败/诊断/控制原始JSON不修改；仅追加新证据' },
  findings: {
    reproducedFixtureDefect:
      'Prior static200/ENOENT failure retained; this follow-up cannot attribute Safari startup to it.',
    safariRootCause: 'unconfirmed; passing repetitions do not prove root cause or SDK fix',
    boundedScope: sessionStudy
      ? 'Fixed-origin native-open vs shared/fresh WebDriver sessions and repetitions; rejected preflight remains unverified.'
      : 'Fresh origin per UI, both orders and Ant-only; all production bytes/candidate unchanged, budgets retained.',
    overallRl30: sessionStudy
      ? 'Fixed-origin startup failure reproduced; native results and unexecuted WebDriver preflight separated. RL30 remains failed, Windows/full platform unverified.'
      : 'Conservative retained failed status for unresolved original shared-origin failure; this isolated profile passed locally. Windows/full platform unverified.'
  },
  limitations: [
    '未证明Safari原启动失败已修复或缓存是根因；旧反例保留。',
    sessionStudy
      ? '原生重复期间不主动退出或清缓存；额外的用户授权重启对照另列，不推断干净状态。'
      : '未清除用户Safari页面/缓存、未更改系统默认设置。',
    'Windows原生、完整平台、alpha.13长期堆/入口预算及真实token本轮未验。'
  ],
  revisionHistory: [
    {
      version: '1.0',
      date,
      summary: sessionStudy
        ? '同alpha.13固定origin的原生会话和重复运行对照；预检拒绝/实际执行分列。'
        : '同alpha.13完成Safari顺序/origin对照与夹具404修复验证，不将推断写为根因。'
    }
  ]
};
await writeFile(stem + '.json', JSON.stringify(record, null, 2) + '\n', { flag: 'wx' });
console.log(JSON.stringify(totals));
