import test from 'node:test';
import assert from 'node:assert/strict';
import { createOperationContext } from '../../ae/dist/client/index.js';
import { withHelpers, deferred, until, session } from '../fixtures/runtime/helpers-runtime-v3.mjs';
const join = { key: 'boundary-flight', mode: 'join' };
const caught = promise => promise.catch(error => error);
function context(instance, path = '/write', input = { json: { name: 'fixture' } }, extra = {}) {
  return createOperationContext(instance, {
    operation: { origin: 'backend', method: 'POST', path },
    input,
    subject: 'fixture-user',
    target: 'fixture-realm',
    ...extra
  });
}
const send = (call, ctx, path = '/write', options = {}) =>
  call(path, { method: 'POST', ...ctx.input, ...ctx.requestOptions, ...options });

test('join waiters are retained individually and cannot bypass the instance admission limit', () =>
  withHelpers(async f => {
    const { call, state } = await f.create({
        origins: [{ tag: 'backend', baseURL: f.baseURL, auth: 'none', concurrency: 2 }],
        resources: { http: { maxOutstanding: 2 } }
      }),
      gate = deferred(),
      controller = new AbortController();
    f.gates.set('/read', gate);
    const one = caught(call('/read', { dedupe: join, signal: controller.signal }));
    await until(() => f.requests.length === 1);
    const two = call('/read', { dedupe: join });
    await until(() => [...state.dedupe.values()][0]?.waiters === 2);
    await assert.rejects(
      call('/read', { dedupe: join }),
      e => e.errorCode === 'API_QUEUE_FULL' && e.context.resource.requestState === 'not-sent'
    );
    controller.abort();
    assert.equal((await one).kind, 'abort');
    assert.equal(state.outstanding, 2);
    await assert.rejects(call('/read', { dedupe: join }), e => e.errorCode === 'API_QUEUE_FULL');
    gate.resolve();
    await two;
    assert.equal(f.requests.length, 1);
    assert.equal(state.outstanding, 0);
  }));
test('late join does not reset the physical request deadline', () =>
  withHelpers(async f => {
    const { call, state } = await f.create(),
      gate = deferred();
    f.gates.set('/read', gate);
    const one = caught(call('/read', { dedupe: join, timeoutMs: 150 }));
    await until(() => f.requests.length === 1);
    await new Promise(resolve => setTimeout(resolve, 90));
    const two = caught(call('/read', { dedupe: join, timeoutMs: 150 }));
    const [a, b] = await Promise.all([one, two]);
    assert.equal(a.kind, 'timeout');
    assert.equal(b.kind, 'timeout');
    assert.equal(f.requests.length, 1);
    await until(() => state.outstanding === 0 && state.dedupe.size === 0);
    gate.resolve();
  }));
test('explicit safe refresh replay retains one operation key/input across credential versions', () =>
  withHelpers(async f => {
    const store = session();
    let refreshes = 0;
    const config = {
      origins: [{ tag: 'backend', baseURL: f.baseURL }],
      auth: {
        provider: store.provider,
        inheritOrigins: ['backend'],
        fallback: { type: 'http', scheme: 'bearer' },
        recovery: {
          timeoutMs: 1000,
          async refresh() {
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
    };
    const { instance, call } = await f.create(config),
      ctx = context(instance, '/refresh');
    const result = await send(call, ctx, '/refresh', {
      authReplay: { basis: 'server-idempotency', reason: 'Fixture rejects before writes and enforces stable key' }
    });
    assert.equal(result.data.id, 1);
    assert.equal(refreshes, 1);
    assert.equal(ctx.state, 'succeeded');
    assert.equal(f.requests.length, 2);
    assert.equal(f.requests[0].body, f.requests[1].body);
    assert.equal(f.requests[0].headers['idempotency-key'], f.requests[1].headers['idempotency-key']);
    assert.notEqual(f.requests[0].headers.authorization, f.requests[1].headers.authorization);
  }));
test('controlled idempotency codes remain HTTP errors; expiry blocks another send', () =>
  withHelpers(async f => {
    const { instance, call } = await f.create(),
      expired = context(instance, '/expired'),
      progress = context(instance, '/progress');
    await assert.rejects(
      send(call, expired, '/expired'),
      e => e.kind === 'http' && e.code === 'IDEMPOTENCY_KEY_EXPIRED'
    );
    await assert.rejects(send(call, expired, '/expired'), e => e.errorCode === 'API_IDEMPOTENCY_CONTEXT_INVALID');
    await assert.rejects(
      send(call, progress, '/progress'),
      e => e.kind === 'http' && e.code === 'IDEMPOTENCY_IN_PROGRESS'
    );
    assert.equal(progress.state, 'unknown');
    await assert.rejects(call('/error'), e => e.kind === 'http' && e.code === undefined);
    assert.equal(f.requests.length, 3);
  }));
test('same explicit context can join, but another context cannot masquerade as the same logical call', () =>
  withHelpers(async f => {
    const { instance, call, state } = await f.create(),
      ctx = context(instance),
      other = context(instance, '/write', ctx.input, { key: ctx.key }),
      gate = deferred();
    f.gates.set('/write', gate);
    const a = send(call, ctx, '/write', { dedupe: join }),
      b = send(call, ctx, '/write', { dedupe: join });
    await until(() => [...state.dedupe.values()][0]?.waiters === 2);
    await assert.rejects(send(call, other, '/write', { dedupe: join }), e => e.errorCode === 'API_DEDUPE_CONFLICT');
    gate.resolve();
    const [one, two] = await Promise.all([a, b]);
    assert.deepEqual(one, two);
    assert.notEqual(one, two);
    assert.equal(ctx.state, 'succeeded');
    assert.equal(other.state, 'ready');
    assert.equal(f.executions, 1);
  }));
test('native request inputs snapshot without exposing mutable backing storage; custom subclasses fail', () =>
  withHelpers(async f => {
    const { instance, call } = await f.create();
    const bytes = new Uint16Array([7, 8]),
      view = new DataView(new Uint8Array([1, 2]).buffer),
      form = new FormData();
    form.append('label', 'fixture');
    for (const body of [bytes, view, new URLSearchParams({ label: 'fixture' }), new Blob(['fixture']), form]) {
      const ctx = context(instance, '/echo', { body });
      await send(call, ctx, '/echo');
      assert.equal(ctx.state, 'succeeded');
      ctx.release();
    }
    class HostArray extends Array {}
    class HostBlob extends Blob {}
    assert.throws(
      () => context(instance, '/echo', { body: new HostBlob(['x']) }),
      e => e.kind === 'config'
    );
    assert.throws(
      () => context(instance, '/echo', new HostArray(1, 2)),
      e => e.kind === 'config'
    );
  }));
