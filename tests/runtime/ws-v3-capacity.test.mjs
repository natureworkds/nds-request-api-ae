import test from 'node:test';
import assert from 'node:assert/strict';
import { withWs, until, deferred } from '../fixtures/runtime/ws-runtime-v3.mjs';
import { withNativeFixture } from '../fixtures/runtime/ws-native-v3.mjs';

test('send synchronously measures UTF8/view/Blob bytes plus native bufferedAmount without creating a send queue', () =>
  withWs(f =>
    withNativeFixture(async Native => {
      const { client } = await f.create();
      const ws = client({ limits: { maxMessageBytes: 8, maxBufferedBytes: 16, maxSendBufferedBytes: 5 } });
      await ws.connect();
      const native = Native.instances[0];
      native.bufferedAmount = 3;
      await assert.rejects(
        ws.send('中'),
        e => e.errorCode === 'API_WS_SEND_BUFFER_FULL' && e.context.resource.requestState === 'not-sent'
      );
      assert.equal(native.sends.length, 0);
      assert.equal(ws.state, 'open');
      await ws.send(new Uint8Array(1024).subarray(0, 2));
      assert.equal(native.sends.length, 1);
      native.bufferedAmount = 0;
      await ws.send(new Blob(['abc']));
      assert.equal(native.sends.length, 2);
      await assert.rejects(ws.send('中中中'), e => e.errorCode === 'API_STREAM_MESSAGE_TOO_LARGE');
      await assert.rejects(ws.send({ unexpected: 'object' }), e => e.kind === 'config');
      assert.equal(native.sends.length, 2);
      ws.close();
      assert.deepEqual(native.closes, [{ code: undefined, reason: undefined }]);
    })
  ));
test('heartbeat under local send pressure reports capacity without false pong timeout, refresh, reconnect or illegal close code', () =>
  withWs(f =>
    withNativeFixture(async Native => {
      const { client } = await f.create();
      const errors = [];
      const ws = client({
        heartbeat: { intervalMs: 5, timeoutMs: 5, ping: 'ping', isPong: v => v === 'pong' },
        reconnect: { limit: 2, baseDelayMs: 1, maxDelayMs: 1 }
      });
      ws.onError(e => errors.push(e));
      await ws.connect();
      const native = Native.instances[0];
      native.bufferedAmount = 1048576;
      await until(() => errors.length >= 2);
      assert.ok(errors.every(e => e.errorCode === 'API_WS_SEND_BUFFER_FULL'));
      assert.equal(ws.state, 'open');
      assert.equal(native.sends.length, 0);
      assert.equal(Native.instances.length, 1);
      ws.close();
      assert.ok(native.closes.every(x => x.code === undefined));
    })
  ));
test('instance receive budget and listener/iterator quotas reject locally, preserve another instance and return owned resources', () =>
  withWs(f =>
    withNativeFixture(async Native => {
      const resources = {
        streams: { maxConnections: 1, maxConsumers: 2, maxConsumersPerConnection: 2, maxBufferedBytes: 8 }
      };
      const a = await f.create({ resources }),
        b = await f.create();
      const ws = a.client(),
        other = b.client();
      const errors = [];
      ws.onError(e => errors.push(e));
      const it = ws.messages()[Symbol.asyncIterator](),
        pending = it.next();
      void pending.catch(() => {});
      assert.throws(
        () => ws.onMessage(() => {}),
        e => e.errorCode === 'API_STREAM_CONSUMER_LIMIT'
      );
      await Promise.all([ws.connect(), other.connect()]);
      const native = Native.instances[0];
      native.receive(new Uint8Array(32).subarray(0, 1));
      await assert.rejects(
        pending,
        e => e.errorCode === 'API_STREAM_BUFFER_OVERFLOW' && e.context.resource.scope === 'instance'
      );
      assert.equal(ws.state, 'closed');
      assert.equal(other.state, 'open');
      assert.equal(a.state.streams.bytes, 0);
      assert.equal(a.state.streams.consumers, 0);
      const more = a.client();
      await more.connect();
      const denied = a.client();
      await assert.rejects(denied.connect(), e => e.errorCode === 'API_STREAM_CONNECTION_LIMIT');
      other.close();
      more.close();
      assert.equal(b.state.streams.connections, 0);
    })
  ));
