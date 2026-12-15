import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { hash } from '../resources/resource-matrix-candidate-v3.mjs';

const json = async file => JSON.parse(await readFile(file, 'utf8'));
export function assertRl30UiResult(row, ui) {
  const value = row.result;
  assert.ok(!row.failure);
  assert.equal(value.uiLibrary, ui);
  assert.equal(value.budget.defaultInstanceBytes, 33554432);
  assert.equal(value.budget.atLimitOpen, true);
  assert.equal(value.budget.excessBytesRejected, 262144);
  assert.equal(value.budget.capacityReused, true);
  assert.deepEqual(value.quota.occupied, { sse: 2, ws: 14 });
  assert.equal(value.quota.rejected17thBeforeTicket, true);
  assert.equal(value.consumers.perConnection, 16);
  assert.equal(value.consumers.instanceTotal, 64);
  assert.equal(value.backing.peak, 64);
  assert.deepEqual(value.backing.charges, [64, 0]);
  assert.equal(value.sharedFrame.bytes, 16);
  assert.equal(value.sharedFrame.consumers, 3);
  assert.equal(value.before.bytes, 16);
  assert.equal(value.before.consumers, 2);
  assert.equal(value.unmounts, 1);
  for (const key of ['bytes', 'connections', 'consumers', 'retained', 'sharedWork', 'active']) assert.equal(value.after[key], 0);
  assert.equal(value.after.destroyed, true);
  assert.deepEqual(row.network, { http: 36, ws: 25, active: [0, 0, 0] });
}
export function checkRl30ProductionTree(expected, served, ui) {
  assert.ok(['naive', 'antd'].includes(ui));
  const probe = 'rl30-' + ui + '.html';
  assert.ok(served.some(([file]) => file === probe));
  assert.deepEqual(served.filter(([file]) => file !== probe), expected);
  return served.find(([file]) => file === probe)[1];
}
export async function readRl30ProductionTree(folder) {
  const entries = [];
  async function visit(relative) {
    for (const entry of await readdir(path.join(folder, relative), { withFileTypes: true })) {
      const file = path.join(relative, entry.name);
      if (entry.isDirectory()) await visit(file);
      else entries.push([file, hash(await readFile(path.join(folder, file)))]);
    }
  }
  await visit('');
  return entries.sort(([a], [b]) => a.localeCompare(b, 'en'));
}

export async function collectLocalRl30(base, expected, additional = []) {
  assert.match(base, /^\.workbuddy\/dev16-alpha(?:10|11|12|13)-rl30-[a-z0-9-]+$/u);
  const candidate = await json(base + '/candidate.json');
  assert.equal(candidate.sha256, expected.sha256);
  assert.equal(candidate.version, expected.version);
  assert.equal(candidate.generated, hash(await readFile(base + '/host/src/api/sample/sample.ts')));
  const builds = {};
  for (const ui of ['naive', 'antd']) {
    const metadata = await json(base + '/' + ui + '/build.json');
    assert.equal(metadata.indexHtmlSha256, hash(await readFile(base + '/' + ui + '/dist/index.html')));
    builds[ui] = { ...metadata, files: await readRl30ProductionTree(base + '/' + ui + '/dist') };
  }
  const progress = await json(base + '/progress.json');
  const runs = {}, failures = {}, families = new Set();
  const attempts = [];
  let http = 0, ws = 0;
  for (const run of progress) {
    const log = await readFile(run.log, 'utf8');
    const directory = log.split('\n').find(line => /^\.workbuddy\/dev16-rl30-[a-zA-Z0-9.-]+$/u.test(line));
    const summary = directory ? await json(directory + '/summary.json') : undefined;
    if (directory) attempts.push({ name: run.name, directory });
    if (run.code !== 0) {
      failures[run.name] = { ...run, summary, logSha256: hash(log) };
      continue;
    }
    assert.ok(summary, 'Successful runner must retain summary');
    assert.deepEqual(summary.candidate, candidate);
    for (const ui of ['naive', 'antd']) {
      const row = summary.runs[ui];
      assertRl30UiResult(row, ui);
      assert.equal(row.indexHtmlSha256, builds[ui].indexHtmlSha256);
      const servedTree = await readRl30ProductionTree(directory + '/' + ui + '/dist');
      row.probePageSha256 = checkRl30ProductionTree(builds[ui].files, servedTree, ui);
      http += row.network.http; ws += row.network.ws;
    }
    families.add(run.name.startsWith('firefox') ? 'firefox' : run.name.startsWith('safari') ? 'safari' : 'chromium');
    runs[run.name] = { file: directory + '/summary.json', sha256: hash(await readFile(directory + '/summary.json')), log: run.log, logSha256: hash(log), ...summary };
  }
  const observations = [];
  for (const run of additional) {
    assert.ok(run.log.startsWith(base + '/') && !run.log.split('/').includes('..'));
    const log = await readFile(run.log, 'utf8');
    const directory = log.split('\n').find(line => /^\.workbuddy\/dev16-rl30-[a-zA-Z0-9.-]+$/u.test(line));
    assert.ok(directory);
    const file = directory + '/summary.json', summary = await json(file);
    assert.deepEqual(summary.candidate, candidate);
    observations.push({ ...run, file, sha256: hash(await readFile(file)), logSha256: hash(log), summary });
    attempts.push({ name: run.name, directory });
  }
  let allHttp = 0, allWs = 0;
  for (const attempt of attempts) {
    attempt.network = {};
    for (const ui of ['naive', 'antd']) {
      const file = attempt.directory + '/' + ui + '/network.json', value = await json(file);
      attempt.network[ui] = { file, sha256: hash(await readFile(file)), http: value.requests.length, ws: value.upgrades, active: [value.activeHttp, value.activeSse, value.activeWs] };
      allHttp += value.requests.length; allWs += value.upgrades;
    }
  }
  return { candidate, runs, failures, observations, attempts, allAttemptTotals: { http: allHttp, ws: allWs }, families: [...families], totals: { browserVersions: Object.keys(runs).length, uiRuns: Object.keys(runs).length * 2, http, ws }, builds: Object.fromEntries(Object.entries(builds).map(([ui, value]) => [ui, { indexHtmlSha256: value.indexHtmlSha256, treeSha256: hash(JSON.stringify(value.files)), files: value.files.length }])), scope: '正式首轮通过与失败分列；额外重试/诊断不自动抹除失败。Firefox initial-byte，不含Windows或完整平台' };
}
