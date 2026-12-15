import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { streamProject } from '../fixtures/runtime/stream-generated-v3.mjs';
import { assertGeneratedIntegrity, verifyGeneratedUsage } from '../fixtures/cli/usage/generator-integrity-v3.mjs';
import { withProjection } from '../fixtures/cli/generation/projection-generated-v3.mjs';
import { nestedSpec, nestedResponse } from '../fixtures/cli/generation/nested-projection-v3.mjs';
import { compileProjection } from '../../ae/src/cli/projection/unwrap-plan.js';
import { projectResponse } from '../../ae/dist/client/core/projection/projection.js';
for (const version of ['3.1.0', '3.0.3'])
  test(`actual ${version} nested union/optional/null map correlation and HTTP delivery`, () =>
    withProjection(async f => {
      const project = await streamProject(nestedSpec(version), { response: nestedResponse });
      try {
        const generated = await project.generate();
        await assertGeneratedIntegrity(project.root, generated, { push: project.loaded.canonical });
        await verifyGeneratedUsage(project.root, 'nested-projection-usage.ts.txt');
        await verifyGeneratedUsage(project.root, 'nested-projection-usage.ts.txt', [], {
          exactOptionalPropertyTypes: true
        });
        const { createGeneratedApi } = await import(pathToFileURL(path.join(project.root, 'src/api/factory.ts')).href);
        const api = createGeneratedApi(await f.create()).push.checks;
        f.bodies.set('union', { data: { value: 'fixture', kind: 's' } });
        f.bodies.set('optional', {});
        f.bodies.set('nullable', { data: null });
        assert.deepEqual(await api.union(), { item: 'fixture', kind: 's' });
        const absent = await api.optional();
        assert.deepEqual(Object.keys(absent), ['item', 'kind']);
        assert.equal(absent.item, undefined);
        assert.equal(absent.kind, undefined);
        assert.deepEqual(await api.nullable(), { item: null, kind: null });
        f.bodies.set('union', { data: { value: 7, kind: 'n' } });
        const full = await api.union({ withResponse: true });
        assert.equal(full.body.data.value, 7);
        assert.deepEqual(full.data, { item: 7, kind: 'n' });
        f.bodies.set('deep', { data: { header: 'fixture' } });
        assert.deepEqual(await api.deep(), { item: undefined, kind: undefined, header: 'fixture' });
        f.bodies.set('numeric', { data: { 0: { kind: 's', value: 'zero' } } });
        assert.deepEqual(await api.numeric(), { item: 'zero', kind: 's' });
        f.bodies.set('whole', {});
        const whole = await api.whole({ withResponse: true });
        assert.equal(whole.data.body, whole.body);
        assert.equal(whole.data.kind, undefined);
        f.bodies.set('independent', { data: { left: { kind: 's', value: 'left' }, right: { kind: 'n', value: 9 } } });
        assert.deepEqual(await api.independent(), { left: 'left', leftKind: 's', right: 9, rightKind: 'n' });
      } finally {
        await project.dispose();
      }
    }));
test('nested map product is bounded before TypeScript instantiation', () => {
  const choice = {
    oneOf: [
      { type: 'object', required: ['value', 'kind'], properties: { value: { type: 'string' }, kind: { const: 's' } } },
      { type: 'object', required: ['value', 'kind'], properties: { value: { type: 'number' }, kind: { const: 'n' } } }
    ]
  };
  const compile = size => {
    const properties = Object.fromEntries(Array.from({ length: size }, (_, i) => ['n' + i, choice]));
    const schema = { type: 'object', required: Object.keys(properties), properties };
    const map = Object.fromEntries(Object.keys(properties).map(key => [key, '/' + key + '/value']));
    return compileProjection({ openapi: '3.1.0' }, schema, [{ when: { always: true }, map }], 'fixture', {}, undefined);
  };
  assert.ok(compile(7).plan);
  assert.throws(
    () => compile(8),
    error => error.diagnostic.code === 'UNWRAP_UNSUPPORTED' && error.message.includes('128')
  );
});
test('shared nullable intermediate propagates null together and preserves the raw object', () => {
  const data = {
    type: ['object', 'null'],
    properties: { a: { type: 'string' }, b: { type: 'number' } },
    required: ['a', 'b']
  };
  const schema = { type: 'object', properties: { data }, required: ['data'] };
  const { plan } = compileProjection(
    { openapi: '3.1.0' },
    schema,
    [{ when: { always: true }, map: { a: '/data/a', b: '/data/b' } }],
    'fixture',
    {},
    undefined
  );
  const body = { data: null };
  assert.deepEqual(projectResponse(body, plan), { a: null, b: null });
  assert.deepEqual(body, { data: null });
  assert.throws(() => projectResponse({ data: {} }, plan));
});
test('128 correlated branches actually generate and compile in a strict host', async () => {
  const choice = {
    oneOf: [{ type: 'string' }, { type: 'number' }].map(value => ({
      type: 'object',
      properties: { value },
      required: ['value']
    }))
  };
  const properties = Object.fromEntries(Array.from({ length: 7 }, (_, i) => ['n' + i, choice]));
  const schema = { type: 'object', properties, required: Object.keys(properties) };
  const spec = {
    openapi: '3.1.0',
    info: { title: 'projection budget', version: '1' },
    paths: {
      '/budget': {
        get: {
          operationId: 'budget',
          tags: ['checks'],
          responses: {
            200: { description: '128 branches', content: { 'application/json': { schema } } }
          }
        }
      }
    }
  };
  const map = Object.fromEntries(Object.keys(properties).map(key => [key, '/' + key + '/value']));
  const project = await streamProject(spec, { response: { unwrap: [{ when: { always: true }, map }] } });
  try {
    const generated = await project.generate();
    await assertGeneratedIntegrity(project.root, generated, { push: project.loaded.canonical });
    await verifyGeneratedUsage(project.root, 'projection-budget-usage.ts.txt', [], {
      exactOptionalPropertyTypes: true
    });
  } finally {
    await project.dispose();
  }
});
