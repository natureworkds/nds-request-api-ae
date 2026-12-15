import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { streamProject } from '../fixtures/runtime/stream-generated-v3.mjs';
import { assertGeneratedIntegrity, verifyGeneratedUsage } from '../fixtures/cli/usage/generator-integrity-v3.mjs';
import { withSse } from '../fixtures/runtime/sse-runtime-v3.mjs';
import { protocolSpec, protocolCustom, protocolResponse } from '../fixtures/cli/generation/projection-protocol-v3.mjs';
import { createHttp } from '../../ae/dist/client/index.js';

test('real generated range/default, HEAD, empty, error and SSE keep protocol boundaries', () =>
  withSse(async f => {
    const body = { code: 7, data: { id: 'fixture' } };
    f.handle((req, res) => {
      if (req.url === '/events') {
        res.writeHead(200, { 'Content-Type': 'text/event-stream' });
        res.write('data: ' + JSON.stringify(body) + '\n\n');
        return;
      }
      const status = req.url === '/empty' ? 205 : req.url === '/error' ? 422 : req.url === '/head' ? 200 : 202;
      res.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(body));
    });
    const project = await streamProject(protocolSpec(), { response: protocolResponse });
    try {
      const generated = await project.generate();
      await assertGeneratedIntegrity(project.root, generated, { push: project.loaded.canonical });
      await verifyGeneratedUsage(project.root, 'projection-protocol-usage.ts.txt', [], {
        exactOptionalPropertyTypes: true
      });
      const { createGeneratedApi } = await import(pathToFileURL(path.join(project.root, 'src/api/factory.ts')).href);
      const { instance } = await f.create({ origins: [{ tag: 'backend', baseURL: f.baseURL, auth: 'none' }] });
      const api = createGeneratedApi(instance).push.checks;
      for (const operation of [api.range, api.fallback]) {
        assert.deepEqual(await operation(), body.data);
        const full = await operation({ withResponse: true });
        assert.equal(full.status, 202);
        assert.deepEqual(full.body, body);
        assert.equal(full.data, full.body.data);
      }
      assert.equal(await api.head(), undefined);
      assert.equal(await api.empty(), undefined);
      await assert.rejects(api.error(), error => api.error.isError(error, 422) && error.response.body.code === 7);
      f.handle((req, res) => res.writeHead(400, { 'Content-Type': 'application/json' }).end(JSON.stringify(body)));
      await assert.rejects(
        api.fallback(),
        error => api.fallback.isError(error, 400) && error.response.body.data.id === 'fixture'
      );
      f.handle((req, res) => {
        if (req.url !== '/events')
          return res.writeHead(202, { 'Content-Type': 'application/json' }).end(JSON.stringify(body));
        res.writeHead(200, { 'Content-Type': 'text/event-stream' });
        res.write('data: ' + JSON.stringify(body) + '\n\n');
      });
      assert.deepEqual(await createHttp(instance).get('/range', { origin: 'backend' }), body);
      const stream = api.events.stream({ reconnect: false });
      const iterator = stream[Symbol.asyncIterator]();
      const pending = iterator.next();
      await stream.connect();
      const event = (await pending).value;
      assert.equal(event.rawData, JSON.stringify(body));
      assert.equal(event.data, JSON.stringify(body));
      stream.close();
      await iterator.return();
      assert.equal(f.requests.length, 10);
      assert.ok(generated[0].projectionDiagnostics.some(view => view.reason === 'non-applicable'));
    } finally {
      await project.dispose();
    }
  }));

test('custom definition uses actual converter, Orval types and HTTP projection', () =>
  withSse(async f => {
    const body = { code: 8, data: { id: 'custom' } };
    let status = 200;
    f.handle((req, res) => res.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(body)));
    const project = await streamProject(protocolCustom(), { response: protocolResponse });
    try {
      const generated = await project.generate();
      await assertGeneratedIntegrity(project.root, generated, { push: project.loaded.canonical });
      await verifyGeneratedUsage(project.root, 'projection-custom-usage.ts.txt', [], {
        exactOptionalPropertyTypes: true
      });
      const { createGeneratedApi } = await import(pathToFileURL(path.join(project.root, 'src/api/factory.ts')).href);
      const { instance } = await f.create({ origins: [{ tag: 'backend', baseURL: f.baseURL, auth: 'none' }] });
      const api = createGeneratedApi(instance).push.checks;
      assert.deepEqual(await api.custom(), body.data);
      const full = await api.custom({ withResponse: true });
      assert.deepEqual(full.body, body);
      assert.equal(full.data, full.body.data);
      status = 422;
      await assert.rejects(api.custom(), error => api.custom.isError(error, 422) && error.response.body.code === 8);
      assert.equal(f.requests.length, 3);
    } finally {
      await project.dispose();
    }
  }));
