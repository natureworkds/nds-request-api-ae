import test from 'node:test';
import assert from 'node:assert/strict';
import { directionSpec, reportPair, mutateModel, ref, json } from '../fixtures/cli/comparison/direction-v3.mjs';
import { createChangeReport, validateChangeReport, finalizeReport } from '../../ae/src/cli/reports/change-report.js';
import { renderReports } from '../../ae/src/cli/commands/command-output.js';
const has = (report, rule, severity, direction) =>
  assert.ok(
    report.findings.some(
      finding =>
        finding.ruleId === rule && finding.severity === severity && (!direction || finding.direction === direction)
    ),
    JSON.stringify(report, null, 2)
  );
const object = required => ({ type: 'object', required, properties: { id: { type: 'string' } } });
test('F03–F16 directional required/nullable/enum/numeric pairs execute actual source pipeline/native engine', async t => {
  const pairs = [
    ['required', object(['id']), object([]), 'REQUEST_REQUIRED_RELAXED', 'RESPONSE_REQUIRED_LOST'],
    [
      'enum',
      { type: 'string', enum: ['A', 'B'] },
      { type: 'string', enum: ['A'] },
      'REQUEST_DOMAIN_NARROWED',
      'RESPONSE_DOMAIN_NARROWED'
    ],
    [
      'minimum',
      { type: 'number', minimum: 0 },
      { type: 'number', minimum: 1 },
      'REQUEST_DOMAIN_NARROWED',
      'RESPONSE_DOMAIN_NARROWED'
    ],
    [
      'nullable31',
      { type: ['string', 'null'] },
      { type: 'string' },
      'REQUEST_DOMAIN_NARROWED',
      'RESPONSE_DOMAIN_NARROWED'
    ],
    [
      'nullable30',
      { type: 'string', nullable: true },
      { type: 'string' },
      'REQUEST_DOMAIN_NARROWED',
      'RESPONSE_DOMAIN_NARROWED'
    ]
  ];
  for (const [label, old, next, requestRule, responseRule] of pairs)
    for (const reverse of [false, true])
      for (const name of ['Input', 'Output'])
        await t.test(`${label}/${name}/${reverse ? 'reverse' : 'forward'}`, async () => {
          const direction = name === 'Input' ? 'request' : 'response';
          const severity =
            label === 'required'
              ? (name === 'Input') !== reverse
                ? 'INFO'
                : 'BREAKING'
              : (name === 'Input') !== reverse
                ? 'BREAKING'
                : 'INFO';
          const rule =
            label === 'required'
              ? direction === 'request'
                ? reverse
                  ? 'REQUEST_REQUIRED_ADDED'
                  : requestRule
                : reverse
                  ? 'RESPONSE_REQUIRED_STRENGTHENED'
                  : responseRule
              : direction === 'request'
                ? reverse
                  ? 'REQUEST_DOMAIN_WIDENED'
                  : requestRule
                : reverse
                  ? 'RESPONSE_DOMAIN_WIDENED'
                  : responseRule;
          const { report } = await reportPair(
            ...mutateModel(name, reverse ? next : old, reverse ? old : next, label === 'nullable30' ? '3.0.3' : '3.1.0')
          );
          has(report, rule, severity, direction);
          assert.equal(report.analysis.api, 'complete');
          assert.equal(report.findings.filter(finding => finding.scope === 'api').length, 1);
          assert.match(report.profile.ruleSetVersion, /^ae-compat\/1\.4\.0\+[a-f0-9]{16}$/u);
        });
});
test('F01/F02 defaults never satisfy required; newly added operation is not an old-operation break', async () => {
  const before = directionSpec(),
    after = structuredClone(before);
  before.components.schemas.Input = { type: 'object', properties: {} };
  after.components.schemas.Input = {
    type: 'object',
    required: ['tenant'],
    properties: { tenant: { type: 'string', default: 'fixture' } }
  };
  const { report } = await reportPair(before, after);
  has(report, 'REQUEST_REQUIRED_ADDED', 'BREAKING');
  const added = structuredClone(before);
  added.paths['/new'] = {
    post: {
      operationId: 'newInput',
      requestBody: after.paths['/input'].post.requestBody,
      responses: { 204: { description: 'empty' } }
    }
  };
  added.components.schemas.Input = before.components.schemas.Input;
  const result = (await reportPair(before, added)).report;
  has(result, 'OPERATION_ADDED', 'INFO');
  assert.equal(result.summary.counts.BREAKING, 0);
});
test('F17/F18 shared physical facts aggregate operations separately by direction; unused components have no operation break', async () => {
  const before = directionSpec(),
    after = structuredClone(before);
  for (const spec of [before, after]) {
    spec.paths['/input'].post.requestBody.content = json(ref('Output'));
    spec.paths['/second'] = structuredClone(spec.paths['/output']);
    spec.paths['/second'].get.operationId = 'getSecond';
  }
  after.components.schemas.Output.enum.push('C');
  after.components.schemas.Unused = { type: 'number' };
  const { report } = await reportPair(before, after);
  has(report, 'REQUEST_DOMAIN_WIDENED', 'INFO', 'request');
  const response = report.findings.filter(finding => finding.ruleId === 'RESPONSE_DOMAIN_WIDENED');
  assert.equal(response.length, 1);
  assert.deepEqual(response[0].operationKeys, ['GET /output', 'GET /second']);
  assert.equal(response[0].locations.after.pointer, '/components/schemas/Output'); // Recorded upstream object, never a fabricated scalar mapping.
  assert.equal(response[0].evidence.changes[0].afterPointer, '/components/schemas/Output/enum');
  has(report, 'UNUSED_COMPONENT_CHANGED', 'INFO');
  assert.equal(report.summary.affectedOperationCount, 3);
  assert.equal(report.analysis.api, 'complete');
});
test('F19/F20 optional property removal and additionalProperties use effective object constraints', async () => {
  const old = { type: 'object', properties: { p: { type: 'string' } } },
    next = { type: 'object', properties: {} };
  has(
    (await reportPair(...mutateModel('Output', old, next))).report,
    'PROPERTY_CONSTRAINT_CHANGED',
    'BREAKING',
    'response'
  );
  has(
    (await reportPair(...mutateModel('Input', old, { ...old, additionalProperties: false }))).report,
    'PROPERTY_CONSTRAINT_CHANGED',
    'BREAKING',
    'request'
  );
  has(
    (await reportPair(...mutateModel('Input', { ...old, additionalProperties: false }, old))).report,
    'PROPERTY_CONSTRAINT_CHANGED',
    'INFO',
    'request'
  );
});
test('F21/F22 unproved compositions/cycles/extensions stay located REVIEW; allOf witnesses are checked as conjunctions', async () => {
  const { report } = await reportPair(
    ...mutateModel(
      'Output',
      { oneOf: [{ type: 'string' }, { type: 'number' }] },
      { oneOf: [{ type: 'string' }, { type: 'integer' }] }
    )
  );
  has(report, 'SCHEMA_SEMANTICS_REVIEW', 'REVIEW');
  assert.equal(report.analysis.api, 'partial');
  const before = directionSpec(),
    after = structuredClone(before);
  before.components.schemas.Output = {
    type: 'object',
    properties: { next: ref('Output'), value: { type: 'string', enum: ['A'] } }
  };
  after.components.schemas.Output = structuredClone(before.components.schemas.Output);
  after.components.schemas.Output.properties.value.enum.push('B');
  const cycle = (await reportPair(before, after)).report;
  has(cycle, 'RESPONSE_DOMAIN_WIDENED', 'BREAKING');
  after.paths['/output'].get['x-private-wire-rule'] = 'changed';
  const unknown = (await reportPair(before, after)).report;
  has(unknown, 'UNCLASSIFIED_CONTRACT_CHANGE', 'REVIEW');
  assert.ok(unknown.findings.some(finding => finding.locations.after?.pointer.endsWith('/get')));
});
test('F07 null is not admitted by nullable when enum excludes it; cancelled bounds do not manufacture BREAKING', async () => {
  const { report } = await reportPair(
    ...mutateModel('Input', { type: 'string', nullable: true, enum: ['A'] }, { type: 'string', enum: ['A'] }, '3.0.3')
  );
  assert.equal(report.summary.counts.BREAKING, 0);
  assert.equal(report.analysis.api, 'complete');
  const constrained = (
    await reportPair(
      ...mutateModel('Input', { type: 'integer', enum: [10], minimum: 0 }, { type: 'integer', enum: [10], minimum: 1 })
    )
  ).report;
  assert.equal(constrained.summary.counts.BREAKING, 0);
});
test('F27/F28 status exact/range/default coverage is assessed before new/withdrawn status severity', async () => {
  const before = directionSpec(),
    after = structuredClone(before);
  before.paths['/output'].get.responses = { '2XX': before.paths['/output'].get.responses[200] };
  after.paths['/output'].get.responses = {
    '2XX': structuredClone(before.paths['/output'].get.responses['2XX']),
    201: structuredClone(before.paths['/output'].get.responses['2XX'])
  };
  assert.equal((await reportPair(before, after)).report.summary.counts.BREAKING, 0);
  after.paths['/output'].get.responses[400] = { description: 'new error', content: json({ type: 'string' }) };
  has((await reportPair(before, after)).report, 'RESPONSE_VARIANT_CHANGED', 'BREAKING');
});
test('report v1 semantics reject corruption; partial empty results cannot say no-breaking-detected; L2 shows impacts/actions/positions', async () => {
  await reportPair(
    ...mutateModel('Input', { type: 'string' }, { type: 'number' }),
    ({ report, baseline, subject, source }) => {
      const corrupt = structuredClone(report);
      corrupt.summary.counts.BREAKING++;
      assert.throws(
        () => validateChangeReport(corrupt),
        error => error.diagnostic.code === 'CHANGE_REPORT_INVALID'
      );
      const corrupt2 = structuredClone(report);
      corrupt2.findings[0].compatibility = 'compatible';
      assert.throws(
        () => validateChangeReport(corrupt2),
        error => error.diagnostic.code === 'CHANGE_REPORT_INVALID'
      );
      const partial = structuredClone(report);
      partial.findings = [];
      partial.analysis.api = 'partial';
      assert.equal(finalizeReport(partial).summary.conclusion, 'review');
      const text = renderReports([report], 'text');
      for (const marker of ['impact:', 'UPDATE_INPUT:', 'before:', 'after:', 'canonical change type:'])
        assert.ok(text.includes(marker));
      return createChangeReport(baseline, subject, source).then(repeated => assert.deepEqual(repeated, report));
    }
  );
});
