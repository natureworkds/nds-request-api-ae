import assert from 'node:assert/strict';
import { reportPair } from './direction-v3.mjs';
import { e17Cases } from './e17-cases-v3.mjs';
import { sha256 } from '../../../../ae/src/cli/foundation/local-files.js';
import { stableJSON } from '../../../../ae/src/cli/sources/source-normalize.js';
import { validateChangeReport } from '../../../../ae/src/cli/reports/change-report.js';
export async function e17MatrixCase(item) {
  return reportPair(item.before, item.after, ({ report, baseline, subject }) => {
    validateChangeReport(report);
    assert.equal(report.reportVersion, 1);
    assert.equal(report.profile.engine.version, '1.15.0');
    if (item.rule)
      assert.ok(
        report.findings.some(
          finding =>
            finding.ruleId === item.rule &&
            finding.severity === item.severity &&
            (!item.direction || finding.direction === item.direction)
        ),
        `${item.id}/${item.version}: ${JSON.stringify(report)}`
      );
    if (item.noBreaking) assert.equal(report.summary.counts.BREAKING, 0, JSON.stringify(report));
    if (item.silent) assert.equal(report.findings.length, 0, JSON.stringify(report));
    if (item.breaking !== undefined)
      assert.equal(report.summary.counts.BREAKING > 0, item.breaking, `${item.id}/${item.version}`);
    if (item.partial !== undefined)
      assert.equal(report.analysis.api, item.partial ? 'partial' : 'complete', `${item.id}/${item.version}`);
    if (item.unused) assert.equal(report.summary.affectedOperationCount, 0);
    if (item.shared)
      assert.ok(report.findings.some(finding => finding.direction === 'request' && finding.severity === 'INFO'));
    if (item.severity === 'BREAKING')
      assert.ok(
        report.findings
          .filter(finding => finding.severity === 'BREAKING')
          .every(finding => finding.locations.before && finding.locations.after)
      );
    assert.ok(!JSON.stringify(report).includes('nds-api-compare-'));
    return {
      id: item.id,
      dialect: item.version,
      inputSha256: { before: sha256(stableJSON(item.before)), after: sha256(stableJSON(item.after)) },
      canonicalSha256: { before: baseline.specSha256, after: subject.specSha256 },
      profile: report.profile,
      analysis: report.analysis,
      summary: report.summary,
      findings: report.findings,
      serverDiagnostics: report.serverDiagnostics
    };
  });
}
export async function e17Matrix() {
  const result = [];
  for (const version of ['2.0', '3.0.3', '3.1.0'])
    for (const item of e17Cases(version)) result.push(await e17MatrixCase(item));
  return result;
}
