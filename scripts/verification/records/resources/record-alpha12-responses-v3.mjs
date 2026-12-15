import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { auditClientTarball } from '../../../distribution/audit.mjs';

assert.equal(process.version, 'v22.22.2');
const ALPHA12_SHA = 'f612f3387fc3ec71e0f019d378a65e4eb35a06ca20f58908b4354fd931826590';
const digest = async file =>
  createHash('sha256')
    .update(await readFile(file))
    .digest('hex');

const prepared = JSON.parse(await readFile('.workbuddy/platform-alpha12-responses-20261201/prepare.json', 'utf8'));
assert.equal(prepared.archiveSha256, ALPHA12_SHA);
assert.equal(prepared.completed, true);

const artifact = await auditClientTarball(path.join(prepared.installedHost, 'vendor/request.tgz'));
assert.equal(artifact.sha256, ALPHA12_SHA);

const dirs = [
  '.workbuddy/browser-responses-4hvcgA',
  '.workbuddy/browser-responses-CwJgNJ',
  '.workbuddy/browser-responses-Bn26QD',
  '.workbuddy/browser-responses-7YugqZ',
  '.workbuddy/browser-responses-4co3NV'
];

const runs = [];
for (const dir of dirs) {
  const resultPath = path.join(dir, 'result.json');
  const rawSha256 = await digest(resultPath);
  const record = JSON.parse(await readFile(resultPath, 'utf8'));
  assert.equal(record.archiveSha256, ALPHA12_SHA);
  assert.equal(record.bundleSha256, prepared.bundleSha256);
  assert.equal(record.completed, true);
  assert.equal(record.requests.length, 11);
  assert.equal(record.active, 0);
  runs.push({ dir, rawSha256, record });
}

const out = {
  version: '1.0',
  date: '2026-12-01',
  candidate: { version: artifact.version, sha256: artifact.sha256 },
  environment: { node: process.version, platform: process.platform, arch: process.arch },
  prepared: { path: '.workbuddy/platform-alpha12-responses-20261201/prepare.json', ...prepared },
  browserRuns: runs.length,
  totalRequests: runs.reduce((sum, r) => sum + r.record.requests.length, 0),
  runs
};

await writeFile(
  'docs/verification/dev17-alpha12-browser-responses-20261201.json',
  JSON.stringify(out, null, 2).replaceAll(process.cwd(), '<AE>') + '\n'
);
console.log(JSON.stringify({ browserRuns: out.browserRuns, totalRequests: out.totalRequests }));
