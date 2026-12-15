import test from 'node:test';
import assert from 'node:assert/strict';
import { withHelpers, deferred, until, session } from '../fixtures/runtime/helpers-runtime-v3.mjs';
const join = { key: 'explicit-active-key', mode: 'join' };
const outcome = promise => promise.catch(error => error);

test('join shares only active work and independently clones data and HTTP headers', () =>
  withHelpers(async ({ create, gates, requests }) => {
    const { call, state } = await create(),
      gate = deferred();
    gates.set('/read', gate);
    const a = call('/read', { dedupe: join, withResponse: true }),
      b = call('/read', { dedupe: join, withResponse: true });
    await until(() => state.dedupe.size === 1 && state.outstanding === 2);
    await until(() => requests.length === 1);
    gate.resolve();
    const [one, two] = await Promise.all([a, b]);
    one.data.data.value = 99;
    one.headers.set('x-private', 'one');
    assert.equal(two.data.data.value, 1);
    assert.equal(two.headers.get('x-private'), null);
    assert.equal(requests.length, 1);
    await call('/read', { dedupe: join });
    assert.equal(requests.length, 2);
    assert.equal(state.outstanding, 0);
  }));
test('cancelling the first waiter retains physical work for the other waiter', () =>
  withHelpers(async ({ create, gates, requests }) => {
    const { call, state } = await create(),
      gate = deferred(),
      controller = new AbortController();
    gates.set('/read', gate);
    const first = outcome(call('/read', { dedupe: join, signal: controller.signal }));
    await until(() => requests.length === 1);
    const second = call('/read', { dedupe: join });
    await until(() => state.outstanding === 2 && requests.length === 1);
    await until(() => [...state.dedupe.values()][0]?.waiters === 2);
    controller.abort();
    assert.equal((await first).kind, 'abort');
    assert.equal(state.outstanding, 2);
    gate.resolve();
    assert.equal((await second).data.value, 1);
    await until(() => state.outstanding === 0);
    assert.equal(requests.length, 1);
  }));
test('conflicting input/mode/policy does not detach the legitimate waiter', () =>
  withHelpers(async ({ create, gates, requests }) => {
    const { call, state } = await create(),
      gate = deferred();
    gates.set('/read', gate);
    const first = call('/read', { dedupe: join });
    await until(() => requests.length === 1);
    for (const options of [
      { query: { page: 2 } },
      { withResponse: true },
      { responseType: 'text' },
      { dedupe: { ...join, mode: 'reject' } },
      { retry: { limit: 1 } },
      { decoder: value => value }
    ]) {
      await assert.rejects(call('/read', { dedupe: join, ...options }), e => e.errorCode === 'API_DEDUPE_CONFLICT');
      assert.equal([...state.dedupe.values()][0].waiters, 1);
    }
    gate.resolve();
    assert.equal((await first).data.value, 1);
    assert.equal(requests.length, 1);
  }));
test('all cancelled waiters remove the flight; late work cannot remove a newer flight', () =>
  withHelpers(async ({ create, gates, requests }) => {
    const { call, state } = await create(),
      gate = deferred(),
      controller = new AbortController();
    gates.set('/read', gate);
    const first = outcome(call('/read', { dedupe: join, signal: controller.signal }));
    await until(() => requests.length === 1);
    controller.abort();
    assert.equal((await first).kind, 'abort');
    await until(() => state.dedupe.size === 0 && state.outstanding === 0);
    const newer = call('/read', { dedupe: join });
    await until(() => requests.length === 2);
    gate.resolve();
    await newer;
    assert.equal(state.dedupe.size, 0);
    assert.equal(state.outstanding, 0);
  }));
test('join errors retain kind/status/body but belong to individual callers', () =>
  withHelpers(async ({ create, gates, requests }) => {
    const { call, state } = await create(),
      gate = deferred();
    gates.set('/error', gate);
    const a = outcome(call('/error', { dedupe: join })),
      b = outcome(call('/error', { dedupe: join }));
    await until(() => [...state.dedupe.values()][0]?.waiters === 2);
    gate.resolve();
    const [one, two] = await Promise.all([a, b]);
    assert.equal(one.kind, 'http');
    assert.equal(two.response.status, 409);
    assert.notEqual(one.context.requestId, two.context.requestId);
    one.response.body.detail.value = 9;
    assert.equal(two.response.body.detail.value, 1);
    assert.equal(requests.length, 1);
  }));
test('credential version changes conflict; instances and keys remain isolated', () =>
  withHelpers(async ({ create, baseURL, gates, requests }) => {
    const store = session(),
      { call, state } = await create({
        origins: [{ tag: 'backend', baseURL }],
        auth: { provider: store.provider, inheritOrigins: ['backend'], fallback: { type: 'http', scheme: 'bearer' } }
      });
    const gate = deferred();
    gates.set('/read', gate);
    const first = outcome(call('/read', { dedupe: join }));
    await until(() => requests.length === 1);
    store.publish();
    await assert.rejects(call('/read', { dedupe: join }), e => e.errorCode === 'API_DEDUPE_CONFLICT');
    const other = await create();
    const second = other.call('/read', { dedupe: join });
    await until(() => requests.length === 2);
    gate.resolve();
    await Promise.all([first, second]);
    assert.equal(state.outstanding, 0);
  }));
test('uncloneable decoder values fail explicitly and invalid dedupe never sends', () =>
  withHelpers(async ({ create, requests }) => {
    const { call, state } = await create();
    await assert.rejects(
      call('/read', { dedupe: join, decoder: () => () => 1 }),
      e => e.errorCode === 'API_CAPABILITY_MISSING'
    );
    for (const dedupe of [{ key: '', mode: 'join' }, { key: 'x', mode: 'bad' }, null])
      await assert.rejects(call('/read', { dedupe }), e => e.kind === 'config');
    assert.equal(requests.length, 1);
    assert.equal(state.outstanding, 0);
  }));
