import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { readFile, writeFile } from 'node:fs/promises';
import { createNdsAPI } from '../../ae/dist/client/index.js';
import { inputHost, requestInputSpec } from '../fixtures/cli/generation/request-input-v3.mjs';
import { verifyGeneratedUsage } from '../fixtures/cli/usage/generator-integrity-v3.mjs';
import { cliFixture } from '../fixtures/cli/workflow/cli-host-v3.mjs';
const base = { required: ['one'] };
const rejected = error =>
  error.kind === 'config' &&
  error.context.sourceId === 'transport' &&
  error.context.phase === 'routing' &&
  !!error.context.operation;

test('real Orval input models and generated calls retain body/parameter types without host DTOs or return generics', async () =>
  inputHost(async ({ project, repository, api, read }) => {
    await verifyGeneratedUsage(project, 'request-input-v3-usage.ts.txt');
    assert.match(await read('src/api/transport/transport.ts'), /xmlRoot/u);
    assert.deepEqual(JSON.parse((await api.postJson({ title: 'fixture', enabled: false, optional: undefined })).raw), {
      title: 'fixture',
      enabled: false
    });
    assert.equal((await api.postText('中文 + fixture')).raw, '中文 + fixture');
    assert.equal((await api.postBinary(new Blob(['binary-fixture']))).raw, 'binary-fixture');
  }));

test('path simple/label/matrix and repeated placeholders encode scalar data before structural delimiters', async () =>
  inputHost(async ({ api }) => {
    assert.equal((await api.getSimple(['a,b', 'a/b'])).url, '/simple/a%2Cb,a%2Fb');
    assert.equal((await api.getLabel(['a,b', 'a/b'])).url, '/label/.a%2Cb.a%2Fb');
    assert.equal((await api.getLabel(['a.b', 'c'])).url, '/label/.a%2Eb.c');
    assert.equal((await api.getMatrix({ R: 0, G: 2 })).url, '/matrix/;R=0;G=2');
    assert.equal((await api.getRepeated('a/b')).url, '/repeat/a%2Fb/again/a%2Fb');
  }));

test('query form/deepObject/delimiters preserve zeros, false, null, reserved characters and escaped data delimiters', async () =>
  inputHost(async ({ api }) => {
    const result = await api.getQuery({
      ...base,
      csv: ['a,b', 'a/b'],
      repeat: ['a b', '+'],
      space: ['a', 'b'],
      pipe: ['a', 'b'],
      flat: { R: 0, G: 2 },
      deep: { R: 0 },
      term: '/a?x=1&plus+hash#pct%2F%',
      zero: 0,
      flag: false,
      none: null
    });
    const url = new URL(result.url, 'http://fixture.invalid');
    assert.match(result.url, /csv=a%2Cb,a%2Fb/u);
    assert.match(result.url, /space=a%20b/u);
    assert.match(result.url, /pipe=a%7Cb/u);
    assert.match(result.url, /term=\/a\?x%3D1%26plus%2Bhash%23pct%2F%25/u);
    assert.deepEqual(url.searchParams.getAll('repeat'), ['a b', '+']);
    assert.equal(url.searchParams.get('R'), '0');
    assert.equal(url.searchParams.get('deep[R]'), '0');
    assert.equal(url.searchParams.get('zero'), '0');
    assert.equal(url.searchParams.get('flag'), 'false');
    assert.equal(url.searchParams.get('none'), '');
    const omitted = await api.getQuery(base);
    assert.ok(!omitted.url.includes('zero='));
    assert.ok(!omitted.url.includes('flag='));
  }));

test('parameter content JSON and header text/simple use real schema types and ignore reserved header declarations', async () =>
  inputHost(async ({ api }) => {
    const result = await api.getContent(
      { filter: { title: '中文/+', enabled: false } },
      { 'X-Text': 'raw + text', 'X-Tags': ['a,b', 'x/y'] }
    );
    assert.deepEqual(JSON.parse(new URL(result.url, 'http://fixture.invalid').searchParams.get('filter')), {
      title: '中文/+',
      enabled: false
    });
    assert.equal(result.headerText, 'raw + text');
    assert.equal(result.headerTags, 'a%2Cb,x%2Fy');
    const pathResult = await api.getContentPath({ title: 'a/b' });
    assert.deepEqual(JSON.parse(decodeURIComponent(pathResult.url.slice('/content-path/'.length))), { title: 'a/b' });
  }));

