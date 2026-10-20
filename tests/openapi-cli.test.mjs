import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { test } from 'node:test';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cli = path.join(root, 'ae/src/cli/bin.js');

function sample(summary = 'Read thing') {
  return {
    openapi: '3.1.0',
    info: { title: 'Test API', version: '1.0.0' },
    paths: {
      '/things/{id}': {
        get: {
          operationId: 'getThing',
          summary,
          tags: ['things'],
          parameters: [
            { name: 'id', in: 'path', required: true, schema: { type: 'integer' } },
            {
              name: 'filter',
              in: 'query',
              style: 'deepObject',
              explode: true,
              schema: { type: 'object', properties: { active: { type: 'boolean' } } }
            }
          ],
          responses: {
            200: {
              description: 'ok',
              content: { 'application/json': { schema: { $ref: '#/components/schemas/Envelope' } } }
            }
          }
        }
      },
      '/files/{id}': {
        get: {
          operationId: 'downloadFile',
          tags: ['files'],
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
          responses: {
            200: {
              description: 'file',
              content: { 'application/octet-stream': { schema: { type: 'string', format: 'binary' } } }
            }
          }
        }
      },
      '/things': {
        get: {
          operationId: 'listThings',
          tags: ['things'],
          parameters: [{ name: 'page', in: 'query', schema: { type: 'integer' } }],
          responses: {
            200: {
              description: 'page',
              content: { 'application/json': { schema: { $ref: '#/components/schemas/PageEnvelope' } } }
            }
          }
        }
      }
    },
    components: {
      schemas: {
        Thing: { type: 'object', required: ['id'], properties: { id: { type: 'integer' }, name: { type: 'string' } } },
        Envelope: {
          type: 'object',
          properties: {
            code: { type: 'integer' },
            msg: { type: 'string' },
            data: { $ref: '#/components/schemas/Thing' }
          }
        },
        PageEnvelope: {
          type: 'object',
          properties: { code: { type: 'integer' }, data: { $ref: '#/components/schemas/PageResult' } }
        },
        PageResult: {
          type: 'object',
          properties: {
            rows: { type: 'array', items: { $ref: '#/components/schemas/Thing' } },
            total: { type: 'integer' }
          }
        }
      }
    }
  };
}

async function fixture() {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'nds-openapi-cli-'));
  const source = path.join(dir, 'spec.json');
  await writeFile(source, JSON.stringify(sample()));
  await writeFile(
    path.join(dir, 'nds-api.config.json'),
    JSON.stringify({
      source: { id: 'fixture', kind: 'file', location: source },
      output: 'src/generated',
      includeTags: ['things', 'files']
    })
  );
  await mkdir(path.join(dir, 'src'), { recursive: true });
  return { dir, source };
}

function run(dir, command) {
  return execFileSync(process.execPath, [cli, command], { cwd: dir, encoding: 'utf8' });
}

test('OpenAPI CLI pulls immutable snapshots, reports semantic changes, and generates typed operations', async () => {
  const { dir, source } = await fixture();
  try {
    assert.match(run(dir, 'pull'), /OpenAPI 3\.1\.0, 3 operations/);
    await writeFile(source, JSON.stringify(sample('Read thing details')));
    assert.match(run(dir, 'pull'), /修改 1/);
    assert.match(run(dir, 'diff'), /~ getThing  GET \/things\/\{id\}/);
    run(dir, 'generate');
    const generated = await readFile(path.join(dir, 'src/generated/api.ts'), 'utf8');
    assert.match(generated, /getThing/);
    assert.match(generated, /id: number/);
    assert.match(generated, /filter\?: \{ active\?: boolean \}/);
    assert.match(generated, /"style":"deepObject"/);
    assert.match(generated, /responseType: "blob"/);
    assert.match(generated, /Blob/);
    assert.match(generated, /rows\?: Array</);
    assert.match(generated, /total\?: number/);
    assert.doesNotMatch(generated, /code\?: number/);
    assert.doesNotMatch(generated, /\bany\b/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('OpenAPI CLI rejects duplicate operation identities and unresolved internal references', async () => {
  const { dir, source } = await fixture();
  try {
    const duplicate = sample();
    duplicate.paths['/duplicate'] = { get: { operationId: 'getThing', responses: { 200: { description: 'ok' } } } };
    await writeFile(source, JSON.stringify(duplicate));
    assert.throws(() => run(dir, 'pull'), /duplicate: getThing/);
    const unresolved = sample();
    unresolved.paths['/things/{id}'].get.responses['200'].content['application/json'].schema.$ref =
      '#/components/schemas/Missing';
    await writeFile(source, JSON.stringify(unresolved));
    assert.throws(() => run(dir, 'pull'), /Unresolved OpenAPI reference/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
