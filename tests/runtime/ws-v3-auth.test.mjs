import test from 'node:test';
import assert from 'node:assert/strict';
import { withWs, session, until, deferred, authConfig } from '../fixtures/runtime/ws-runtime-v3.mjs';

test('ticket AUTH_EXPIRED shares one refresh but each connection independently issues/consumes its own ticket', () =>
  withWs(async f => {
    const store = session(),
      gate = deferred();
    let refreshes = 0;
    const { client, state } = await f.create(
      authConfig(f, store, {
        timeoutMs: 1000,
        async refresh() {
          refreshes++;
          await gate.promise;
          store.publish();
          return { kind: 'published' };
        }
      })
    );
    const options = { ticket: { origin: 'backend', path: '/expired', audience: 'fixture' } };
    const a = client(options),
      b = client(options);
    const pa = a.connect(),
      pb = b.connect();
    await until(() => f.requests.length === 2 && refreshes === 1);
    gate.resolve();
    await Promise.all([pa, pb]);
    assert.equal(refreshes, 1);
    assert.equal(f.requests.length, 4);
    assert.equal(f.issued.size, 2);
    assert.ok(f.upgrades.every(x => x.accepted));
    assert.equal(state.sharedWork, 0);
    assert.equal(state.outstanding, 0);
    assert.equal(state.origins.get('backend').controlOutstanding, 0);
    a.close();
    b.close();
  }));
test('ticket ignores generic host responsePolicy; invalid/unknown/forbidden or redirect never refresh or upgrade', () =>
  withWs(async f => {
    const store = session();
    let refreshes = 0,
      policies = 0;
    const { client } = await f.create({
      ...authConfig(f, store, {
        timeoutMs: 1000,
        async refresh() {
          refreshes++;
          store.publish();
          return { kind: 'published' };
        }
      }),
      responsePolicies: {
        default() {
          policies++;
          return { kind: 'auth', reason: 'expired' };
        }
      }
    });
    for (const [path, kind, reason] of [
      ['/invalid', 'auth', 'rejected'],
      ['/unknown', 'auth', 'rejected'],
      ['/forbidden', 'auth', 'forbidden'],
      ['/redirect', 'abort', undefined]
    ]) {
      const ws = client({ ticket: { origin: 'backend', path, audience: 'fixture' } }),
        errors = [];
      ws.onError(e => errors.push(e));
      await assert.rejects(
        ws.connect(),
        e =>
          e.kind === kind &&
          e.reason === reason &&
          e.context.connectionId &&
          e.context.transport === 'websocket' &&
          e.context.phase === 'handshake'
      );
      assert.equal(errors.length, 1);
    }
    assert.equal(refreshes, 0);
    assert.equal(policies, 0);
    assert.equal(f.upgrades.length, 0);
    assert.ok(!f.requests.some(x => x.path === '/must-not-contact'));
  }));
test('post-open 4401 recovers once with a new ticket; repeated 4401 and 4403 stop', () =>
  withWs(async f => {
    const store = session();
    let refreshes = 0;
    const { client } = await f.create(
      authConfig(f, store, {
        timeoutMs: 1000,
        async refresh() {
          refreshes++;
          store.publish();
          return { kind: 'published' };
        }
      })
    );
    const ws = client(),
      errors = [];
    ws.onError(e => errors.push(e));
    await ws.connect();
    await ws.send('expire');
    await until(() => f.upgrades.length === 2 && ws.state === 'open');
    assert.equal(refreshes, 1);
    assert.equal(f.issued.size, 2);
    await ws.send('expire');
    await until(() => ws.state === 'closed');
    assert.equal(refreshes, 1);
    assert.equal(errors.length, 2);
    assert.equal(errors.at(-1).reason, 'expired');
    const forbidden = client();
    const forbiddenErrors = [];
    forbidden.onError(e => forbiddenErrors.push(e));
    await forbidden.connect();
    await forbidden.send('forbid');
    await until(() => forbidden.state === 'closed');
    assert.equal(forbiddenErrors.at(-1).reason, 'forbidden');
    assert.equal(refreshes, 1);
  }));
test('session replacement during refresh cannot issue a ticket for the replacement user or resurrect the handle', () =>
  withWs(async f => {
    const store = session(),
      gate = deferred();
    let refreshes = 0;
    const { client, state } = await f.create(
      authConfig(f, store, {
        timeoutMs: 1000,
        async refresh(c) {
          refreshes++;
          await gate.promise;
          if (c.isCurrent()) store.publish();
          return { kind: 'published' };
        }
      })
    );
    const ws = client(),
      errors = [];
    ws.onError(e => errors.push(e));
    await ws.connect();
    await ws.send('expire');
    await until(() => refreshes === 1);
    store.set({ token: 'other-user', context: { id: 'other', sessionEpoch: 'epoch2', credentialVersion: 0 } });
    await until(() => ws.state === 'closed');
    gate.resolve();
    await until(() => state.sharedWork === 0);
    assert.equal(f.requests.length, 1);
    assert.equal(f.upgrades.length, 1);
    assert.equal(errors.at(-1).kind, 'auth');
  }));
