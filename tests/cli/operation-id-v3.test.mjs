import test from 'node:test';
import assert from 'node:assert/strict';
import { sourceFixture, spec, response } from '../fixtures/cli/generation/canonical-source-v3.mjs';
import { operations, resolvedObject } from '../../ae/src/cli/model/api-model.js';
import { resolveNames } from '../../ae/src/cli/model/api-names.js';
import { localReferenceView } from '../../ae/src/cli/sources/source-references.js';
import { fillOperationIds } from '../../ae/src/cli/model/operation-ids.js';
import { metadataChanges } from '../../ae/src/cli/reports/report-supplement.js';
const marker = 'x-nds-api-derived-operation-id';
const operation = () => ({ security: [], responses: { 200: response({ type: 'string' }) } });
const ids = canonical =>
  Object.fromEntries(operations(canonical, 'orders').map(item => [item.identity, item.operation.operationId]));
const rejected = code => error => error.diagnostic?.code === code;

test('canonical IDs use complete paths, public names use groups, existing IDs survive and raw input stays unchanged', async () =>
  sourceFixture(async ({ write, load, source }) => {
    const input = spec();
    input.paths = {};
    for (const group of ['orders', 'reports'])
      for (const end of ['page', '{id}'])
        input.paths[`/${group}/${end}`] = {
          get: {
            ...operation(),
            tags: [group],
            ...(end === '{id}'
              ? { parameters: [{ in: 'path', name: 'id', required: true, schema: { type: 'string' } }] }
              : {})
          }
        };
    input.paths['/orders/explicit'] = { post: { ...operation(), operationId: 'existingUsingPOST', tags: ['orders'] } };
    const original = structuredClone(input);
    await write('root.json', input);
    const loaded = await load();
    assert.deepEqual(input, original);
    assert.deepEqual(ids(loaded.canonical), {
      'POST /orders/explicit': 'existingUsingPOST',
      'GET /orders/page': 'getOrdersPage',
      'GET /orders/{id}': 'getOrdersById',
      'GET /reports/page': 'getReportsPage',
      'GET /reports/{id}': 'getReportsById'
    });
    const names = resolveNames(operations(loaded.canonical, 'orders'), source).effective;
    assert.deepEqual(names['GET /orders/page'], { group: 'orders', operation: 'getPage' });
    assert.deepEqual(names['GET /reports/page'], { group: 'reports', operation: 'getPage' });
    assert.equal(loaded.canonical.paths['/orders/explicit'].post[marker], undefined);
    assert.equal(loaded.operationIds.derived.length, 4);
    assert.equal(loaded.operationIds.profile, 'path-full-v1');
    assert.equal(loaded.locations['/paths/~1orders~1page/get/operationId'].pointer, '/paths/~1orders~1page/get');
    assert.equal((await load()).specSha256, loaded.specSha256);
    source.grouping = { by: 'single', aliases: {} };
    source.operationAliases = { 'GET /orders/page': 'ordersList' };
    assert.equal((await load()).specSha256, loaded.specSha256);
    input.paths['/earlier'] = { get: operation() };
    await write('root.json', input);
    const next = ids((await load()).canonical);
    for (const [key, id] of Object.entries(ids(loaded.canonical))) assert.equal(next[key], id);
  }));

test('true path-derived and declared-ID collisions fail before any automatic numbering', async () =>
  sourceFixture(async ({ write, load }) => {
    for (const declared of [false, true]) {
      const input = spec();
      delete input.paths['/items'].get.operationId;
      input.paths[declared ? '/other' : '/Items'] = {
        get: { ...operation(), ...(declared ? { operationId: 'getItems' } : {}) }
      };
      await write('root.json', input);
      await assert.rejects(
        load(),
        error => rejected('SOURCE_OPERATION_ID_CONFLICT')(error) && !!error.diagnostic.location.pointer
      );
      assert.equal(input.paths['/items'].get.operationId, undefined);
    }
  }));

test('upstream cannot forge derivation provenance, while literal marker data is preserved', async () =>
  sourceFixture(async ({ write, load }) => {
    const input = spec();
    input.paths['/items'].get[marker] = false;
    await write('root.json', input);
    await assert.rejects(load(), rejected('SOURCE_FIELD_RESERVED'));
    delete input.paths['/items'].get[marker];
    input.paths['/items'].get.responses[200].content['application/json'].example = { [marker]: true };
    await write('root.json', input);
    assert.deepEqual((await load()).canonical.paths['/items'].get.responses[200].content['application/json'].example, {
      [marker]: true
    });
  }));

test('Swagger2, OAS3.0 and custom JSON all use the shared fill step without losing their original input', async () =>
  sourceFixture(async ({ write, load }) => {
    const inputs = [
      {
        swagger: '2.0',
        info: { title: 'Swagger', version: '1' },
        paths: { '/items': { get: { responses: { 200: { description: 'ok', schema: { type: 'string' } } } } } }
      },
      { ...spec(), openapi: '3.0.3' },
      {
        ndsApi: 1,
        operations: {
          'GET /items': {
            responses: { 200: { kind: 'json', schema: { type: 'string' } } }
          }
        }
      }
    ];
    delete inputs[1].paths['/items'].get.operationId;
    for (const input of inputs) {
      await write('root.json', input);
      const loaded = await load();
      assert.equal(ids(loaded.canonical)['GET /items'], 'getItems');
      assert.equal(JSON.parse(loaded.raw.toString()).paths?.['/items']?.get?.operationId, undefined);
      assert.equal(loaded.operationIds.derived[0].operationKey, 'GET /items');
    }
  }));

