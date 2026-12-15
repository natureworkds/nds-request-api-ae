import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { readFile, writeFile } from 'node:fs/promises';
import { mediaHost, mediaSpec, verifyMediaTypes } from '../fixtures/cli/generation/media-v3.mjs';
import { cliFixture } from '../fixtures/cli/workflow/cli-host-v3.mjs';
const options = variant => ({ headers: { 'x-fixture-variant': variant } });

test('formal CLI adopts the full media contract and regenerates the same types from a read-only baseline', async () =>
  cliFixture(async ({ root, invoke, capture, json }) => {
    await writeFile(path.join(root, 'orders.json'), JSON.stringify(mediaSpec()));
    const selected = ['--source', 'orders'];
    for (const command of ['pull', 'apply']) {
      const result = await invoke([command, ...selected]);
      assert.equal(result.code, 0, result.stderr);
    }
    const canonical = await json('.nds-api/baseline/orders/openapi.json');
    assert.equal(Object.keys(canonical.paths['/media'].get.responses[200].content).length, 4);
    const code = await readFile(path.join(root, 'src/api/orders/orders.ts'), 'utf8');
    for (const model of ['Item', 'Alternate', 'XmlModel']) assert.ok(code.includes(model));
    assert.match(code, /xmlField/u);
    const before = await capture();
    await writeFile(path.join(root, 'orders.json'), 'invalid live source');
    for (const flags of [['--preview'], []]) {
      const result = await invoke(['generate', ...selected, ...flags]);
      assert.equal(result.code, 0, result.stderr);
      assert.match(result.stdout, /code UNCHANGED;/u);
    }
    assert.deepEqual(await capture(), before);
  }));

test('actual Orval models preserve all media, status/body types, HTTP-empty and policy override semantics', async () =>
  mediaHost(async ({ project, api, read }) => {
    assert.equal((await verifyMediaTypes(project)).exitCode, 0);
    assert.match(await read('src/api/transport/transport.ts'), /xmlField/u);
    assert.equal((await api.getMedia()).id, 'fixture');
    const alternate = await api.getMedia({ ...options('alternate'), withResponse: true });
    assert.deepEqual(alternate.data, { label: 'alternate' });
    assert.equal(alternate.body, alternate.data);
    assert.equal(await api.getMedia(options('xml')), '<item>fixture</item>');
    assert.equal(await (await api.getMedia(options('binary'))).text(), 'fixture-bytes');
    assert.equal(await api.getEmpty(), undefined);
    assert.equal(await api.getReset(), undefined);
    assert.equal(await api.getHead(), undefined);
    assert.equal(await (await api.getDownload()).text(), 'fixture-bytes');
  }));

test('exact/range/default statuses and specific/type/global media precedence use the actual received response', async () =>
  mediaHost(async ({ api }) => {
    for (const variant of ['exact', 'range']) assert.equal(await api.getWild(options(variant)), 'fixture-text');
    assert.deepEqual(await api.getWild(options('global')), { id: 'fixture' });
    for (const [status, expected] of [
      [200, { id: 'fixture' }],
      [201, { label: 'created' }],
      [202, 'accepted'],
      [204, undefined]
    ]) {
      const full = await api.getStatus({ ...options(String(status)), withResponse: true });
      assert.equal(full.status, status);
      assert.deepEqual(full.body, expected);
    }
    await assert.rejects(
      api.getStatus(options('418')),
      error => api.getStatus.isError(error, 418) && error.response.body.message === 'default-problem'
    );
  }));

test('error guards support each declared decoder and refuse undeclared, ambiguous or malformed bodies', async () =>
  mediaHost(async ({ api }) => {
    for (const variant of ['json', 'text'])
      await assert.rejects(api.getProblem(options(variant)), error => {
        assert.equal(error.kind, 'http');
        assert.equal(api.getProblem.isError(error, 400), true);
        assert.deepEqual(error.response.body, variant === 'json' ? { message: 'fixture-problem' } : 'fixture-problem');
        return true;
      });
    for (const variant of ['undeclared', 'missing', 'malformed'])
      await assert.rejects(
        api.getProblem(options(variant)),
        error => error.kind === 'http' && !api.getProblem.isError(error, 400)
      );
    await assert.rejects(
      api.getHead(options('error')),
      error => api.getHead.isError(error, 400) && error.response.body === undefined
    );
  }));

test('unmatched or ambiguous successful media rejects before business policy; singleton missing media and free http remain usable', async () =>
  mediaHost(async ({ api, instance }) => {
    let calls = 0;
    const responsePolicy = () => {
      calls++;
      return { kind: 'pass' };
    };
    await assert.rejects(
      api.getMedia({ ...options('missing'), responsePolicy }),
      error => error.kind === 'parse' && error.errorCode === 'API_PARSE_FAILED'
    );
    await assert.rejects(
      api.getUnmatched({ responsePolicy }),
      error => error.kind === 'parse' && error.response.body instanceof Blob
    );
    assert.equal(calls, 0);
    assert.deepEqual(await api.getSingle(), { id: 'fixture' });
    const raw = await instance.request('/unmatched', { origin: 'backend' });
    assert.ok(raw instanceof Blob);
  }));

test('OAS3.0 keeps the same real media union without changing the canonical contract', async () => {
  const spec = mediaSpec();
  spec.openapi = '3.0.3';
  await mediaHost(async ({ api, frozen }) => {
    assert.equal(frozen.canonical.openapi, '3.0.3');
    assert.equal(await api.getMedia(options('xml')), '<item>fixture</item>');
  }, spec);
});

test('Swagger2 produces preserves JSON and XML models through real conversion and generation', async () => {
  const spec = {
    swagger: '2.0',
    info: { title: 'Swagger media', version: '1' },
    produces: ['application/json', 'application/xml'],
    paths: {
      '/media': {
        get: {
          operationId: 'getMedia',
          responses: { 200: { description: 'ok', schema: { $ref: '#/definitions/Item' } } }
        }
      }
    },
    definitions: { Item: { type: 'object', required: ['id'], properties: { id: { type: 'string' } } } }
  };
  await mediaHost(async ({ api, frozen }) => {
    assert.equal(Object.keys(frozen.canonical.paths['/media'].get.responses[200].content).length, 2);
    assert.deepEqual(await api.getMedia(), { id: 'fixture' });
    assert.equal(await api.getMedia(options('xml')), '<item>fixture</item>');
  }, spec);
});

test('parameterized or duplicate media keys fail explicitly rather than collapse distinct models', async () => {
  for (const key of ['application/json; profile=fixture', 'APPLICATION/JSON']) {
    const spec = mediaSpec();
    spec.paths['/media'].get.responses[200].content[key] = { schema: { type: 'string' } };
    await assert.rejects(
      mediaHost(() => assert.fail('generation should fail'), spec),
      error =>
        error.diagnostic?.code === 'GENERATION_MEDIA_UNSUPPORTED' &&
        error.diagnostic.location.pointer.includes('/responses/200/content/')
    );
  }
});

test('mixed SSE/HTTP media cannot bypass the protocol-specific generation guard', async () => {
  for (const media of ['TEXT/EVENT-STREAM', 'text/event-stream; charset=utf-8']) {
    const spec = mediaSpec();
    spec.paths['/media'].get.responses[200].content[media] = { schema: { type: 'string' } };
    await assert.rejects(
      mediaHost(() => assert.fail('SSE must not become ordinary HTTP'), spec),
      error => error.diagnostic?.code === 'GENERATION_STREAM_RESPONSE_UNSUPPORTED'
    );
  }
});
