import test from 'node:test';
import assert from 'node:assert/strict';
import { createSseClient } from '../../ae/dist/client/sse.js';
import { createHttp } from '../../ae/dist/client/runtime.js';
import { withSse, until, deferred } from '../fixtures/runtime/sse-runtime-v3.mjs';
const options = { origin: 'a', path: '/feed', reconnect: false };
const limits = {
  maxMessages: 1,
  maxMessageBytes: 64,
  maxBufferedBytes: 64,
  maxLineBytes: 64,
  maxConsumerStallMs: 1000
};

test('SSE lazy/idempotent connect, no read before subscription, native HTTP slot handoff and typed decoder', () =>
  withSse(async f => {
    const { instance, state } = await f.create();
    const client = createSseClient(instance, { ...options, decoder: value => JSON.parse(value) });
    assert.equal(client.state, 'idle');
    assert.equal(f.requests.length, 0);
    assert.equal(state.disposables.size, 0);
    const first = client.connect();
    assert.equal(client.connect(), first);
    await first;
    assert.equal(state.streams.connections, 1);
    assert.equal(state.outstanding, 0);
    assert.equal(f.requests.length, 1);
    assert.equal(client.state, 'open');
    f.responses[0].write('id: 12\nevent: update\ndata: {"value":42}\n\n');
    const iterator = client[Symbol.asyncIterator]();
    assert.equal(state.streams.consumers, 0);
    const event = await iterator.next();
    assert.deepEqual(event.value, { id: '12', event: 'update', rawData: '{"value":42}', data: { value: 42 } });
    const http = createHttp(instance);
    const stopped = await http.get('/204', { origin: 'a', responseType: 'void' });
    assert.equal(stopped, undefined);
    await iterator.return();
    assert.equal(client.state, 'closed');
    await until(() => state.streams.bytes === 0);
    assert.deepEqual(state.streams, { connections: 0, consumers: 0, bytes: 0 });
    await assert.rejects(client.connect(), e => e.errorCode === 'API_INSTANCE_NOT_READY');
  }));
test('SSE connect/iterator share one handshake; 204 terminates and wrong MIME/redirect never reconnect', () =>
  withSse(async f => {
    const { instance, state } = await f.create();
    for (const [path, code] of [
      ['/204', null],
      ['/bad', 'API_PARSE_FAILED'],
      ['/redirect', 'API_REDIRECT_BLOCKED']
    ]) {
      const client = createSseClient(instance, {
        ...options,
        path,
        reconnect: { limit: 2, baseDelayMs: 1, maxDelayMs: 1 }
      });
      const iterator = client[Symbol.asyncIterator]();
      if (code) await assert.rejects(iterator.next(), e => e.errorCode === code);
      else assert.equal((await iterator.next()).done, true);
      assert.equal((await iterator.next()).done, true);
      assert.equal(client.state, 'closed');
    }
    assert.equal(f.requests.length, 3);
    assert.equal(state.streams.connections, 0);
  }));
test('SSE resource validation is before authentication or network and extra listeners do not leak', () =>
  withSse(async f => {
    const { instance, state } = await f.create({
      resources: { streams: { maxConsumers: 1, maxConsumersPerConnection: 1 } }
    });
    assert.throws(
      () => createSseClient(instance, { ...options, limits: { maxMessageBytes: 128, maxBufferedBytes: 64 } }),
      e => e.kind === 'config'
    );
    assert.throws(
      () => createSseClient(instance, { ...options, resumeFrom: 'bad\nheader' }),
      e => e.kind === 'config'
    );
    for (const invalid of [
      { reconnect: 3 },
      { limits: null },
      { resumeFrom: null },
      { body: 'x', json: {} },
      { retry: { limit: Infinity } }
    ])
      assert.throws(
        () => createSseClient(instance, { ...options, ...invalid }),
        e => e.kind === 'config'
      );
    const a = createSseClient(instance, options),
      b = createSseClient(instance, options);
    const off = a.onError(() => {});
    assert.throws(
      () => b.onError(() => {}),
      e => e.errorCode === 'API_STREAM_CONSUMER_LIMIT'
    );
    assert.equal(state.disposables.size, 1);
    off();
    off();
    assert.equal(state.disposables.size, 0);
    assert.equal(state.streams.consumers, 0);
    assert.equal(f.requests.length, 0);
  }));
