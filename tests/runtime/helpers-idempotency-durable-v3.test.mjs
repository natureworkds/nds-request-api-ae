import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import path from 'node:path';
import { until, session } from '../fixtures/runtime/recovery-runtime-v3.mjs';
import { op, send, withDualWorkers } from '../fixtures/runtime/idempotency-dual-harness-v3.mjs';

test('E9 dual-process concurrency, body/header conflicts, and distinct new-key executions', () =>
  withDualWorkers(async ({ a, b, stateDir, createClient, readEffects: effects }) => {
    const ca = await createClient(a.baseURL);
    const cb = await createClient(b.baseURL);
    const ctx1 = op(ca.instance);
    const ctx2 = op(cb.instance);
    assert.notEqual(ctx1.key, ctx2.key);

    await a.arm({ holdMs: 150 });
    const first = send(ca.call, ctx1);
    await until(() => readdirSync(path.join(stateDir, 'leases')).length === 1);

    await assert.rejects(
      cb.call('/write', { method: 'POST', json: { item: 'alpha' }, headers: { 'Idempotency-Key': ctx1.key } }),
      e => e.kind === 'http' && e.response?.status === 409 && e.response?.body?.code === 'IDEMPOTENCY_IN_PROGRESS'
    );
    assert.equal(effects().length, 0);

    const res1 = await first;
    assert.equal(res1.data.id, 1);
    assert.equal(res1.data.handledByPid, a.pid);
    assert.equal(ctx1.state, 'succeeded');

    await assert.rejects(send(ca.call, ctx1), e => e.errorCode === 'API_IDEMPOTENCY_CONTEXT_INVALID');
    const replayOnB = await cb.call('/write', {
      method: 'POST',
      json: { item: 'alpha' },
      withResponse: true,
      headers: { 'Idempotency-Key': ctx1.key }
    });
    assert.equal(replayOnB.headers.get('Idempotency-Replayed'), 'true');
    assert.equal(replayOnB.data.data.handledByPid, a.pid);

    await assert.rejects(
      cb.call('/write', { method: 'POST', json: { item: 'tampered' }, headers: { 'Idempotency-Key': ctx1.key } }),
      e => e.kind === 'http' && e.response?.status === 409 && e.response?.body?.code === 'IDEMPOTENCY_KEY_CONFLICT'
    );

    const res2 = await send(cb.call, ctx2);
    assert.equal(res2.data.id, 2);
    assert.equal(effects().length, 2);
  }));

test('E9 post-commit drop, post-commit crash, pre-commit lease recovery, and async 202 replay across workers', () =>
  withDualWorkers(async ({ a, b, proxy, spawnW, createClient, readEffects: effects }) => {
    const client = await createClient(proxy.baseURL);

    // 1. Post-commit socket drop on A -> unknown -> replay on B.
    await a.arm({ fault: 'post-commit-drop' });
    const dropCtx = op(client.instance);
    await assert.rejects(send(client.call, dropCtx), e => e.kind === 'network');
    assert.equal(dropCtx.state, 'unknown');
    assert.equal(effects().length, 1);

    proxy.setTarget(b);
    const replayedDrop = await send(client.call, dropCtx, '/write', { withResponse: true });
    assert.equal(replayedDrop.headers.get('Idempotency-Replayed'), 'true');
    assert.equal(replayedDrop.data.data.handledByPid, a.pid);
    assert.equal(effects().length, 1);

    // 2. Post-commit crash kills A -> unknown -> failover replay on B & restarted A2.
    proxy.setTarget(a);
    await a.arm({ fault: 'post-commit-crash' });
    const exitA = new Promise(resolve => a.child.once('exit', code => resolve(code)));
    const crashCtx = op(client.instance);
    await assert.rejects(send(client.call, crashCtx), e => e.kind === 'network');
    assert.equal(await exitA, 99);
    assert.equal(crashCtx.state, 'unknown');
    assert.equal(effects().length, 2);

    proxy.setTarget(b);
    const replayedCrashB = await send(client.call, crashCtx, '/write', { withResponse: true });
    assert.equal(replayedCrashB.headers.get('Idempotency-Replayed'), 'true');
    assert.equal(replayedCrashB.data.data.handledByPid, a.pid);

    const a2 = await spawnW();
    const ca2 = await createClient(a2.baseURL);
    const replayedOnA2 = await ca2.call('/write', {
      method: 'POST',
      json: { item: 'alpha' },
      withResponse: true,
      headers: { 'Idempotency-Key': crashCtx.key }
    });
    assert.equal(replayedOnA2.headers.get('Idempotency-Replayed'), 'true');
    assert.equal(effects().length, 2);

    // 3. Pre-commit crash on A2 holds stale lease -> immediate retry sees 409 -> TTL expiry -> B reclaims once.
    proxy.setTarget(a2);
    await a2.arm({ fault: 'pre-commit-crash' });
    const exitA2 = new Promise(resolve => a2.child.once('exit', code => resolve(code)));
    const preCtx = op(client.instance);
    await assert.rejects(send(client.call, preCtx), e => e.kind === 'network');
    assert.equal(await exitA2, 99);
    assert.equal(preCtx.state, 'unknown');
    assert.equal(effects().length, 2);

    proxy.setTarget(b);
    await assert.rejects(
      send(client.call, preCtx),
      e => e.kind === 'http' && e.response?.status === 409 && e.response?.body?.code === 'IDEMPOTENCY_IN_PROGRESS'
    );
    await new Promise(resolve => setTimeout(resolve, 230));
    const reclaimed = await send(client.call, preCtx, '/write', { withResponse: true });
    assert.equal(reclaimed.headers.get('Idempotency-Replayed'), 'false');
    assert.equal(reclaimed.data.data.handledByPid, b.pid);
    assert.equal(effects().length, 3);

    // 4. Async 202 job endpoint replays identical jobId across B -> A3 after socket drop.
    const a3 = await spawnW();
    proxy.setTarget(b);
    await b.arm({ fault: 'post-commit-drop' });
    const asyncCtx = op(client.instance, '/async-write');
    await assert.rejects(send(client.call, asyncCtx, '/async-write'), e => e.kind === 'network');
    proxy.setTarget(a3);
    const asyncReplay = await send(client.call, asyncCtx, '/async-write', { withResponse: true });
    assert.equal(asyncReplay.status, 202);
    assert.equal(asyncReplay.headers.get('Idempotency-Replayed'), 'true');
    assert.equal(asyncReplay.data.jobId, 'job-4');
    assert.equal(effects().length, 4);
  }));

