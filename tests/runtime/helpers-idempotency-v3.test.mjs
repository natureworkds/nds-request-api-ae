import test from 'node:test';
import assert from 'node:assert/strict';
import { createOperationContext } from '../../ae/dist/client/index.js';
import { withHelpers, deferred, until, session } from '../fixtures/runtime/helpers-runtime-v3.mjs';
function operation(instance, path = '/write', extra = {}) {
  return createOperationContext(instance, {
    operation: { origin: 'backend', method: 'POST', path },
    input: { json: { name: 'fixture' } },
    subject: 'fixture-user',
    target: 'fixture-realm',
    ...extra
  });
}
const send = async (call, ctx, path = '/write', options = {}) =>
  call(path, { method: 'POST', ...ctx.input, ...ctx.requestOptions, ...options });

test('explicit contexts snapshot one intent; raw defaults and terminal reuse are enforced', () =>
  withHelpers(async ({ create, requests }) => {
    const { instance, call, state } = await create(),
      ctx = operation(instance),
      other = operation(instance);
    assert.notEqual(ctx.key, other.key);
    assert.match(ctx.key, /^[a-f\d-]{36}$/);
    assert.equal(ctx.state, 'ready');
    const copy = ctx.input;
    copy.json.name = 'changed';
    assert.equal(ctx.input.json.name, 'fixture');
    assert.equal((await send(call, ctx)).data.id, 1);
    assert.equal(ctx.state, 'succeeded');
    await assert.rejects(send(call, ctx), e => e.errorCode === 'API_IDEMPOTENCY_CONTEXT_INVALID');
    await assert.rejects(call('/write', { method: 'POST', json: {} }), e => e.response.status === 400);
    assert.equal(requests[1].headers['idempotency-key'], undefined);
    ctx.release();
    other.release();
    assert.equal(ctx.state, 'released');
    assert.equal(state.operationContexts.size, 0);
    assert.equal(state.operationInputBytes, 0);
  }));
test('response loss leaves unknown; an explicit retry keeps the key and executes once', () =>
  withHelpers(async fixture => {
    const { instance, call } = await fixture.create(),
      ctx = operation(instance, '/lost');
    await assert.rejects(send(call, ctx, '/lost'), e => e.kind === 'network');
    assert.equal(ctx.state, 'unknown');
    assert.equal(fixture.executions, 1);
    const full = await send(call, ctx, '/lost', { withResponse: true });
    assert.equal(full.headers.get('Idempotency-Replayed'), 'true');
    assert.equal(full.data.data.id, 1);
    assert.equal(ctx.state, 'succeeded');
    assert.equal(fixture.executions, 1);
    assert.equal(new Set(fixture.requests.map(row => row.headers['idempotency-key'])).size, 1);
  }));
test('changed content/identity/key/instance and expiry fail before sending', () =>
  withHelpers(async ({ create, requests }) => {
    const { instance, call } = await create(),
      ctx = operation(instance),
      other = await create();
    for (const callInvalid of [
      () => send(call, ctx, '/write', { json: { name: 'different' } }),
      () => send(call, ctx, '/lost'),
      () => send(call, ctx, '/write', { headers: { 'Idempotency-Key': 'different' } }),
      () => send(other.call, ctx)
    ])
      await assert.rejects(callInvalid, e => e.errorCode === 'API_IDEMPOTENCY_CONTEXT_INVALID');
    assert.equal(ctx.state, 'ready');
    assert.equal(requests.length, 0);
    assert.throws(() => operation(instance, '/write', { expiresAt: Date.now() - 1 }));
    const expired = operation(instance, '/write', { expiresAt: Date.now() + 20 });
    await new Promise(resolve => setTimeout(resolve, 30));
    await assert.rejects(send(call, expired), e => e.errorCode === 'API_IDEMPOTENCY_CONTEXT_INVALID');
    assert.equal(requests.length, 0);
  }));
test('sent cancellation is unknown, pre-abort is ready, release does not cancel an existing operation', () =>
  withHelpers(async ({ create, gates, requests }) => {
    const { instance, call, state } = await create(),
      controller = new AbortController(),
      gate = deferred(),
      ctx = operation(instance);
    gates.set('/write', gate);
    const pending = send(call, ctx, '/write', { signal: controller.signal }).catch(e => e);
    await until(() => requests.length === 1);
    controller.abort();
    assert.equal((await pending).kind, 'abort');
    assert.equal(ctx.state, 'unknown');
    const pre = new AbortController();
    pre.abort();
    const before = operation(instance);
    await assert.rejects(send(call, before, '/write', { signal: pre.signal }), e => e.kind === 'abort');
    assert.equal(before.state, 'ready');
    const released = operation(instance),
      ongoing = send(call, released);
    await until(() => requests.length === 2);
    released.release();
    gate.resolve();
    assert.equal((await ongoing).code, 0);
    assert.equal(released.state, 'released');
    await assert.rejects(send(call, released));
    instance.destroy();
    assert.equal(ctx.state, 'released');
    assert.equal(state.operationInputBytes, 0);
  }));
