import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { validateResponseConfig } from '../../ae/src/cli/sources/source-response-config.js';
import { compileProjection } from '../../ae/src/cli/projection/unwrap-plan.js';
import { operationProjections } from '../../ae/src/cli/generation/generator-projection.js';
import { operations } from '../../ae/src/cli/model/api-model.js';
import { globMatches } from '../../ae/src/cli/projection/unwrap-rules.js';
const samples = JSON.parse(
  await readFile(new URL('../../docs/development/request-api-ae-response.examples.json', import.meta.url))
);
for (const sample of samples.validStructure)
  test(`${sample.id} ${sample.label}`, () =>
    assert.doesNotThrow(() => validateResponseConfig(sample.input, '/sources/0/response')));
for (const sample of samples.invalidStructure)
  test(`${sample.id} ${sample.label}`, () =>
    assert.throws(
      () => validateResponseConfig(sample.input, '/sources/0/response'),
      e => e.diagnostic.code === 'UNWRAP_RULE_INVALID'
    ));
for (const sample of samples.semantic)
  test(`${sample.id} ${sample.label}`, () => {
    const execute = () => {
      validateResponseConfig(sample.response, '/sources/0/response');
      if (sample.resolvedExternalRoot)
        return compileProjection(
          { openapi: '3.1.0' },
          sample.resolvedExternalRoot,
          sample.response.unwrap,
          'fixture',
          {},
          undefined
        );
      const spec = {
        openapi: sample.inputVersion === 'Swagger2' ? '3.0.3' : '3.1.0',
        components: { schemas: sample.components },
        definitions: sample.definitions
      };
      const operation = {
        operationId: 'read',
        responses: { 200: { description: 'test', content: { 'application/json': { schema: sample.bodySchema } } } }
      };
      spec.paths = { '/read': { get: operation } };
      return operationProjections(
        spec,
        operations(spec, 'fixture')[0],
        { id: 'fixture', response: sample.response, operationPolicy: {} },
        undefined
      ).diagnostics[0];
    };
    if (sample.expected.errorCode) assert.throws(execute, e => e.diagnostic?.code === sample.expected.errorCode);
    else {
      const result = execute();
      assert.ok(result);
      if ('selectedRule' in sample.expected) assert.equal(result.selectedRule, sample.expected.selectedRule);
      if (sample.expected.plan === 'identity') assert.equal(result.selectedRule, null);
      if (sample.expected.shadowedRules) assert.deepEqual(result.shadowedRules, sample.expected.shadowedRules);
    }
  });
test('finite glob matches code points and literal regex symbols', () => {
  assert.equal(globMatches('R?', 'R😀'), true);
  assert.equal(globMatches('R?', 'R😀x'), false);
  assert.equal(globMatches('R\\*', 'R*'), true);
  assert.equal(globMatches('^R.*$', 'RUser'), false);
});
