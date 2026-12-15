import test from 'node:test';
import { e17Cases } from '../fixtures/cli/comparison/e17-cases-v3.mjs';
import { e17MatrixCase } from '../fixtures/cli/comparison/e17-matrix-v3.mjs';
import assert from 'node:assert/strict';
import { reportPair } from '../fixtures/cli/comparison/direction-v3.mjs';
import { createChangeReport } from '../../ae/src/cli/reports/change-report.js';
for (const version of ['2.0', '3.0.3', '3.1.0']) {
  test(`E17 Swagger/OAS ${version} fixed contract matrix`, async t => {
    for (const item of e17Cases(version)) await t.test(item.id, () => e17MatrixCase(item));
  });
}
test('F23 host operation auth override cannot downgrade the upstream security tightening report', async () => {
  const item = e17Cases('3.1.0').find(item => item.id === 'F23');
  await reportPair(item.before, item.after, async ({ baseline, subject, source, report }) => {
    const overridden = {
      ...source,
      operationPolicy: { 'POST /input': { auth: 'none' }, 'GET /output': { auth: 'none' } }
    };
    assert.deepEqual(await createChangeReport(baseline, subject, overridden), report);
    assert.ok(
      report.findings.some(finding => finding.ruleId === 'SECURITY_TIGHTENED' && finding.severity === 'BREAKING')
    );
  });
});
