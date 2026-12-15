import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { streamProject } from '../fixtures/runtime/stream-generated-v3.mjs';
import { assertGeneratedIntegrity, verifyGeneratedUsage } from '../fixtures/cli/usage/generator-integrity-v3.mjs';
import { projectionSpec, responseConfig, withProjection } from '../fixtures/cli/generation/projection-generated-v3.mjs';
import { initNdsRequest, destroyNdsRequest } from '../../ae/dist/client/index.js';

test('real generated source/static/factory API preserves original, projected and correlated host types', () =>
  withProjection(async f => {
    const project = await streamProject(projectionSpec(), { response: responseConfig });
    try {
      const generated = await project.generate();
      await assertGeneratedIntegrity(project.root, generated, { push: project.loaded.canonical });
      await verifyGeneratedUsage(project.root, 'projection-generated-usage.ts.txt');
      const { createGeneratedApi } = await import(pathToFileURL(path.join(project.root, 'src/api/factory.ts')).href);
      const { createSourceApi } = await import(pathToFileURL(path.join(project.root, 'src/api/push/index.ts')).href);
      const { api: staticApi } = await import(pathToFileURL(path.join(project.root, 'src/api/index.ts')).href);
      const instance = await f.create(),
        api = createGeneratedApi(instance).push.checks;
      assert.deepEqual(await api.raw(), { id: 1, name: 'fixture' });
      const full = await api.raw({ withResponse: true });
      assert.equal(full.body.code, 500);
      assert.equal(full.data, full.body.data);
      assert.equal(full.status, 200);
      assert.equal(await api.optional(), undefined);
      assert.equal(await api.nested(), null);
      assert.equal(await api.rootnull(), null);
      const page = await api.page();
      assert.ok(Object.hasOwn(page, 'items'));
      assert.equal(page.items, undefined);
      assert.equal(page.total, 0);
      assert.deepEqual(await api.union(), { item: 'fixture', kind: 's' });
      const statuses = await api.statuses({ mode: 'page' }, { withResponse: true });
      assert.equal(statuses.status, 201);
      assert.equal(statuses.data.total, 0);
      assert.equal(statuses.body.total, 0);
      assert.equal(await api.statuses({ mode: 'empty' }), undefined);
      assert.equal((await api.media({ mode: 'page' })).total, 0);
      assert.equal((await api.media()).id, 1);
      assert.equal(await api.text(), 'plain');
      assert.equal(await (await api.file()).text(), 'binary');
      assert.equal((await api.array())[0].id, 1);
      for (const operation of [api.bad, api.badnull])
        for (const withResponse of [false, true])
          await assert.rejects(
            operation({ withResponse }),
            e =>
              e.kind === 'parse' &&
              e.errorCode === 'API_RESPONSE_PROJECTION_INVALID' &&
              e.context.phase === 'parse' &&
              e.response.body.code === 0
          );
      await assert.rejects(
        api.error(),
        e => api.error.isError(e, 422) && e.response.body.message === 'declared failure'
      );
      assert.equal((await createSourceApi(instance).checks.raw()).id, 1);
      await initNdsRequest({ origins: [{ tag: 'backend', baseURL: f.baseURL, auth: 'none' }] });
      assert.equal((await staticApi.push.checks.raw()).id, 1);
      assert.ok(generated[0].projectionDiagnostics.some(view => view.reason === 'non-applicable'));
    } finally {
      destroyNdsRequest();
      await project.dispose();
    }
  }));
test('runtime business classification is independent of projection and can be overridden', () =>
  withProjection(async f => {
    const project = await streamProject(projectionSpec(), { response: responseConfig });
    try {
      await project.generate();
      const { createGeneratedApi } = await import(pathToFileURL(path.join(project.root, 'src/api/factory.ts')).href);
      let calls = 0;
      const classify = ({ body }) => {
        calls++;
        return body.code === 500 ? { kind: 'business', code: 500, message: 'fixture failure' } : { kind: 'pass' };
      };
      const instance = await f.create({ responsePolicies: { default: classify } }),
        api = createGeneratedApi(instance).push.checks;
      await assert.rejects(api.raw(), e => e.kind === 'business' && e.response.body.data.id === 1);
      assert.equal((await api.raw({ responsePolicy: false })).id, 1);
      assert.equal(calls, 1);
      await assert.rejects(api.error(), e => e.kind === 'http' && e.response.status === 422);
      assert.equal(calls, 1);
    } finally {
      await project.dispose();
    }
  }));
test('OAS3.0 nullable and optional generated types use the same strict host contract', async () => {
  const project = await streamProject(projectionSpec('3.0.3'), { response: responseConfig });
  try {
    const generated = await project.generate();
    await assertGeneratedIntegrity(project.root, generated, { push: project.loaded.canonical });
    await verifyGeneratedUsage(project.root, 'projection-generated-usage.ts.txt');
  } finally {
    await project.dispose();
  }
});
