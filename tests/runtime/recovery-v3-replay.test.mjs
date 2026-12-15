import test from 'node:test';
import assert from 'node:assert/strict';
import { withRecovery, session, deferred, until } from '../fixtures/runtime/recovery-runtime-v3.mjs';
import { snapshotBody } from '../../ae/dist/client/core/recovery/replay.js';

test('an actual streaming upload is sent once and remains non-replayable after refresh', () =>
  withRecovery(async ({ create, requests }) => {
    const NativeRequest = globalThis.Request;
    // Node requires duplex for stream bodies; this shim is only a protocol test capability.
    globalThis.Request = class extends NativeRequest {
      constructor(input, init) {
        super(input, { ...init, ...(init?.body instanceof ReadableStream ? { duplex: 'half' } : {}) });
      }
    };
    try {
      const store = session();
      const { call } = await create(store, {
        timeoutMs: 1000,
        async refresh() {
          store.publish();
          return { kind: 'published' };
        }
      });
      const body = new ReadableStream({
        start(controller) {
          controller.enqueue(new TextEncoder().encode('one-use-body'));
          controller.close();
        }
      });
      await assert.rejects(
        call('/write', {
          method: 'POST',
          body,
          authReplay: { basis: 'rejected-before-side-effect', reason: 'Fixture authenticates first' }
        }),
        error => error.recovery.replay === 'not-allowed' && error.recovery.reason === 'body-not-rebuildable'
      );
      assert.equal(requests.length, 1);
      assert.equal(requests[0].body, 'one-use-body');
    } finally {
      globalThis.Request = NativeRequest;
    }
  }));

test('POST PUT PATCH DELETE OPTIONS default to no replay even after successful refresh', () =>
  withRecovery(async ({ create, requests }) => {
    for (const method of ['POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS']) {
      const store = session();
      let refreshes = 0;
      const { call } = await create(store, {
        timeoutMs: 1000,
        async refresh() {
          refreshes++;
          store.publish();
          return { kind: 'published' };
        }
      });
      const before = requests.length;
      await assert.rejects(
        call('/write', { method, ...(method !== 'OPTIONS' ? { json: { input: 1 } } : {}) }),
        error =>
          error.recovery.outcome === 'refreshed' &&
          error.recovery.replay === 'not-allowed' &&
          error.response.status === 401
      );
      assert.equal(refreshes, 1);
      assert.equal(requests.length, before + 1);
    }
  }));

test('explicit safe write preserves original JSON, path, business headers and idempotency key', () =>
  withRecovery(async ({ create, requests }) => {
    const store = session(),
      input = { number: 1 },
      headers = { 'Idempotency-Key': 'fixture-stable-key', 'X-Business': 'original' };
    const { call } = await create(store, {
      timeoutMs: 1000,
      async refresh() {
        input.number = 9;
        headers['Idempotency-Key'] = 'mutated';
        store.publish();
        return { kind: 'published' };
      }
    });
    await call('/write', {
      method: 'POST',
      json: input,
      headers,
      authReplay: { basis: 'server-idempotency', reason: 'Fixture rejects before writes and validates key' }
    });
    assert.equal(requests.length, 2);
    assert.ok(
      requests.every(
        r =>
          r.body === '{"number":1}' &&
          r.headers['idempotency-key'] === 'fixture-stable-key' &&
          r.headers['x-business'] === 'original'
      )
    );
    assert.equal(requests.filter(r => r.accepted).length, 1);
  }));

test('global replay policy and per-call false/permission independently control replay', () =>
  withRecovery(async ({ create, requests }) => {
    const store = session();
    let seen;
    const { call } = await create(store, {
      timeoutMs: 1000,
      async refresh() {
        store.publish();
        return { kind: 'published' };
      },
      replay(ctx) {
        seen = ctx;
        return { basis: 'rejected-before-side-effect', reason: 'Fixture rejects before handling' };
      }
    });
    await call('/write', { method: 'POST', json: {} });
    assert.equal(seen.operation.method, 'POST');
    assert.ok(Object.isFrozen(seen));
    store.set({ token: 'old-2', context: { ...store.value.context, credentialVersion: 2 } });
    await assert.rejects(call('/read', { authReplay: false }), error => error.recovery.replay === 'not-allowed');
    assert.equal(requests.length, 3);
  }));

