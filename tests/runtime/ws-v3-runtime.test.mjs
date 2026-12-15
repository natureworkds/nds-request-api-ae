import test from 'node:test';
import assert from 'node:assert/strict';
import { withWs, until, deferred } from '../fixtures/runtime/ws-runtime-v3.mjs';
import { createWsClient } from '../../ae/dist/client/ws.js';

test('native WS is lazy; independently signed tickets, text/binary and iterator/listener ownership work', () =>
  withWs(async f => {
    const { client, state } = await f.create();
    const a = client(),
      b = client();
    const ia = a.messages()[Symbol.asyncIterator](),
      ib = b.messages()[Symbol.asyncIterator]();
    const pa = ia.next(),
      pb = ib.next();
    assert.equal(a.state, 'idle');
    assert.equal(f.requests.length, 0);
    await Promise.all([a.connect(), a.connect(), b.connect()]);
    assert.equal(f.requests.length, 2);
    assert.equal(f.issued.size, 2);
    assert.equal(f.upgrades.length, 2);
    assert.ok(f.upgrades.every(x => x.accepted && !x.credentialHeader && x.keys.join(',') === 'ticket,connectionId'));
    assert.equal(state.streams.connections, 2);
    await a.send('hello');
    await b.send(new Uint8Array([4, 5, 6]).subarray(1));
    assert.equal((await pa).value, 'hello');
    assert.deepEqual([...new Uint8Array((await pb).value)], [5, 6]);
    await ia.return();
    assert.equal(a.state, 'closed');
    assert.equal(b.state, 'open');
    await assert.rejects(a.connect(), e => e.kind === 'config');
    await ib.return();
    await until(() => state.streams.connections === 0 && !f.sockets.size);
    assert.equal(state.streams.bytes, 0);
    assert.equal(state.streams.consumers, 0);
  }));
test('connect before subscription stores no history; immediate observers do not become an async work pool', () =>
  withWs(async f => {
    const { client, state } = await f.create();
    const ws = client();
    await ws.connect();
    for (const s of f.sockets) s.send('not-saved');
    await new Promise(resolve => setTimeout(resolve, 15));
    assert.equal(state.streams.bytes, 0);
    const seen = [],
      off = ws.onMessage(async value => {
        seen.push(value);
        throw Error('host observer');
      });
    await ws.send('now');
    await until(() => seen.length === 1);
    assert.deepEqual(seen, ['now']);
    off();
    off();
    assert.equal(ws.state, 'closed');
    assert.equal(state.streams.consumers, 0);
  }));
test('handshake HTTP rejection stays network/handshake with no fabricated status or automatic auth refresh', () =>
  withWs(async f => {
    const { client, state } = await f.create();
    const ws = client({ path: '/reject' }),
      seen = [];
    ws.onError(e => seen.push(e));
    await assert.rejects(
      ws.connect(),
      e =>
        e.kind === 'network' &&
        e.context.phase === 'handshake' &&
        !e.response &&
        !JSON.stringify(e).includes('fixture-')
    );
    assert.equal(seen.length, 1);
    assert.equal(ws.state, 'closed');
    assert.equal(f.requests.length, 1);
    assert.equal(state.streams.connections, 0);
  }));
test('network reconnect is bounded, keeps accepted queued messages in order and always gets a new ticket', () =>
  withWs(async f => {
    const { client, state } = await f.create();
    const ws = client({ reconnect: { limit: 1, baseDelayMs: 1, maxDelayMs: 2 } });
    const it = ws.messages()[Symbol.asyncIterator]();
    const first = it.next();
    await ws.connect();
    await ws.send('first');
    assert.equal((await first).value, 'first');
    await ws.send('queued');
    await until(() => state.streams.bytes > 0);
    await ws.send('disconnect');
    await until(() => f.upgrades.length === 2 && ws.state === 'open');
    assert.equal((await it.next()).value, 'queued');
    const last = it.next();
    void last.catch(() => {});
    await ws.send('disconnect');
    await assert.rejects(last, e => e.kind === 'network');
    assert.equal(ws.state, 'closed');
    assert.equal(f.issued.size, 2);
    assert.equal((await it.next()).done, true);
  }));
test('close/abort/destroy during ticket or handshake do not revive; close validation does not close a healthy handle', () =>
  withWs(async f => {
    const gate = deferred();
    f.gates.set('/slow', gate);
    const { client, state, instance } = await f.create();
    const controller = new AbortController();
    const ws = client({ signal: controller.signal, ticket: { origin: 'backend', path: '/slow', audience: 'fixture' } });
    const pending = ws.connect();
    void pending.catch(() => {});
    await until(() => f.requests.length === 1);
    controller.abort();
    await assert.rejects(pending, e => e.kind === 'abort');
    gate.resolve();
    await until(() => state.sharedWork === 0);
    assert.equal(f.upgrades.length, 0);
    assert.equal(ws.state, 'closed');
    const good = client();
    await good.connect();
    assert.throws(
      () => good.close(1009),
      e => e.kind === 'config'
    );
    assert.throws(
      () => good.close(1000, '中'.repeat(42)),
      e => e.kind === 'config'
    );
    assert.equal(good.state, 'open');
    instance.destroy();
    assert.equal(good.state, 'closed');
    assert.equal(state.streams.connections, 0);
  }));
test('all WS input is checked before credentials/network, including unknown options and forbidden path/protocol forms', () =>
  withWs(async f => {
    const { client, instance, state } = await f.create();
    for (const options of [
      { path: 'https://other.invalid' },
      { path: '/../outside' },
      { protocols: 'chat' },
      { protocols: ['chat', 'chat'] },
      { protocols: ['bad proto'] },
      { reconnect: true },
      { headers: { Authorization: 'secret' } },
      { ticket: { origin: 'backend', path: '/ticket?token=bad', audience: 'fixture' } }
    ])
      assert.throws(
        () => client(options),
        e => e.kind === 'config'
      );
    const ws = client();
    assert.throws(
      () => ws.onMessage(null),
      e => e.kind === 'config'
    );
    ws.close();
    const native = globalThis.WebSocket;
    try {
      delete globalThis.WebSocket;
      assert.throws(
        () => createWsClient(instance, { origin: 'backend' }),
        e => e.errorCode === 'API_CAPABILITY_MISSING'
      );
    } finally {
      globalThis.WebSocket = native;
    }
    assert.equal(f.requests.length, 0);
    assert.equal(state.disposables.size, 0);
  }));
test('idle error-listener unsubscribe releases signal/disposal registration and permits bounded reuse without connecting', () =>
  withWs(async f => {
    const { client, state } = await f.create();
    for (let i = 0; i < 50; i++) {
      const ws = client();
      const off = ws.onError(() => {});
      off();
      off();
      assert.equal(ws.state, 'idle');
    }
    assert.equal(state.disposables.size, 0);
    assert.equal(state.streams.consumers, 0);
    assert.equal(f.requests.length, 0);
  }));
