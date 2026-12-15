import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { alpha11, hash } from '../../resources/resource-matrix-candidate-v3.mjs';
import { verifyPreparedProfile } from '../../resources/candidate-profile-evidence-v3.mjs';

// Dated evidence collector. The markdown rows are the reviewed mapping of requirements to observations.
assert.equal(process.version, 'v22.22.2');
const prefix = '.workbuddy/dev16-alpha11-matrix-';
const audit = prefix + 'audit-20261124';
const extra = prefix + 'extra-20261124';
const docs = 'docs/verification/dev16-alpha11-';
const stem = docs + 'rl-matrix-20261124';
const json = async file => JSON.parse(await readFile(file, 'utf8'));
const digest = async file => hash(await readFile(file));
const design = (await json('docs/development/request-api-ae-resource-limits.examples.json')).cases;
const evidence = {};
const counts = { newBrowserGroups: 0, http: 0, ws: 0 };
const dirs = {
  rl28: prefix + 'rl28-20261124',
  'parser-storage': prefix + 'rl33-20261124',
  rl37: prefix + 'rl37-default-20261124',
  rl44: prefix + 'rl44-final-20261124',
  rl26: prefix + 'rl44-final-20261124',
  rl09: extra,
  rl10: extra,
  total: extra,
  'stream-budget': extra
};
const rows = (await readFile(stem + '.md', 'utf8'))
  .split('\n')
  .filter(line => /^\| RL\d+/u.test(line))
  .map((line, i) => {
    const [id, status, keys, observed] = line
      .split('|')
      .slice(1, -1)
      .map(s => s.trim());
    assert.equal(id, design[i].id);
    assert.ok(['已达标', '未达标', '未验证'].includes(status));
    return { id, label: design[i].label, status, keys: keys.split(','), observed };
  });
assert.equal(rows.length, 44);
assert.equal(rows.length, design.length);
for (const key of new Set(rows.flatMap(r => r.keys))) {
  if (['parser', 'node', 'templ', 'safari', 'firefox', 'chromium'].includes(key)) continue;
  const directory = dirs[key] ?? audit;
  const base = directory + '/' + key;
  const { capture, prep } = await verifyPreparedProfile(process.cwd(), base + '/profile.json', alpha11);
  const checked = await json(base + '/checked.json');
  assert.equal(checked.group, key);
  assert.deepEqual(checked.candidate, alpha11);
  assert.deepEqual(checked.generated, prep.generated);
  assert.deepEqual(checked.result, capture.result);
  assert.deepEqual(capture.exceptions, []);
  assert.deepEqual(checked.active, [0, 0, 0]);
  for (const [file, expected] of Object.entries(checked.raw)) assert.equal(await digest(base + '/' + file), expected);
  const net = await json(base + '/network.json');
  assert.deepEqual([net.activeHttp, net.activeSse, net.activeWs], checked.active);
  assert.equal(net.requests.length, checked.requests);
  assert.equal(net.upgrades, checked.upgrades);
  evidence[key] = { directory: base, ...checked };
  if (directory === extra || directory === audit) {
    counts.newBrowserGroups++;
    counts.http += checked.requests;
    counts.ws += checked.upgrades;
  }
}
const parser = await json(extra + '/components.json');
assert.equal(parser.sha256, alpha11.sha256);
evidence.parser = parser;
const node = await json(extra + '/node-lifecycle/checked.json');
assert.equal(node.sha256, alpha11.sha256);
assert.equal(await digest(extra + '/node-lifecycle/passed.tap'), node.tapSha256);
for (const [file, expected] of Object.entries(node.files)) assert.equal(await digest(file), expected);
evidence.node = node;
const templFile = docs + 'templ-rl30-20261124.json',
  templ = await json(templFile);
assert.equal(templ.candidate.sha256, alpha11.sha256);
for (const ui of ['naive', 'antd']) {
  assert.equal(templ.runs[ui].result.uiLibrary, ui);
  assert.equal(templ.runs[ui].result.budget.defaultInstanceBytes, 33554432);
  assert.deepEqual(templ.runs[ui].result.backing.charges, [64, 0]);
  assert.ok(templ.runs[ui].result.after.destroyed);
}
evidence.templ = { file: templFile, sha256: await digest(templFile), runs: templ.runs };
const heapFile = docs + 'rl44-20261124.json',
  heap = await json(heapFile);
