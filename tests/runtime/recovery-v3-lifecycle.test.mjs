import test from 'node:test';
import assert from 'node:assert/strict';
import { withRecovery, session, deferred, until } from '../fixtures/runtime/recovery-runtime-v3.mjs';

test('one cancelled waiter leaves shared refresh and other waiters alive', () =>
  withRecovery(async ({ create, requests }) => {
    const store = session(),
      gate = deferred(),
      abort = new AbortController();
    let captured;
    const { call, state } = await create(store, {
      timeoutMs: 1000,
      async refresh(ctx) {
        captured = ctx;
        await gate.promise;
        store.publish();
        return { kind: 'published' };
      }
    });
    const one = call('/one', { signal: abort.signal }).catch(error => error),
      two = call('/two', { origin: 'b' });
    await until(() => requests.length === 2 && captured);
    abort.abort();
    assert.equal((await one).kind, 'abort');
    assert.equal(state.outstanding, 1);
    assert.equal(state.sharedWork, 1);
    assert.equal(captured.signal.aborted, false);
    gate.resolve();
    await two;
    await until(() => state.sharedWork === 0);
    assert.equal(requests.length, 3);
  }));

test('last waiter cancellation does not release actual work or reset its refresh deadline', () =>
  withRecovery(async ({ create, requests }) => {
    const store = session(),
      gate = deferred(),
      abort = new AbortController();
    let refreshes = 0,
      captured;
    const { call, state } = await create(store, {
      timeoutMs: 1000,
      async refresh(ctx) {
        captured = ctx;
        refreshes++;
        await gate.promise;
        store.publish();
        return { kind: 'published' };
      }
    });
    const first = call('/one', { signal: abort.signal }).catch(error => error);
    await until(() => captured);
    abort.abort();
    await first;
    assert.equal(state.outstanding, 0);
    assert.equal(state.sharedWork, 1);
    const joined = call('/two');
    await until(() => requests.length === 2);
    assert.equal(refreshes, 1);
    gate.resolve();
    await joined;
    assert.equal(refreshes, 1);
  }));

test('request total timeout ends only that waiter and never replays it', () =>
  withRecovery(async ({ create, requests }) => {
    const store = session(),
      gate = deferred();
    let captured;
    const { call, state } = await create(store, {
      timeoutMs: 3000,
      async refresh(ctx) {
        captured = ctx;
        await gate.promise;
        store.publish();
        return { kind: 'published' };
      }
    });
    const first = call('/one', { timeoutMs: 300 }).catch(error => error),
      second = call('/two', { origin: 'b', timeoutMs: 3000 });
    await until(() => requests.length === 2 && captured);
    assert.equal((await first).errorCode, 'API_TIMEOUT');
    assert.equal(captured.signal.aborted, false);
    assert.equal(state.outstanding, 1);
    gate.resolve();
    await second;
    assert.equal(requests.filter(r => r.path === '/one').length, 1);
  }));

test('logical refresh timeout fences publication but retains actual callback work and blocks replacement', () =>
  withRecovery(async ({ create, requests }) => {
    const store = session(),
      gate = deferred();
    let refreshes = 0,
      notices = 0,
      captured;
    const { call, state } = await create(store, {
      timeoutMs: 50,
      async refresh(ctx) {
        captured = ctx;
        refreshes++;
        await gate.promise;
        if (ctx.isCurrent()) store.publish();
        return { kind: 'published' };
      },
      onFailure() {
        notices++;
      }
    });
    await assert.rejects(call(), error => error.recovery.reason === 'refresh-timeout');
    assert.ok(captured.signal.aborted);
    assert.equal(captured.isCurrent(), false);
    assert.equal(state.outstanding, 0);
    assert.equal(state.sharedWork, 1);
    store.set({ token: 'old-1', context: { ...store.value.context, credentialVersion: 1 } });
    await assert.rejects(call('/two'), error => error.recovery.reason === 'refresh-timeout');
    assert.equal(refreshes, 1);
    assert.equal(notices, 1);
    gate.resolve();
    await until(() => state.sharedWork === 0);
    assert.equal(store.value.token, 'old-1');
    assert.equal(requests.length, 2);
  }));