test('ticket control admission is bounded per origin and prioritized while total native HTTP concurrency remains fixed', () =>
  withWs(async f => {
    const gates = [deferred(), deferred()];
    f.gates.set('/hold', gates[0]);
    f.gates.set('/ticket', gates[1]);
    const { client, instance, state } = await f.create({
      origins: [{ tag: 'backend', baseURL: f.baseURL, auth: 'none', concurrency: 1 }]
    });
    const normal = instance.request('/hold', { origin: 'backend' });
    await until(() => f.requests.length === 1);
    const queued = instance.request('/normal', { origin: 'backend' });
    const a = client(),
      b = client(),
      c = client();
    const pa = a.connect(),
      pb = b.connect();
    void pa.catch(() => {});
    void pb.catch(() => {});
    await assert.rejects(
      c.connect(),
      e => e.errorCode === 'API_SHARED_WORK_LIMIT' && e.context.resource.scope === 'origin'
    );
    assert.equal(state.origins.get('backend').controlOutstanding, 2);
    gates[0].resolve();
    await normal;
    await until(() => f.requests.length === 2);
    assert.equal(f.requests[1].path, '/ticket');
    gates[1].resolve();
    await Promise.all([pa, pb, queued]);
    assert.equal(state.origins.get('backend').controlOutstanding, 0);
    assert.equal(state.sharedWork, 0);
    a.close();
    b.close();
  }));
test('illegal async encoder remains draining until settlement; it cannot leak a send or be masked as a network error', () =>
  withWs(f =>
    withNativeFixture(async Native => {
      const gate = deferred();
      const { client, state } = await f.create();
      const ws = client({ encoder: () => gate.promise });
      await ws.connect();
      await assert.rejects(ws.send('payload'), e => e.kind === 'config');
      assert.equal(state.sharedWork, 1);
      assert.equal(Native.instances[0].sends.length, 0);
      ws.close();
      assert.equal(state.sharedWork, 1);
      gate.resolve('late');
      await until(() => state.sharedWork === 0);
      assert.equal(Native.instances[0].sends.length, 0);
    })
  ));
test('successful heartbeat gets pongs; absent pong terminates once without an implicit reconnect', () =>
  withWs(async f => {
    const { client } = await f.create();
    const ok = client({ heartbeat: { intervalMs: 5, timeoutMs: 50, ping: 'ping', isPong: v => v === 'pong' } });
    await ok.connect();
    await until(() => f.messages.length >= 2);
    assert.equal(ok.state, 'open');
    ok.close();
    const errors = [],
      bad = client({
        path: '/no-pong',
        heartbeat: { intervalMs: 5, timeoutMs: 10, ping: 'ping', isPong: v => v === 'pong' }
      });
    bad.onError(e => errors.push(e));
    await bad.connect();
    await until(() => bad.state === 'closed');
    assert.equal(errors.length, 1);
    assert.equal(errors[0].kind, 'timeout');
  }));
test('long finite WS reconnect delay is not clamped into an immediate retry and cancellation releases it', () =>
  withWs(async f => {
    const { client } = await f.create();
    const warnings = [];
    const onWarning = w => warnings.push(w.name);
    process.on('warning', onWarning);
    const ws = client({
      path: '/reject',
      reconnect: { limit: 2, baseDelayMs: Number.MAX_SAFE_INTEGER, maxDelayMs: Number.MAX_SAFE_INTEGER }
    });
    const pending = ws.connect();
    void pending.catch(() => {});
    try {
      await until(() => f.upgrades.length === 1);
      await new Promise(resolve => setTimeout(resolve, 30));
      assert.equal(f.requests.length, 1);
      assert.equal(ws.state, 'reconnecting');
      assert.ok(!warnings.includes('TimeoutOverflowWarning'));
      ws.close();
      await assert.rejects(pending, e => e.kind === 'abort');
    } finally {
      ws.close();
      process.off('warning', onWarning);
    }
  }));
test('long finite control-queue deadline stays queued until the shared origin slot is released', () =>
  withWs(async f => {
    const gate = deferred();
    f.gates.set('/hold', gate);
    const { instance, client } = await f.create({
      origins: [
        {
          tag: 'backend',
          baseURL: f.baseURL,
          auth: 'none',
          concurrency: 1,
          queue: { maxQueueWaitMs: Number.MAX_SAFE_INTEGER }
        }
      ]
    });
    const hold = instance.request('/hold', { origin: 'backend' });
    void hold.catch(() => {});
    await until(() => f.requests.length === 1);
    const ws = client();
    let outcome = 'waiting';
    const pending = ws.connect();
    void pending.then(
      () => (outcome = 'open'),
      () => (outcome = 'failed')
    );
    try {
      await new Promise(resolve => setTimeout(resolve, 30));
      assert.equal(outcome, 'waiting');
      gate.resolve();
      await Promise.all([hold, pending]);
      assert.equal(outcome, 'open');
    } finally {
      gate.resolve();
      ws.close();
    }
  }));