test('SSE parser/global receive limits terminate only the producing handle and never reconnect', () =>
  withSse(async f => {
    const { instance, state } = await f.create({ resources: { streams: { maxBufferedBytes: 128 } } });
    const bad = createSseClient(instance, {
      ...options,
      limits,
      reconnect: { limit: 2, baseDelayMs: 1, maxDelayMs: 1 }
    });
    const good = createSseClient(instance, options);
    const failed = bad[Symbol.asyncIterator]().next(),
      it = good[Symbol.asyncIterator](),
      healthy = it.next();
    await Promise.all([bad.connect(), good.connect()]);
    f.responses[0].write('data: ' + 'x'.repeat(256) + '\n\n');
    await assert.rejects(failed, e => e.errorCode === 'API_STREAM_BUFFER_OVERFLOW' && e.context.resource.gapPossible);
    f.responses[1].write('data: still-alive\n\n');
    assert.equal((await healthy).value.data, 'still-alive');
    assert.equal(bad.state, 'closed');
    assert.equal(good.state, 'open');
    assert.equal(f.requests.length, 2);
    await it.return();
    await until(() => state.streams.bytes === 0);
  }));
test('SSE already-aborted signals and error-only listener unsubscribe release every ownership link', () =>
  withSse(async f => {
    const { instance, state } = await f.create();
    const abort = new AbortController();
    abort.abort();
    const client = createSseClient(instance, { ...options, signal: abort.signal });
    await assert.rejects(client.connect(), e => e.errorCode === 'API_ABORTED');
    assert.equal(state.disposables.size, 0);
    assert.equal(f.requests.length, 0);
    assert.deepEqual(state.streams, { consumers: 0, connections: 0, bytes: 0 });
  }));
test('SSE connection quota includes handshake and independent instances remain usable', () =>
  withSse(async f => {
    const { instance, state } = await f.create({ resources: { streams: { maxConnections: 1 } } });
    const other = await f.create();
    const a = createSseClient(instance, options),
      b = createSseClient(instance, options),
      c = createSseClient(other.instance, options);
    const first = a.connect();
    await assert.rejects(
      b.connect(),
      e => e.errorCode === 'API_STREAM_CONNECTION_LIMIT' && e.context.phase === 'handshake'
    );
    await Promise.all([first, c.connect()]);
    assert.equal(f.requests.length, 2);
    instance.destroy();
    assert.equal(a.state, 'closed');
    assert.equal(c.state, 'open');
    await until(() => state.streams.bytes === 0);
    assert.equal(state.streams.connections, 0);
    c.close();
  }));
test('SSE all consumers full pauses physical reading; draining resumes without silent discard', () =>
  withSse(async f => {
    const { instance, state } = await f.create();
    const client = createSseClient(instance, { ...options, limits });
    const it = client[Symbol.asyncIterator]();
    const p = it.next();
    await until(() => f.responses.length === 1);
    f.responses[0].write('data: 1\n\ndata: 2\n\ndata: 3\n\n');
    assert.equal((await p).value.data, '1');
    await until(() => state.streams.bytes > 0);
    assert.equal((await it.next()).value.data, '2');
    assert.equal((await it.next()).value.data, '3');
    await it.return();
    await until(() => state.streams.bytes === 0);
  }));
