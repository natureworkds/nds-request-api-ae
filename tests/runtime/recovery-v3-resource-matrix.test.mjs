import test from 'node:test';
import assert from 'node:assert/strict';
import { withRecovery, session, deferred, until } from '../fixtures/runtime/recovery-runtime-v3.mjs';

test('RL44 context bounds, fixed-size failure decision and caller-owned original HTTP error', () =>
  withRecovery(async ({ create, requests }) => {
    const store = session('a'.repeat(256));
    let starts = 0;
    const { call, state } = await create(store, {
      timeoutMs: 2000,
      async refresh() {
        starts++;
        throw new Error('private-host-failure');
      }
    });
    for (let i = 0; i < 12; i++) {
      store.set({ ...store.value, context: { ...store.value.context, credentialVersion: i } });
      const pathname = '/version-' + i;
      await assert.rejects(
        call(pathname),
        error => error.kind === 'auth' && error.response.status === 401 && error.response.body.path === pathname
      );
      assert.equal(state.recovery.size, 1);
      const record = [...state.recovery.values()][0];
      assert.deepEqual(Object.keys(record.failure).sort(), ['outcome', 'reason']);
      assert.equal(record.failedVersion, i);
      assert.equal(record.highWater, i);
      assert.equal(record.task, undefined);
      assert.equal(state.recoveryTasks.size, 0);
      assert.ok(!JSON.stringify(record.failure).includes('private-host-failure'));
    }
    assert.equal(starts, 12);
    assert.equal(requests.length, 12);
    for (const key of ['id', 'sessionEpoch']) {
      const invalid = session();
      invalid.set({ ...invalid.value, context: { ...invalid.value.context, [key]: 'x'.repeat(257) } });
      const rejected = await create(invalid, {
        timeoutMs: 2000,
        async refresh() {
          assert.fail('Invalid context reached recovery');
        }
      });
      await assert.rejects(rejected.call(), e => e.kind === 'auth' && e.errorCode === 'AUTH_PROVIDER_FAILED');
      assert.equal(rejected.state.recovery.size, 0);
    }
    assert.equal(requests.length, 12);
  }));
test('RL37/38 both waiters cancel, same task is reused and publish permission is revoked at abort notification', () =>
  withRecovery(async ({ create, requests }) => {
    const store = session(),
      gate = deferred();
    let starts = 0,
      published = 0,
      currentAtAbort;
    const { call, state } = await create(store, {
      timeoutMs: 500,
      async refresh(ctx) {
        starts++;
        ctx.signal.addEventListener(
          'abort',
          () => {
            currentAtAbort = ctx.isCurrent();
          },
          { once: true }
        );
        await gate.promise;
        if (ctx.isCurrent()) {
          store.publish();
          published++;
        }
        return { kind: 'published' };
      }
    });
    const controllers = [new AbortController(), new AbortController()];
    try {
      const calls = controllers.map((c, i) =>
        call('/waiter-' + i, { origin: i ? 'b' : 'a', signal: c.signal }).catch(e => e)
      );
      await until(() => requests.length === 2 && starts === 1);
      controllers.forEach(c => c.abort());
      assert.ok((await Promise.all(calls)).every(e => e.errorCode === 'API_ABORTED'));
      assert.equal(state.outstanding, 0);
      assert.equal(state.sharedWork, 1);
      const task = [...state.recoveryTasks.values()][0];
      assert.ok(task);
      const joined = call('/joined').catch(e => e);
      await until(() => requests.length === 3);
      assert.equal([...state.recoveryTasks.values()][0], task);
      const error = await joined;
      assert.equal(error.recovery.reason, 'refresh-timeout');
      assert.equal(currentAtAbort, false);
      assert.equal(starts, 1);
      assert.equal(state.sharedWork, 1);
    } finally {
      gate.resolve();
    }
    await until(() => state.sharedWork === 0);
    assert.equal(published, 0);
  }));
