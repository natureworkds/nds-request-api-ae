import test from 'node:test';
import assert from 'node:assert/strict';
import { canonicalize } from '../../ae/src/cli/sources/canonicalize.js';
import { stableJSON } from '../../ae/src/cli/sources/source-normalize.js';
import { localReferenceView } from '../../ae/src/cli/sources/source-references.js';
import { resolvePointer } from '../../ae/src/cli/model/schema-walk.js';
import { response, spec, sourceFixture } from '../fixtures/cli/generation/canonical-source-v3.mjs';

test('only recognized unordered collections change; ordered schema/auth/tag/data arrays stay intact and normalization is idempotent', async () =>
  sourceFixture(async ({ write, load }) => {
    const input = spec();
    input.tags = [{ name: 'z' }, { name: 'a' }];
    input.components = {
      securitySchemes: { one: { type: 'http', scheme: 'bearer' }, two: { type: 'apiKey', in: 'header', name: 'X-Key' } }
    };
    const operation = input.paths['/items'].get;
    operation.tags = ['z', 'a'];
    operation.security = [{ two: [] }, { one: [] }];
    operation.parameters = [
      { in: 'query', name: 'z', schema: { type: 'string' } },
      { in: 'query', name: 'a', schema: { type: 'string' } }
    ];
    const literal = {
      required: ['z', 'a'],
      parameters: [
        { in: 'query', name: 'z' },
        { in: 'query', name: 'a' }
      ],
      $ref: 'not-a-reference'
    };
    const schema = {
      type: 'object',
      required: ['z', 'a'],
      properties: {
        z: { enum: ['z', 'a'] },
        a: { type: 'string' },
        required: { type: 'object', required: ['z', 'a'] },
        parameters: { type: 'array', items: { type: 'string' } }
      },
      default: literal,
      examples: [literal],
      ui: { required: ['z', 'a'] },
      parameters: literal.parameters,
      oneOf: [{ required: ['z'] }, { required: ['a'] }]
    };
    operation.responses[200] = response(schema);
    await write('root.json', input);
    const loaded = await load();
    const output = loaded.canonical.paths['/items'].get;
    assert.deepEqual(
      output.parameters.map(value => value.name),
      ['a', 'z']
    );
    assert.deepEqual(
      loaded.canonical.tags.map(value => value.name),
      ['a', 'z']
    );
    assert.deepEqual(output.tags, ['z', 'a']);
    assert.deepEqual(output.security, operation.security);
    const normalized = output.responses[200].content['application/json'].schema;
    assert.deepEqual(normalized.required, ['a', 'z']);
    assert.deepEqual(normalized.properties.required.required, ['a', 'z']);
    for (const key of ['default', 'examples', 'ui', 'parameters', 'oneOf'])
      assert.deepEqual(normalized[key], schema[key], key);
    assert.deepEqual(normalized.properties.z.enum, ['z', 'a']);
    const again = canonicalize(loaded.canonical, loaded.locations, 'orders');
    assert.equal(stableJSON(again.canonical), stableJSON(loaded.canonical));
    assert.deepEqual(again.locations, loaded.locations);
    input.tags.reverse();
    operation.parameters.reverse();
    schema.required.reverse();
    schema.properties.required.required.reverse();
    await write('root.json', input);
    assert.equal((await load()).specSha256, loaded.specSha256);
  }));

test('parameter reordering rewrites genuine reference targets and preserves original positions', async () =>
  sourceFixture(async ({ write, load }) => {
    const input = spec();
    const operation = input.paths['/items'].get;
    operation.parameters = [
      {
        in: 'query',
        name: 'z',
        schema: { type: 'object', required: ['z', 'a'], properties: { value: { type: 'string' } } }
      },
      { in: 'query', name: 'a', schema: { type: 'integer' } }
    ];
    operation.responses[200] = response({ $ref: '#/paths/~1items/get/parameters/0/schema/properties/value' });
    const literalReference = { $ref: 'urn:nds-api:source:orders#/paths/~1items/get/parameters/0/schema' };
    const media = operation.responses[200].content['application/json'];
    media.example = literalReference;
    media.examples = { literal: { value: literalReference } };
    await write('root.json', input);
    const loaded = await load();
    const local = await localReferenceView(loaded.canonical, 'orders');
    const reference = local.paths['/items'].get.responses[200].content['application/json'].schema.$ref;
    assert.equal(reference, '#/paths/~1items/get/parameters/1/schema/properties/value');
    assert.equal(resolvePointer(local, reference).type, 'string');
    assert.equal(
      loaded.locations['/paths/~1items/get/parameters/1/schema/properties/value'].pointer,
      '/paths/~1items/get/parameters/0/schema/properties/value'
    );
    assert.deepEqual(loaded.canonical.paths['/items'].get.parameters[1].schema.required, ['a', 'z']);
    const coordinate = '/paths/~1items/get/parameters/0/schema/required/0';
    const nested = canonicalize(
      input,
      { [coordinate]: { documentId: 'source:orders', pointer: coordinate } },
      'orders'
    );
    assert.equal(nested.locations['/paths/~1items/get/parameters/1/schema/required/1'].pointer, coordinate);
    assert.deepEqual(local.paths['/items'].get.responses[200].content['application/json'].example, literalReference);
    assert.deepEqual(
      local.paths['/items'].get.responses[200].content['application/json'].examples.literal.value,
      literalReference
    );
  }));