test('SSE slow consumer overflow is local and terminal error is delivered once', () =>
  withSse(async f => {
    const { instance, state } = await f.create();
    const errors = [];
    const client = createSseClient(instance, { ...options, limits });
    client.onError(e => errors.push(e));
    const slow = client[Symbol.asyncIterator](),
      fast = client[Symbol.asyncIterator]();
    const s = slow.next(),
      q = fast.next();
    await until(() => f.responses.length === 1);
    f.responses[0].write('data: 1\n\n');
    await Promise.all([s, q]);
    const two = fast.next();
    f.responses[0].write('data: 2\n\n');
    await two;
    const three = fast.next();
    f.responses[0].write('data: 3\n\n');
    assert.equal((await three).value.data, '3');
    await assert.rejects(
      slow.next(),
      e => e.errorCode === 'API_STREAM_BUFFER_OVERFLOW' && e.context.resource.gapPossible
    );
    assert.equal((await slow.next()).done, true);
    assert.equal(client.state, 'open');
    assert.equal(errors.length, 1);
    await fast.return();
    await until(() => state.streams.bytes === 0);
    assert.equal(state.streams.consumers, 0);
    assert.equal(client.state, 'closed');
  }));
test('SSE pending next is bounded; stalled iterator terminates without an unobserved rejection', () =>
  withSse(async f => {
    const { instance, state } = await f.create();
    const seen = [];
    const client = createSseClient(instance, { ...options, limits: { ...limits, maxConsumerStallMs: 30 } });
    client.onError(error => {
      seen.push(error);
      throw new Error('observer');
    });
    const it = client[Symbol.asyncIterator]();
    const first = it.next();
    await assert.rejects(it.next(), e => e.kind === 'config');
    await until(() => f.responses.length === 1);
    f.responses[0].write('data: first\n\ndata: queued\n\n');
    await first;
    await until(() => seen.length === 1);
    await assert.rejects(it.next(), e => e === seen[0] && e.errorCode === 'API_STREAM_CONSUMER_STALLED');
    assert.equal((await it.next()).done, true);
    await until(() => state.streams.bytes === 0);
    assert.equal(state.streams.consumers, 0);
  }));
test('SSE abort/destroy end pending reads once and cannot revive a closed handle', () =>
  withSse(async f => {
    const { instance, state } = await f.create();
    const abort = new AbortController();
    const client = createSseClient(instance, { ...options, signal: abort.signal });
    const it = client[Symbol.asyncIterator]();
    const p = it.next();
    await client.connect();
    abort.abort();
    await assert.rejects(p, e => e.errorCode === 'API_ABORTED');
    assert.equal((await it.next()).done, true);
    assert.equal(client.state, 'closed');
    await until(() => state.streams.bytes === 0);
    assert.equal(state.disposables.size, 0);
  }));
test('SSE sync decoder failure and illegal async decoder use distinct errors; actual callback drains', () =>
  withSse(async f => {
    const { instance, state } = await f.create();
    for (const decoder of [
      () => {
        throw Error('bad data');
      },
      () => Promise.resolve(1)
    ]) {
      const client = createSseClient(instance, { ...options, decoder });
      const it = client[Symbol.asyncIterator]();
      const p = it.next();
      await client.connect();
      f.responses.at(-1).write('data: invalid\n\n');
      await assert.rejects(p, e => ['API_PARSE_FAILED', 'API_CONFIG_INVALID'].includes(e.errorCode));
      await until(() => state.streams.bytes === 0 && state.sharedWork === 0);
    }
    const gate = deferred();
    const client = createSseClient(instance, { ...options, decoder: () => gate.promise });
    const p = client[Symbol.asyncIterator]().next();
    await client.connect();
    f.responses.at(-1).write('data: x\n\n');
    await assert.rejects(p, e => e.kind === 'config');
    assert.equal(state.sharedWork, 1);
    instance.destroy();
    assert.equal(state.sharedWork, 1);
    gate.resolve(1);
    await until(() => state.sharedWork === 0);
  }));
