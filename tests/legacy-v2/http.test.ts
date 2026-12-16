import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { createServer } from 'node:http';
import { once } from 'node:events';
import {
  NdsAPI,
  createHttp,
  createGeneratedClient,
  ApiBusinessError,
  ApiHttpError,
  withQuery,
  useApi,
  initNdsRequest,
  destroyNdsRequest,
  getNdsRequestState,
  http
} from '../../ae/dist/client/index.js';
const hits = new Map<string, number>();
const server = createServer(async (request, response) => {
  const url = new URL(request.url!, 'http://localhost');
  hits.set(url.pathname, (hits.get(url.pathname) ?? 0) + 1);
  response.setHeader('content-type', 'application/json');
  if (url.pathname === '/slow') {
    await new Promise(resolve => setTimeout(resolve, 80));
    response.end('{"data":"done"}');
  } else if (url.pathname === '/empty') response.end();
  else if (url.pathname === '/204') {
    response.statusCode = 204;
    response.end();
  } else if (url.pathname === '/bad') response.end('  ');
  else if (url.pathname === '/business') response.end('{"code":401,"msg":"拒绝","data":null}');
  else if (url.pathname === '/rows') response.end('{"code":200,"rows":[],"total":0}');
  else if (url.pathname === '/error') {
    response.statusCode = 418;
    response.end('{"message":"teapot"}');
  } else if (url.pathname === '/retry-network') {
    if ((hits.get(url.pathname) ?? 0) < 3) request.socket.destroy();
    else response.end('{"data":"network-retried"}');
  } else if (url.pathname.startsWith('/retry')) {
    response.statusCode = (hits.get(url.pathname) ?? 0) < 3 ? 503 : 200;
    response.end('{"data":"retried"}');
  } else if (url.pathname === '/echo') {
    const chunks: Buffer[] = [];
    for await (const chunk of request) chunks.push(Buffer.from(chunk));
    response.end(
      JSON.stringify({
        code: 200,
        data: {
          query: [...url.searchParams],
          method: request.method,
          headers: request.headers,
          body: Buffer.concat(chunks).toString()
        }
      })
    );
  } else if (url.pathname === '/auto-text') {
    response.setHeader('content-type', 'text/plain');
    response.end('plain response');
  } else if (url.pathname === '/auto-binary') {
    response.setHeader('content-type', 'image/png');
    response.end(Buffer.from([1, 2, 3]));
  } else if (url.pathname === '/auto-json') {
    response.setHeader('content-type', 'application/problem+json');
    response.end('{"code":200,"data":{"kind":"json"}}');
  } else response.end('{"code":200,"data":{"value":42}}');
});
let baseURL: string;
before(async () => {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  baseURL = `http://127.0.0.1:${address.port}`;
});
after(async () => {
  server.closeAllConnections();
  await new Promise<void>(resolve => server.close(() => resolve()));
});
function fixture(extra = {}) {
  const api = new NdsAPI({
    origins: [{ tag: 'api', name: 'default', aliases: ['alias'], baseURL, ...extra }]
  });
  return { api, client: createHttp(api) };
}
test('查询合并保留 hash、重复键、false/0；嵌套必须显式序列化', () => {
  assert.equal(
    withQuery('/a?ids=0#frag', { ids: [1, 2], no: null, empty: [], flag: false, zero: 0 }),
    '/a?ids=0&ids=1&ids=2&flag=false&zero=0#frag'
  );
  assert.throws(() => withQuery('/a', { object: { a: 1 } }), /serializeParams/);
  assert.equal(
    withQuery('/a', { object: { a: 1 } }, () => new URLSearchParams({ object: '{"a":1}' })),
    '/a?object=%7B%22a%22%3A1%7D'
  );
});
test('默认 origin/interface、别名与调用级泛型正常', async () => {
  const { api, client } = fixture({ defaultInterface: 'public' });
  const events: string[] = [];
  api.on('start', context => events.push(context.origin + ':' + context.inter));
  assert.deepEqual(await client.get<{ value: number }>('/ok'), { value: 42 });
  assert.deepEqual(await client.get('/ok', { origin: 'alias' }), { value: 42 });
  assert.deepEqual(events, ['api:public', 'api:public']);
  api.destroy();
});
test('认证按 instance→origin→request 决议，匿名与显式 header 优先级生效', async () => {
  const api = new NdsAPI({
    origins: [
      { tag: 'api', baseURL },
      { tag: 'isolated', baseURL }
    ],
    auth: {
      provider: context => ({ authorization: `Bearer default:${context.origin}` }),
      inheritOrigins: ['api'],
      origins: { isolated: () => ({ authorization: 'Bearer isolated' }) }
    }
  });
  const client = createHttp(api);
  const apiDefault = await client.get<{ headers: Record<string, string> }>('/echo');
  assert.equal(apiDefault.headers.authorization, 'Bearer default:api');
  const isolated = await client.get<{ headers: Record<string, string> }>('/echo', { origin: 'isolated' });
  assert.equal(isolated.headers.authorization, 'Bearer isolated');
  const requestOverride = await client.get<{ headers: Record<string, string> }>('/echo', {
    origin: 'api',
    auth: () => ({ authorization: 'Bearer request' }),
    headers: { authorization: 'Bearer explicit' }
  });
  assert.equal(requestOverride.headers.authorization, 'Bearer explicit');
  const anonymous = await client.get<{ headers: Record<string, string> }>('/echo', { origin: 'api', auth: 'none' });
  assert.equal(anonymous.headers.authorization, undefined);
  const noLeak = await client.get<{ headers: Record<string, string> }>('/echo', { origin: 'isolated', auth: 'none' });
  assert.equal(noLeak.headers.authorization, undefined);
  api.destroy();
});
test('generated client 可用默认 basePath 绑定 operation，开发者无需再写 method 或 URL', async () => {
  const { api } = fixture();
  const client = createGeneratedClient(api, { sourceId: 'generated-default-path', origin: 'api' });
  const getOk = client
    .group('demo')
    .define<Record<string, never>, { value: number }>({ operationId: 'getOk', method: 'get', path: '/ok' }, () => ({
      pathParams: {}
    }));
  assert.deepEqual(await getOk({}), { value: 42 });
  api.destroy();
});
test('生成 operation 的 OpenAPI security 语义会传给宿主认证 provider', async () => {
  let security: unknown;
  const api = new NdsAPI({
    origins: [{ tag: 'api', baseURL }],
    auth: {
      provider: context => {
        security = context.security;
        return { authorization: 'Bearer test' };
      },
      inheritOrigins: ['api']
    }
  });
  const client = createGeneratedClient(api, { sourceId: 'security-context', origin: 'api' });
  const get = client
    .group('demo')
    .define<Record<string, never>, unknown>({ operationId: 'getSecure', method: 'get', path: '/ok' }, () => ({
      pathParams: {},
      securityContext: {
        declared: true,
        requirements: [{ Session: [] }],
        schemes: [{ name: 'Session', type: 'http', scheme: 'bearer' }]
      }
    }));
  await get({});
  assert.deepEqual(security, {
    declared: true,
    requirements: [{ Session: [] }],
    schemes: [{ name: 'Session', type: 'http', scheme: 'bearer' }]
  });
  api.destroy();
});
test('FormData 在合并 origin 和请求头后清除手写 Content-Type，由传输层设置 boundary', async () => {
  const { api, client } = fixture({
    headers: { 'Content-Type': 'application/json', 'x-origin': 'yes' }
  });
  const form = new FormData();
  form.append('name', 'NDS');
  const result = await client.upload<{ headers: Record<string, string>; body: string }>('/echo', form, {
    headers: { 'content-type': 'text/plain' }
  });
  assert.match(result.headers['content-type']!, /^multipart\/form-data; boundary=/);
  assert.equal(result.headers['x-origin'], 'yes');
  assert.match(result.body, /name="name"/);
  api.destroy();
});
test('URLSearchParams 作为表单请求体发送，不被 JSON 编码', async () => {
  const { api, client } = fixture();
  const result = await client.post<{ headers: Record<string, string>; body: string }>('/echo', {
    data: new URLSearchParams({ name: 'NDS', enabled: 'true' })
  });
  assert.match(result.headers['content-type']!, /^application\/x-www-form-urlencoded/);
  assert.equal(result.body, 'name=NDS&enabled=true');
  api.destroy();
});
test('raw request body and automatic response media detection handle text, JSON suffix, and binary', async () => {
  const { api, client } = fixture();
  const textRequest = await client.post<{ body: string }>('/echo', {
    body: 'plain request',
    headers: { 'content-type': 'text/plain' }
  });
  assert.equal(textRequest.body, 'plain request');
  assert.throws(() => client.post('/echo', { data: { body: 'json' }, body: 'raw' }), /either data or raw body/);
  assert.equal(await client.get('/auto-text', { responseType: 'auto' }), 'plain response');
  assert.deepEqual(await client.get('/auto-json', { responseType: 'auto' }), { kind: 'json' });
  const binary = await client.get<Blob>('/auto-binary', { responseType: 'auto' });
  assert.equal(binary.size, 3);
  api.destroy();
});
test('空 JSON、HEAD、204、无效 JSON 与 rows=[] 的响应语义', async () => {
  const { api, client } = fixture();
  assert.equal(await client.get('/empty'), undefined);
  assert.equal(await client.head('/ok'), undefined);
  assert.equal(await client.get('/204'), undefined);
  await assert.rejects(client.get('/bad'), SyntaxError);
  assert.deepEqual(await client.get('/rows'), { code: 200, rows: [], total: 0 });
  api.destroy();
});
test('业务错误保留 code/payload，HTTP 错误 clone 不消耗原始响应，包括 blob 请求', async () => {
  const { api, client } = fixture();
  await assert.rejects(
    client.get('/business'),
    error =>
      error instanceof ApiBusinessError &&
      error.code === 401 &&
      error.message === '拒绝' &&
      (error.payload as { code: number }).code === 401
  );
  await assert.rejects(client.get('/error', { responseType: 'blob' }), asyncError => {
    assert.ok(asyncError instanceof ApiHttpError);
    assert.equal(asyncError.status, 418);
    assert.deepEqual(asyncError.payload, { message: 'teapot' });
    assert.equal(asyncError.response.bodyUsed, false);
    return true;
  });
  const result = await useApi(() => client.get('/business'));
  assert.equal(result.data, null);
  assert.ok(result.error instanceof ApiBusinessError);
  api.destroy();
});
test('单请求取消 A 不伤 B，显式 abort 取消全部；destroy 幂等且拒绝再请求', async () => {
  const { api, client } = fixture();
  const a = new AbortController();
  const requestA = client.get('/slow', { signal: a.signal });
  const requestB = client.get('/slow');
  const cancelled = assert.rejects(requestA, { name: 'AbortError' });
  a.abort();
  await cancelled;
  assert.equal(await requestB, 'done');
  assert.equal(api.getActiveCount(), 0);
  const all = [client.get('/slow'), client.get('/slow')].map(promise =>
    assert.rejects(promise, { name: 'AbortError' })
  );
  api.abort();
  await Promise.all(all);
  assert.equal(api.getActiveCount(), 0);
  api.destroy();
  api.destroy();
  await assert.rejects(client.get('/ok'), /destroyed/);
});
test('origin 限流中的排队请求也可独立取消，销毁释放在途和队列', async () => {
  const { api, client } = fixture({ concurrency: 1 });
  const signal = new AbortController();
  const first = client.get('/slow');
  const second = client.get('/slow', { signal: signal.signal });
  const cancelled = assert.rejects(second, { name: 'AbortError' });
  signal.abort();
  await cancelled;
  assert.equal(await first, 'done');
  assert.equal(api.getActiveCount(), 0);
  const all = [client.get('/slow'), client.get('/slow')].map(promise =>
    assert.rejects(promise, { name: 'AbortError' })
  );
  api.destroy();
  await Promise.all(all);
  assert.equal(api.getActiveCount(), 0);
});
test('只默认重试 GET/HEAD；上传与 POST 默认一次', async () => {
  const { api, client } = fixture({ retry: { delay: 1 } });
  assert.equal(await client.get('/retry-get'), 'retried');
  assert.equal(hits.get('/retry-get'), 3);
  await assert.rejects(client.post('/retry-post', { data: {} }), ApiHttpError);
  assert.equal(hits.get('/retry-post'), 1);
  await assert.rejects(client.upload('/retry-upload', new FormData()), ApiHttpError);
  assert.equal(hits.get('/retry-upload'), 1);
  api.destroy();
});
test('ky 包装的真实网络错误仍遵守 GET 的有限重试政策', async () => {
  const { api, client } = fixture({ retry: { delay: 1 } });
  try {
    assert.equal(await client.get('/retry-network'), 'network-retried');
    assert.equal(hits.get('/retry-network'), 3);
  } finally {
    api.destroy();
  }
});
test('scheme 惰性单次创建、取消等待不影响其他请求、销毁去重且实例隔离', async () => {
  let created = 0;
  let disposed = 0;
  const config = {
    origins: [{ tag: 'api', name: 'default', baseURL, scheme: 'host' }],
    customSchemes: {
      host: async () => {
        created++;
        await new Promise(resolve => setTimeout(resolve, 10));
        return {
          transform: () => 'custom',
          dispose: () => {
            disposed++;
          }
        };
      }
    }
  };
  const api = new NdsAPI(config);
  const client = createHttp(api);
  assert.equal(created, 0);
  const controller = new AbortController();
  const one = client.get('/ok', { signal: controller.signal });
  const rejected = assert.rejects(one, { name: 'AbortError' });
  const two = client.get('/ok');
  controller.abort();
  await rejected;
  assert.equal(await two, 'custom');
  assert.equal(created, 1);
  api.destroy();
  api.destroy();
  await Promise.resolve();
  assert.equal(disposed, 1);
  const next = new NdsAPI(config);
  assert.equal(await createHttp(next).get('/ok'), 'custom');
  assert.equal(created, 2);
  next.destroy();
  await Promise.resolve();
  assert.equal(disposed, 2);
});
test('初始化状态机保留 Promise 身份，禁止静默重配、支持失败后销毁重试及初始化中销毁', async () => {
  destroyNdsRequest();
  assert.throws(() => http.get('/ok'), /not ready/);
  const config = { origins: [{ tag: 'api', baseURL }] };
  const one = initNdsRequest(config);
  assert.equal(one, initNdsRequest(config));
  assert.equal(await one, await initNdsRequest(config));
  assert.equal(getNdsRequestState(), 'ready');
  await assert.rejects(initNdsRequest({ ...config }), /Destroy/);
  destroyNdsRequest();
  await assert.rejects(initNdsRequest({ origins: [] }), /origins/);
  assert.equal(getNdsRequestState(), 'failed');
  await assert.rejects(initNdsRequest(config), /failed/);
  destroyNdsRequest();
  const cancelled = initNdsRequest(config);
  destroyNdsRequest();
  await assert.rejects(cancelled, /destroyed/);
  assert.equal(getNdsRequestState(), 'destroyed');
  await initNdsRequest(config);
  assert.deepEqual(await http.get('/ok'), { value: 42 });
  destroyNdsRequest();
});