test('destroy invalidates task and unsubscribes; late rejection is observed and releases work once', () =>
  withRecovery(async ({ create, requests }) => {
    const store = session(),
      gate = deferred();
    let captured;
    const { call, instance, state } = await create(store, {
      timeoutMs: 1000,
      async refresh(ctx) {
        captured = ctx;
        return gate.promise;
      }
    });
    const pending = call().catch(error => error);
    await until(() => captured);
    instance.destroy();
    assert.equal((await pending).errorCode, 'API_ABORTED');
    assert.equal(captured.isCurrent(), false);
    assert.ok(captured.signal.aborted);
    assert.equal(state.recovery.size, 0);
    assert.equal(store.listeners.size, 0);
    assert.equal(state.sharedWork, 1);
    gate.reject(new Error('late synthetic failure'));
    await until(() => state.sharedWork === 0);
    assert.equal(state.recoveryTasks.size, 0);
    assert.equal(requests.length, 1);
    instance.destroy();
  }));

test('context capacity preserves failed records until explicit invalidation, not LRU', () =>
  withRecovery(async ({ create }) => {
    const one = session('one'),
      two = session('two');
    let refreshes = 0;
    const { call, state } = await create(
      one,
      {
        timeoutMs: 1000,
        async refresh() {
          refreshes++;
          return { kind: 'failed' };
        }
      },
      { resources: { auth: { maxContexts: 1 } } }
    );
    await assert.rejects(call('/one'), error => error.recovery.outcome === 'failed');
    await assert.rejects(
      call('/two', { auth: { provider: two.provider } }),
      error =>
        error.errorCode === 'API_AUTH_CONTEXT_LIMIT' &&
        error.response.body.path === '/two' &&
        error.context.resource.requestState === 'may-have-executed'
    );
    assert.equal(refreshes, 1);
    assert.equal(state.recovery.size, 1);
    one.set(null);
    assert.equal(state.recovery.size, 0);
    await assert.rejects(
      call('/two', { auth: { provider: two.provider } }),
      error => error.recovery.outcome === 'failed'
    );
    assert.equal(refreshes, 2);
  }));

test('shared work saturation rejects another refresh and does not reclaim timed-out work', () =>
  withRecovery(async ({ create }) => {
    const one = session('one'),
      two = session('two'),
      gate = deferred();
    let captured;
    const { call, state } = await create(
      one,
      {
        timeoutMs: 40,
        async refresh(ctx) {
          captured = ctx;
          return gate.promise;
        }
      },
      { resources: { sharedWork: { maxOutstanding: 1 } } }
    );
    await assert.rejects(call(), error => error.recovery.reason === 'refresh-timeout');
    assert.ok(captured);
    await assert.rejects(
      call('/two', { auth: { provider: two.provider } }),
      error => error.errorCode === 'API_SHARED_WORK_LIMIT'
    );
    assert.equal(state.sharedWork, 1);
    gate.resolve({ kind: 'failed' });
    await until(() => state.sharedWork === 0);
  }));

test('same-context version advance cannot start another physical task before timed-out callback settles', () =>
  withRecovery(async ({ create }) => {
    const store = session(),
      gate = deferred();
    let calls = 0;
    const { call, state } = await create(store, {
      timeoutMs: 40,
      async refresh() {
        calls++;
        return gate.promise;
      }
    });
    await assert.rejects(call());
    store.set({ token: 'old-2', context: { ...store.value.context, credentialVersion: 2 } });
    await assert.rejects(call());
    assert.equal(calls, 1);
    assert.equal(state.recoveryTasks.size, 1);
    gate.resolve({ kind: 'failed' });
    await until(() => state.sharedWork === 0);
  }));
