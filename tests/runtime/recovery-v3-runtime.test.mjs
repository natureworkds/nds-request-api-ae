import test from 'node:test';
import assert from 'node:assert/strict';
import { withRecovery, session, deferred, until } from '../fixtures/runtime/recovery-runtime-v3.mjs';

test('different contexts in one instance have independent concurrent refreshes', () =>
  withRecovery(async ({ create }) => {
    const one = session('one'),
      two = session('two'),
      gate = deferred();
    let refreshes = 0;
    const { call } = await create(one, {
      timeoutMs: 2000,
      async refresh(ctx) {
        refreshes++;
        await gate.promise;
        (ctx.snapshot.id === 'one' ? one : two).publish();
        return { kind: 'published' };
      }
    });
    const a = call(),
      b = call('/read', { origin: 'b', auth: { provider: two.provider } });
    await until(() => refreshes === 2);
    gate.resolve();
    await Promise.all([a, b]);
    assert.equal(refreshes, 2);
  }));

test('explicitly classified HTTP 200 authentication errors recover through the same single chain', () =>
  withRecovery(async ({ create, requests }) => {
    const store = session();
    let refreshes = 0;
    const { call } = await create(
      store,
      {
        timeoutMs: 2000,
        async refresh() {
          refreshes++;
          store.publish();
          return { kind: 'published' };
        }
      },
      {
        responsePolicies: {
          default: ({ body }) => (body?.code === 'EXPIRED' ? { kind: 'auth', reason: 'expired' } : { kind: 'pass' })
        }
      }
    );
    await assert.rejects(
      call('/business-expired'),
      error => error.response.status === 200 && error.recovery.replay === 'replayed'
    );
    assert.equal(refreshes, 1);
    assert.equal(requests.length, 2);
  }));

test('a misconfigured recursive refresh path terminates on its deadline without starting another task', () =>
  withRecovery(async ({ create, requests }) => {
    const store = session();
    let call,
      refreshes = 0;
    const runtime = await create(store, {
      timeoutMs: 50,
      async refresh(ctx) {
        refreshes++;
        await call('/recursive', { signal: ctx.signal });
        return { kind: 'published' };
      }
    });
    call = runtime.call;
    await assert.rejects(call(), error => error.recovery.reason === 'refresh-timeout');
    await until(() => runtime.state.sharedWork === 0);
    assert.equal(refreshes, 1);
    assert.equal(requests.length, 2);
    assert.equal(runtime.state.outstanding, 0);
  }));

test('an old 401 joins the current-version refresh before considering replay', () =>
  withRecovery(async ({ create, requests, gates }) => {
    const store = session(),
      old = deferred(),
      refresh = deferred();
    gates.set('/old', old);
    let refreshes = 0;
    const { call } = await create(store, {
      timeoutMs: 1000,
      async refresh() {
        refreshes++;
        if (refreshes === 2) await refresh.promise;
        store.publish();
        return { kind: 'published' };
      }
    });
    const late = call('/old');
    await until(() => requests.length === 1);
    await call('/read', { origin: 'b' });
    const current = call('/v1expired', { origin: 'b' });
    await until(() => refreshes === 2);
    old.resolve();
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(requests.length, 4);
    refresh.resolve();
    await Promise.all([late, current]);
    assert.equal(refreshes, 2);
    assert.equal(requests.length, 6);
  }));

test('HEAD is replayable when the host explicitly maps its bodyless 401 to expired', () =>
  withRecovery(async ({ create, requests }) => {
    const store = session();
    const { call } = await create(
      store,
      {
        timeoutMs: 1000,
        async refresh() {
          store.publish();
          return { kind: 'published' };
        }
      },
      {
        responsePolicies: {
          default: ({ status }) => (status === 401 ? { kind: 'auth', reason: 'expired' } : { kind: 'pass' })
        }
      }
    );
    const full = await call('/read', { method: 'HEAD', withResponse: true });
    assert.equal(full.status, 200);
    assert.equal(full.body, undefined);
    assert.equal(requests.length, 2);
  }));

test('single-flight spans authorized origins, releases slots and replays each call once', () =>
  withRecovery(async ({ create, requests }) => {
    const store = session(),
      gate = deferred();
    let refreshes = 0;
    const { call, state } = await create(store, {
      timeoutMs: 1000,
      async refresh(ctx) {
        refreshes++;
        await gate.promise;
        assert.ok(ctx.isCurrent());
        store.publish();
        return { kind: 'published' };
      }
    });
    const calls = [call(), call('/read', { origin: 'b' }), call('/read')];
    await until(() => requests.length === 3 && refreshes === 1);
    assert.equal(state.outstanding, 3);
    assert.equal(state.sharedWork, 1);
    assert.equal(store.listeners.size, 1);
    gate.resolve();
    assert.ok((await Promise.all(calls)).every(value => value.ok));
    assert.equal(refreshes, 1);
    assert.equal(requests.length, 6);
    assert.equal(state.outstanding, 0);
    await until(() => state.sharedWork === 0);
  }));

