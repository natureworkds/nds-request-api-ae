import test from 'node:test';
import assert from 'node:assert/strict';
import { withWs, until } from '../fixtures/runtime/ws-runtime-v3.mjs';

test('raw WS queues decode only on delivery; slow iterator fails locally while healthy observers keep the handle', () =>
  withWs(async f => {
    let decodes = 0;
    const { client, state } = await f.create();
    const ws = client({
      decoder: value => {
        decodes++;
        return JSON.parse(value);
      },
      limits: { maxMessages: 1, maxMessageBytes: 16, maxBufferedBytes: 32, maxConsumerStallMs: 1000 }
    });
    const errors = [],
      fast = [];
    ws.onError(e => errors.push(e));
    const off = ws.onMessage(v => fast.push(v));
    const it = ws.messages()[Symbol.asyncIterator](),
      first = it.next();
    await ws.connect();
    await ws.send('{"n":1}');
    assert.deepEqual((await first).value, { n: 1 });
    await ws.send('{"n":2}');
    await until(() => fast.length === 2);
    assert.equal(state.streams.bytes, 7);
    await ws.send('{"n":3}');
    await until(() => errors.length === 1);
    assert.equal(errors[0].errorCode, 'API_STREAM_BUFFER_OVERFLOW');
    assert.ok(errors[0].context.resource.consumerId);
    await assert.rejects(it.next(), e => e === errors[0]);
    assert.equal((await it.next()).done, true);
    assert.equal(ws.state, 'open');
    assert.equal(state.streams.bytes, 0);
    assert.equal(decodes, 3);
    off();
    assert.equal(ws.state, 'closed');
  }));
test('two iterators share physical raw storage; decoder is lazy and queue storage releases only after final reference', () =>
  withWs(async f => {
    let decodes = 0;
    const { client, state } = await f.create();
    const ws = client({
      decoder: value => {
        decodes++;
        return value;
      }
    });
    const a = ws.messages()[Symbol.asyncIterator](),
      b = ws.messages()[Symbol.asyncIterator]();
    const pa = a.next(),
      pb = b.next();
    await ws.connect();
    await ws.send('first');
    await Promise.all([pa, pb]);
    assert.equal(decodes, 1);
    await ws.send('shared');
    await until(() => state.streams.bytes === 6);
    assert.equal(decodes, 1);
    assert.equal((await a.next()).value, 'shared');
    assert.equal(state.streams.bytes, 6);
    assert.equal(decodes, 2);
    await a.return();
    assert.equal(ws.state, 'open');
    await b.return();
    assert.equal(ws.state, 'closed');
    assert.equal(state.streams.bytes, 0);
  }));
test('WS stall and oversized input terminate the correct consumer/connection, never network reconnect', () =>
  withWs(async f => {
    const { client, state } = await f.create();
    const ws = client({
      limits: { maxMessages: 1, maxMessageBytes: 8, maxBufferedBytes: 16, maxConsumerStallMs: 15 },
      reconnect: { limit: 3, baseDelayMs: 1, maxDelayMs: 1 }
    });
    const errors = [];
    ws.onError(e => errors.push(e));
    const it = ws.messages()[Symbol.asyncIterator](),
      first = it.next();
    await ws.connect();
    await ws.send('first');
    await first;
    for (const s of f.sockets) s.send('waiting');
    await until(() => ws.state === 'closed');
    await assert.rejects(it.next(), e => e.errorCode === 'API_STREAM_CONSUMER_STALLED');
    assert.equal(errors.length, 1);
    assert.equal(f.upgrades.length, 1);
    assert.equal(state.streams.bytes, 0);
    const big = client({
      limits: { maxMessageBytes: 4, maxBufferedBytes: 16 },
      reconnect: { limit: 3, baseDelayMs: 1, maxDelayMs: 1 }
    });
    const bi = big.messages()[Symbol.asyncIterator](),
      pending = bi.next();
    void pending.catch(() => {});
    await big.connect();
    for (const s of f.sockets) s.send('12345');
    await assert.rejects(pending, e => e.errorCode === 'API_STREAM_MESSAGE_TOO_LARGE');
    assert.equal(big.state, 'closed');
    assert.equal(f.upgrades.length, 2);
  }));
test('malformed decode terminates once; callbacks and pending next cannot revive a destroyed instance', () =>
  withWs(async f => {
    const { client, instance, state } = await f.create();
    const ws = client({ decoder: JSON.parse }),
      errors = [];
    ws.onError(e => errors.push(e));
    const it = ws.messages()[Symbol.asyncIterator](),
      pending = it.next();
    void pending.catch(() => {});
    await ws.connect();
    await ws.send('bad-json');
    await assert.rejects(pending, e => e.kind === 'parse');
    assert.equal((await it.next()).done, true);
    assert.equal(errors.length, 1);
    const owned = client();
    owned.onMessage(() => instance.destroy());
    owned.onMessage(() => assert.fail('late observer'));
    await owned.connect();
    await owned.send('destroy');
    await until(() => owned.state === 'closed');
    assert.equal(state.streams.consumers, 0);
    assert.equal(state.streams.bytes, 0);
  }));
