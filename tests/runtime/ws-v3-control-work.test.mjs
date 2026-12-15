import test from 'node:test';
import assert from 'node:assert/strict';
import { withWs, until, deferred } from '../fixtures/runtime/ws-runtime-v3.mjs';

const origins = f =>
  ['backend', 'a', 'b', 'c', 'overflow'].map(tag => ({
    tag,
    baseURL: f.baseURL,
    auth: 'none',
    concurrency: 2
  }));
const clients = (client, path = '/ticket') =>
  ['backend', 'a', 'b', 'c'].flatMap(origin =>
    [0, 1].map(() => client({ ticket: { origin, path, audience: 'fixture' } }))
  );

test('eight retained ticket requests settle at default shared-work capacity without a ninth internal reservation', () =>
  withWs(async f => {
    const gate = deferred();
    f.gates.set('/ticket', gate);
    let policies = 0;
    const { client, state } = await f.create({
      origins: origins(f),
      responsePolicies: {
        default() {
          policies++;
          throw new Error('Ticket must not call host policy');
        }
      }
    });
    const sockets = clients(client),
      pending = sockets.map(s => s.connect());
    for (const p of pending) void p.catch(() => {});
    try {
      await until(() => f.requests.length === 8);
      assert.equal(state.sharedWork, 8);
      assert.equal(state.outstanding, 0);
      assert.equal(state.streams.connections, 8);
      for (const origin of [...state.origins.values()].slice(0, 4)) assert.equal(origin.controlOutstanding, 2);
      const overflow = client({ ticket: { origin: 'overflow', path: '/ticket', audience: 'fixture' } });
      await assert.rejects(
        overflow.connect(),
        e => e.errorCode === 'API_SHARED_WORK_LIMIT' && e.context.resource.scope === 'instance'
      );
      assert.equal(f.requests.length, 8);
      assert.equal(state.streams.connections, 8);
      gate.resolve();
      await Promise.all(pending);
      assert.equal(state.sharedWork, 0);
      assert.equal(state.streams.connections, 8);
      assert.equal(f.upgrades.length, 8);
      assert.ok(f.upgrades.every(x => x.accepted));
      assert.equal(policies, 0);
      for (const s of sockets) s.close();
      assert.equal(state.streams.connections, 0);
      for (const origin of state.origins.values()) assert.equal(origin.controlOutstanding, 0);
    } finally {
      gate.resolve();
      for (const s of sockets) s.close();
      await Promise.allSettled(pending);
    }
  }));

test('full ticket capacity still classifies explicit expiry, unknown 401, 403 and bad wire without consulting host policy', () =>
  withWs(async f => {
    for (const [path, expected] of [
      ['/expired', 'AUTH_EXPIRED'],
      ['/unknown', 'AUTH_REJECTED'],
      ['/forbidden', 'AUTH_FORBIDDEN'],
      ['/bad-ticket', 'API_PARSE_FAILED']
    ]) {
      const gate = deferred();
      f.gates.set(path, gate);
      if (path === '/bad-ticket')
        f.overrides.set(path, (_req, res) =>
          res
            .writeHead(200, {
              'Content-Type': 'application/json',
              'Cache-Control': 'no-store'
            })
            .end('{"ticket":"","expiresAt":"invalid"}')
        );
      const { client, state, instance } = await f.create({ origins: origins(f) }),
        before = f.requests.length;
      const sockets = clients(client, path),
        pending = sockets.map(s => s.connect().catch(error => error));
      try {
        await until(() => f.requests.length === before + 8);
        assert.equal(state.sharedWork, 8);
        gate.resolve();
        const results = await Promise.all(pending);
        assert.ok(
          results.every(e => e.errorCode === expected),
          path + ': ' + results.map(e => e.errorCode)
        );
        assert.equal(state.sharedWork, 0);
        assert.equal(state.streams.connections, 0);
        for (const o of state.origins.values()) assert.equal(o.controlOutstanding, 0);
        assert.equal(f.upgrades.length, 0);
      } finally {
        gate.resolve();
        for (const s of sockets) s.close();
        instance.destroy();
        await Promise.allSettled(pending);
      }
    }
  }));

test('host async policy remains draining after rejection and destroy; public requests cannot select the private ticket protocol', () =>
  withWs(async f => {
    const gate = deferred();
    let policies = 0;
    const { instance, client, state } = await f.create({
      resources: { sharedWork: { maxOutstanding: 1 } },
      responsePolicies: {
        default() {
          policies++;
          return gate.promise;
        }
      }
    });
    try {
      await assert.rejects(
        instance.request('/normal', { origin: 'backend' }),
        e => e.errorCode === 'API_RESPONSE_POLICY_INVALID'
      );
      assert.equal(policies, 1);
      assert.equal(state.sharedWork, 1);
      await assert.rejects(client().connect(), e => e.errorCode === 'API_SHARED_WORK_LIMIT');
      const before = f.requests.length;
      await assert.rejects(
        instance.request('/normal', { origin: 'backend', responseProtocol: 'ws-ticket' }),
        e => e.errorCode === 'API_CONFIG_INVALID'
      );
      assert.equal(f.requests.length, before);
      assert.equal(policies, 1);
      instance.destroy();
      assert.equal(state.sharedWork, 1);
      gate.resolve({ kind: 'pass' });
      await until(() => state.sharedWork === 0);
    } finally {
      gate.resolve({ kind: 'pass' });
      instance.destroy();
    }
  }));
