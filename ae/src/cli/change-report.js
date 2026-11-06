import { readFileSync } from 'node:fs';
import { validator } from '@exodus/schemasafe';
import { operations } from './api-model.js';
import { escapePointer, fail, isRecord } from './diagnostics.js';
import { operationFields } from './operation-context.js';
import { stableJSON } from './source-normalize.js';
import { sha256 } from './local-files.js';
import { compareContracts } from './comparison-engine.js';
import { comparisonView } from './comparison-view.js';
import { classifyEngineChange } from './change-rules.js';
import { analyzeServers } from './server-diagnostics.js';
import { originalLocation } from './report-locations.js';
import { metadataChanges, securityChanges } from './report-supplement.js';
import { normalizerVersion } from './generation-profile.js';
/** @typedef {import('./report-types.js').Snapshot} Snapshot */
/** @typedef {import('./report-types.js').Finding} Finding */
const validate = validator(JSON.parse(readFileSync(new URL('./change-report.schema.json', import.meta.url), 'utf8')), {
  includeErrors: true
});
/** @param {Snapshot} snapshot */
const inputSnapshot = snapshot => ({
  specSha256: snapshot.specSha256,
  namesSha256: snapshot.namesSha256 ?? null,
  generationInputsSha256: snapshot.generationInputsSha256 ?? null
});

/** Reports are advisory; technical errors throw, severities never adopt or prevent adoption.
 * @param {Snapshot|null} baseline @param {Snapshot} subject @param {{id:string,origin:string}} source
 * @param {'candidate-diff'|'adoption'|'baseline-generation'} [kind]
 * @returns {Promise<import('./report-types.js').ChangeReport>}
 */
