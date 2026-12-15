import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { directionSpec, reportPair } from '../fixtures/cli/comparison/direction-v3.mjs';
import { validateChangeReport, finalizeReport } from '../../ae/src/cli/reports/change-report.js';
import { renderReports } from '../../ae/src/cli/commands/command-output.js';
import { sha256 } from '../../ae/src/cli/foundation/local-files.js';
const require = createRequire(new URL('../../ae/package.json', import.meta.url));
const { validator } = require('@exodus/schemasafe');
const schema = JSON.parse(await readFile(new URL('../../ae/src/cli/reports/change-report.schema.json', import.meta.url)));
const validateSchema = validator(schema);
const patch = (base, edits) => {
  const value = structuredClone(base);
  for (const edit of edits) {
    const tokens = edit.path
      .slice(1)
      .split('/')
      .map(token => token.replaceAll('~1', '/').replaceAll('~0', '~'));
    const key = tokens.pop(),
      parent = tokens.reduce((object, key) => object[key], value);
    if (edit.op === 'remove') delete parent[key];
    else {
      assert.equal(edit.op, 'replace');
      parent[key] = edit.value;
    }
  }
  return value;
};
test('E17 report v1 historical design fixtures retain seven schema positives, seventeen negatives and eight semantic negatives', async () => {
  const fixtures = JSON.parse(
    await readFile(new URL('../../docs/development/request-api-ae-change-report.examples.json', import.meta.url))
  );
  const reports = new Map(fixtures.schemaValidReports.map(item => [item.id, item.report]));
  assert.equal(reports.size, 7);
  for (const [id, report] of reports) assert.equal(validateSchema(report), true, id);
  const patched = item => patch(reports.get(item.baseReport), item.patch);
  for (const item of fixtures.schemaInvalidCases) assert.equal(validateSchema(patched(item)), false, item.id);
  for (const item of fixtures.semanticInvalidCases) {
    const report = patched(item);
    assert.equal(validateSchema(report), true, item.id);
    assert.throws(
      () => validateChangeReport(report),
      error => error.diagnostic.code === 'CHANGE_REPORT_INVALID',
      item.id
    );
  }
});
test('E17 eight cross-field mutations are rejected against actually valid native-engine reports, independently of fixture profile hashes', async () => {
  const before = directionSpec(),
    after = structuredClone(before);
  before.components.schemas.Input = { type: 'object', properties: { id: { type: 'string' } } };
  after.components.schemas.Input = { type: 'object', required: ['id'], properties: { id: { type: 'string' } } };
  const { report } = await reportPair(before, after);
  assert.equal(report.summary.counts.BREAKING, 1);
  const initial = await reportPair(before, before, async ({ subject, source }) =>
    (await import('../../ae/src/cli/reports/change-report.js')).createChangeReport(null, subject, source)
  );
  const fixtures = JSON.parse(
    await readFile(new URL('../../docs/development/request-api-ae-change-report.examples.json', import.meta.url))
  );
  for (const item of fixtures.semanticInvalidCases) {
    const base = item.baseReport === 'initial-pull' ? initial : report;
    validateChangeReport(base);
    const changed = patch(base, item.patch);
    assert.equal(validateSchema(changed), true, item.id);
    assert.throws(
      () => validateChangeReport(changed),
      error => error.diagnostic.code === 'CHANGE_REPORT_INVALID',
      item.id
    );
  }
});
test('E17 actual 120-finding report is deterministic, full JSON survives text folding, future codes/fields persist and unknown versions fail', async () => {
  const before = directionSpec();
  before.paths = {};
  for (let i = 0; i < 120; i++)
    before.paths['/items/' + i] = {
      get: { operationId: 'getItem' + i, summary: 'old', responses: { 204: { description: 'empty' } } }
    };
  const after = structuredClone(before);
  for (const item of Object.values(after.paths)) item.get.summary = 'updated';
  const { report } = await reportPair(before, after);
  assert.equal(report.findings.length, 120);
  assert.equal(report.summary.affectedOperationCount, 120);
  const json = renderReports([report], 'json');
  assert.equal(JSON.parse(json).findings.length, 120);
  assert.match(renderReports([report], 'text'), /shown 100 \/ total 120/u);
  after.paths = Object.fromEntries(Object.entries(after.paths).reverse());
  assert.deepEqual((await reportPair(before, after)).report, report);
  const future = structuredClone(report);
  future.findings[0] = {
    ...future.findings[0],
    id: sha256('future example'),
    ruleId: 'FUTURE_RULE',
    reasonCode: 'FUTURE_REASON',
    extension: { version: 'next' },
    actions: [{ code: 'FUTURE_ACTION', message: 'Read this diagnostic' }]
  };
  future.extraOptionalField = { preserved: true };
  finalizeReport(future);
  assert.deepEqual(JSON.parse(renderReports([future], 'json')), future);
  assert.match(renderReports([future], 'text'), /FUTURE_RULE|FUTURE_ACTION/u);
  future.reportVersion = 2;
  assert.throws(
    () => validateChangeReport(future),
    error => error.diagnostic.code === 'CHANGE_REPORT_INVALID'
  );
});
