import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { streamProject } from '../fixtures/runtime/stream-generated-v3.mjs';
import { helperSpec } from '../fixtures/runtime/helpers-generated-v3.mjs';
import { assertGeneratedIntegrity, verifyGeneratedUsage } from '../fixtures/cli/usage/generator-integrity-v3.mjs';
import { withHelpers } from '../fixtures/runtime/helpers-runtime-v3.mjs';
import { createOperationContext, allSettledLimited } from '../../ae/dist/client/index.js';
import { verifyGeneratedTree } from '../../ae/src/cli/generation/generation-integrity.js';

test('actual Orval API/host types, batch tuple, managed header, lost-result replay and error model', () =>
  withHelpers(async f => {
    const project = await streamProject(helperSpec());
    try {
      const generated = await project.generate();
      await assertGeneratedIntegrity(project.root, generated, { push: project.loaded.canonical });
      await verifyGeneratedUsage(project.root, 'helpers-generated-usage.ts.txt');
      const { createGeneratedApi } = await import(pathToFileURL(path.join(project.root, 'src/api/factory.ts')).href);
      const { instance, state } = await f.create(),
        api = createGeneratedApi(instance).push.jobs;
      const context = createOperationContext(instance, {
        operation: api.lost,
        input: { name: 'fixture' },
        subject: 'fixture-user',
        target: 'fixture-realm'
      });
      await assert.rejects(api.lost(context.input, context.requestOptions), e => e.kind === 'network');
      assert.equal(context.state, 'unknown');
      const recovered = await api.lost(context.input, { ...context.requestOptions, withResponse: true });
      assert.equal(recovered.data.data.id, 1);
      assert.equal(recovered.body.data.id, 1);
      assert.equal(recovered.status, 200);
      assert.equal(recovered.headers.get('Idempotency-Replayed'), 'true');
      assert.equal(f.executions, 1);
      const next = createOperationContext(instance, {
        operation: api.write,
        input: { name: 'batch' },
        subject: 'fixture-user',
        target: 'fixture-realm'
      });
      const result = await allSettledLimited(
        [signal => api.read({ signal }), signal => api.write(next.input, { ...next.requestOptions, signal })],
        { concurrency: 1, failFast: true }
      );
      assert.equal(result[0].data.value, 1);
      assert.equal(result[1].data.id, 2);
      const count = f.requests.length;
      await assert.rejects(api.write({ name: 'missing-key' }), e => e.errorCode === 'API_IDEMPOTENCY_CONTEXT_INVALID');
      await assert.rejects(
        api.write({ name: 'bad-key' }, { headers: { 'Idempotency-Key': '!' } }),
        e => e.kind === 'config'
      );
      assert.equal(f.requests.length, count);
      await assert.rejects(
        api.write({ name: 'changed' }, { headers: { 'Idempotency-Key': next.key } }),
        e => api.write.isError(e, 409) && e.response.body.code === 'IDEMPOTENCY_KEY_CONFLICT'
      );
      const named = createOperationContext(instance, {
        operation: api.named,
        input: ['a/b', { page: 2 }],
        subject: 'fixture-user',
        target: 'fixture-realm'
      });
      assert.equal((await api.named(...named.input, named.requestOptions)).path, '/read/a%2Fb');
      instance.destroy();
      assert.equal(state.operationInputBytes, 0);
    } finally {
      await project.dispose();
    }
  }));
test('OAS3.0 managed header preserves canonical declaration; unsupported header shape fails explicitly', async () => {
  const project = await streamProject(helperSpec('3.0.3'));
  try {
    const generated = await project.generate();
    assert.equal(generated.length, 1);
    assert.equal(verifyGeneratedTree(project.root, generated).status, 'complete');
    const original = project.loaded.canonical.paths['/write'].post.parameters.find(p => p.name === 'Idempotency-Key');
    assert.equal(original.required, true);
    assert.equal(original.schema.minLength, 3);
  } finally {
    await project.dispose();
  }
  const spec = helperSpec();
  spec.paths['/write'].post.parameters[0].schema = { type: 'array', items: { type: 'string' } };
  const invalid = await streamProject(spec);
  try {
    await assert.rejects(invalid.generate(), e => e.diagnostic?.code === 'GENERATION_PARAMETER_UNSUPPORTED');
  } finally {
    await invalid.dispose();
  }
});
test('Swagger2 required header is converted into the same managed slot and actually invokes HTTP', () =>
  withHelpers(async f => {
    const responseSchema = { type: 'object', properties: { code: { type: 'number' } } };
    const inputSchema = { type: 'object', required: ['name'], properties: { name: { type: 'string' } } };
    const parameters = [
      { in: 'header', name: 'Idempotency-Key', required: true, type: 'string', minLength: 3 },
      { in: 'body', name: 'body', required: true, schema: inputSchema }
    ];
    const operation = {
      operationId: 'write',
      tags: ['jobs'],
      parameters,
      responses: { 200: { description: 'success', schema: responseSchema } }
    };
    const spec = {
      swagger: '2.0',
      info: { title: 'helpers Swagger', version: '1' },
      consumes: ['application/json'],
      produces: ['application/json'],
      paths: { '/write': { post: operation } }
    };
    const project = await streamProject(spec);
    try {
      const generated = await project.generate();
      assert.equal(verifyGeneratedTree(project.root, generated).status, 'complete');
      const { createGeneratedApi } = await import(pathToFileURL(path.join(project.root, 'src/api/factory.ts')).href);
      const { instance } = await f.create(),
        api = createGeneratedApi(instance).push.jobs;
      const ctx = createOperationContext(instance, {
        operation: api.write,
        input: { name: 'Swagger' },
        subject: 'fixture-user',
        target: 'fixture-realm'
      });
      assert.equal((await api.write(ctx.input, ctx.requestOptions)).code, 0);
      assert.equal(f.requests.length, 1);
      assert.equal(f.requests[0].headers['idempotency-key'], ctx.key);
    } finally {
      await project.dispose();
    }
  }));