test('E9 subject/auth refresh isolation, expiry, post-purge risk, and default non-auto-retry POST boundary', () =>
  withDualWorkers(async ({ a, b, proxy, createClient, readEffects: effects }) => {
    const store = session('user-a', 'epoch-1');
    store.set({ token: 'user-a-v1', context: { id: 'user-a', sessionEpoch: 'epoch-1', credentialVersion: 1 } });
    const authed = await createClient(proxy.baseURL, {
      auth: { provider: store.provider, inheritOrigins: ['backend'], fallback: { type: 'http', scheme: 'bearer' } }
    });
    await a.arm({ fault: 'post-commit-drop' });
    const ctx = op(authed.instance);
    await assert.rejects(send(authed.call, ctx), e => e.kind === 'network');

    store.set({ token: 'user-a-v2', context: { id: 'user-a', sessionEpoch: 'epoch-1', credentialVersion: 2 } });
    proxy.setTarget(b);
    const refreshed = await send(authed.call, ctx, '/write', { withResponse: true });
    assert.equal(refreshed.headers.get('Idempotency-Replayed'), 'true');
    assert.equal(effects().length, 1);

    const otherStore = session('user-b', 'epoch-b');
    otherStore.set({
      token: 'user-b-v1',
      context: { id: 'user-b', sessionEpoch: 'epoch-b', credentialVersion: 1 }
    });
    const otherUser = await createClient(b.baseURL, {
      auth: { provider: otherStore.provider, inheritOrigins: ['backend'], fallback: { type: 'http', scheme: 'bearer' } }
    });
    await assert.rejects(
      otherUser.call('/write', { method: 'POST', json: { item: 'alpha' }, headers: { 'Idempotency-Key': ctx.key } }),
      e => e.kind === 'auth' && e.response?.status === 403 && e.response?.body?.code === 'IDEMPOTENCY_SUBJECT_MISMATCH'
    );

    await b.arm({ fault: 'post-commit-drop' });
    const dropForEpoch = op(authed.instance);
    await assert.rejects(send(authed.call, dropForEpoch), e => e.kind === 'network');
    const savedKey = dropForEpoch.key;
    store.set({ token: 'user-a-v3', context: { id: 'user-a', sessionEpoch: 'epoch-2', credentialVersion: 3 } });
    await assert.rejects(send(authed.call, dropForEpoch), e => e.errorCode === 'API_IDEMPOTENCY_CONTEXT_INVALID');
    assert.equal(dropForEpoch.key, savedKey);

    const expCtx = op(authed.instance, '/expired');
    await assert.rejects(
      send(authed.call, expCtx, '/expired'),
      e => e.kind === 'http' && e.response?.status === 409 && e.response?.body?.code === 'IDEMPOTENCY_KEY_EXPIRED'
    );
    assert.equal(expCtx.key.length, 36);

    const beforePurge = effects().length;
    await authed.call('/_admin/purge', { method: 'POST' });
    await authed.call('/write', { method: 'POST', json: { item: 'alpha' }, headers: { 'Idempotency-Key': ctx.key } });
    assert.equal(effects().length, beforePurge + 1);

    await b.arm({ fault: 'post-commit-drop' });
    await assert.rejects(
      authed.call('/write', { method: 'POST', json: { plain: true }, headers: { 'Idempotency-Key': 'plain-1' } }),
      e => e.kind === 'network'
    );
    assert.equal(effects().length, beforePurge + 2);
  }));