test('urlencoded encoding supports JSON fields, style/explode, delimiter modes and reserved expansion', async () =>
  inputHost(async ({ api }) => {
    const result = await api.postForm({
      title: '中文 + title',
      profile: { title: 'nested' },
      csv: ['a,b', 'c'],
      repeat: ['a', 'b'],
      space: ['a', 'b'],
      pipe: ['a', 'b'],
      flat: { R: 0 },
      deep: { G: 2 },
      term: '/a?x=1&b+v#',
      zero: 0,
      enabled: false
    });
    const form = new URLSearchParams(result.raw);
    assert.equal(result.contentType, 'application/x-www-form-urlencoded');
    assert.equal(JSON.parse(form.get('title')), '中文 + title');
    assert.deepEqual(JSON.parse(form.get('profile')), { title: 'nested' });
    assert.match(result.raw, /csv=a%2Cb,c/u);
    assert.deepEqual(form.getAll('repeat'), ['a', 'b']);
    assert.equal(form.get('R'), '0');
    assert.equal(form.get('deep[G]'), '2');
    assert.equal(form.get('zero'), '0');
    assert.equal(form.get('enabled'), 'false');
    assert.equal(form.get('term'), '/a?x=1&b+v#');
  }));

test('multipart has native boundaries, repeated files/values, declared JSON parts and preserved File names', async () =>
  inputHost(async ({ api }) => {
    const result = await api.postMultipart({
      file: new File(['file-one'], 'one.txt', { type: 'application/octet-stream' }),
      files: [new Blob(['png'], { type: 'image/png' }), new File(['jpeg'], 'two.jpg', { type: 'image/jpeg' })],
      meta: { title: 'metadata' },
      tags: ['a', 'b'],
      records: [{ title: 'first' }, { title: 'second' }],
      zero: 0,
      enabled: false,
      note: '中文 + note'
    });
    assert.match(result.contentType, /^multipart\/form-data; boundary=/u);
    const parts = name => result.parts.filter(item => item.name === name);
    assert.equal(parts('file')[0].filename, 'one.txt');
    assert.equal(parts('file')[0].value, 'file-one');
    assert.deepEqual(
      parts('files').map(item => item.type),
      ['image/png', 'image/jpeg']
    );
    assert.equal(parts('files')[1].filename, 'two.jpg');
    assert.equal(parts('meta')[0].type, 'application/json');
    assert.deepEqual(JSON.parse(parts('meta')[0].value), { title: 'metadata' });
    assert.deepEqual(
      parts('tags').map(item => item.value),
      ['a', 'b']
    );
    assert.deepEqual(
      parts('records').map(item => JSON.parse(item.value).title),
      ['first', 'second']
    );
    assert.equal(parts('zero')[0].value, '0');
    assert.equal(parts('enabled')[0].value, 'false');
    assert.equal(parts('note')[0].value, '中文 + note');
  }));

test('bad input, ambiguous values and conflicting content types fail before I/O with operation context', async () =>
  inputHost(async ({ api, requests }) => {
    const json = { title: 'fixture' };
    const circular = { title: 'fixture' };
    circular.self = circular;
    const cases = [
      () => api.getQuery({ required: [] }),
      () => api.getQuery({ ...base, optional: ['one'] }),
      () => api.getQuery({ ...base, zero: NaN }),
      () => api.getQuery({ ...base, space: ['a b'] }),
      () => api.getQuery({ ...base, deep: { R: { nested: true } } }),
      () => api.getQuery({ ...base, zero: null }),
      () => api.getQuery({ required: new Array(2) }),
      () => api.getQuery({ required: [null] }),
      () => api.postJson(circular),
      () => api.postForm({}),
      () => api.postMultipart({ file: 'wrong', meta: json }),
      () => api.postMultipart({ file: new Blob(['x']), meta: json, files: [new Blob(['x'], { type: 'text/plain' })] }),
      () =>
        api.postMultipart(
          { file: new Blob(['x']), meta: json },
          { headers: { 'Content-Type': 'multipart/form-data' } }
        ),
      () => api.postJson(json, { headers: { 'Content-Type': 'text/plain' } }),
      () => api.postJson({ title: 'fixture', number: Infinity }),
      () => api.postBinary('wrong')
    ];
    for (const call of cases) await assert.rejects(call(), rejected);
    await assert.rejects(
      api.getQuery({ required: [] }),
      error =>
        rejected(error) &&
        error.message.includes('query parameter required') &&
        /^\/paths\/.*\/parameters\/\d+$/u.test(error.cause.cause.parameter.pointer)
    );
    assert.equal(requests.length, 0);
  }));