export async function createChangeReport(baseline, subject, source, kind = 'candidate-diff') {
  const serverDiagnostics = analyzeServers(subject, source);
  const serverPartial = serverDiagnostics.some(item => item.analysis === 'partial');
  /** @type {Finding[]} */
  const findings = [];
  /** @type {{scope:'api'|'client'|'servers'|'report',code:string,level:'info'|'warning'|'error',message:string}[]} */
  const issues = [];
  const derivedIds = operations(subject.canonical, source.id)
    .filter(item => item.operation['x-nds-api-derived-operation-id'] === true)
    .map(item => {
      const pointer = `/paths/${escapePointer(item.route)}`;
      const field = operationFields(
        subject.canonical,
        isRecord(subject.canonical.paths) ? subject.canonical.paths[item.route] : undefined,
        pointer,
        source.id
      ).get(item.method.toLowerCase());
      return {
        operationKey: item.identity,
        operationId: item.operation.operationId,
        location: originalLocation(subject, (field?.pointer ?? pointer) + '/operationId')
      };
    });
  if (derivedIds.length)
    issues.push({
      scope: 'report',
      code: 'OPERATION_ID_DERIVED',
      level: 'info',
      message: `${derivedIds.length}个接口由AE补内部operationId；详见operationIdDerivations，公开名字继续按分组/alias/命名锁处理。`
    });
  /** @type {{name:string,version:string,artifactSha256:string}|null} */
  let engine = null;
  let partial = false;
  const inputs = { baseline: baseline ? inputSnapshot(baseline) : null, subject: inputSnapshot(subject) };
  /** @param {Omit<Finding,'id'|'locations'|'actions'|'generatedSymbols'>} value @param {string} pointer @param {string} [discriminator] */
  const add = (value, pointer, discriminator = '') => {
    const locations = { before: originalLocation(baseline, pointer), after: originalLocation(subject, pointer) };
    const id = sha256(
      stableJSON({
        inputs,
        rule: value.ruleId,
        direction: value.direction,
        locations,
        operations: value.operationKeys,
        discriminator,
        ruleSet: 'ae-compat/1.0.0'
      })
    );
    if (findings.some(item => item.id === id)) return;
    findings.push({
      ...value,
      id,
      generatedSymbols: [],
      locations,
      actions: [
        {
          code: value.severity === 'BREAKING' ? 'REVIEW_HOST_CALLS' : 'REVIEW_CHANGE',
          message: '核对报告和调用点后决定是否 apply；pull/diff 不会自动采用。'
        }
      ]
    });
  };
  if (baseline && kind !== 'baseline-generation') {
    const before = await comparisonView(baseline.canonical, source.id);
    const after = await comparisonView(subject.canonical, source.id);
    const result = await compareContracts(before, after);
    engine = result.profile;
    const knownOperations = new Set(
      [...operations(before, source.id), ...operations(after, source.id)].map(item => item.identity)
    );
    for (const change of result.changes) {
      const rule = classifyEngineChange(String(change.id));
      const identity = `${String(change.operation ?? '').toUpperCase()} ${String(change.path ?? '')}`;
      const operationKeys = knownOperations.has(identity) ? [identity] : [];
      const pointer = operationKeys.length
        ? `/paths/${escapePointer(String(change.path))}/${String(change.operation).toLowerCase()}`
        : '';
      if (rule.compatibility === 'unknown') partial = true;
      add({ ...rule, scope: 'api', operationKeys, reasonCode: rule.ruleId }, pointer, String(change.id));
    }
    for (const change of [
      ...metadataChanges(baseline, subject, source.id),
      ...securityChanges(baseline, subject, source.id)
    ]) {
      if (change.value.compatibility === 'unknown') partial = true;
      add(change.value, change.pointer);
    }
    // Coverage is deliberately conservative until the complete directional rule ledger is implemented.
    // Native changelog cannot prove that every changed dialect keyword was classified.
    if (stableJSON(before) !== stableJSON(after)) {
      partial = true;
      issues.push({
        scope: 'api',
        code: 'COMPATIBILITY_COVERAGE_PARTIAL',
        level: 'warning',
        message: '已运行真实比较引擎；完整关键字覆盖尚未证明，不能据空引擎结果认定全部兼容。'
      });
      add(
        {
          ruleId: 'UNCLASSIFIED_CONTRACT_CHANGE',
          severity: 'REVIEW',
          scope: 'api',
          direction: 'none',
          compatibility: 'unknown',
          operationKeys: [],
          reasonCode: 'COMPATIBILITY_COVERAGE_PARTIAL',
          message: '规范比较视图发生变化，完整兼容性覆盖待复核。',
          impact: '已确认的方向性发现仍有效；不能以此报告证明所有其他变化均兼容。'
        },
        ''
      );
    }
  }
  const profileBase = {
    normalizerVersion,
    ruleSetVersion: 'ae-compat/1.0.0',
    engine,
    generator: null
  };
  const profile = { ...profileBase, analysisProfileSha256: sha256(stableJSON(profileBase)) };
  // Include the actual engine/profile in ids, never raw engine text, source URLs or temporary paths.
  for (const finding of findings) finding.id = sha256(finding.id + profile.analysisProfileSha256);
  findings.sort((a, b) => a.id.localeCompare(b.id, 'en'));
  /** @type {import('./report-types.js').ChangeReport} */
  const report = {
    reportVersion: 1,
    kind,
    sourceId: source.id,
    inputs,
    profile,
    analysis: {
      status: partial || serverPartial ? 'partial' : 'complete',
      api: !baseline || kind === 'baseline-generation' ? 'not-applicable' : partial ? 'partial' : 'complete',
      client: 'not-requested',
      servers: serverPartial ? 'partial' : 'complete',
      issues
    },
    summary: {
      counts: { BREAKING: 0, REVIEW: 0, INFO: 0 },
      affectedOperationCount: 0,
      highestSeverity: null,
      conclusion: 'not-compared'
    },
    findings,
    serverDiagnostics,
    codePreview: null,
    ...(derivedIds.length ? { operationIdDerivations: derivedIds } : {}),
    operationSummaries: Object.fromEntries(
      operations(subject.canonical, source.id)
        .filter(item => typeof item.operation.summary === 'string')
        .map(item => [item.identity, item.operation.summary])
    )
  };
  return finalizeReport(report);
}

/** One schema/summary owner for API-only and generated-client views.
 * @param {import('./report-types.js').ChangeReport} report
 */
export function finalizeReport(report) {
  report.findings.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const counts = { BREAKING: 0, REVIEW: 0, INFO: 0 };
  for (const finding of report.findings) counts[finding.severity]++;
  const compared = report.inputs.baseline !== null && report.kind !== 'baseline-generation';
  report.summary = {
    counts,
    affectedOperationCount: new Set(report.findings.flatMap(item => item.operationKeys)).size,
    highestSeverity: counts.BREAKING ? 'BREAKING' : counts.REVIEW ? 'REVIEW' : counts.INFO ? 'INFO' : null,
    conclusion: !compared
      ? 'not-compared'
      : counts.BREAKING
        ? 'breaking'
        : counts.REVIEW
          ? 'review'
          : 'no-breaking-detected'
  };
  report.analysis.status = [report.analysis.api, report.analysis.client, report.analysis.servers].includes('failed')
    ? 'failed'
    : [report.analysis.api, report.analysis.client, report.analysis.servers].includes('partial')
      ? 'partial'
      : 'complete';
  validateChangeReport(report);
  return report;
}

/** @param {unknown} report @returns {asserts report is import('./report-types.js').ChangeReport} */
export function validateChangeReport(report) {
  if (!validate(/** @type {import('@exodus/schemasafe').Json} */ (report)))
    fail('CHANGE_REPORT_INVALID', '工具构造的变化报告不符合 reportVersion 1。', {
      stage: 'reporting'
    });
}
