import { readFileSync } from 'node:fs';
import { validator } from '@exodus/schemasafe';
import { operations } from '../model/api-model.js';
import { escapePointer, fail, isRecord } from '../foundation/diagnostics.js';
import { operationFields } from '../model/operation-context.js';
import { stableJSON } from '../sources/source-normalize.js';
import { sha256 } from '../foundation/local-files.js';
import { compareContracts } from '../comparison/comparison-engine.js';
import { comparisonView } from '../comparison/comparison-view.js';
import { contractChanges } from '../comparison/contract-changes.js';
import { coverageChanges } from './report-coverage.js';
import { ruleSetVersion } from '../profiles/comparison-profile.js';
import { analyzeServers } from './server-diagnostics.js';
import { originalLocation } from './report-locations.js';
import { metadataChanges, securityChanges } from './report-supplement.js';
import { normalizerVersion } from '../profiles/generation-profile.js';
import { validateReportSemantics } from './report-validation.js';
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
  /** @type {Map<string,Finding>} */
  const aggregated = new Map();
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
  /** @param {import('../comparison/contract-changes.js').ContractChange} item */
  const add = item => {
    const value = item.value;
    const locations = {
      before: originalLocation(baseline, item.beforePointer),
      after: originalLocation(subject, item.afterPointer)
    };
    const key = sha256(
      stableJSON({
        rule: value.ruleId,
        direction: value.direction,
        scope: value.scope,
        severity: value.severity,
        positions: [item.beforePointer, item.afterPointer],
        evidence: item.evidence ?? null
      })
    );
    const existing = aggregated.get(key);
    if (existing) {
      existing.operationKeys = [...new Set([...existing.operationKeys, ...value.operationKeys])].sort();
      return;
    }
    /** @type {Finding} */
    const finding = {
      ...value,
      id: key,
      generatedSymbols: [],
      locations,
      ...(item.evidence ? { evidence: item.evidence } : {}),
      actions: [
        {
          code:
            value.direction === 'security'
              ? 'CHECK_AUTH'
              : value.direction === 'request'
                ? 'UPDATE_INPUT'
                : value.direction === 'response'
                  ? 'HANDLE_RESPONSE'
                  : 'REVIEW_SCHEMA',
          message: '按影响说明核对调用点与原文，再自主决定 apply 或 discard；报告不自动采用。'
        }
      ]
    };
    findings.push(finding);
    aggregated.set(key, finding);
  };
  /** @type {{changeCount:number,changeIds:string[]}|null} */
  let engineEvidence = null;
  if (baseline && kind !== 'baseline-generation') {
    const before = await comparisonView(baseline.canonical, source.id);
    const after = await comparisonView(subject.canonical, source.id);
    const result = await compareContracts(before, after);
    engine = result.profile;
    engineEvidence = {
      changeCount: result.changes.length,
      changeIds: [...new Set(result.changes.map(change => String(change.id)))].sort()
    };
    const wire = stableJSON(before) === stableJSON(after) ? [] : contractChanges(baseline, subject, source.id);
    /** @type {import('../comparison/contract-changes.js').ContractChange[]} */
    const metadata = metadataChanges(baseline, subject, source.id).map(change => ({
      ...change,
      beforePointer: change.pointer,
      afterPointer: change.pointer
    }));
    const security = securityChanges(baseline, subject, source.id);
    const remaining = coverageChanges(before, after, source.id, [...wire, ...metadata]);
    for (const change of [...wire, ...metadata, ...security, ...remaining]) {
      if (change.excluded) continue;
      if (change.value.compatibility === 'unknown' && change.value.scope === 'api') partial = true;
      add(change);
    }
    if (partial)
      issues.push({
        scope: 'api',
        code: 'COMPATIBILITY_COVERAGE_PARTIAL',
        level: 'warning',
        message: '具体未证明的变化已列为 REVIEW 并附位置；不能以无 BREAKING 宣告整体兼容。'
      });
    if (findings.some(finding => !finding.locations.before || !finding.locations.after))
      issues.push({
        scope: 'report',
        code: 'ORIGINAL_LOCATION_PARTIAL',
        level: 'info',
        message: '部分增删或历史输入缺少原始位置映射；对应 location 保留 null，不伪造来源。'
      });
  }

  const profileBase = {
    normalizerVersion,
    ruleSetVersion,
    engine,
    generator: null
  };
  const profile = { ...profileBase, analysisProfileSha256: sha256(stableJSON(profileBase)) };
  // Include the actual engine/profile in ids, never raw engine text, source URLs or temporary paths.
  for (const finding of findings)
    finding.id = sha256(
      stableJSON({
        inputs,
        fact: finding.id,
        operations: finding.operationKeys,
        profile: profile.analysisProfileSha256
      })
    );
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
    engineEvidence,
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
  report.analysis.status = [report.analysis.api, report.analysis.client, report.analysis.servers].includes('failed')
    ? 'failed'
    : [report.analysis.api, report.analysis.client, report.analysis.servers].includes('partial')
      ? 'partial'
      : 'complete';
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
        : counts.REVIEW || ['partial', 'failed'].includes(report.analysis.status)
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
  validateReportSemantics(/** @type {import('./report-types.js').ChangeReport} */ (report));
}