test('shared Path Item refs receive separate route IDs; payload/schema/callback definitions remain referenced', async () =>
  sourceFixture(async ({ write, load }) => {
    const input = spec();
    input.paths = {
      '/orders/{id}': { $ref: '#/components/pathItems/Shared' },
      '/reports/{id}': { $ref: '#/components/pathItems/Shared' }
    };
    input.components = {
      pathItems: {
        Shared: {
          parameters: [{ in: 'path', name: 'id', required: true, schema: { type: 'string' } }],
          get: {
            ...operation(),
            callbacks: {
              update: { '{$request.query.callbackUrl}': { post: { ...operation(), operationId: 'callbackResult' } } }
            }
          }
        }
      }
    };
    await write('root.json', input);
    const loaded = await load();
    assert.deepEqual(ids(loaded.canonical), {
      'GET /orders/{id}': 'getOrdersById',
      'GET /reports/{id}': 'getReportsById'
    });
    assert.ok(loaded.canonical.paths['/orders/{id}'].$ref);
    assert.match(loaded.canonical.paths['/reports/{id}'].$ref, /\/pathitem-[a-f0-9]{64}$/u);
    const local = await localReferenceView(loaded.canonical, 'orders');
    const item = operations(local, 'orders').find(item => item.route.startsWith('/reports'));
    assert.equal(item.parameters[0].name, 'id');
    assert.ok(item.operation.responses[200].$ref);
    assert.equal(
      resolvedObject(local, item.operation.responses[200], 'orders').content['application/json'].schema.type,
      'string'
    );
    assert.ok(item.operation.callbacks.update.$ref);
    assert.equal(
      resolvedObject(local, item.operation.callbacks.update, 'orders')['{$request.query.callbackUrl}'].post.operationId,
      'callbackResult'
    );
    const derivedLocation = loaded.operationIds.derived.find(
      item => item.operationKey === 'GET /reports/{id}'
    ).location;
    assert.equal(derivedLocation.pointer, '/components/pathItems/Shared/get');
    assert.equal((await load()).specSha256, loaded.specSha256);
  }));

test('existing callback, webhook and unused reusable Path Item IDs reserve the canonical namespace', async () =>
  sourceFixture(async ({ write, load }) => {
    for (const kind of ['callback', 'webhook', 'reusable']) {
      const input = spec();
      delete input.paths['/items'].get.operationId;
      const inbound = { post: { ...operation(), operationId: 'getItems' } };
      if (kind === 'callback')
        input.paths['/items'].get.callbacks = { notify: { '{$request.query.callbackUrl}': inbound } };
      else if (kind === 'webhook') input.webhooks = { event: inbound };
      else input.components = { pathItems: { Unused: inbound } };
      await write('root.json', input);
      await assert.rejects(load(), rejected('SOURCE_OPERATION_ID_CONFLICT'));
    }
  }));

test('derived-to-backend origin changes are reported even if ID text is unchanged; adopted public name remains locked', async () =>
  sourceFixture(async ({ write, load, source }) => {
    const input = spec();
    input.paths = {
      '/orders/page': { get: { ...operation(), tags: ['orders'] } },
      '/orders/item': { get: { ...operation(), tags: ['orders'] } }
    };
    await write('root.json', input);
    const before = await load();
    const names = resolveNames(operations(before.canonical, 'orders'), source).effective;
    assert.equal(names['GET /orders/page'].operation, 'getPage');
    input.paths['/orders/page'].get.operationId = 'getOrdersPage';
    await write('root.json', input);
    const after = await load();
    assert.equal(after.canonical.paths['/orders/page'].get[marker], undefined);
    assert.ok(
      metadataChanges(before, after, 'orders').some(item => item.value.ruleId === 'OPERATION_ID_ORIGIN_CHANGED')
    );
    const naming = resolveNames(operations(after.canonical, 'orders'), source, names);
    assert.equal(naming.effective['GET /orders/page'].operation, 'getPage');
    assert.equal(naming.suggestions['GET /orders/page'].operation, 'getOrdersPage');
  }));

test('filling a frozen document never changes payload data that happens to contain operationId or tags', () => {
  const input = spec();
  delete input.paths['/items'].get.operationId;
  const payload = { operationId: 'payload', tags: ['b', 'a'], [marker]: false };
  input.paths['/items'].get.responses[200] = response({ type: 'object', default: payload });
  const copy = structuredClone(input),
    result = fillOperationIds(input, {}, 'orders');
  assert.deepEqual(input, copy);
  assert.deepEqual(
    result.canonical.paths['/items'].get.responses[200].content['application/json'].schema.default,
    payload
  );
});

test('context splitting preserves caller-owned methods and chooses an inline owner independently of route order', async () =>
  sourceFixture(async ({ write, load }) => {
    const input = spec();
    input.paths = {
      '/z': { get: operation() },
      '/a': { $ref: '#/paths/~1z', post: { ...operation(), operationId: 'providedPost' } }
    };
    await write('root.json', input);
    const first = await load();
    assert.deepEqual(ids(first.canonical), { 'GET /a': 'getA', 'POST /a': 'providedPost', 'GET /z': 'getZ' });
    assert.equal(first.canonical.paths['/z'].get.operationId, 'getZ');
    assert.equal(first.canonical.paths['/a'].post.operationId, 'providedPost');
    const local = await localReferenceView(first.canonical, 'orders');
    const fork = resolvedObject(local, local.paths['/a'], 'orders');
    assert.equal(fork.post.operationId, 'providedPost');
    assert.equal(fork.get.operationId, 'getA');
    input.paths = { '/a': input.paths['/a'], '/z': input.paths['/z'] };
    await write('root.json', input);
    assert.equal((await load()).specSha256, first.specSha256);
    input.paths['/a'].get = operation();
    await write('root.json', input);
    await assert.rejects(load(), rejected('SOURCE_PATH_ITEM_AMBIGUOUS'));
  }));
