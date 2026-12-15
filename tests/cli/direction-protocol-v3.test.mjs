import test from 'node:test';
import assert from 'node:assert/strict';
import { directionSpec, reportPair, mutateModel } from '../fixtures/cli/comparison/direction-v3.mjs';
import { sourceFixture, spec as externalSpec } from '../fixtures/cli/generation/canonical-source-v3.mjs';
import { createChangeReport } from '../../ae/src/cli/reports/change-report.js';
import { compareContracts } from '../../ae/src/cli/comparison/comparison-engine.js';
import { accepts, samples } from '../../ae/src/cli/comparison/schema-value.js';
const finding = (report, rule, severity) =>
  assert.ok(
    report.findings.some(item => item.ruleId === rule && item.severity === severity),
    JSON.stringify(report, null, 2)
  );
function secured() {
  const spec = directionSpec();
  spec.components.securitySchemes = {
    bearer: { type: 'http', scheme: 'bearer' },
    key: { type: 'apiKey', in: 'header', name: 'X-API-Key' },
    oauth: {
      type: 'oauth2',
      flows: { clientCredentials: { tokenUrl: 'https://auth.invalid/token', scopes: { read: 'read', write: 'write' } } }
    }
  };
  spec.security = [{ bearer: [] }, { key: [] }];
  return spec;
}
test('F23/F24 full DNF tightening/relaxing, anonymous/redundant OR branches, scopes and incomparable replacement', async t => {
  const cases = [
    [[{ bearer: [] }, { key: [] }], [{ bearer: [], key: [] }], 'SECURITY_TIGHTENED', 'BREAKING'],
    [[{ bearer: [], key: [] }], [{ bearer: [] }, { key: [] }], 'SECURITY_RELAXED', 'REVIEW'],
    [[{}, { oauth: ['read'] }], [{ oauth: ['read'] }], 'SECURITY_TIGHTENED', 'BREAKING'],
    [[{ oauth: ['read'] }], [{ oauth: ['read', 'write'] }], 'SECURITY_TIGHTENED', 'BREAKING'],
    [[{ bearer: [] }], [{ key: [] }], 'SECURITY_TIGHTENED', 'BREAKING']
  ];
  for (const [a, b, rule, severity] of cases)
    await t.test(rule + '/' + JSON.stringify(a), async () => {
      const before = secured(),
        after = secured();
      before.security = a;
      after.security = b;
      const { report } = await reportPair(before, after);
      finding(report, rule, severity);
      assert.ok(
        report.findings
          .filter(item => item.direction === 'security')
          .every(item => item.locations.before.pointer === '' && item.locations.after.pointer === '')
      );
    });
  const before = secured(),
    after = secured();
  before.security = [{ bearer: [] }, { bearer: [], key: [] }];
  after.security = [{ bearer: [] }];
  assert.equal(
    (await reportPair(before, after)).report.findings.filter(item => item.direction === 'security').length,
    0
  );
});
test('F25/F26 API-key wire location changes break; identical renamed protocol only reviews resolver binding', async () => {
  const before = secured(),
    after = secured();
  before.security = after.security = [{ key: [] }];
  after.components.securitySchemes.key.in = 'query';
  finding((await reportPair(before, after)).report, 'SECURITY_SCHEME_CHANGED', 'BREAKING');
  const renamed = structuredClone(before);
  renamed.components.securitySchemes.newKey = renamed.components.securitySchemes.key;
  delete renamed.components.securitySchemes.key;
  renamed.security = [{ newKey: [] }];
  const { report } = await reportPair(before, renamed);
  finding(report, 'CLIENT_BINDING_CHANGED', 'REVIEW');
  assert.equal(report.summary.counts.BREAKING, 0);
  assert.equal(report.analysis.api, 'complete');
});
test('F37 OAS3.0 required readOnly/writeOnly projection is contextual; OAS3.1 annotations are not silently projected', async () => {
  const old = { type: 'object', required: ['id'], properties: { id: { type: 'string', readOnly: true } } };
  const next = { type: 'object', required: ['id'], properties: { id: { type: 'string' } } };
  const request = (await reportPair(...mutateModel('Input', old, next, '3.0.3'))).report;
  finding(request, 'REQUEST_DOMAIN_NARROWED', 'BREAKING');
  assert.equal((await reportPair(...mutateModel('Output', old, next, '3.0.3'))).report.summary.counts.BREAKING, 0);
  const annotated = (await reportPair(...mutateModel('Input', old, next))).report;
  finding(annotated, 'SCHEMA_SEMANTICS_REVIEW', 'REVIEW');
  assert.equal(annotated.analysis.api, 'partial');
});
test('Swagger2 conversion retains directional schema evidence and original definitions location', async () => {
  const before = {
    swagger: '2.0',
    info: { title: 'Directional Swagger fixture', version: '1' },
    paths: {
      '/input': {
        post: {
          operationId: 'sendInput',
          parameters: [{ in: 'body', name: 'body', required: true, schema: { $ref: '#/definitions/Input' } }],
          responses: { 204: { description: 'empty' } }
        }
      }
    },
    definitions: { Input: { type: 'string', enum: ['A', 'B'] } }
  };
  const after = structuredClone(before);
  after.definitions.Input.enum = ['A'];
  const { report } = await reportPair(before, after);
  finding(report, 'REQUEST_DOMAIN_NARROWED', 'BREAKING');
  assert.ok(report.findings.some(item => item.locations.after?.pointer === '/definitions/Input'));
});
test('model descriptions are INFO; operation description/examples are excluded; unknown extensions are not excluded', async () => {
  const before = directionSpec(),
    after = structuredClone(before);
  after.paths['/output'].get.description = 'excluded';
  after.components.schemas.Output.example = 'private-example-must-not-be-reported';
  let report = (await reportPair(before, after)).report;
  assert.equal(report.summary.counts.BREAKING, 0);
  // Examples are retained canonically, but excluded by the compatibility view and schema rule.
  assert.ok(!JSON.stringify(report).includes('private-example-must-not-be-reported'));
  after.components.schemas.Output.description = 'model docs';
  report = (await reportPair(before, after)).report;
  finding(report, 'MODEL_DOCUMENTATION_CHANGED', 'INFO');
  after.components.schemas.Output['x-unknown-codegen'] = true;
  report = (await reportPair(before, after)).report;
  finding(report, 'SCHEMA_SEMANTICS_REVIEW', 'REVIEW');
  assert.equal(report.analysis.api, 'partial');
});
test('F22 external schema changes point to the retained original document, without exposing temporary paths', async () =>
  sourceFixture(async ({ root, source, write, load }) => {
    const spec = externalSpec();
    spec.paths['/items'].get.responses[200].content['application/json'].schema = { $ref: './model.json#/Payload' };
    await write('root.json', spec);
    await write('model.json', { Payload: { type: 'string', enum: ['A'] } });
    const before = await load();
    await write('model.json', { Payload: { type: 'string', enum: ['A', 'B'] } });
    const after = await load();
    const report = await createChangeReport(before, after, source);
    finding(report, 'RESPONSE_DOMAIN_WIDENED', 'BREAKING');
    const item = report.findings.find(item => item.ruleId === 'RESPONSE_DOMAIN_WIDENED');
    assert.equal(item.locations.before.pointer, '/Payload');
    assert.equal(item.locations.after.pointer, '/Payload');
    assert.match(item.locations.after.documentId, /^ref:/u);
    assert.ok(!JSON.stringify(report).includes(root));
  }));
