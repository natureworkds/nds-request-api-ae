import assert from 'node:assert/strict';
import { access, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';

const { values } = parseArgs({
  options: { output: { type: 'string' }, markdown: { type: 'string' } }
});

const acceptance = JSON.parse(await readFile('docs/tasks/nds-api-rebuild-acceptance.json', 'utf8'));

/** Verified mapping of currently unlinked AC groups to existing passing suites & reports. */
const BUCKET_1_GROUPS = [
  {
    ids: [
      'AC-01',
      'AC-02',
      'AC-03',
      'AC-04',
      'AC-05',
      'AC-06',
      'AC-07',
      'AC-08',
      'AC-09',
      'AC-10',
      'AC-11',
      'AC-12',
      'AC-15'
    ],
    tests: ['tests/cli/cli-v3.test.mjs', 'tests/cli/operation-id-v3.test.mjs', 'tests/cli/operation-id-cli-v3.test.mjs'],
    docs: [
      'docs/verification/rebuild-operation-ids-20261106.md',
      'docs/verification/rebuild-command-adoption-20261106.md',
      'docs/verification/dev02-alpha13-e1-e5-ruoyi-20261207.md'
    ],
    note: 'Tag/path grouping, alias/reserved-name rejection, operationId lock, $meta freeze, E1 real RuoYi shift lock covered; final RC templ/Windows check in Wave A/D.'
  },
  {
    ids: ['AC-31', 'AC-33', 'AC-34'],
    tests: [
      'tests/cli/format-host-v3.test.mjs',
      'tests/cli/format-v3.test.mjs',
      'tests/cli/candidate-v3.test.mjs',
      'tests/cli/transaction-v3.test.mjs'
    ],
    docs: [
      'docs/verification/rebuild-host-format-20261106.md',
      'docs/verification/rebuild-candidate-manifest-20261105.md'
    ],
    note: 'Host Oxfmt/Prettier override resolution, conservative AST format guard, and partial manifest transaction verified; Wave A re-checks on 3.0.0-rc.1.'
  },
  {
    ids: ['AC-43', 'AC-44'],
    tests: [
      'tests/cli/projection-runtime-v3.test.mjs',
      'tests/cli/projection-generated-v3.test.mjs',
      'tests/cli/projection-protocol-v3.test.mjs',
      'tests/runtime/runtime-v3-http.test.mjs'
    ],
    docs: [
      'docs/verification/rebuild-projection-20261108.md',
      'docs/verification/dev17-alpha12-runtime-behavior-20261201.md'
    ],
    note: 'Shared evaluator across default/source/factory/manual http, JSON Pointer, and media/stream isolation verified; final RC parity check in Wave A/B.'
  },
  {
    ids: ['AC-45', 'AC-46', 'AC-47', 'AC-48', 'AC-49', 'AC-50', 'AC-51'],
    tests: ['tests/cli/change-report-v3.test.mjs', 'tests/cli/source-identity-v3.test.mjs', 'tests/cli/direction-cli-v3.test.mjs'],
    docs: [
      'docs/verification/rebuild-report-integrity-20261105.md',
      'docs/verification/rebuild-direction-report-20261106.md'
    ],
    note: 'Layered servers pointers, EMPTY_OVERRIDE, /api vs /apiculture, read-only check/generate and zero active probing covered; host proxy/installed bundle evidence tracked in AC-52 (Wave A).'
  },
  {
    ids: ['AC-71', 'AC-72', 'AC-73', 'AC-74', 'AC-75', 'AC-76', 'AC-77', 'AC-78', 'AC-79'],
    tests: [
      'tests/cli/source-v3.test.mjs',
      'tests/cli/source-identity-v3.test.mjs',
      'tests/cli/generator-v3.test.mjs',
      'tests/cli/client-types-v3.test.mjs',
      'tests/cli/candidate-v3.test.mjs'
    ],
    docs: ['docs/verification/rebuild-source-20261105.md', 'docs/verification/rebuild-client-types-20261107.md'],
    note: 'Custom definition v1 structure/semantics/equivalence, strict types, auth/origin routing and fail-closed product preservation covered; installed tarball E19 proof tracked in AC-80 (Wave A/D).'
  },
  {
    ids: ['AC-81', 'AC-82', 'AC-85', 'AC-88'],
    tests: [
      'tests/cli/cli-v3.test.mjs',
      'tests/cli/cli-boundaries-v3.test.mjs',
      'tests/cli/candidate-v3.test.mjs',
      'tests/cli/client-types-v3.test.mjs'
    ],
    docs: [
      'docs/verification/rebuild-command-adoption-20261106.md',
      'docs/verification/dev02-alpha13-e1-e5-ruoyi-20261207.md'
    ],
    note: 'Determinism of G, alias precedence pre/post adoption, conflict/swap detection and generated export consistency covered; NM01-NM24 RC tarball run tracked in AC-90 (Wave A/D).'
  },
  {
    ids: ['AC-144', 'AC-145', 'AC-147', 'AC-148', 'AC-149', 'AC-150', 'AC-151', 'AC-152', 'AC-153'],
    tests: [
      'tests/runtime/runtime-v3-http.test.mjs',
      'tests/runtime/sse-v3-runtime.test.mjs',
      'tests/runtime/ws-v3-auth.test.mjs',
      'tests/cli/source-v3.test.mjs',
      'tests/cli/source-identity-v3.test.mjs'
    ],
    docs: ['docs/verification/rebuild-runtime-20261105.md', 'docs/verification/rebuild-source-20261105.md'],
    note: 'Ky API_REDIRECT_BLOCKED, per-hop credential/protocol guards, fragment/loop/budget bounds and credential zero-leakage covered; installed RC cross-browser RD01-RD28 tracked in AC-154 (Wave A/B/D).'
  }
];

const BUCKET_2_ACS = {
  'AC-52': 'Wave A (3.0.0-rc.1 installed CLI/protocol host check for E16 server-only changes)',
  'AC-80': 'Wave A + Phase 2/Wave D (3.0.0-rc.1 installed custom JSON v1 I01-I08 on templ & Windows)',
  'AC-90': 'Wave A + Phase 2/Wave D (3.0.0-rc.1 installed NM01-NM24 on templ & Windows)',
  'AC-112': 'Wave A + Phase 2/Wave D (3.0.0-rc.1 installed CL01-CL40 CLI/Orval fault injection & Windows)',
  'AC-154': 'Wave A/B/D (3.0.0-rc.1 installed RD01-RD28 cross-browser + templ + Windows)'
};

const WEAK_EXPERIMENTS = {
  E6: {
    focus: 'apply crash/lock recovery',
    existingTests: ['tests/cli/transaction-v3.test.mjs', 'tests/cli/project-lock-v3.test.mjs'],
    nextWave: 'Wave A + Wave D (verify installed 3.0.0-rc.1 lock/crash recovery & Windows space path)'
  },
  E9: {
    focus: 'durable operation context & server idempotency',
    existingTests: ['tests/runtime/helpers-idempotency-v3.test.mjs', 'tests/runtime/helpers-idempotency-durable-v3.test.mjs'],
    nextWave: 'Phase 1 Step 6 closes dual-process durable fixture; Wave A re-runs on 3.0.0-rc.1'
  },
  E16: {
    focus: 'multi-server diagnostics without runtime routing side effects',
    existingTests: ['tests/cli/change-report-v3.test.mjs', 'tests/cli/direction-cli-v3.test.mjs'],
    nextWave: 'Wave A (AC-52 installed RC protocol & proxy test)'
  },
  E19: {
    focus: 'custom JSON v1 conversion & invocation',
    existingTests: ['tests/cli/source-v3.test.mjs', 'tests/cli/generator-v3.test.mjs'],
    nextWave: 'Wave A + Wave D (AC-80 I01-I08 installed RC & Windows)'
  },
  E20: {
    focus: 'naming stability & read-only generate',
    existingTests: ['tests/cli/cli-v3.test.mjs', 'tests/cli/operation-id-cli-v3.test.mjs'],
    nextWave: 'Wave A + Wave D (AC-90 NM01-NM24 installed RC & Windows)'
  },
  E21: {
    focus: 'default full response & optional projection',
    existingTests: [
      'tests/cli/projection-runtime-v3.test.mjs',
      'tests/cli/projection-generated-v3.test.mjs',
      'tests/cli/projection-nested-v3.test.mjs'
    ],
    nextWave: 'Wave A + Wave B (3.0.0-rc.1 templ & cross-browser)'
  },
  E22: {
    focus: 'formal CLI delivery & rollback',
    existingTests: [
      'tests/cli/cli-plan-v3.test.mjs',
      'tests/cli/transaction-v3.test.mjs',
      'tests/cli/adoption-recovery-v3.test.mjs'
    ],
    nextWave: 'Wave A + Wave D (AC-112 CL01-CL40 installed RC & Windows)'
  },
  E26: {
    focus: 'redirect security end-to-end',
    existingTests: [
      'tests/runtime/runtime-v3-http.test.mjs',
      'tests/runtime/sse-v3-runtime.test.mjs',
      'tests/runtime/ws-v3-auth.test.mjs',
      'tests/cli/source-v3.test.mjs'
    ],
    nextWave: 'Wave A + Wave B + Wave D (AC-154 RD01-RD28 installed RC, cross-browser & Windows)'
  }
};

for (const group of BUCKET_1_GROUPS) {
  for (const file of [...group.tests, ...group.docs]) await access(path.resolve(file));
}
for (const exp of Object.values(WEAK_EXPERIMENTS)) {
  for (const file of exp.existingTests) {
    if (file !== 'tests/runtime/helpers-idempotency-durable-v3.test.mjs') await access(path.resolve(file));
  }
}

const pendingAcs = acceptance.acceptance.filter(item => item.status === '待开发');
const bucket1Map = new Map();
for (const g of BUCKET_1_GROUPS) for (const id of g.ids) bucket1Map.set(id, g);

const bucket1 = [];
const bucket2 = [];
const bucket3 = [];
for (const item of pendingAcs) {
  if (bucket1Map.has(item.id)) {
    const g = bucket1Map.get(item.id);
    bucket1.push({ id: item.id, tests: g.tests, docs: g.docs, note: g.note });
  } else if (Object.hasOwn(BUCKET_2_ACS, item.id)) {
    bucket2.push({ id: item.id, waveTarget: BUCKET_2_ACS[item.id] });
  } else {
    bucket3.push({ id: item.id, requirement: item.requirement });
  }
}
assert.equal(bucket3.length, 0, 'Unexpected unclassified pending ACs: ' + JSON.stringify(bucket3));

const weakExperiments = acceptance.experiments
  .filter(item => Object.hasOwn(WEAK_EXPERIMENTS, item.id))
  .map(item => ({
    id: item.id,
    status: item.status,
    existingEvidenceCount: item.evidence.length,
    ...WEAK_EXPERIMENTS[item.id]
  }));

const report = {
  version: '1.0',
  date: '2026-12-07',
  acceptanceVersion: acceptance.version,
  pendingAcTotal: pendingAcs.length,
  buckets: {
    bucket1EvidencedForDevelopmentStatus: bucket1.length,
    bucket2NeedsFinalRcOrWindowsExecution: bucket2.length,
    bucket3GenuineSdkOrFixtureGaps: bucket3.length
  },
  bucket1,
  bucket2,
  bucket3,
  weakExperiments
};

const jsonOut = values.output ?? 'docs/verification/rc1-phase1-gap-audit-20261207.json';
await writeFile(jsonOut, JSON.stringify(report, null, 2) + '\n');
console.log(
  JSON.stringify({ acceptanceVersion: acceptance.version, ...report.buckets, weakCount: weakExperiments.length })
);
