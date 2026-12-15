import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { auditClientTarball } from '../../../distribution/audit.mjs';

assert.equal(process.version, 'v22.22.2');
const digest = async file =>
  createHash('sha256')
    .update(await readFile(file))
    .digest('hex');

const prepared = JSON.parse(await readFile('.workbuddy/platform-alpha12-ssr-20261126/prepare.json', 'utf8'));
const artifact = await auditClientTarball(path.join(prepared.host, 'vendor/request.tgz'));
assert.equal(artifact.sha256, 'f612f3387fc3ec71e0f019d378a65e4eb35a06ca20f58908b4354fd931826590');

const dirs = [
  '.workbuddy/platform-alpha12-capabilities-20261201-c158',
  '.workbuddy/platform-alpha12-capabilities-20261201-c119',
  '.workbuddy/alpha12-native-capabilities-RZyz52',
  '.workbuddy/alpha12-native-capabilities-USWOOp',
  '.workbuddy/alpha12-native-capabilities-OK42Ny'
];

const runs = [];
for (const dir of dirs) {
  const resultPath = path.join(dir, 'result.json');
  const rawSha256 = await digest(resultPath);
  const record = JSON.parse(await readFile(resultPath, 'utf8'));
  assert.equal(record.cases.length, 23);
  assert.ok(record.cases.every(c => c.passed));
  assert.equal(record.network.activeHttp, 0);
  assert.equal(record.network.activeSse, 0);
  assert.equal(record.network.activeWs, 0);
  assert.equal(record.network.requests.length, 17);
  assert.equal(record.network.upgrades, 4);
  runs.push({ dir, rawSha256, record });
}

const out = {
  version: '1.0',
  date: '2026-12-01',
  candidate: { version: artifact.version, sha256: artifact.sha256 },
  environment: { node: process.version, platform: process.platform, arch: process.arch },
  browserRuns: runs.length,
  totalPassedCases: runs.reduce((sum, r) => sum + r.record.cases.filter(c => c.passed).length, 0),
  runs
};

await writeFile(
  'docs/verification/dev17-alpha12-capabilities-20261201.json',
  JSON.stringify(out, null, 2).replaceAll(process.cwd(), '<AE>') + '\n'
);
console.log(JSON.stringify({ browserRuns: out.browserRuns, totalPassedCases: out.totalPassedCases }));
