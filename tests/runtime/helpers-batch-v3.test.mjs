import test from 'node:test';
import assert from 'node:assert/strict';
import { allSettledLimited } from '../../ae/dist/client/index.js';
import { deferred, until } from '../fixtures/runtime/recovery-runtime-v3.mjs';

test('batch preserves input order while bounding actual starts', async () => {
  const gates = Array.from({ length: 4 }, deferred),
    starts = [];
  let active = 0,
    peak = 0;
  const promise = allSettledLimited(
    gates.map((gate, i) => async () => {
      starts.push(i);
      peak = Math.max(peak, ++active);
      await gate.promise;
      active--;
      return i;
    }),
    { concurrency: 2 }
  );
  await until(() => starts.length === 2);
  gates[1].resolve();
  await until(() => starts.length === 3);
  gates[2].resolve();
  await until(() => starts.length === 4);
  gates[3].resolve();
  gates[0].resolve();
  assert.deepEqual(
    await promise,
    [0, 1, 2, 3].map(value => ({ status: 'fulfilled', value }))
  );
  assert.equal(peak, 2);
});
test('batch default imposes no second concurrency cap and accepts an empty batch', async () => {
  let starts = 0;
  const gate = deferred();
  const promise = allSettledLimited(
    Array.from({ length: 20 }, () => async () => {
      starts++;
      await gate.promise;
      return starts;
    })
  );
  await until(() => starts === 20);
  gate.resolve();
  assert.equal((await promise).length, 20);
  assert.deepEqual(await allSettledLimited([], { failFast: true }), []);
});
test('failFast preserves the original reason, cancels siblings and starts no queued task', async () => {
  const reason = { fixture: 'original' },
    gate = deferred();
  let later = 0,
    aborted = false;
  const promise = allSettledLimited(
    [
      async () => {
        await gate.promise;
        throw reason;
      },
      signal =>
        new Promise((_, reject) =>
          signal.addEventListener(
            'abort',
            () => {
              aborted = true;
              reject(signal.reason);
            },
            { once: true }
          )
        ),
      async () => later++
    ],
    { concurrency: 2, failFast: true }
  );
  gate.resolve();
  await assert.rejects(promise, error => error === reason);
  assert.equal(aborted, true);
  assert.equal(later, 0);
});
test('parent abort preserves completed slots, rejects unfinished slots and ignores late work', async () => {
  const controller = new AbortController(),
    gate = deferred();
  let starts = 0;
  const promise = allSettledLimited(
    [
      async () => 1,
      async () => {
        starts++;
        await gate.promise;
        throw Error('late');
      },
      async () => 3
    ],
    { concurrency: 1, signal: controller.signal }
  );
  await until(() => starts === 1);
  controller.abort();
  const result = await promise;
  assert.deepEqual(result[0], { status: 'fulfilled', value: 1 });
  assert.equal(result[1].reason.kind, 'abort');
  assert.equal(result[2].reason.kind, 'abort');
  gate.resolve();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(result[1].status, 'rejected');
});
test('batch pre-abort/failFast and invalid input invoke no host task', async () => {
  let starts = 0;
  const task = async () => ++starts,
    controller = new AbortController();
  controller.abort();
  assert.equal((await allSettledLimited([task], { signal: controller.signal }))[0].reason.kind, 'abort');
  await assert.rejects(
    allSettledLimited([task], { signal: controller.signal, failFast: true }),
    e => e.kind === 'abort'
  );
  for (const [tasks, options] of [
    [[task, undefined], {}],
    [new Array(2), {}],
    [[task], { concurrency: 0 }],
    [[task], { concurrency: 1.2 }],
    [[task], { failFast: 'yes' }]
  ])
    await assert.rejects(allSettledLimited(tasks, options), e => e.kind === 'config');
  assert.equal(starts, 0);
});
test('batch contains synchronous throws and failFast success returns values', async () => {
  const reason = Error('synchronous');
  assert.equal(
    (
      await allSettledLimited([
        () => {
          throw reason;
        }
      ])
    )[0].reason,
    reason
  );
  assert.deepEqual(await allSettledLimited([async () => 1, async () => 'two'], { failFast: true }), [1, 'two']);
});
test('batch snapshots its return-mode options before host mutation', async () => {
  const gate = deferred(),
    options = { failFast: false };
  const result = allSettledLimited(
    [
      async () => {
        await gate.promise;
        return 1;
      }
    ],
    options
  );
  options.failFast = true;
  gate.resolve();
  assert.deepEqual(await result, [{ status: 'fulfilled', value: 1 }]);
});
