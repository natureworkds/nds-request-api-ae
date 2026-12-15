import test from 'node:test';
import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { cliFixture } from '../fixtures/cli/workflow/cli-host-v3.mjs';
import { withProjection } from '../fixtures/cli/generation/projection-generated-v3.mjs';
import { streamProject } from '../fixtures/runtime/stream-generated-v3.mjs';
import { verifyGeneratedTree } from '../../ae/src/cli/generation/generation-integrity.js';
const ok = result => assert.equal(result.code, 0, result.stderr);
const envelope = {
  type: 'object',
  required: ['code', 'data'],
  properties: {
    code: { type: 'number' },
    data: { type: 'object', required: ['id'], properties: { id: { type: 'number' } } }
  }
};
test('actual external named refs use original names; a file root is not named from its filename', () =>
  cliFixture(async f =>
    withProjection(async service => {
      f.config.sources.splice(1);
      f.config.sources[0].response = { unwrap: [{ when: { schemaNamePattern: 'R*' }, path: '/data' }] };
      await f.writeConfig();
      await writeFile(
        path.join(f.root, 'models.json'),
        JSON.stringify({ components: { schemas: { ROriginal: envelope } } })
      );
      await writeFile(path.join(f.root, 'ROriginal.json'), JSON.stringify(envelope));
      const response = schema => ({ 200: { description: 'ok', content: { 'application/json': { schema } } } });
      const named = {
        operationId: 'named',
        tags: ['checks'],
        responses: response({ $ref: './models.json#/components/schemas/ROriginal' })
      };
      const unnamed = { operationId: 'unnamed', tags: ['checks'], responses: response({ $ref: './ROriginal.json' }) };
      const spec = {
        openapi: '3.1.0',
        info: { title: 'external names', version: '1' },
        paths: { '/raw': { get: named }, '/optional': { get: unnamed } }
      };
      await writeFile(path.join(f.root, 'orders.json'), JSON.stringify(spec));
      ok(await f.invoke(['pull', '--source', 'orders']));
      ok(await f.invoke(['apply', '--source', 'orders']));
      const { createGeneratedApi } = await import(pathToFileURL(path.join(f.root, 'src/api/factory.ts')).href);
      const api = createGeneratedApi(await service.create()).orders.checks;
      assert.equal((await api.named()).id, 1);
      service.bodies.set('optional', { code: 0, data: { id: 2 } });
      assert.equal((await api.unnamed()).code, 0);
    })
  ));
test('actual Swagger2 conversion retains root definition name and projects the generated API', () =>
  withProjection(async service => {
    const response = { description: 'ok', schema: { $ref: '#/definitions/ROriginal' } };
    const operation = { operationId: 'named', tags: ['checks'], responses: { 200: response } };
    const spec = {
      swagger: '2.0',
      info: { title: 'Swagger projection', version: '1' },
      produces: ['application/json'],
      paths: { '/raw': { get: operation } },
      definitions: { ROriginal: envelope }
    };
    const project = await streamProject(spec, {
      response: { unwrap: [{ when: { schemaNamePattern: 'R*' }, path: '/data' }] }
    });
    try {
      const generated = await project.generate();
      assert.equal(verifyGeneratedTree(project.root, generated).status, 'complete');
      const { createGeneratedApi } = await import(pathToFileURL(path.join(project.root, 'src/api/factory.ts')).href);
      const result = await createGeneratedApi(await service.create()).push.checks.named();
      assert.equal(result.id, 1);
      assert.equal(result.code, undefined);
    } finally {
      await project.dispose();
    }
  }));
