import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { auditClientTarball } from './distribution/audit.mjs';

assert.equal(process.version, 'v22.22.2');
const ALPHA12_SHA = 'f612f3387fc3ec71e0f019d378a65e4eb35a06ca20f58908b4354fd931826590';
const digest = async file =>
  createHash('sha256')
    .update(await readFile(file))
    .digest('hex');

const artifact = await auditClientTarball(path.resolve('../nds-web-templ/vendor/nds-request-api-3.0.0-alpha.12.tgz'));
assert.equal(artifact.sha256, ALPHA12_SHA);

const rawPath = '.workbuddy/alpha12-templ-ruoyi-live-20261201/result.json';
const rawSummaryPath = '.workbuddy/alpha12-templ-ruoyi-live-20261201/summary.txt';
const rawSha256 = await digest(rawPath);
const rawText = await readFile(rawPath, 'utf8');
assert.ok(!/eyJ[A-Za-z0-9_-]{10,}\./u.test(rawText), 'JWT pattern found in raw result');
const record = JSON.parse(rawText);
assert.equal(record.archiveSha256, ALPHA12_SHA);
assert.equal(record.completed, true);

const out = {
  version: '1.0',
  date: '2026-12-01',
  candidate: { version: artifact.version, sha256: artifact.sha256 },
  environment: { node: process.version, platform: process.platform, arch: process.arch },
  rawResultSha256: rawSha256,
  ...record
};

const outJson = JSON.stringify(out, null, 2).replaceAll(process.cwd(), '<AE>') + '\n';
assert.ok(!/eyJ[A-Za-z0-9_-]{10,}\./u.test(outJson), 'JWT pattern found in persisted JSON');
await writeFile('docs/verification/dev15-alpha12-templ-ruoyi-live-20261201.json', outJson);
await writeFile(
  'docs/verification/dev15-alpha12-templ-ruoyi-live-20261201.txt',
  (await readFile(rawSummaryPath, 'utf8')).replaceAll(process.cwd(), '<AE>')
);
console.log(JSON.stringify({ naive: out.uis.naive.validWire.businessCode, antd: out.uis.antd.validWire.businessCode }));
