import test from 'node:test';
import assert from 'node:assert/strict';
import { createSseClient } from '../../ae/dist/client/sse.js';
import { session } from '../fixtures/runtime/recovery-runtime-v3.mjs';
import { withSse, until } from '../fixtures/runtime/sse-runtime-v3.mjs';
const options = { origin: 'a', path: '/feed', reconnect: false };

test('SSE explicit POST replay rebuilds the same body and obeys the lifetime retry cap', () =>
  withSse(async f => {
    f.handle((req, res) => {
      res.writeHead(200, { 'Content-Type': 'text/event-stream' }).end('data: ok\n\n');
    });
    const { instance } = await f.create();
    const client = createSseClient(instance, {
      ...options,
      method: 'POST',
      json: { action: 2 },
      authReplay: { basis: 'semantic-idempotency', reason: 'Fixture service only opens a read stream' },
      reconnect: { limit: 1, baseDelayMs: 1, maxDelayMs: 1 }
    });
    const values = [];
    for await (const event of client) values.push(event.data);
    assert.deepEqual(values, ['ok', 'ok']);
    assert.equal(f.requests.length, 2);
    assert.ok(f.requests.every(request => request.body === '{"action":2}'));
  }));
test('SSE replay is bounded, preserves queued order and uses latest/cleared UTF-8 Last-Event-ID', () =>
  withSse(async f => {
    let calls = 0;
    f.handle((req, res) => {
      calls++;
      if (calls === 3) {
        res.writeHead(204).end();
        return;
      }
      res.writeHead(200, { 'Content-Type': 'text/event-stream' });
      res.end(calls === 1 ? 'id: 事件\ndata: first\n\n' : 'id:\ndata: second\n\n');
    });
    const { instance, state } = await f.create();
    const client = createSseClient(instance, { ...options, reconnect: { limit: 2, baseDelayMs: 1, maxDelayMs: 1 } });
    const it = client[Symbol.asyncIterator]();
    assert.equal((await it.next()).value.data, 'first');
    assert.equal((await it.next()).value.data, 'second');
    assert.equal((await it.next()).done, true);
    assert.equal(f.requests[1].headers['last-event-id'], Buffer.from('事件').toString('latin1'));
    assert.equal(f.requests[2].headers['last-event-id'], undefined);
    await until(() => state.streams.bytes === 0);
  }));
test('SSE POST is not automatically replayed without explicit safety authorization', () =>
  withSse(async f => {
    f.handle((req, res) => {
      res.writeHead(200, { 'Content-Type': 'text/event-stream' }).end('data: ok\n\n');
    });
    const { instance } = await f.create();
    const client = createSseClient(instance, {
      ...options,
      method: 'POST',
      json: { action: 1 },
      reconnect: { limit: 2, baseDelayMs: 1, maxDelayMs: 1 }
    });
    const values = [];
    for await (const event of client) values.push(event.data);
    assert.deepEqual(values, ['ok']);
    assert.equal(f.requests.length, 1);
    assert.equal(f.requests[0].body, '{"action":1}');
    assert.equal(f.requests[0].headers['content-type'], 'application/json');
  }));
test('SSE uses shared bearer injection and refuses publication after session replacement', () =>
  withSse(async f => {
    const store = session();
    const { instance, state } = await f.create({
      origins: [{ tag: 'a', baseURL: f.baseURL }],
      auth: {
        provider: store.provider,
        inheritOrigins: ['a'],
        fallback: { type: 'http', scheme: 'bearer' },
        recovery: { timeoutMs: 1000, refresh: async () => ({ kind: 'failed' }) }
      }
    });
    const client = createSseClient(instance, options);
    const it = client[Symbol.asyncIterator]();
    const p = it.next();
    await client.connect();
    assert.equal(f.requests[0].headers.authorization, 'Bearer old-0');
    store.set({ token: 'other', context: { id: 'other', sessionEpoch: 'other-epoch', credentialVersion: 0 } });
    f.responses[0].write('data: stale-session\n\n');
    await assert.rejects(p, e => e.kind === 'auth');
    await until(() => state.streams.bytes === 0);
  }));