test('query API key injection preserves generated raw delimiters and rejects any conflicting repeated auth value', async () =>
  inputHost(async ({ baseURL, api, createApi, requests }) => {
    const instance = await createNdsAPI({
      origins: [{ tag: 'backend', baseURL, auth: { allowQueryApiKey: true } }],
      auth: {
        inheritOrigins: ['backend'],
        provider: {
          resolve: context => ({
            credentials: { [context.schemes[0].key]: { kind: 'api-key', value: 'fixture-key' } }
          })
        }
      }
    });
    try {
      const result = await createApi(instance).getQueryAuth({ ...base, csv: ['a,b', 'c'] });
      assert.match(result.url, /csv=a%2Cb,c/u);
      assert.match(result.url, /api-key=fixture-key/u);
      const count = requests.length;
      await assert.rejects(
        instance.request('/query-auth', {
          origin: 'backend',
          query: new URLSearchParams([
            ['api-key', 'fixture-key'],
            ['api-key', 'conflict']
          ]),
          auth: {
            requirement: { type: 'apiKey', in: 'query', name: 'api-key' }
          }
        }),
        error => error.errorCode === 'AUTH_INJECTION_CONFLICT'
      );
      assert.equal(requests.length, count);
    } finally {
      instance.destroy();
    }
    assert.ok(api);
  }));

test('OAS3.1 multipart/request schemas traverse the same real compiler and protocol', async () =>
  inputHost(async ({ api, project }) => {
    await verifyGeneratedUsage(project, 'request-input-v3-usage.ts.txt');
    assert.equal((await api.postForm({ title: 'v31', profile: { title: 'nested' } })).ok, true);
    assert.equal((await api.postMultipart({ file: new Blob(['v31']), meta: { title: 'v31' } })).parts[0].value, 'v31');
  }, requestInputSpec('3.1.0')));

test('unrepresentable encoding and cookie/style combinations have source/pointer diagnostics', async () => {
  const variants = [
    spec => {
      spec.paths['/multipart'].post.requestBody.content['multipart/form-data'].encoding.meta.headers = {
        'X-Part': { schema: { type: 'string' } }
      };
    },
    spec => {
      spec.paths['/query'].get.parameters.push({ name: 'session', in: 'cookie', schema: { type: 'string' } });
    },
    spec => {
      spec.paths['/query'].get.parameters.find(item => item.name === 'deep').explode = false;
    },
    spec => {
      spec.paths['/form'].post.requestBody.content['application/x-www-form-urlencoded'].encoding.missing = {
        style: 'form'
      };
    }
  ];
  for (const mutate of variants) {
    const spec = requestInputSpec();
    mutate(spec);
    await assert.rejects(
      inputHost(() => assert.fail('unsupported input must not generate'), spec),
      error =>
        ['GENERATION_ENCODING_UNSUPPORTED', 'GENERATION_PARAMETER_UNSUPPORTED'].includes(error.diagnostic?.code) &&
        error.diagnostic.sourceId === 'transport' &&
        error.diagnostic.location.pointer.startsWith('/paths/')
    );
  }
});

test('formal CLI encodes from an immutable adopted contract and leaves candidate/code unchanged on invalid encoding', async () =>
  cliFixture(async ({ root, invoke, capture, json }) => {
    const spec = requestInputSpec();
    await writeFile(path.join(root, 'orders.json'), JSON.stringify(spec));
    const selected = ['--source', 'orders'];
    for (const command of ['pull', 'apply']) {
      const result = await invoke([command, ...selected]);
      assert.equal(result.code, 0, result.stderr);
    }
    const canonical = await json('.nds-api/baseline/orders/openapi.json');
    assert.ok(canonical.paths['/form'].post.requestBody.content['application/x-www-form-urlencoded'].encoding.csv);
    const before = await capture();
    await writeFile(path.join(root, 'orders.json'), 'invalid live source');
    const generated = await invoke(['generate', ...selected]);
    assert.equal(generated.code, 0, generated.stderr);
    assert.deepEqual(await capture(), before);
    spec.paths['/multipart'].post.requestBody.content['multipart/form-data'].encoding.meta.headers = {
      'X-Part': { schema: { type: 'string' } }
    };
    await writeFile(path.join(root, 'orders.json'), JSON.stringify(spec));
    assert.equal((await invoke(['pull', ...selected])).code, 0);
    const frozen = await capture(['.nds-api/baseline', 'src/api', '.nds-api/candidates']);
    assert.equal((await invoke(['apply', ...selected])).code, 1);
    assert.deepEqual(await capture(['.nds-api/baseline', 'src/api', '.nds-api/candidates']), frozen);
  }));
