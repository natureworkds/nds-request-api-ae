import test from 'node:test';
import assert from 'node:assert/strict';
import { withRecovery, session, deferred, until } from '../fixtures/runtime/recovery-runtime-v3.mjs';

test('a replay policy exception remains configuration failure with no duplicate send', () =>
  withRecovery(async ({ create, requests }) => {
    const store = session();
    const { call } = await create(store, {
      timeoutMs: 1000,
      async refresh() {
        store.publish();
        return { kind: 'published' };
      },
      replay() {
        throw new Error('private-hook-message');
      }
    });
    await assert.rejects(
      call(),
      error => error.kind === 'config' && !JSON.stringify(error).includes('private-hook-message')
    );
    assert.equal(requests.length, 1);
  }));

test('recovery defaults off; enabling it validates finite callbacks and default context subscription', () =>
  withRecovery(async ({ create }) => {
    const store = session();
    const { call } = await create(store, false);
    await assert.rejects(call(), error => error.reason === 'expired' && !error.recovery);
    for (const recovery of [
      { refresh: async () => ({ kind: 'failed' }) },
      { timeoutMs: 0, refresh() {} },
      { timeoutMs: Infinity, refresh() {} },
      { timeoutMs: 10, refresh: false },
      { timeoutMs: 10, refresh() {}, replay: false },
      { timeoutMs: 10, refresh() {}, onFailure: 1 },
      { timeoutMs: 10, refresh() {}, extra: true },
      true
    ])
      await assert.rejects(create(store, recovery), error => error.kind === 'config');
    await assert.rejects(
      create({ provider: { resolve: store.provider.resolve } }, { timeoutMs: 10, async refresh() {} }),
      error => error.kind === 'config'
    );
  }));

test('manual authentication, none and context-free override never borrow default recovery context', () =>
  withRecovery(async ({ create, requests }) => {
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
    const override = {
      resolve(ctx) {
        return {
          credentials: Object.fromEntries(ctx.schemes.map(s => [s.key, { kind: 'bearer', token: 'old-private' }]))
        };
      }
    };
    await assert.rejects(
      call('/manual', { headers: { Authorization: 'Bearer old-manual' } }),
      error => error.recovery.reason === 'context-unavailable'
    );
    await assert.rejects(call('/none', { auth: 'none' }), error => error.recovery.reason === 'context-unavailable');
    await assert.rejects(
      call('/override', { auth: { provider: override } }),
      error => error.recovery.reason === 'context-unavailable'
    );
    assert.equal(refreshes, 0);
    assert.equal(requests.length, 3);
  }));

test('invalid callback results, throws and rejected promises produce sanitized sticky failure', () =>
  withRecovery(async ({ create }) => {
    for (const refresh of [
      () => ({ kind: 'published' }),
      async () => undefined,
      async () => ({ kind: 'unknown' }),
      async () => ({ kind: 'failed', reason: 7 }),
      () => {
        throw new Error('private-refresh-detail');
      },
      async () => {
        throw new Error('private-refresh-detail');
      }
    ]) {
      const store = session();
      let attempts = 0;
      const { call } = await create(store, {
        timeoutMs: 1000,
        refresh(ctx) {
          attempts++;
          return refresh(ctx);
        }
      });
      for (let n = 0; n < 2; n++)
        await assert.rejects(
          call(),
          error => error.recovery.outcome === 'failed' && !JSON.stringify(error).includes('private-refresh-detail')
        );
      assert.equal(attempts, 1);
    }
  }));

test('invalid per-call permission fails before I/O and an asynchronous replay callback remains accounted', () =>
  withRecovery(async ({ create, requests }) => {
    const store = session(),
      gate = deferred();
    const { call, state } = await create(store, {
      timeoutMs: 1000,
      async refresh() {
        store.publish();
        return { kind: 'published' };
      },
      replay() {
        return gate.promise;
      }
    });
    for (const value of [
      true,
      {},
      { basis: 'yes', reason: 'no' },
      { basis: 'semantic-idempotency', reason: '' },
      { basis: 'semantic-idempotency', reason: 'valid', extra: 1 }
    ])
      await assert.rejects(call('/write', { method: 'POST', authReplay: value }), error => error.kind === 'config');
    assert.equal(requests.length, 0);
    await assert.rejects(call(), error => error.kind === 'config');
    await until(() => state.sharedWork === 1);
    gate.reject(new Error('late invalid hook'));
    await until(() => state.sharedWork === 0);
  }));

test('context read exceptions remain configuration failures rather than network failures', () =>
  withRecovery(async ({ create, requests }) => {
    const store = session();
    const provider = {
      ...store.provider,
      context: {
        ...store.provider.context,
        read() {
          throw new Error('private-context-detail');
        }
      }
    };
    const { call } = await create(
      store,
      { timeoutMs: 1000, async refresh() {} },
      {
        auth: {
          provider,
          inheritOrigins: ['a'],
          fallback: { type: 'http', scheme: 'bearer' },
          recovery: { timeoutMs: 1000, async refresh() {} }
        }
      }
    );
    await assert.rejects(
      call(),
      error => error.kind === 'config' && !JSON.stringify(error).includes('private-context-detail')
    );
    assert.equal(requests.length, 0);
  }));

test('failure notification uses task lifetime even with one work permit and cannot cause retry', () =>
  withRecovery(async ({ create }) => {
    const store = session(),
      gate = deferred();
    let notices = 0;
    const { call, state } = await create(
      store,
      {
        timeoutMs: 1000,
        async refresh() {
          return { kind: 'failed' };
        },
        onFailure() {
          notices++;
          return gate.promise;
        }
      },
      { resources: { sharedWork: { maxOutstanding: 1 } } }
    );
    await assert.rejects(call(), error => error.recovery.outcome === 'failed');
    assert.equal(notices, 1);
    assert.equal(state.sharedWork, 1);
    gate.reject(new Error('observer rejected'));
    await until(() => state.sharedWork === 0);
    await assert.rejects(call());
    assert.equal(notices, 1);
  }));

test('illegal asynchronous context substep extends actual task lifetime after logical failure', () =>
  withRecovery(async ({ create }) => {
    const store = session(),
      gate = deferred(),
      badRead = deferred();
    let invalid = false,
      captured,
      invalidReads = 0;
    const provider = {
      ...store.provider,
      context: {
        ...store.provider.context,
        read(id) {
          if (invalid) {
            invalidReads++;
            return badRead.promise;
          }
          return store.provider.context.read(id);
        }
      }
    };
    const { call, state } = await create(store, undefined, {
      auth: {
        provider,
        inheritOrigins: ['a'],
        fallback: { type: 'http', scheme: 'bearer' },
        recovery: {
          timeoutMs: 1000,
          async refresh(ctx) {
            captured = ctx;
            await gate.promise;
            return { kind: 'published' };
          }
        }
      }
    });
    const pending = call().catch(error => error);
    await until(() => captured);
    invalid = true;
    gate.resolve();
    assert.equal((await pending).recovery.outcome, 'stale');
    assert.equal(state.sharedWork, 1);
    for (let i = 0; i < 3; i++) await assert.rejects(call(), error => error.kind === 'config');
    assert.equal(invalidReads, 1, 'failed async context cannot create unbounded retained substeps');
    badRead.resolve(null);
    await until(() => state.sharedWork === 0);
  }));
