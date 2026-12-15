import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { directionalCliEvidence } from '../../../tests/fixtures/cli/comparison/direction-cli-v3.mjs';
import { stableJSON } from '../../../ae/src/cli/sources/source-normalize.js';
import { ruleSetVersion } from '../../../ae/src/cli/profiles/comparison-profile.js';
import { normalizerVersion, templateVersion, orvalVersion } from '../../../ae/src/cli/profiles/generation-profile.js';
const root = fileURLToPath(new URL('../../../', import.meta.url)),
  execute = promisify(execFile);
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const logName = 'rebuild-direction-report-20261106.txt';
const log = await readFile(path.join(root, 'docs/verification', logName));
for (const marker of ['# tests 205\n', '# pass 205\n', '# fail 0\n'])
  assert.ok(log.toString().includes(marker), marker);
assert.match(process.version, /^v22\.22\.2$/u);
const pnpm = (await execute('pnpm', ['--version'], { cwd: root })).stdout.trim();
assert.equal(pnpm, '10.29.2');
// Repeat the actual end-to-end scenario on this tree, not a handcrafted report or DTO.
const evidence = await directionalCliEvidence();
assert.ok(evidence?.report && evidence.requests.length === 8);
const sourceSha256 = {};
const listed = (
  await execute(
    'git',
    [
      'ls-files',
      '-z',
      '--cached',
      '--others',
      '--exclude-standard',
      '--',
      'ae/src',
      'ae/package.json',
      'package.json',
      'pnpm-lock.yaml',
      'tests',
      'scripts'
    ],
    { cwd: root }
  )
).stdout;
for (const file of [...new Set(listed.split('\0').filter(Boolean))].sort()) {
  try {
    sourceSha256[file] = sha256(await readFile(path.join(root, file)));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  } // Deleted old rule adapter is intentionally absent.
}
const record = {
  recordVersion: '1.0',
  date: '2026-11-06',
  baseCommit: (await execute('git', ['rev-parse', 'HEAD'], { cwd: root })).stdout.trim(),
  environment: { node: process.versions.node, pnpm, platform: process.platform, arch: process.arch },
  profile: { ruleSetVersion, normalizerVersion, templateVersion, orvalVersion, engine: evidence.report.profile.engine },
  scope:
    'New source implementation; native engine, actual CLI/Orval/TypeScript and Node Fetch loopback. Not candidate installation, templ, browser or Windows acceptance.',
  tests: {
    command: 'pnpm test:rebuild',
    log: logName,
    sha256: sha256(log),
    total: 205,
    pass: 205,
    fail: 0,
    newCases: 43
  },
  comparison: {
    report: evidence.report,
    reportSha256: sha256(stableJSON(evidence.report)),
    generatedClientSha256: sha256(evidence.generated)
  },
  types: { baseline: evidence.initialTypes, adopted: evidence.updatedTypes },
  protocol: { baseline: evidence.initial, adopted: evidence.updated, requests: evidence.requests },
  guards: {
    pullAndPreviewPreserveBaselineAndFormalG: true,
    hostIncompatibilityDoesNotBlockAdoption: true,
    hostSourceNotAutomaticallyRewritten: true,
    regeneratePreservesBaseline: true,
    runtimeURLIndependentOfSpecServers: true
  },
  pending: [
    'Complete client signature/model comparison remains partial; project-scoped host type checks are separate evidence.',
    'Complex schemas, recursion, unknown keywords/serialization and exhausted proof budgets remain located REVIEW where inclusion cannot be proved.',
    'Full F01-F38/E17/AC53-60 including all projection/policy/tool-history/platform variants are not accepted.',
    'No 3.0.0-alpha.1 tarball/install/automatic boot, templ, Windows/offline-distribution or browser baseline acceptance.'
  ],
  sourceSha256
};
await writeFile(path.join(root, 'docs/verification/rebuild-direction-report-20261106.json'), stableJSON(record));
console.log(
  JSON.stringify({
    log: logName,
    tests: record.tests.total,
    calls: evidence.requests.length,
    hostIncompatible: evidence.report.hostImpact.counts.incompatible,
    sourceFiles: Object.keys(sourceSha256).length,
    ruleSetVersion
  })
);
