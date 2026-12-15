import test from 'node:test';
import assert from 'node:assert/strict';
import { StreamBudget, StreamFrame } from '../../ae/dist/client/streams/resources.js';
import { ReceiveHub } from '../../ae/dist/client/streams/consumers.js';
function hub(overrides = {}) {
  const state = {
    config: { resources: { streams: { maxConsumers: 4, maxConsumersPerConnection: 4, ...overrides } } },
    streams: { consumers: 0, connections: 0, bytes: 0 }
  };
  const budget = new StreamBudget(state, { phase: 'stream' });
  const h = new ReceiveHub(
    budget,
    { maxMessages: 2, maxBufferedBytes: 32, maxMessageBytes: 16, maxConsumerStallMs: 1000 },
    () => h.end()
  );
  const publish = async (value, bytes = 16) => {
    const frame = new StreamFrame(value, bytes, budget.take(bytes));
    try {
      await h.publish(frame);
    } finally {
      frame.drop();
    }
  };
  return { h, state, publish };
}
test('physical storage is counted once, consumer references release only after the last delivery', async () => {
  const { h, state, publish } = hub();
  const a = h.iterator(async () => {}),
    b = h.iterator(async () => {});
  const first = a.next(),
    second = b.next();
  await publish('start');
  await Promise.all([first, second]);
  assert.equal(state.streams.bytes, 0);
  assert.equal(state.streams.consumers, 2);
  await publish('shared');
  assert.equal(state.streams.bytes, 16);
  assert.equal((await a.next()).value, 'shared');
  assert.equal(state.streams.bytes, 16);
  assert.equal((await b.next()).value, 'shared');
  assert.equal(state.streams.bytes, 0);
  await a.return();
  await b.return();
  assert.equal(state.streams.consumers, 0);
});
test('iterator capacity failure belongs to that next; existing data/error listeners survive', async () => {
  const { h, state, publish } = hub({ maxConsumers: 2, maxConsumersPerConnection: 2 });
  const off = h.onError(() => {}),
    a = h.iterator(async () => {}),
    b = h.iterator(async () => {});
  const first = a.next();
  await assert.rejects(b.next(), e => e.errorCode === 'API_STREAM_CONSUMER_LIMIT');
  assert.equal((await b.next()).done, true);
  await publish('alive');
  assert.equal((await first).value, 'alive');
  assert.equal(state.streams.consumers, 2);
  off();
  await a.return();
  assert.equal(state.streams.consumers, 0);
});
test('duplicate function registrations are bounded and independently removable; async observer failure is isolated', async () => {
  const { h, state } = hub();
  let calls = 0;
  const listener = async () => {
    calls++;
    throw Error('observer');
  };
  const a = h.onError(listener),
    b = h.onError(listener);
  a();
  h.notify(new Error('observation'));
  assert.equal(calls, 1);
  assert.equal(state.streams.consumers, 1);
  b();
  b();
  h.end();
  assert.equal(state.streams.consumers, 0);
  await new Promise(resolve => setTimeout(resolve, 0));
});
