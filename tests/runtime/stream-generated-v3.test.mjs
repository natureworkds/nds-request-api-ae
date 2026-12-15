import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { readFile } from 'node:fs/promises';
import { streamProject, streamSpec, swaggerStreamSpec } from '../fixtures/runtime/stream-generated-v3.mjs';
import { assertGeneratedIntegrity, verifyGeneratedUsage } from '../fixtures/cli/usage/generator-integrity-v3.mjs';
import { verifyGeneratedTree } from '../../ae/src/cli/generation/generation-integrity.js';
import { inspectGeneratedSource } from '../../ae/src/cli/generation/generated-inspection.js';
import { inspectClientTypes } from '../../ae/src/cli/analysis/client/client-type-worker.js';
import { withSse, until } from '../fixtures/runtime/sse-runtime-v3.mjs';
import * as sdk from '../../ae/dist/client/index.js';
import { operationTarget } from '../../ae/dist/client/generated.js';

test('actual Orval stream facade: strict host types, default/source/factory, serialized inputs and isolated ownership', () =>
  withSse(async f => {
    const project = await streamProject();
    try {
      const generated = await project.generate();
      await assertGeneratedIntegrity(project.root, generated, { push: project.loaded.canonical });
      await verifyGeneratedUsage(project.root, 'stream-generated-usage.ts.txt');
      const { api } = await import(pathToFileURL(path.join(project.root, 'src/api/index.ts')).href);
      const { createGeneratedApi } = await import(pathToFileURL(path.join(project.root, 'src/api/factory.ts')).href);
      const { createSourceApi } = await import(pathToFileURL(path.join(project.root, 'src/api/push/index.ts')).href);
      const args = ['a/b', { filter: { name: 'a&b' } }, { 'X-Trace': 'trace' }];
      assert.equal(typeof api.push.events.watch, 'object');
      assert.equal('then' in api.push.events.watch, false);
      assert.throws(
        () => api.push.events.watch.stream(...args),
        e => e.errorCode === 'API_DEFAULT_NOT_READY' && e.context.sourceId === 'push'
      );
      const first = await f.create({ origins: [{ tag: 'backend', baseURL: f.baseURL + '/first', auth: 'none' }] });
      const second = await f.create({ origins: [{ tag: 'backend', baseURL: f.baseURL + '/second', auth: 'none' }] });
      const bound = createGeneratedApi(first.instance).push.events;
      const source = createSourceApi(second.instance).events;
      assert.equal(f.requests.length, 0);
      const a = bound.watch.stream(...args, { reconnect: false });
      const b = source.watch.stream(...args, { reconnect: false });
      assert.equal(a.state, 'idle');
      assert.equal(f.requests.length, 0);
      const ia = a[Symbol.asyncIterator](),
        ib = b[Symbol.asyncIterator]();
      const pa = ia.next(),
        pb = ib.next();
      void pa.catch(() => {});
      void pb.catch(() => {});
      await Promise.all([a.connect(), b.connect()]);
      assert.ok(
        f.requests.some(
          req =>
            req.path.startsWith('/first/events/a%2Fb?') &&
            new URL(req.path, f.baseURL).searchParams.get('filter[name]') === 'a&b'
        )
      );
      assert.ok(
        f.requests.some(
          req =>
            req.path.startsWith('/second/events/a%2Fb?') &&
            new URL(req.path, f.baseURL).searchParams.get('filter[name]') === 'a&b'
        )
      );
      assert.ok(
        f.requests.every(req => req.headers['x-trace'] === 'trace' && req.headers.accept === 'text/event-stream')
      );
      f.responses.forEach(res => res.write('id: one\nevent: update\ndata: {"value":1}\n\n'));
      for (const result of await Promise.all([pa, pb])) assert.equal(result.value.rawData, '{"value":1}');
      assert.equal(bound.watch.$meta.path, '/events/{topic}');
      assert.deepEqual(bound.watch[operationTarget], {
        sourceId: 'push',
        origin: 'backend',
        method: 'GET',
        path: '/events/{topic}'
      });
      assert.ok(Object.isFrozen(bound.watch));
      assert.ok(Object.isFrozen(bound.watch.$meta));
      first.instance.destroy();
      assert.equal(a.state, 'closed');
      assert.equal(b.state, 'open');
      assert.throws(
        () => bound.watch.stream(...args),
        e => e.errorCode === 'API_INSTANCE_DESTROYED'
      );
      assert.equal(f.requests.length, 2); // No fallback to the default or other instance.
      const bad = bound.watch;
      assert.throws(
        () => bad.stream('topic', { filter: { name: 'ok' } }, { 'X-Trace': 'trace' }, { withResponse: true }),
        e => e.kind === 'config'
      );
      b.close();
      await sdk.initNdsRequest({ origins: [{ tag: 'backend', baseURL: f.baseURL + '/default', auth: 'none' }] });
      const defaultClient = api.push.events.watch.stream(...args, { reconnect: false });
      await defaultClient.connect();
      assert.ok(f.requests.at(-1).path.startsWith('/default/events/'));
      defaultClient.close();
      const post = source.subscribe.stream(
        'topic',
        { cursor: 'checkpoint' },
        { filter: { name: 'ok' } },
        { 'X-Trace': 'post-trace' },
        { reconnect: false }
      );
      await post.connect();
      assert.equal(f.requests.at(-1).method, 'POST');
      assert.equal(f.requests.at(-1).body, '{"cursor":"checkpoint"}');
      assert.equal(f.requests.at(-1).headers['content-type'], 'application/json');
      post.close();
      await until(() => first.state.streams.bytes === 0 && second.state.streams.bytes === 0);
    } finally {
      sdk.destroyNdsRequest();
      await project.dispose();
    }
  }));

