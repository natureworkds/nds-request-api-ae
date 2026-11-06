import { fail } from './diagnostics.js';
import { sha256 } from './local-files.js';
import { stableJSON } from './source-normalize.js';
/** Cross-field validation is mandatory in addition to JSON Schema.
 * @param {import('./report-types.js').ChangeReport} report
 */
export function validateReportSemantics(report) {
  const counts = { BREAKING: 0, REVIEW: 0, INFO: 0 },
    ids = new Set();
  /** @param {boolean} condition */
  const check = condition => {
    if (!condition) fail('CHANGE_REPORT_INVALID', '变化报告跨字段事实不一致。', { stage: 'reporting' });
  };
  for (const finding of report.findings) {
    check(/^[a-f0-9]{64}$/u.test(finding.id));
    check(!ids.has(finding.id));
    ids.add(finding.id);
    counts[finding.severity]++;
    check(finding.severity !== 'BREAKING' || finding.compatibility === 'breaking');
    check(finding.compatibility !== 'unknown' || finding.severity === 'REVIEW');
    check(
      finding.ruleId !== 'OPERATION_ID_CHANGED' ||
        (finding.severity === 'REVIEW' && finding.compatibility === 'not-applicable')
    );
    check(equalSorted(finding.operationKeys));
    check(equalSorted(finding.generatedSymbols));
    for (const location of [finding.locations.before, finding.locations.after])
      if (location) check(location.pointer === '' || /^\/(?:[^~]|~[01])*$/u.test(location.pointer));
  }
  check(equalSorted(report.findings.map(finding => finding.id)));
  check(stableJSON(counts) === stableJSON(report.summary.counts));
  check(
    report.summary.affectedOperationCount === new Set(report.findings.flatMap(finding => finding.operationKeys)).size
  );
  const highest = counts.BREAKING ? 'BREAKING' : counts.REVIEW ? 'REVIEW' : counts.INFO ? 'INFO' : null;
  check(report.summary.highestSeverity === highest);
  const statuses = [report.analysis.api, report.analysis.client, report.analysis.servers];
  const status = statuses.includes('failed') ? 'failed' : statuses.includes('partial') ? 'partial' : 'complete';
  check(report.analysis.status === status);
  const compared = report.inputs.baseline !== null && report.kind !== 'baseline-generation';
  const conclusion = !compared
    ? 'not-compared'
    : counts.BREAKING
      ? 'breaking'
      : counts.REVIEW || status !== 'complete'
        ? 'review'
        : 'no-breaking-detected';
  check(report.summary.conclusion === conclusion);
  check(compared || report.analysis.api === 'not-applicable');
  check(report.codePreview !== null || report.analysis.client === 'not-requested');
  const { analysisProfileSha256, ...profile } = report.profile;
  check(analysisProfileSha256 === sha256(stableJSON(profile)));
  for (const file of report.codePreview?.files ?? []) {
    check(file.kind !== 'added' || (file.beforeSha256 === null && file.afterSha256 !== null));
    check(file.kind !== 'removed' || (file.beforeSha256 !== null && file.afterSha256 === null));
    check(file.kind !== 'modified' || (file.beforeSha256 !== null && file.afterSha256 !== null));
  }
  if (report.codePreview)
    check((report.codePreview.files.length === 0) === (report.codePreview.classification === null));
}
/** @param {string[]} values */
const equalSorted = values => stableJSON(values) === stableJSON([...new Set(values)].sort());
