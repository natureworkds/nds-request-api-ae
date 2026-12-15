import test from 'node:test';
import assert from 'node:assert/strict';
import { compileProjection } from '../../ae/src/cli/projection/unwrap-plan.js';
import { projectResponse } from '../../ae/dist/client/core/projection/projection.js';
import { validateResponseConfig } from '../../ae/src/cli/sources/source-response-config.js';
const rule = { when: { hasProperties: ['data'] }, path: '/data' };
const object = properties => ({ type: 'object', properties });

test('OAS3.0 writeOnly ref is excluded from matching; OAS3.1 annotation keeps the declared field', () => {
  const schema = object({ data: { $ref: '#/components/schemas/Secret' } });
  const spec = { components: { schemas: { Secret: { type: 'string', writeOnly: true } } } };
  assert.equal(
    compileProjection({ ...spec, openapi: '3.0.3' }, schema, [rule], 'fixture', {}, undefined).selectedRule,
    null
  );
  assert.equal(
    compileProjection({ ...spec, openapi: '3.1.0' }, schema, [rule], 'fixture', {}, undefined).selectedRule,
    0
  );
});
test('closed allOf constraints are not overwritten and unknown earlier conditions never fall through', () => {
  const closed = { allOf: [object({ data: { type: 'string' } }), { type: 'object', additionalProperties: false }] };
  assert.throws(
    () =>
      compileProjection(
        { openapi: '3.1.0' },
        closed,
        [{ when: { always: true }, path: '/data' }],
        'fixture',
        {},
        undefined
      ),
    e => e.diagnostic.code === 'UNWRAP_UNSUPPORTED'
  );
  const conditional = { if: object({ kind: { const: 'x' } }), then: object({ data: { type: 'string' } }) };
  assert.throws(
    () =>
      compileProjection(
        { openapi: '3.1.0' },
        conditional,
        [rule, { when: { always: true }, path: '' }],
        'fixture',
        {},
        undefined
      ),
    e => e.diagnostic.code === 'UNWRAP_MATCH_INDETERMINATE'
  );
});
test('matching has no side effects from unused paths and later unknown conditions do not invalidate a selected rule', () => {
  const schema = object({ data: { type: 'number' } });
  const rules = [
    rule,
    { when: { schemaNamePattern: 'Never' }, path: '/missing' },
    { when: { always: true }, path: '' }
  ];
  const result = compileProjection({ openapi: '3.1.0' }, schema, rules, 'fixture', {}, undefined);
  assert.equal(result.selectedRule, 0);
  assert.deepEqual(result.shadowedRules, [2]);
  assert.equal(projectResponse({ data: 0 }, result.plan), 0);
});
test('only own data properties are readable and every projected map key is a safe own property', () => {
  const schema = JSON.parse(
    '{"type":"object","properties":{"__proto__":{"type":"number"},"constructor":{"type":"string"}},"required":["__proto__","constructor"]}'
  );
  const mapping = JSON.parse('{"__proto__":"/__proto__","constructor":"/constructor"}');
  const { plan } = compileProjection(
    { openapi: '3.1.0' },
    schema,
    [{ when: { always: true }, map: mapping }],
    'fixture',
    {},
    undefined
  );
  const body = JSON.parse('{"__proto__":1,"constructor":"fixture"}'),
    result = projectResponse(body, plan);
  assert.equal(Object.getPrototypeOf(result), Object.prototype);
  assert.equal(result.__proto__, 1);
  assert.equal(result.constructor, 'fixture');
  assert.throws(() => projectResponse(Object.create(body), plan));
  let reads = 0;
  const accessor = {
    get ['__proto__']() {
      reads++;
      return 1;
    },
    constructor: 'fixture'
  };
  assert.throws(() => projectResponse(accessor, plan));
  assert.equal(reads, 0);
});
test('source diagnostics include config rule pointer and selected-path budgets fail explicitly', () => {
  const response = { unwrap: [{ when: { always: true }, path: '/missing' }] };
  validateResponseConfig(response, '/sources/4/response');
  assert.throws(
    () =>
      compileProjection(
        { openapi: '3.1.0' },
        object({ data: { type: 'string' } }),
        response.unwrap,
        'fixture',
        { pointer: '/sources/4/response', documentId: 'nds-api.config.json' },
        undefined
      ),
    e => e.diagnostic.location.pointer === '/sources/4/response/unwrap/0'
  );
  const path = '/data'.repeat(65);
  assert.throws(
    () =>
      compileProjection(
        { openapi: '3.1.0' },
        object({ data: { type: 'string' } }),
        [{ when: { always: true }, path }],
        'fixture',
        {},
        undefined
      ),
    e => e.diagnostic.code === 'UNWRAP_UNSUPPORTED'
  );
});
test('recursive object schemas resolve only the finite selected path and never expand the full tree', () => {
  const node = object({ data: { type: 'number' }, next: { $ref: '#/components/schemas/Node' } });
  const spec = { openapi: '3.1.0', components: { schemas: { Node: node } } };
  const { plan } = compileProjection(
    spec,
    { $ref: '#/components/schemas/Node' },
    [{ when: { always: true }, path: '/next/next/data' }],
    'fixture',
    {},
    'Node'
  );
  assert.equal(projectResponse({ next: { next: { data: 3 } } }, plan), 3);
  assert.equal(projectResponse({}, plan), undefined);
});
test('later shadow analysis cannot consume the selected plan compilation budget', () => {
  const schema = object({ data: { type: 'number' } });
  const rules = Array.from({ length: 8300 }, () => rule);
  const result = compileProjection({ openapi: '3.0.3' }, schema, rules, 'fixture', {}, undefined);
  assert.equal(result.selectedRule, 0);
  assert.equal(projectResponse({ data: 1 }, result.plan), 1);
});
test('nested correlated map branches share one runtime path tree', () => {
  const variants = [
    object({ value: { type: 'string' }, kind: { const: 's' } }),
    object({ value: { type: 'number' }, kind: { const: 'n' } })
  ];
  const schema = object({ data: { oneOf: variants } });
  schema.required = ['data'];
  const rules = [{ when: { always: true }, map: { item: '/data/value', kind: '/data/kind' } }];
  const { plan } = compileProjection({ openapi: '3.1.0' }, schema, rules, 'fixture', {}, undefined);
  assert.deepEqual(projectResponse({ data: { value: 'one', kind: 's' } }, plan), { item: 'one', kind: 's' });
});
