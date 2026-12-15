import test from 'node:test';
import assert from 'node:assert/strict';
import { inputHost, requestInputSpec } from '../fixtures/cli/generation/request-input-v3.mjs';

test('parameter diagnostics point to the actual path declaration or operation override', async () => {
  const cookie = { name: 'sid', in: 'cookie', schema: { type: 'string' } };
  for (const override of [false, true]) {
    const spec = {
      openapi: '3.0.3',
      info: { title: 'Pointer fixture', version: '1' },
      paths: {
        '/cookie': {
          parameters: [cookie],
          get: {
            operationId: 'getCookie',
            security: [],
            ...(override ? { parameters: [cookie] } : {}),
            responses: { 200: { description: 'empty' } }
          }
        }
      }
    };
    await assert.rejects(
      inputHost(() => assert.fail('cookie cannot be written by this browser transport'), spec),
      error =>
        error.diagnostic?.code === 'GENERATION_PARAMETER_UNSUPPORTED' &&
        error.diagnostic.location.pointer === `/paths/~1cookie/${override ? 'get/' : ''}parameters/0`
    );
  }
});

test('a concrete binary codec rejects a conflicting Blob type before sending', async () => {
  const spec = requestInputSpec();
  spec.paths['/binary'].post.requestBody.content = { 'image/png': {} };
  await inputHost(async ({ api, requests }) => {
    await assert.rejects(
      api.postBinary(new Blob(['wrong-media'], { type: 'image/jpeg' })),
      error => error.kind === 'config' && error.context.operation === 'postBinary'
    );
    assert.equal(requests.length, 0);
    assert.equal((await api.postBinary(new Blob(['png-bytes'], { type: 'image/png' }))).contentType, 'image/png');
  }, spec);
});

test('nonexploded path/object query styles and delimited objects keep their defined separators', async () => {
  const spec = requestInputSpec();
  for (const style of ['simple', 'label', 'matrix'])
    spec.paths['/' + style + '/{value}'].get.parameters[0].explode = false;
  const query = spec.paths['/query'].get.parameters;
  query.find(item => item.name === 'flat').explode = false;
  const object = { type: 'object', properties: { R: { type: 'integer' }, G: { type: 'integer' } } };
  for (const name of ['space', 'pipe']) query.find(item => item.name === name).schema = object;
  await inputHost(async ({ api }) => {
    assert.equal((await api.getSimple({ R: 0, G: 2 })).url, '/simple/R,0,G,2');
    assert.equal((await api.getLabel({ R: 0, G: 2 })).url, '/label/.R,0,G,2');
    assert.equal((await api.getMatrix(['a,b', 'c'])).url, '/matrix/;value=a%2Cb,c');
    const result = await api.getQuery({
      required: ['one'],
      flat: { R: 0 },
      space: { R: 0, G: 2 },
      pipe: { R: 0, G: 2 }
    });
    assert.match(result.url, /flat=R,0/u);
    assert.match(result.url, /space=R%200%20G%202/u);
    assert.match(result.url, /pipe=R%7C0%7CG%7C2/u);
  }, spec);
});

test('expanded field collisions are rejected locally rather than silently selecting one value', async () => {
  const spec = requestInputSpec();
  spec.paths['/query'].get.parameters.push({ name: 'R', in: 'query', schema: { type: 'integer' } });
  await inputHost(async ({ api, requests }) => {
    await assert.rejects(
      api.getQuery({ required: ['one'], flat: { R: 1 }, R: 2 }),
      error => error.kind === 'config' && error.context.operation === 'getQuery'
    );
    assert.equal(requests.length, 0);
  }, spec);
});

test('Swagger2 collectionFormat and formData/file conversion drive real generated calls', async () => {
  const response = { 200: { description: 'echo', schema: { $ref: '#/definitions/Echo' } } };
  const part = {
    type: 'object',
    properties: {
      name: { type: 'string' },
      value: { type: 'string' },
      filename: { type: 'string' },
      type: { type: 'string' }
    }
  };
  const spec = {
    swagger: '2.0',
    info: { title: 'Legacy inputs', version: '1' },
    produces: ['application/json'],
    paths: {
      '/legacy-query': {
        get: {
          operationId: 'getLegacy',
          parameters: [
            { name: 'ids', in: 'query', type: 'array', items: { type: 'string' }, collectionFormat: 'pipes' }
          ],
          responses: response
        }
      },
      '/legacy': {
        post: {
          operationId: 'postLegacy',
          consumes: ['multipart/form-data'],
          parameters: [
            { name: 'title', in: 'formData', type: 'string', required: true },
            { name: 'file', in: 'formData', type: 'file', required: true }
          ],
          responses: response
        }
      }
    },
    definitions: {
      Echo: {
        type: 'object',
        properties: { ok: { type: 'boolean' }, url: { type: 'string' }, parts: { type: 'array', items: part } }
      }
    }
  };
  await inputHost(async ({ api, frozen }) => {
    assert.equal(frozen.canonical.openapi, '3.0.0');
    assert.equal((await api.getLegacy({ ids: ['a/b', 'c'] })).url, '/legacy-query?ids=a%2Fb%7Cc');
    const result = await api.postLegacy({
      title: 'legacy',
      file: new File(['legacy-file'], 'legacy.txt', { type: 'text/plain' })
    });
    const file = result.parts.find(item => item.name === 'file');
    assert.equal(file.value, 'legacy-file');
    assert.equal(file.filename, 'legacy.txt');
    assert.equal(file.type, 'application/octet-stream');
  }, spec);
});