test('schema-like extension and example payloads are opaque, including map extension entries', async () =>
  sourceFixture(async ({ write, load }) => {
    const input = spec();
    const data = {
      parameters: [
        { in: 'query', name: 'z' },
        { in: 'query', name: 'a' }
      ],
      schema: { required: ['z', 'a'] },
      content: { 'application/json': { schema: { required: ['z', 'a'] } } }
    };
    input.paths['x-data'] = data;
    input.paths['/items'].get.responses['x-data'] = data;
    input.components = { 'x-data': data, examples: { sample: { value: data } } };
    await write('root.json', input);
    const loaded = await load();
    assert.deepEqual(loaded.canonical.paths['x-data'], data);
    assert.deepEqual(loaded.canonical.paths['/items'].get.responses['x-data'], data);
    assert.deepEqual(loaded.canonical.components['x-data'], data);
    assert.deepEqual(loaded.canonical.components.examples.sample.value, data);
  }));

test('a value consumed both as schema and literal data keeps array positions conservatively', () => {
  const input = spec();
  input.components = { examples: { shared: { value: { type: 'object', required: ['z', 'a'] } } } };
  input.paths['/items'].get.responses[200] = response({
    $ref: 'urn:nds-api:source:orders#/components/examples/shared/value'
  });
  input.paths['/items'].get.parameters = [
    { in: 'query', name: 'z', schema: { type: 'string' } },
    { in: 'query', name: 'a', schema: { type: 'string' } }
  ];
  const result = canonicalize(input, {}, 'orders');
  assert.deepEqual(result.canonical, input);
  assert.ok(result.skippedCollections.length > 0);
});

test('URI fragments with literal percent/hash, pointer escaping and Unicode survive one decode', async () =>
  sourceFixture(async ({ write, load }) => {
    const input = spec();
    input.components = {
      schemas: {
        Root: {
          type: 'object',
          $defs: { 'Percent%25#中/B~C': { type: 'string' } },
          properties: { value: { $ref: '#/components/schemas/Root/$defs/Percent%2525%23%E4%B8%AD~1B~0C' } }
        }
      }
    };
    input.paths['/items'].get.responses[200] = response({ $ref: '#/components/schemas/Root' });
    await write('root.json', input);
    const loaded = await load();
    const local = await localReferenceView(loaded.canonical, 'orders');
    assert.equal(resolvePointer(local, local.components.schemas.Root.properties.value.$ref).type, 'string');
  }));

test('external identity is stable across discovery order and workspace directories, including recursive models', async () => {
  let first;
  for (const reverse of [false, true])
    await sourceFixture(async ({ write, load }) => {
      const input = spec();
      const schemas = { A: { $ref: './models.json#/$defs/A' }, B: { $ref: './other.json#/B' } };
      input.components = { schemas: reverse ? { B: schemas.B, A: schemas.A } : schemas };
      input.paths['/items'].get.responses[200] = response({ $ref: '#/components/schemas/A' });
      await write('root.json', input);
      await write('models.json', {
        $defs: {
          A: {
            type: 'object',
            required: ['z', 'a'],
            properties: { a: { type: 'string' }, z: { type: 'string' }, next: { $ref: '#/$defs/A' } }
          }
        }
      });
      await write('other.json', { B: { type: 'integer' } });
      const loaded = await load();
      assert.equal(loaded.referenceProfile, 'local-logical-uri-v2');
      assert.ok(
        loaded.dependencies
          .filter(value => value.documentId.startsWith('ref:'))
          .every(value => /^ref:[a-f0-9]{64}$/u.test(value.documentId))
      );
      if (first) {
        assert.equal(loaded.specSha256, first.specSha256);
        assert.deepEqual(
          loaded.dependencies.filter(value => value.documentId.startsWith('ref:')),
          first.dependencies.filter(value => value.documentId.startsWith('ref:'))
        );
        assert.notEqual(loaded.sourceSha256, first.sourceSha256);
      } else first = loaded;
    });
});

test('Swagger external component names and canonical bytes do not depend on discovery order', async () =>
  sourceFixture(async ({ write, load }) => {
    const input = {
      swagger: '2.0',
      info: { title: 'Swagger identity', version: '1' },
      paths: {
        '/a': {
          get: { operationId: 'getA', responses: { 200: { description: 'ok', schema: { $ref: '#/definitions/A' } } } }
        },
        '/b': {
          get: { operationId: 'getB', responses: { 200: { description: 'ok', schema: { $ref: '#/definitions/B' } } } }
        }
      },
      definitions: { A: { $ref: './models.json#/A' }, B: { $ref: './models.json#/B' } }
    };
    await write('models.json', { A: { type: 'string' }, B: { type: 'integer' } });
    await write('root.json', input);
    const first = await load();
    input.paths = { '/b': input.paths['/b'], '/a': input.paths['/a'] };
    input.definitions = { B: input.definitions.B, A: input.definitions.A };
    await write('root.json', input);
    const next = await load();
    assert.equal(next.specSha256, first.specSha256);
    assert.deepEqual(
      Object.keys(next.canonical.components.schemas).sort(),
      Object.keys(first.canonical.components.schemas).sort()
    );
    assert.ok(Object.keys(next.canonical.components.schemas).some(name => /^NdsExternal[a-f0-9]{64}$/u.test(name)));
  }));