test('OAS3.0/Swagger2 become actual stream-only exports and use the runtime origin, not servers', () =>
  withSse(async f => {
    for (const spec of [streamSpec('3.0.3'), swaggerStreamSpec()]) {
      const project = await streamProject(spec);
      try {
        const generated = await project.generate();
        assert.equal(verifyGeneratedTree(project.root, generated).status, 'complete');
        const { createSourceApi } = await import(pathToFileURL(path.join(project.root, 'src/api/push/index.ts')).href);
        const { instance } = await f.create({ origins: [{ tag: 'backend', baseURL: f.baseURL, auth: 'none' }] });
        const stream = createSourceApi(instance).events.watch;
        const args = spec.swagger ? ['topic'] : ['topic', { filter: { name: 'x' } }, { 'X-Trace': 'trace' }];
        const client = stream.stream(...args, { reconnect: false });
        const it = client[Symbol.asyncIterator]();
        const p = it.next();
        await client.connect();
        f.responses.at(-1).write('data: hello\n\n');
        assert.equal((await p).value.data, 'hello');
        assert.ok(f.requests.at(-1).path.startsWith('/events/topic'));
        client.close();
      } finally {
        await project.dispose();
      }
    }
  }));

test('generated handshake and resource failures expose source/operation identity and one terminal error', () =>
  withSse(async f => {
    const project = await streamProject();
    try {
      await project.generate();
      const { createSourceApi } = await import(pathToFileURL(path.join(project.root, 'src/api/push/index.ts')).href);
      const { instance } = await f.create({ origins: [{ tag: 'backend', baseURL: f.baseURL, auth: 'none' }] });
      const operation = createSourceApi(instance).events.watch;
      f.handle((req, res) => {
        res.writeHead(403, { 'Content-Type': 'application/json' }).end('{"message":"denied"}');
      });
      const rejected = operation.stream(
        'topic',
        { filter: { name: 'x' } },
        { 'X-Trace': 'trace' },
        { reconnect: false }
      );
      await assert.rejects(
        rejected.connect(),
        e =>
          e.kind === 'auth' &&
          e.response.status === 403 &&
          e.response.body.message === 'denied' &&
          e.context.sourceId === 'push' &&
          e.context.path === '/events/{topic}'
      );
      f.handle(() => false);
      const client = operation.stream(
        'topic',
        { filter: { name: 'x' } },
        { 'X-Trace': 'trace' },
        { reconnect: false, limits: { maxLineBytes: 16, maxMessageBytes: 32, maxBufferedBytes: 64 } }
      );
      const it = client[Symbol.asyncIterator](),
        p = it.next();
      await client.connect();
      f.responses.at(-1).write('data: ' + 'x'.repeat(20) + '\n\n');
      await assert.rejects(
        p,
        e =>
          e.errorCode === 'API_STREAM_MESSAGE_TOO_LARGE' &&
          e.context.sourceId === 'push' &&
          e.context.operation === 'watch' &&
          e.context.path === '/events/{topic}'
      );
      assert.equal((await it.next()).done, true);
    } finally {
      await project.dispose();
    }
  }));

test('static inspection and complete type comparison recognize the actual SSE ABI', async () => {
  const project = await streamProject();
  try {
    await project.generate();
    const before = await project.contents();
    const facts = inspectGeneratedSource(
      before['src/api/push/push.ts'],
      before['src/api/push/index.ts'],
      project.source
    );
    assert.equal(Object.keys(facts.names).length, 2);
    const result = inspectClientTypes({
      root: project.root,
      before,
      after: before,
      sources: [
        {
          id: 'push',
          before: { output: project.source.output, origin: 'backend' },
          after: { output: project.source.output, origin: 'backend' }
        }
      ]
    });
    assert.equal(result.status, 'complete', JSON.stringify(result.issues));
    assert.equal(result.counts.operations, 2);
    assert.deepEqual(result.facts, []);
  } finally {
    await project.dispose();
  }
});

test('unsupported mixed media, non-200 streams, HEAD and body reinterpretation fail with locations', async () => {
  for (const mutate of [
    spec => {
      spec.paths['/events/{topic}'].get.responses[200].content['application/json'] = { schema: { type: 'string' } };
    },
    spec => {
      spec.paths['/events/{topic}'].get.responses[201] = spec.paths['/events/{topic}'].get.responses[200];
    },
    spec => {
      spec.paths['/events/{topic}'].head = spec.paths['/events/{topic}'].get;
      delete spec.paths['/events/{topic}'].get;
    }
  ]) {
    const spec = streamSpec();
    mutate(spec);
    const project = await streamProject(spec);
    try {
      await assert.rejects(
        project.generate(),
        e =>
          e.diagnostic?.code === 'GENERATION_STREAM_RESPONSE_UNSUPPORTED' &&
          e.diagnostic.location.pointer.startsWith('/paths/')
      );
    } finally {
      await project.dispose();
    }
  }
  const project = await streamProject(streamSpec(), {
    operationPolicy: { 'GET /events/{topic}': { responseType: 'json' } }
  });
  try {
    await assert.rejects(project.generate(), e => e.diagnostic?.code === 'GENERATION_STREAM_POLICY_UNSUPPORTED');
  } finally {
    await project.dispose();
  }
});
