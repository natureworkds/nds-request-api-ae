import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { compileProjection } from '../../ae/src/cli/projection/unwrap-plan.js';
import { projectResponse } from '../../ae/dist/client/core/projection/projection.js';
const samples = JSON.parse(
  await readFile(new URL('../../docs/development/request-api-ae-response.examples.json', import.meta.url))
);
for (const sample of samples.runtime)
  test(`${sample.id} ${sample.label}`, () => {
    const { plan } = compileProjection(
      { openapi: '3.1.0' },
      sample.bodySchema,
      sample.response.unwrap,
      'fixture',
      {},
      undefined
    );
    assert.ok(plan);
    const body = sample.rawBodyJson ? JSON.parse(sample.rawBodyJson) : structuredClone(sample.body),
      original = structuredClone(body);
    if (sample.expected.errorCode) assert.throws(() => projectResponse(body, plan));
    else {
      const result = projectResponse(body, plan);
      if (sample.expected.resultState) assert.equal(result, sample.expected.resultState === 'null' ? null : undefined);
      if ('result' in sample.expected) assert.deepEqual(result, sample.expected.result);
      if (sample.expected.resultOwnKeys) assert.deepEqual(Object.keys(result), sample.expected.resultOwnKeys);
      for (const key of sample.expected.undefinedKeys ?? []) {
        assert.ok(Object.hasOwn(result, key));
        assert.equal(result[key], undefined);
      }
      for (const key of sample.expected.ownKeys ?? []) assert.ok(Object.hasOwn(result, key));
      if (sample.expected.prototypeUnchanged) assert.equal(Object.getPrototypeOf(result), Object.prototype);
      assert.deepEqual(body, original);
    }
  });
test('a null-only union branch never accepts a malformed non-null object', () => {
  const schema = {
    anyOf: [{ type: 'object', required: ['data'], properties: { data: { type: 'string' } } }, { type: 'null' }]
  };
  const { plan } = compileProjection(
    { openapi: '3.1.0' },
    schema,
    [{ when: { hasProperties: ['data'] }, path: '/data' }],
    'fixture',
    {},
    undefined
  );
  assert.throws(() => projectResponse({}, plan));
  assert.equal(projectResponse(null, plan), null);
});