test('late old-version 401 uses the published version without another refresh', () =>
  withRecovery(async ({ create, requests, gates }) => {
    const store = session(),
      gate = deferred();
    gates.set('/late', gate);
    let refreshes = 0;
    const { call } = await create(store, {
      timeoutMs: 1000,
      async refresh() {
        refreshes++;
        store.publish();
        return { kind: 'published' };
      }
    });
    const late = call('/late');
    await until(() => requests.length === 1);
    await call('/read', { origin: 'b' });
    gate.resolve();
    await late;
    assert.equal(refreshes, 1);
    assert.equal(requests.length, 4);
  }));

test('failed refresh is sticky per version, notification is once and each failure owns its body', () =>
  withRecovery(async ({ create, requests }) => {
    const store = session();
    let refreshes = 0,
      notices = 0;
    const { call, state } = await create(store, {
      timeoutMs: 1000,
      async refresh() {
        refreshes++;
        return { kind: 'failed', reason: 'secret-must-not-be-echoed' };
      },
      onFailure(error) {
        notices++;
        assert.equal(error.errorCode, 'AUTH_RECOVERY_FAILED');
        assert.ok(!JSON.stringify(error).includes('secret'));
      }
    });
    for (const path of ['/one', '/two'])
      await assert.rejects(
        call(path),
        error => error.recovery.outcome === 'failed' && error.response.body.path === path
      );
    assert.equal(refreshes, 1);
    assert.equal(notices, 1);
    assert.equal(state.recovery.size, 1);
    store.publish();
    await call();
    assert.equal(requests.length, 3);
  }));

test('a rejected authentication replay marks current version failed for late original responses', () =>
  withRecovery(async ({ create, requests, gates }) => {
    const store = session(),
      gate = deferred();
    gates.set('/late', gate);
    let refreshes = 0;
    const { call } = await create(store, {
      timeoutMs: 1000,
      async refresh() {
        refreshes++;
        store.publish();
        return { kind: 'published' };
      }
    });
    const late = call('/late').catch(error => error);
    await until(() => requests.length === 1);
    await assert.rejects(call('/always', { origin: 'b' }), error => error.recovery.replay === 'replayed');
    gate.resolve();
    const error = await late;
    assert.equal(error.recovery.reason, 'replayed-auth-rejected');
    assert.equal(refreshes, 1);
    assert.equal(requests.length, 3);
  }));

test('unknown 401, forbidden and unmapped business codes do not trigger recovery', () =>
  withRecovery(async ({ create }) => {
    const store = session();
    let refreshes = 0;
    const { call } = await create(store, {
      timeoutMs: 1000,
      async refresh() {
        refreshes++;
        throw new Error('must not run');
      }
    });
    await assert.rejects(call('/unknown'), error => error.reason === 'rejected');
    await assert.rejects(call('/forbidden'), error => error.reason === 'forbidden');
    assert.equal((await call('/business-expired')).code, 'EXPIRED');
    assert.equal(refreshes, 0);
  }));

test('session invalidation releases records, aborts task and prevents late publication/replay', () =>
  withRecovery(async ({ create, requests }) => {
    const store = session(),
      gate = deferred();
    let captured,
      published = false;
    const { call, state } = await create(store, {
      timeoutMs: 1000,
      async refresh(ctx) {
        captured = ctx;
        await gate.promise;
        if (ctx.isCurrent() && !ctx.signal.aborted) {
          store.publish();
          published = true;
        }
        return { kind: 'published' };
      }
    });
    const pending = call().catch(error => error);
    await until(() => captured);
    store.set({
      token: 'new-account',
      context: { id: 'fixture-session', sessionEpoch: 'epoch-2', credentialVersion: 0 }
    });
    const error = await pending;
    assert.equal(error.recovery.outcome, 'stale');
    assert.ok(captured.signal.aborted);
    assert.equal(captured.isCurrent(), false);
    assert.equal(state.recovery.size, 0);
    assert.equal(store.listeners.size, 0);
    assert.equal(state.sharedWork, 1);
    gate.resolve();
    await until(() => state.sharedWork === 0);
    assert.equal(published, false);
    assert.equal(requests.length, 1);
  }));

test('published without version advance and observed regression are rejected', () =>
  withRecovery(async ({ create, requests }) => {
    const store = session();
    let refreshes = 0;
    const { call } = await create(store, {
      timeoutMs: 1000,
      async refresh() {
        refreshes++;
        return { kind: 'published' };
      }
    });
    await assert.rejects(call(), error => error.recovery.reason === 'version-not-advanced');
    store.set({ token: 'old-3', context: { ...store.value.context, credentialVersion: 3 } });
    await assert.rejects(call(), error => error.recovery.reason === 'version-not-advanced');
    store.set({ token: 'old-2', context: { ...store.value.context, credentialVersion: 2 } });
    await assert.rejects(call(), error => error.recovery?.outcome === 'stale');
    assert.equal(refreshes, 2);
    assert.equal(requests.length, 2);
  }));

test('instances with equal context identifiers do not share tasks or disposal', () =>
  withRecovery(async ({ create }) => {
    const one = session(),
      two = session();
    let refreshes = 0;
    const make = store => ({
      timeoutMs: 1000,
      async refresh() {
        refreshes++;
        store.publish();
        return { kind: 'published' };
      }
    });
    const a = await create(one, make(one)),
      b = await create(two, make(two));
    await Promise.all([a.call(), b.call()]);
    assert.equal(refreshes, 2);
    a.instance.destroy();
    assert.equal(one.listeners.size, 0);
    assert.equal(two.listeners.size, 1);
    await b.call();
  }));