test('F35 native engine technical failure is not an empty compatibility success', async () => {
  const before = directionSpec(),
    after = structuredClone(before);
  after.paths['/output'].get.responses[200].content['application/json'].schema = { $ref: '#/missing' };
  await assert.rejects(compareContracts(before, after), error => error.diagnostic.code === 'COMPARISON_ENGINE_FAILED');
});
test('F36 set reorder is silent and no-body HTTP branches do not manufacture schema BREAKING', async () => {
  const huge = 'x'.repeat(128 * 1024);
  const frame = { doc: directionSpec(), sourceId: 'orders', pointer: '', value: { type: 'string', enum: [huge] } };
  assert.equal(accepts(frame, huge, 'request'), null); // Proof budget exhaustion is unknown, not invalid/compatible.
  assert.ok(!samples(frame, 'request').includes(huge));
  assert.equal(accepts({ ...frame, value: { type: 'object', enum: [{ payload: huge }] } }, {}, 'request'), null);
  const before = directionSpec(),
    after = structuredClone(before);
  after.components.schemas.Input.enum.reverse();
  assert.equal((await reportPair(before, after)).report.summary.counts.BREAKING, 0);
  assert.equal((await reportPair(before, after)).report.findings.length, 0);
  before.paths['/output'].head = before.paths['/output'].get;
  delete before.paths['/output'].get;
  const headAfter = structuredClone(before);
  headAfter.components.schemas.Output.enum.push('C');
  assert.equal((await reportPair(before, headAfter)).report.summary.counts.BREAKING, 0);
});
test('unused auth scheme is metadata; adding required response data forbidden by the old closed object is a property break', async () => {
  const before = directionSpec(),
    after = structuredClone(before);
  after.components.securitySchemes = { unused: { type: 'http', scheme: 'bearer' } };
  const report = (await reportPair(before, after)).report;
  finding(report, 'UNUSED_COMPONENT_CHANGED', 'INFO');
  assert.equal(report.summary.affectedOperationCount, 0);
  const old = { type: 'object', properties: {}, additionalProperties: false };
  const next = {
    type: 'object',
    required: ['id'],
    properties: { id: { type: 'string' } },
    additionalProperties: false
  };
  const changed = (await reportPair(...mutateModel('Output', old, next))).report;
  finding(changed, 'PROPERTY_CONSTRAINT_CHANGED', 'BREAKING');
  assert.ok(!changed.findings.some(item => item.ruleId === 'RESPONSE_REQUIRED_LOST'));
});
