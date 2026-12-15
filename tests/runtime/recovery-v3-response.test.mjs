import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createNdsAPI, ApiError } from '../../ae/dist/client/index.js';
import { session, deferred, until } from '../fixtures/runtime/recovery-runtime-v3.mjs';

async function withBodyGate(run) {
  const gate = deferred(),
    received = deferred(),
    store = session();
  let policies = 0;
  const server = http.createServer(async (_req, res) => {
    res.writeHead(200, { 'content-type': 'application/json' });
    res.write('{"ok":true,"value":"');
    await gate.promise;
    if (!res.destroyed) res.end('late"}');
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const baseURL = 'http://127.0.0.1:' + server.address().port;
  const previousWindow = globalThis.window,
    nativeFetch = globalThis.fetch;
  let instance;
  globalThis.window = { location: new URL(baseURL) };
  globalThis.fetch = async (...args) => {
    const response = await nativeFetch(...args);
    received.resolve(response);
    return response;
  };
  try {
    instance = await createNdsAPI({
      origins: [{ tag: 'a', baseURL, timeoutMs: 5000 }],
      auth: {
        provider: store.provider,
        inheritOrigins: ['a'],
        fallback: { type: 'http', scheme: 'bearer' },
        recovery: {
          timeoutMs: 5000,
          async refresh() {
            throw new Error('Late success must not refresh');
          }
        }
      },
      responsePolicies: {
        default: () => {
          policies++;
          return { kind: 'pass' };
        }
      }
    });
    await run({ instance, store, gate, received, policies: () => policies });
  } finally {
    gate.resolve();
    instance?.destroy();
    globalThis.fetch = nativeFetch;
    globalThis.window = previousWindow;
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
}

for (const withResponse of [false, true])
  test(`revoked partial-body ${withResponse ? 'full' : 'data'} response never enters host policy`, () =>
    withBodyGate(async ({ instance, store, gate, received, policies }) => {
      const pending = instance.request('/late', { origin: 'a', withResponse }).catch(error => error);
      const response = await received.promise;
      await until(() => response.body.locked);
      if (withResponse)
        store.set({
          token: 'new-account',
          context: { ...store.value.context, sessionEpoch: 'epoch-2', credentialVersion: 0 }
        });
      else store.set(null);
      gate.resolve();
      const error = await pending;
      assert.ok(ApiError.is(error, 'auth'));
      assert.equal(error.errorCode, 'AUTH_RECOVERY_FAILED');
      assert.equal(error.recovery?.outcome, 'stale');
      assert.equal(error.response, undefined);
      assert.equal(policies(), 0);
      assert.equal(instance.state, 'ready');
    }));

test('partial-body cancellation keeps abort priority and skips host policy', () =>
  withBodyGate(async ({ instance, gate, received, policies }) => {
    const controller = new AbortController();
    const pending = instance.request('/late', { origin: 'a', signal: controller.signal }).catch(error => error);
    const response = await received.promise;
    await until(() => response.body.locked);
    controller.abort();
    gate.resolve();
    const error = await pending;
    assert.ok(ApiError.is(error, 'abort'));
    assert.equal(error.errorCode, 'API_ABORTED');
    assert.equal(policies(), 0);
  }));