test('server-idempotency permission without an actual key does not authorize write replay', () =>
  withRecovery(async ({ create, requests }) => {
    const store = session();
    const { call } = await create(store, {
      timeoutMs: 1000,
      async refresh() {
        store.publish();
        return { kind: 'published' };
      }
    });
    await assert.rejects(
      call('/write', {
        method: 'POST',
        json: {},
        authReplay: { basis: 'server-idempotency', reason: 'Has server contract' }
      }),
      error => error.recovery.replay === 'not-allowed'
    );
    assert.equal(requests.length, 1);
  }));

test('authentication replay does not stack network retries even when retry is configured', () =>
  withRecovery(async ({ create, requests }) => {
    const store = session();
    const { call } = await create(store, {
      timeoutMs: 1000,
      async refresh() {
        store.publish();
        return { kind: 'published' };
      }
    });
    await assert.rejects(
      call('/network-on-replay', { retry: { limit: 3, baseDelayMs: 1 } }),
      error => error.kind === 'network'
    );
    assert.equal(requests.length, 2);
  }));

test('query authentication is rebuilt from new credentials rather than retaining old token', () =>
  withRecovery(async ({ create, baseURL, requests }) => {
    const store = session(),
      source = store.provider.context;
    const provider = {
      context: source,
      resolve(ctx) {
        const value = store.value;
        return {
          context: value.context,
          credentials: Object.fromEntries(ctx.schemes.map(s => [s.key, { kind: 'api-key', value: value.token }]))
        };
      }
    };
    const { call } = await create(store, undefined, {
      origins: [{ tag: 'a', baseURL, auth: { allowQueryApiKey: true } }],
      auth: {
        provider,
        inheritOrigins: ['a'],
        fallback: { type: 'apiKey', in: 'query', name: 'key' },
        recovery: {
          timeoutMs: 1000,
          async refresh() {
            store.publish();
            return { kind: 'published' };
          }
        }
      }
    });
    await call('/read', { query: { filter: 'a b' } });
    assert.equal(requests.length, 2);
    assert.ok(!requests[0].accepted && requests[1].accepted);
  }));

test('body snapshot handles forms, buffers and blobs; streams are explicitly non-rebuildable', () => {
  const input = new Uint8Array([1, 2]),
    bytes = snapshotBody(input);
  input[0] = 9;
  assert.deepEqual([...bytes.create()], [1, 2]);
  bytes.create()[0] = 8;
  assert.deepEqual([...bytes.create()], [1, 2]);
  const form = new FormData();
  form.set('field', 'original');
  const snapshot = snapshotBody(form);
  form.set('field', 'mutated');
  assert.equal(snapshot.create().get('field'), 'original');
  snapshot.create().set('field', 'other');
  assert.equal(snapshot.create().get('field'), 'original');
  const blob = new Blob(['fixture']);
  assert.equal(snapshotBody(blob).create(), blob);
  const params = new URLSearchParams({ field: 'original' }),
    query = snapshotBody(params);
  params.set('field', 'other');
  assert.equal(query.create().get('field'), 'original');
  const stream = new ReadableStream({
    start(controller) {
      controller.close();
    }
  });
  assert.equal(snapshotBody(stream).replayable, false);
});

test('queued replay checks session again before sending and cannot cross accounts', () =>
  withRecovery(async ({ create, requests, gates }) => {
    const store = session(),
      block = deferred();
    gates.set('/block', block);
    let first = true;
    const { call, state } = await create(store, {
      timeoutMs: 1000,
      async refresh() {
        store.publish();
        // Occupy the freed slot before this call requeues.
        if (first) {
          first = false;
          void call('/block').catch(() => {});
        }
        return { kind: 'published' };
      }
    });
    const pending = call('/read').catch(error => error);
    await until(() => requests.some(r => r.path === '/block') && state.outstanding === 2);
    store.set({
      token: 'new-account',
      context: { ...store.value.context, sessionEpoch: 'epoch-2', credentialVersion: 0 }
    });
    block.resolve();
    const error = await pending;
    assert.equal(error.recovery.outcome, 'stale');
    assert.equal(requests.filter(r => r.path === '/read').length, 1);
  }));