assert.equal(heap.rl44.raw['capture.json'], evidence.rl44.raw['capture.json']);
assert.equal(heap.heap.distinctPositiveIds, 89);
assert.equal(heap.heap.presentAfterRelease, 0);
evidence.rl44.heapReport = { file: heapFile, sha256: await digest(heapFile) };
const safariFile = docs + 'safari-rl30-20261124.json';
const safari = await json(safariFile);
assert.deepEqual(safari.candidate, templ.candidate);
assert.equal(safari.appVersion, '27.2');
for (const ui of ['naive', 'antd']) {
  const run = safari.runs[ui];
  assert.equal(run.indexHtmlSha256, templ.runs[ui].indexHtmlSha256);
  assert.equal(run.result.uiLibrary, ui);
  assert.match(run.userAgent, /Version\/27\.2 Safari\//u);
  assert.deepEqual(run.result.backing.charges, [64, 0]);
  assert.equal(run.result.budget.defaultInstanceBytes, 33554432);
  assert.equal(run.result.before.bytes, 16);
  assert.ok(run.result.after.destroyed && run.result.after.bytes === 0);
  assert.deepEqual(run.network.active, [0, 0, 0]);
}
evidence.safari = {
  file: safariFile,
  sha256: await digest(safariFile),
  previousDriverProbe: await json(extra + '/safari.json'),
  runs: safari.runs
};
const firefoxFile = docs + 'firefox-rl30-20261125.json';
const firefox = await json(firefoxFile);
assert.deepEqual(firefox.candidate, templ.candidate);
for (const v of ['124.0', firefox.stableVersion]) {
  const { headersOnly, initialByte } = firefox.versions[v];
  for (const ui of ['naive', 'antd']) {
    assert.match(headersOnly[ui].failure, /exceeded its total deadline/u);
    const run = initialByte[ui];
    assert.equal(run.indexHtmlSha256, templ.runs[ui].indexHtmlSha256);
    assert.ok(run.userAgent.endsWith('Firefox/' + v));
    assert.equal(run.result.uiLibrary, ui);
    assert.deepEqual(run.result.backing.charges, [64, 0]);
    assert.equal(run.result.budget.defaultInstanceBytes, 33554432);
    assert.equal(run.result.sharedFrame.bytes, 16);
    assert.equal(run.result.before.bytes, 16);
    assert.ok(run.result.after.destroyed && run.result.after.bytes === 0);
    assert.deepEqual(run.network, { http: 36, ws: 25, active: [0, 0, 0] });
  }
}
evidence.firefox = {
  file: firefoxFile,
  sha256: await digest(firefoxFile),
  versions: Object.keys(firefox.versions),
  condition: 'Both UIs passed with an initial SSE byte. Headers-only timed out in all four runs.'
};
const chromiumFile = docs + 'chromium-rl30-20261125.json';
const chromium = await json(chromiumFile);
for (const version of ['119.0.6045.105', '157.0.8103.80']) {
  const group = chromium.versions[version];
  assert.equal(group.platform, 'darwin');
  assert.equal(group.appVersion, version);
  assert.equal(group.candidate.sha256, templ.candidate.sha256);
  assert.equal(group.candidate.generated, templ.candidate.generated);
  assert.equal(group.candidate.modules, 69);
  for (const ui of ['naive', 'antd']) {
    const run = group.runs[ui];
    assert.equal(run.result.uiLibrary, ui);
    assert.equal(run.result.budget.defaultInstanceBytes, 33554432);
    assert.deepEqual(run.result.backing.charges, [64, 0]);
    assert.equal(run.result.before.bytes, 16);
    assert.equal(run.result.unmounts, 1);
    assert.ok(run.result.after.destroyed && run.result.after.bytes === 0);
    assert.deepEqual(run.network, { http: 36, ws: 25, active: [0, 0, 0] });
  }
}
evidence.chromium = { file: chromiumFile, sha256: await digest(chromiumFile), versions: Object.keys(chromium.versions), platform: 'macOS' };
await writeFile(
  stem + '.json',
  JSON.stringify(
    {
      revision: '1.4',
      date: '2026-11-25',
      candidate: alpha11,
      counts,
      statusCounts: Object.fromEntries(
        ['已达标', '未达标', '未验证'].map(s => [s, rows.filter(r => r.status === s).length])
      ),
      rows,
      evidence
    },
    null,
    2
  ) + '\n'
);
console.log(counts);
