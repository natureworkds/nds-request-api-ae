import test from 'node:test';
import assert from 'node:assert/strict';
import { createSseClient } from '../../ae/dist/client/sse.js';
import { createHttp } from '../../ae/dist/client/runtime.js';
import { withSse, until } from '../fixtures/runtime/sse-runtime-v3.mjs';

async function observeCache(run) {
  const fetch = globalThis.fetch;
  const seen = [];
  globalThis.fetch = (request, options) => {
    seen.push({ path: new URL(request.url).pathname, cache: request.cache, redirect: request.redirect });
    return fetch(request, options);
  };
  try {
    return await run(seen);
  } finally {
    globalThis.fetch = fetch;
  }
}
test('parallel same-URL SSE handshakes bypass cache while ordinary HTTP keeps its policy', () =>
  withSse(async f => {
    await observeCache(async seen => {
      const { instance, state } = await f.create();
      const first = createSseClient(instance, { origin: 'a', path: '/feed', reconnect: false });
      const second = createSseClient(instance, { origin: 'a', path: '/feed', reconnect: false });
      try {
        await Promise.all([first.connect(), second.connect()]);
        assert.equal(f.requests.length, 2);
        assert.equal(state.streams.connections, 2);
        await createHttp(instance).get('/204', { origin: 'a', responseType: 'void' });
        assert.deepEqual(seen, [
          { path: '/feed', cache: 'no-store', redirect: 'manual' },
          { path: '/feed', cache: 'no-store', redirect: 'manual' },
          { path: '/204', cache: 'default', redirect: 'manual' }
        ]);
      } finally {
        first.close();
        second.close();
      }
      await until(() => state.streams.connections === 0 && state.active.size === 0);
    });
  }));
test('SSE reconnect performs another no-store handshake', () =>
  withSse(async f => {
    await observeCache(async seen => {
      const { instance, state } = await f.create();
      const client = createSseClient(instance, {
        origin: 'a',
        path: '/feed',
        reconnect: { limit: 1, baseDelayMs: 1, maxDelayMs: 1 }
      });
      const iterator = client[Symbol.asyncIterator]();
      const pending = iterator.next().catch(error => error.errorCode);
      try {
        await client.connect();
        f.responses[0].end();
        await until(() => f.requests.length === 2);
        assert.deepEqual(
          seen.map(request => request.cache),
          ['no-store', 'no-store']
        );
      } finally {
        client.close();
        await iterator.return();
      }
      assert.deepEqual(await pending, { done: true, value: undefined });
      await until(() => state.streams.connections === 0 && state.active.size === 0);
    });
  }));
