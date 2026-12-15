import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { withWs, session, deferred, until, authConfig } from '../fixtures/runtime/ws-runtime-v3.mjs';
import { streamProject } from '../fixtures/runtime/stream-generated-v3.mjs';
import { wsHostSpec } from '../fixtures/runtime/ws-generated-v3.mjs';
import { assertGeneratedIntegrity, verifyGeneratedUsage } from '../fixtures/cli/usage/generator-integrity-v3.mjs';

test('actual Orval-generated HTTP/SSE and two WS tickets share refresh in a strict typed host without sharing tickets', () =>
  withWs(async f => {
    const project = await streamProject(wsHostSpec()),
      gate = deferred(),
      store = session();
    let refreshes = 0;
    try {
      const generated = await project.generate();
      await assertGeneratedIntegrity(project.root, generated, { push: project.loaded.canonical });
      await verifyGeneratedUsage(project.root, 'ws-generated-usage.ts.txt');
      const { createGeneratedApi } = await import(pathToFileURL(path.join(project.root, 'src/api/factory.ts')).href);
      const { instance, client, state } = await f.create({
        ...authConfig(f, store, {
          timeoutMs: 2000,
          async refresh() {
            refreshes++;
            await gate.promise;
            store.publish();
            return { kind: 'published' };
          }
        }),
        responsePolicies: {
          default: ({ status, body }) =>
            status === 401 && body?.code === 'AUTH_EXPIRED' ? { kind: 'auth', reason: 'expired' } : { kind: 'pass' }
        }
      });
      const api = createGeneratedApi(instance).push.checks;
      const sse = api.watch.stream({ reconnect: false }),
        it = sse[Symbol.asyncIterator]();
      const a = client({ ticket: { origin: 'backend', path: '/expired', audience: 'fixture' } }),
        b = client({ ticket: { origin: 'backend', path: '/expired', audience: 'fixture' } });
      const work = [api.read(), it.next(), a.connect(), b.connect()];
      for (const p of work) void p.catch(() => {});
      await until(() => f.requests.length >= 4 && refreshes === 1);
      gate.resolve();
      const [http, event] = await Promise.all(work);
      assert.equal(http.value, 'generated-http');
      assert.equal(event.value.data, 'generated-sse');
      assert.equal(refreshes, 1);
      assert.equal(f.issued.size, 2);
      assert.equal(f.upgrades.length, 2);
      assert.equal(f.requests.filter(x => x.path === '/expired').length, 4);
      assert.equal(state.sharedWork, 0);
      const full = await api.read({ withResponse: true });
      assert.equal(full.body.value, 'generated-http');
      assert.equal(full.status, 200);
      const received = [];
      a.onMessage(value => received.push(value));
      await a.send('typed-host');
      await until(() => received.length === 1);
      assert.deepEqual(received, ['typed-host']);
      await it.return();
      a.close();
      b.close();
      await until(() => !state.streams.connections && !state.streams.consumers && !state.streams.bytes);
    } finally {
      gate.resolve();
      await project.dispose();
    }
  }));
