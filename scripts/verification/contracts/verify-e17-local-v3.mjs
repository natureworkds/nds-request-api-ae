import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { e17Cases } from '../../../tests/fixtures/cli/comparison/e17-cases-v3.mjs';
import { e17ReadWriteCases } from '../../../tests/fixtures/cli/comparison/e17-dialects-v3.mjs';
import { e17MatrixCase } from '../../../tests/fixtures/cli/comparison/e17-matrix-v3.mjs';
import { e17WorkflowEvidence } from '../../../tests/fixtures/cli/comparison/e17-workflow-v3.mjs';
import { e17EngineEvidence } from '../../../tests/fixtures/cli/comparison/e17-engine-v3.mjs';
import { e17HistoryEvidence } from '../../../tests/fixtures/cli/comparison/e17-history-v3.mjs';
import { directionalCliEvidence } from '../../../tests/fixtures/cli/comparison/direction-cli-v3.mjs';
import { sha256 } from '../../../ae/src/cli/foundation/local-files.js';
import { stableJSON } from '../../../ae/src/cli/sources/source-normalize.js';
import { ruleSetVersion } from '../../../ae/src/cli/profiles/comparison-profile.js';
const root = fileURLToPath(new URL('../../../', import.meta.url)),
  execute = promisify(execFile);
assert.equal(process.versions.node, '22.22.2');
const pnpm = (await execute('pnpm', ['--version'], { cwd: root })).stdout.trim();
assert.equal(pnpm, '10.29.2');
const logName = 'rebuild-e17-local-20261107.txt';
const log = await readFile(path.join(root, 'docs/verification', logName));
const totals = /# tests (\d+)\n[\s\S]*?# pass (\d+)\n# fail (\d+)\n/u.exec(log.toString());
assert.ok(totals);
const total = Number(totals[1]);
assert.equal(total, 355);
assert.equal(Number(totals[2]), total);
assert.equal(Number(totals[3]), 0);
const matrix = [];
for (const version of ['2.0', '3.0.3', '3.1.0'])
  for (const item of e17Cases(version)) matrix.push(await e17MatrixCase(item));
for (const item of e17ReadWriteCases()) matrix.push(await e17MatrixCase(item));
assert.equal(matrix.length, 118);
console.log('E17 matrix: 118 actual source pairs');
const workflow = await e17WorkflowEvidence();
const history = await e17HistoryEvidence();
const engine = await e17EngineEvidence();
assert.equal(workflow.requests.length, 5);
console.log('E17 config/history/engine workflows completed');
const adoption = [];
for (const dialect of ['2.0', '3.0.3', '3.1.0']) {
  const actual = await directionalCliEvidence({ dialect });
  assert.equal(actual.requests.length, 8);
  assert.equal(actual.report.hostImpact.counts.incompatible, 2);
  adoption.push({
    dialect,
    report: actual.report,
    reportSha256: sha256(stableJSON(actual.report)),
    generatedClientSha256: sha256(actual.generated),
    typesBefore: actual.initialTypes,
    typesAfter: actual.updatedTypes,
    bodyBefore: actual.initial,
    bodyAfter: actual.updated,
    requests: actual.requests
  });
  console.log(`E17 ${dialect}: strict host and eight HTTP calls completed`);
}
const coverage = Array.from({ length: 38 }, (_, index) => {
  const id = 'F' + String(index + 1).padStart(2, '0');
  const samples = matrix.filter(item => item.id.split('/')[0] === id).map(item => `${item.dialect}/${item.id}`);
  const references =
    {
      F29: ['workflow.reports.lockedName'],
      F30: ['workflow.reports.include'],
      F33: ['history.firstReport'],
      F34: ['history.legacyReport', 'history.halfPresentDiagnostic', 'history.missingCandidateDiagnostic'],
      F35: ['engine.records', 'engine.offline'],
      F38: ['workflow.reports.formatter', 'workflow.reports.policy']
    }[id] ?? [];
  assert.ok(samples.length || references.length, id);
  return { id, localStatus: 'verified-for-declared-samples', samples, references };
});
const sourceSha256 = {};
const paths = (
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
for (const file of [...new Set(paths.split('\0').filter(Boolean))].sort())
  sourceSha256[file] = sha256(await readFile(path.join(root, file)));
const record = {
  recordVersion: '1.0',
  date: '2026-11-07',
  baseCommit: (await execute('git', ['rev-parse', 'HEAD'], { cwd: root })).stdout.trim(),
  environment: { node: process.versions.node, pnpm, platform: process.platform, arch: process.arch },
  scope:
    'E17 declared local fixtures and source-linked temporary hosts; installed wrapper/native-package copy is not a new SDK tarball or clean offline installation.',
  tests: {
    command: 'pnpm test:rebuild',
    log: logName,
    sha256: sha256(log),
    total,
    pass: total,
    fail: 0,
    newCases: total - 223
  },
  ruleSetVersion,
  coverage,
  matrix,
  workflow,
  history,
  engine,
  adoption,
  networkRequests: {
    changedSpecAdoptions: adoption.reduce((sum, item) => sum + item.requests.length, 0),
    configurationChanges: workflow.requests.length,
    transport: 'actual Node22 Fetch/Ky to temporary loopback services, not browser acceptance'
  },
  boundaries: [
    {
      status: 'unverified',
      item: 'Windows/Linux/other architecture native distribution and new SDK tarball offline install; no corresponding environment/candidate used.'
    },
    {
      status: 'unverified',
      item: 'New 3.0.0-alpha candidate install/automatic boot/templ and browser/production builds; source links do not count.'
    },
    {
      status: 'unverified',
      item: 'Two actual Orval/native-engine release upgrade combinations; real formatter switch and decoder policy are tested, versions were not fabricated.'
    },
    {
      status: 'not-implemented',
      item: 'Advanced unwrap/SSE generation, D–F remaining SDK features; existing unsupported diagnostics are not successful implementation evidence.'
    },
    {
      status: 'limited-proof',
      item: 'Complex schema/annotations stay REVIEW/partial, known HTTP ABI is not arbitrary TypeScript equivalence. L4 tool-switch remains conservative CODE_REVIEW.'
    },
    {
      status: 'not-claimed',
      item: 'All unlisted schema/dialect/tool combinations, arbitrary file/network containment of compromised native code, engine timeout/OOM stress and all E/AC completion.'
    }
  ],
  sourceSha256
};
await writeFile(path.join(root, 'docs/verification/rebuild-e17-local-20261107.json'), stableJSON(record));
console.log(
  JSON.stringify({
    tests: total,
    matrix: matrix.length,
    coveredIds: coverage.length,
    requests: record.networkRequests.changedSpecAdoptions + record.networkRequests.configurationChanges,
    engineFailures: engine.records.length - 1,
    offline: engine.offline.status,
    sourceFiles: Object.keys(sourceSha256).length
  })
);