test('cancelled/expired ticket refresh keeps actual shared work draining and suppresses late ticket creation', () =>
  withWs(async f => {
    const store = session(),
      gate = deferred();
    let refreshes = 0;
    const { client, state } = await f.create(
      authConfig(f, store, {
        timeoutMs: 20,
        async refresh(c) {
          refreshes++;
          await gate.promise;
          if (c.isCurrent()) store.publish();
          return { kind: 'published' };
        }
      })
    );
    const controller = new AbortController();
    const ws = client({
      signal: controller.signal,
      ticket: { origin: 'backend', path: '/expired', audience: 'fixture' }
    });
    const pending = ws.connect();
    void pending.catch(() => {});
    await until(() => refreshes === 1);
    controller.abort();
    await assert.rejects(pending, e => e.kind === 'abort');
    await until(() => state.sharedWork === 1);
    assert.equal(f.requests.length, 1);
    assert.equal(f.upgrades.length, 0);
    gate.resolve();
    await until(() => state.sharedWork === 0);
    assert.equal(f.requests.length, 1);
  }));
test('malformed or reflected ticket responses expose no ticket/body/header/cause secrets to host errors', () =>
  withWs(async f => {
    const secret = 'synthetic-ticket-secret';
    f.overrides.set('/bad', (req, res) =>
      res
        .writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
        .end(JSON.stringify({ ticket: secret, expiresAt: 'expired' }))
    );
    f.overrides.set('/fail', (req, res) =>
      res
        .writeHead(500, { 'Content-Type': 'application/json', 'X-Secret': secret })
        .end(JSON.stringify({ ticket: secret }))
    );
    const { client } = await f.create();
    for (const path of ['/bad', '/fail']) {
      const ws = client({ ticket: { origin: 'backend', path, audience: 'fixture' } });
      await assert.rejects(
        ws.connect(),
        e =>
          !JSON.stringify(e).includes(secret) && !e.cause && !e.response?.body && !e.response?.headers.has('x-secret')
      );
    }
    assert.equal(f.upgrades.length, 0);
  }));
test('ticket wire validates status/media/no-store, future ISO expiry/TTL and independent 4KiB ticket bound', () =>
  withWs(async f => {
    const cases = [
      { status: 201 },
      { type: 'text/plain' },
      { cache: 'public' },
      { ticket: '' },
      { ticket: 1 },
      { ticket: 'x'.repeat(4097) },
      { expiresAt: new Date(Date.now() - 1000).toISOString() },
      { expiresAt: new Date(Date.now() + 120000).toISOString() },
      { expiresAt: Date.now() + 30000 }
    ];
    const { client } = await f.create();
    for (const [index, change] of cases.entries()) {
      const path = '/wire-' + index;
      f.overrides.set(path, (req, res) =>
        res
          .writeHead(change.status ?? 200, {
            'Content-Type': change.type ?? 'application/json',
            'Cache-Control': change.cache ?? 'no-store'
          })
          .end(
            JSON.stringify({ ticket: 'synthetic', expiresAt: new Date(Date.now() + 30000).toISOString(), ...change })
          )
      );
      await assert.rejects(
        client({ ticket: { origin: 'backend', path, audience: 'fixture' } }).connect(),
        e => e.kind === 'parse'
      );
    }
    assert.equal(f.upgrades.length, 0);
  }));
test('an error observer sees reconnecting and may close terminally before refresh or network retry starts', () =>
  withWs(async f => {
    const store = session();
    let refreshes = 0;
    const { client, state } = await f.create(
      authConfig(f, store, {
        timeoutMs: 1000,
        async refresh() {
          refreshes++;
          store.publish();
          return { kind: 'published' };
        }
      })
    );
    for (const command of ['disconnect', 'expire']) {
      const ws = client({ reconnect: { limit: 1, baseDelayMs: 1, maxDelayMs: 1 } }),
        states = [];
      ws.onError(() => {
        states.push(ws.state);
        ws.close();
      });
      await ws.connect();
      await ws.send(command);
      await until(() => ws.state === 'closed');
      assert.deepEqual(states, ['reconnecting']);
      assert.equal(state.recovery.size, 0);
    }
    assert.equal(refreshes, 0);
    assert.equal(f.requests.length, 2);
    assert.equal(f.upgrades.length, 2);
  }));