test('business policies are opt-in and idempotency never grants unsafe refresh replay', () =>
  withHelpers(async ({ create, baseURL, requests }) => {
    const raw = await create(),
      rawCtx = operation(raw.instance, '/business');
    assert.equal((await send(raw.call, rawCtx, '/business')).code, 500);
    assert.equal(rawCtx.state, 'succeeded');
    const business = await create({
      responsePolicies: {
        default: ({ body }) =>
          body.code === 500 ? { kind: 'business', code: 500, message: 'fixture refusal' } : { kind: 'pass' }
      }
    });
    const ctx = operation(business.instance, '/business');
    await assert.rejects(send(business.call, ctx, '/business'), e => e.kind === 'business');
    assert.equal(ctx.state, 'failed');
    const store = session();
    let refreshes = 0;
    const authenticated = await create({
      origins: [{ tag: 'backend', baseURL }],
      auth: {
        provider: store.provider,
        inheritOrigins: ['backend'],
        fallback: { type: 'http', scheme: 'bearer' },
        recovery: {
          timeoutMs: 1000,
          refresh: async () => {
            refreshes++;
            store.publish();
            return { kind: 'published' };
          }
        }
      },
      responsePolicies: {
        default: ({ status, body }) =>
          status === 401 && body.code === 'EXPIRED' ? { kind: 'auth', reason: 'expired' } : { kind: 'pass' }
      }
    });
    const unsafe = operation(authenticated.instance, '/refresh');
    await assert.rejects(
      send(authenticated.call, unsafe, '/refresh'),
      e => e.kind === 'auth' && e.recovery.replay === 'not-allowed'
    );
    assert.equal(refreshes, 1);
    assert.equal(requests.filter(row => row.path === '/refresh').length, 1);
    assert.equal(unsafe.state, 'unknown');
    assert.equal((await send(authenticated.call, unsafe, '/refresh')).code, 0);
  }));
test('same session credential refresh is allowed; a changed session epoch cannot restore an old operation', () =>
  withHelpers(async ({ create, baseURL }) => {
    const store = session(),
      runtime = await create({
        origins: [{ tag: 'backend', baseURL }],
        auth: { provider: store.provider, inheritOrigins: ['backend'], fallback: { type: 'http', scheme: 'bearer' } }
      }),
      ctx = operation(runtime.instance, '/lost');
    await assert.rejects(send(runtime.call, ctx, '/lost'));
    store.publish();
    store.set({ token: 'new-2', context: { ...store.value.context, sessionEpoch: 'new-login', credentialVersion: 2 } });
    await assert.rejects(send(runtime.call, ctx, '/lost'), e => e.errorCode === 'API_IDEMPOTENCY_CONTEXT_INVALID');
    assert.equal(ctx.state, 'unknown');
  }));
test('context storage is bounded, defensive and freed by release/destroy', () =>
  withHelpers(async ({ create }) => {
    const { instance, state } = await create(),
      contexts = Array.from({ length: 128 }, () => operation(instance));
    assert.throws(
      () => operation(instance),
      e => e.errorCode === 'API_IDEMPOTENCY_CONTEXT_INVALID'
    );
    contexts[0].release();
    const replacement = operation(instance);
    replacement.release();
    const accessor = {
      get json() {
        throw Error('must not execute');
      }
    };
    assert.throws(
      () => operation(instance, '/write', { input: accessor }),
      e => e.kind === 'config'
    );
    const sparse = new Array(2 ** 28);
    assert.throws(
      () => operation(instance, '/write', { input: sparse }),
      e => e.kind === 'config'
    );
    assert.throws(
      () => operation(instance, '/write', { input: { json: { huge: 'x'.repeat(4 * 1024 * 1024 + 1) } } }),
      e => e.kind === 'config'
    );
    assert.throws(
      () => operation(instance, '/write', { input: { body: new File(['x'], 'x'.repeat(4 * 1024 * 1024 + 1)) } }),
      e => e.kind === 'config'
    );
    instance.destroy();
    assert.equal(state.operationInputBytes, 0);
    assert.ok(contexts.every(ctx => ctx.state === 'released'));
  }));
