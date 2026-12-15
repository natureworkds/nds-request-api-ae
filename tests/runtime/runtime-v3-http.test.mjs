import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import * as sdk from '../../ae/dist/client/index.js';
import { createBearerAuthProvider } from '../../ae/dist/client/auth.js';
import { getState } from '../../ae/dist/client/core/state.js';
import { fixture } from '../fixtures/runtime/runtime-v3-server.mjs';

let a, b;
const instances = [];
const originalWindow = globalThis.window;
before(async () => {
  await assert.rejects(
    sdk.createNdsAPI({ origins: [{ tag: 'a', baseURL: '/api' }] }),
    error => error.errorCode === 'API_PLATFORM_UNSUPPORTED'
  );
  a = await fixture();
  b = await fixture();
  // Unit protocol harness only: Node Fetch + an explicit browser-location shim.
  // Real browser/SSR/minimum-version acceptance is separate.
  globalThis.window = { location: new URL(a.baseURL) };
});
after(async () => {
  for (const instance of instances) instance.destroy();
  sdk.destroyNdsRequest();
  await a.close();
  await b.close();
  if (originalWindow === undefined) delete globalThis.window;
  else globalThis.window = originalWindow;
});
async function create(config = {}) {
  const instance = await sdk.createNdsAPI({ origins: [{ tag: 'a', baseURL: a.baseURL, auth: 'none' }], ...config });
  instances.push(instance);
  return instance;
}
test('default data stays raw; complete response, 204 and HTTP errors retain actual information', async () => {
  const http = sdk.createHttp(await create());
  const body = await http.get('/raw', { origin: 'a' });
  assert.equal(body.code, 500);
  assert.equal(body.data.total, 1);
  const full = await http.get('/raw', { origin: 'a', withResponse: true });
  assert.deepEqual(full.body, body);
  assert.deepEqual(full.data, body);
  assert.equal(full.status, 200);
  assert.equal(full.headers.get('X-Fixture'), 'true');
  assert.equal(await http.get('/empty', { origin: 'a' }), undefined);
  await assert.rejects(http.get('/http-error', { origin: 'a' }), error => {
    assert.equal(error.kind, 'http');
    assert.equal(error.response.status, 500);
    assert.equal(error.response.body.detail, 'fixture-only-secret');
    assert.ok(!JSON.stringify(error).includes('fixture-only-secret'));
    return true;
  });
  await assert.rejects(
    http.get('/malformed', { origin: 'a' }),
    error => error.kind === 'parse' && error.response.bodyState === 'unavailable'
  );
});
test('local redirect abort does not issue a second POST and has no fictitious HTTP response', async () => {
  const http = sdk.createHttp(await create());
  const count = a.requests.filter(row => row.path === '/sink').length;
  await assert.rejects(
    http.post('/redirect', { origin: 'a', json: { fixture: 'body-only' }, withResponse: true }),
    error => {
      assert.equal(error.kind, 'abort');
      assert.equal(error.errorCode, 'API_REDIRECT_BLOCKED');
      assert.equal(error.response, undefined);
      assert.equal(error.context.redirect.requestState, 'may-have-executed');
      assert.equal(error.toJSON().status, undefined);
      return true;
    }
  );
  assert.equal(a.requests.filter(row => row.path === '/sink').length, count);
});
test('global credentials are shared only by authorized origins; request override and anonymous calls work', async () => {
  let reads = 0;
  const provider = createBearerAuthProvider({
    readSnapshot: () => {
      reads++;
      return { token: 'fixture-only' };
    }
  });
  const instance = await create({
    origins: [
      { tag: 'a', baseURL: a.baseURL },
      { tag: 'b', baseURL: b.baseURL },
      { tag: 'c', baseURL: b.baseURL }
    ],
    auth: { provider, inheritOrigins: ['a', 'b'], fallback: { type: 'http', scheme: 'bearer' } }
  });
  const http = sdk.createHttp(instance);
  assert.equal((await http.get('/raw', { origin: 'a' })).authenticated, true);
  assert.equal((await http.get('/raw', { origin: 'b' })).authenticated, true);
  const before = reads;
  assert.equal((await http.get('/raw', { origin: 'a', auth: 'none' })).authenticated, false);
  assert.equal(
    (await http.get('/raw', { origin: 'a', headers: { Authorization: 'Bearer fixture-manual' } })).authenticated,
    true
  );
  assert.equal(reads, before);
  await assert.rejects(http.get('/raw', { origin: 'c' }), error => error.errorCode === 'AUTH_ORIGIN_NOT_ALLOWED');
  await assert.rejects(
    http.get('/denied', { origin: 'a' }),
    error => error.kind === 'auth' && error.reason === 'rejected'
  );
});
test('missing metadata/fallback fails before provider or network; origin disabling is not security override', async () => {
  const instance = await create({ origins: [{ tag: 'a', baseURL: a.baseURL }] });
  const before = a.requests.length;
  await assert.rejects(
    instance.request('/raw', { origin: 'a' }),
    error => error.errorCode === 'AUTH_REQUIREMENT_UNRESOLVED'
  );
  assert.equal(a.requests.length, before);
});
test('optional business policy is strict and cannot swallow HTTP status or mutate the original body', async () => {
  const instance = await create({
    responsePolicies: {
      default: sdk.createBusinessResponsePolicy({
        code: '/code',
        success: [200],
        auth: { expired: ['EXPIRED'] },
        message: '/message'
      })
    }
  });
  const http = sdk.createHttp(instance);
  await assert.rejects(
    http.get('/raw', { origin: 'a' }),
    error => error.kind === 'business' && error.response.body.code === 500
  );
  assert.equal((await http.get('/raw', { origin: 'a', responsePolicy: false })).code, 500);
  await assert.rejects(
    http.get('/denied', { origin: 'a' }),
    error => error.kind === 'auth' && error.reason === 'expired'
  );
  await assert.rejects(
    http.get('/forbidden', { origin: 'a' }),
    error => error.kind === 'auth' && error.reason === 'forbidden'
  );
  const value = await http.get('/raw', {
    origin: 'a',
    responsePolicy: ctx => {
      ctx.body.code = 200;
      return { kind: 'pass' };
    }
  });
  assert.equal(value.code, 500);
  await assert.rejects(
    http.get('/raw', { origin: 'a', responsePolicy: async () => ({ kind: 'pass' }) }),
    error => error.errorCode === 'API_RESPONSE_POLICY_INVALID'
  );
});
test('HTTP retention and cumulative queue deadline are finite; cancellation releases exactly once', async () => {
  const instance = await create({
    origins: [
      { tag: 'a', baseURL: a.baseURL, auth: 'none', concurrency: 1, queue: { maxOutstanding: 2, maxQueueWaitMs: 15 } }
    ]
  });
  const first = instance.request('/slow', { origin: 'a' });
  const second = assert.rejects(
    instance.request('/raw', { origin: 'a' }),
    error => error.errorCode === 'API_QUEUE_TIMEOUT'
  );
  await assert.rejects(
    instance.request('/raw', { origin: 'a' }),
    error => error.errorCode === 'API_QUEUE_FULL' && error.context.resource.requestState === 'not-sent'
  );
  await second;
  await first;
  assert.equal(getState(instance).outstanding, 0);
  assert.equal(getState(instance).origins.get('a').outstanding, 0);
});
test('total deadline and destroy abort requests; a separate instance stays usable', async () => {
  const one = await create();
  const two = await create();
  await assert.rejects(one.request('/slow', { origin: 'a', timeoutMs: 5 }), error => error.kind === 'timeout');
  const pending = one.request('/slow', { origin: 'a' });
  const failed = assert.rejects(pending, error => error.kind === 'abort');
  one.destroy();
  one.destroy();
  await failed;
  await assert.rejects(one.request('/raw', { origin: 'a' }), error => error.errorCode === 'API_INSTANCE_DESTROYED');
  assert.equal((await two.request('/raw', { origin: 'a' })).code, 500);
  assert.equal(getState(two).outstanding, 0);
});
test('cancelled asynchronous resolver continues occupying its physical work slot until settlement', async () => {
  let finish;
  let started = 0;
  let immediate = false;
  const provider = {
    resolve: context => {
      started++;
      const value = {
        credentials: Object.fromEntries(
          context.schemes.map(scheme => [scheme.key, { kind: 'bearer', token: 'fixture-only' }])
        )
      };
      return immediate
        ? value
        : new Promise(resolve => {
            finish = () => resolve(value);
          });
    }
  };
  const instance = await create({
    origins: [{ tag: 'a', baseURL: a.baseURL }],
    auth: { provider, inheritOrigins: ['a'], fallback: { type: 'http', scheme: 'bearer' } },
    resources: { sharedWork: { maxOutstanding: 1 } }
  });
  const controller = new AbortController();
  const failed = assert.rejects(
    instance.request('/raw', { origin: 'a', signal: controller.signal }),
    error => error.kind === 'abort'
  );
  await new Promise(resolve => setImmediate(resolve));
  controller.abort();
  await failed;
  assert.equal(getState(instance).sharedWork, 1);
  await assert.rejects(instance.request('/raw', { origin: 'a' }), error => error.errorCode === 'API_SHARED_WORK_LIMIT');
  assert.equal(started, 1);
  finish();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(getState(instance).sharedWork, 0);
  immediate = true;
  assert.equal((await instance.request('/raw', { origin: 'a' })).authenticated, true);
});
test('configuration is fixed; bad options, raw redirect and absolute routes fail before I/O', async () => {
  const config = {
    origins: [{ tag: 'a', baseURL: a.baseURL, auth: 'none' }],
    resources: { http: { maxOutstanding: 8 } }
  };
  const instance = await create(config);
  config.resources.http.maxOutstanding = 0;
  assert.equal(getState(instance).config.resources.http.maxOutstanding, 8);
  const count = a.requests.length;
  for (const options of [
    { origin: 'a', redirect: 'follow' },
    { origin: 'a', method: 'TRACE' },
    { origin: 'a', timeoutMs: -1 }
  ])
    await assert.rejects(instance.request('/raw', options), error => error.kind === 'config');
  await assert.rejects(instance.request('https://outside.invalid', { origin: 'a' }), error => error.kind === 'config');
  assert.equal(a.requests.length, count);
  assert.equal(getState(instance).outstanding, 0);
});
test('default initialization identity, owner cancellation and no late default fallback', async () => {
  sdk.destroyNdsRequest();
  await assert.rejects(sdk.http.get('/raw', { origin: 'a' }), error => error.errorCode === 'API_DEFAULT_NOT_READY');
  const config = { origins: [{ tag: 'a', baseURL: a.baseURL, auth: 'none' }] };
  const first = sdk.initNdsRequest(config);
  const second = sdk.initNdsRequest(config);
  assert.equal(await first, await second);
  await assert.rejects(sdk.initNdsRequest({ ...config }), error => error.errorCode === 'API_ALREADY_INITIALIZED');
  const old = sdk.getNdsRequest();
  sdk.destroyNdsRequest();
  await sdk.initNdsRequest(config);
  await assert.rejects(old.request('/raw', { origin: 'a' }), error => error.errorCode === 'API_INSTANCE_DESTROYED');
  sdk.destroyNdsRequest();
  const controller = new AbortController();
  const pending = sdk.initNdsRequest(config, { signal: controller.signal });
  controller.abort();
  await assert.rejects(pending, error => sdk.ApiError.is(error));
});
