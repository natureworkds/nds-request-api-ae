import test from 'node:test';
import assert from 'node:assert/strict';
import { withRecovery, session, deferred, until } from '../fixtures/runtime/recovery-runtime-v3.mjs';

test('final Fetch dispatch rechecks session after asynchronous transport preparation', () =>
  withRecovery(async ({ create, requests }) => {
    const store = session(),
      NativeRequest = globalThis.Request;
    let changed = false;
    globalThis.Request = class extends NativeRequest {
      constructor(input, init) {
        super(input, init);
        if (!changed && input instanceof NativeRequest && this.headers.get('Authorization') === 'Bearer new-1') {
          changed = true;
          store.set({
            token: 'new-account',
            context: { ...store.value.context, sessionEpoch: 'epoch-2', credentialVersion: 0 }
          });
        }
      }
    };
    try {
      const { call } = await create(store, {
        timeoutMs: 1000,
        async refresh() {
          store.publish();
          return { kind: 'published' };
        }
      });
      await assert.rejects(call(), error => error.recovery?.outcome === 'stale');
      assert.ok(changed);
      assert.equal(requests.length, 1);
    } finally {
      globalThis.Request = NativeRequest;
    }
  }));

test('a valid long finite deadline is not clamped into immediate timeout by the platform timer', () =>
  withRecovery(async ({ create }) => {
    const store = session();
    const { call } = await create(store, {
      timeoutMs: Number.MAX_SAFE_INTEGER,
      async refresh() {
        store.publish();
        return { kind: 'published' };
      }
    });
    assert.equal((await call('/read', { timeoutMs: Number.MAX_SAFE_INTEGER })).ok, true);
  }));

test('an old-session in-flight success is not delivered to the new session', () =>
  withRecovery(async ({ create, requests, gates }) => {
    const store = session(),
      gate = deferred();
    store.publish();
    gates.set('/held', gate);
    const { call } = await create(store, {
      timeoutMs: 1000,
      async refresh() {
        throw new Error('must not run');
      }
    });
    const pending = call('/held').catch(error => error);
    await until(() => requests.length === 1);
    store.set({
      token: 'new-account',
      context: { ...store.value.context, sessionEpoch: 'epoch-2', credentialVersion: 0 }
    });
    gate.resolve();
    assert.equal((await pending).recovery?.outcome, 'stale');
  }));
