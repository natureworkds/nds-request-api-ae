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
    security: [{ Session: [] }],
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
          security: [],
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
        },
        post: {
          operationId: 'createThing',
          tags: ['things'],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: { type: 'object', required: ['title'], properties: { title: { type: 'string' } } }
              },
              'application/x-www-form-urlencoded': {
                schema: {
                  type: 'object',
                  properties: { title: { type: 'string' }, flags: { type: 'array', items: { type: 'string' } } }
                }
              },
              'multipart/form-data': {
                schema: {
                  type: 'object',
                  properties: { name: { type: 'string' }, file: { type: 'string', format: 'binary' } }
                }
              },
              'text/plain': { schema: { type: 'string' } },
              'application/octet-stream': { schema: { type: 'string', format: 'binary' } }
            }
          },
          responses: {
            201: {
              description: 'created',
              content: { 'application/json': { schema: { $ref: '#/components/schemas/Thing' } } }
            }
          }
        }
      }
    },
    components: {
      securitySchemes: { Session: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } },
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
    assert.match(run(dir, 'pull'), /OpenAPI 3\.1\.0, 4 operations/);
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
    assert.match(
      generated,
      /contentType\?: "application\/json" \| "application\/x-www-form-urlencoded" \| "multipart\/form-data" \| "text\/plain" \| "application\/octet-stream"/
    );
    assert.match(generated, /ndsSerializeGeneratedBody/);
    assert.match(generated, /"declared":true,"requirements":\[\{\"Session\":\[\]\}\]/);
    assert.match(generated, /auth: 'none'/);
    assert.match(generated, /Blob/);
    assert.match(generated, /rows\?: Array</);
    assert.match(generated, /total\?: number/);
    assert.doesNotMatch(generated, /code\?: number/);
    assert.doesNotMatch(generated, /\bany\b/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('OpenAPI security metadata distinguishes absent security from an explicit anonymous operation', async () => {
  const { dir, source } = await fixture();
  try {
    run(dir, 'pull');
    run(dir, 'generate');
    const generated = await readFile(path.join(dir, 'src/generated/api.ts'), 'utf8');
    assert.match(generated, /Session/);
    assert.match(generated, /auth: 'none'/);

    const undeclared = sample();
    delete undeclared.security;
    delete undeclared.components.securitySchemes;
    delete undeclared.paths['/files/{id}'].get.security;
    await writeFile(source, JSON.stringify(undeclared));
    const output = run(dir, 'pull');
    assert.match(output, /未声明 OpenAPI security；这不代表接口公开/);
    await writeFile(source, JSON.stringify(undeclared));
    run(dir, 'generate');
    const noSecurity = await readFile(path.join(dir, 'src/generated/api.ts'), 'utf8');
    assert.match(noSecurity, /"declared":false/);
    assert.doesNotMatch(noSecurity, /auth: 'none'/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('P0 fixture diff classifies a narrowed page-size constraint as breaking', async () => {
  const { dir, source } = await fixture();
  const base = await readFile(path.join(root, 'tests/fixtures/openapi-p0-base.yaml'));
  const revision = await readFile(path.join(root, 'tests/fixtures/openapi-p0-revision.yaml'));
  const basePath = path.join(dir, 'base.yaml');
  const revisionPath = path.join(dir, 'revision.yaml');
  try {
    await writeFile(basePath, base);
    await writeFile(revisionPath, revision);
    const configPath = path.join(dir, 'nds-api.config.json');
    const config = JSON.parse(await readFile(configPath, 'utf8'));
    config.source.location = basePath;
    await writeFile(configPath, JSON.stringify(config));
    run(dir, 'pull');
    config.source.location = revisionPath;
    await writeFile(configPath, JSON.stringify(config));
    const report = run(dir, 'pull');
    assert.match(report, /破坏性：参数 query:size 的类型或约束变化/);
    assert.match(report, /新增 1/);
  } finally {
    await rm(dir, { recursive: true, force: true });
    await rm(source, { force: true });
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

test('Swagger 2.0 source converts to OpenAPI 3 and retains auth, parameters, and generated response types', async () => {
  const { dir, source } = await fixture();
  try {
    const swagger = {
      swagger: '2.0',
      info: { title: 'Swagger 2 fixture', version: '1.0.0' },
      schemes: ['https'],
      host: 'api.example.invalid',
      basePath: '/v1',
      securityDefinitions: { Bearer: { type: 'apiKey', name: 'Authorization', in: 'header' } },
      security: [{ Bearer: [] }],
      paths: {
        '/items/{id}': {
          get: {
            operationId: 'getItem',
            tags: ['items'],
            parameters: [
              { name: 'id', in: 'path', required: true, type: 'integer' },
              { name: 'active', in: 'query', type: 'boolean' }
            ],
            responses: { 200: { description: 'ok', schema: { $ref: '#/definitions/Item' } } }
          }
        }
      },
      definitions: { Item: { type: 'object', required: ['id'], properties: { id: { type: 'integer' } } } }
    };
    await writeFile(source, JSON.stringify(swagger));
    const configPath = path.join(dir, 'nds-api.config.json');
    const config = JSON.parse(await readFile(configPath, 'utf8'));
    config.includeTags = ['items'];
    await writeFile(configPath, JSON.stringify(config));
    const output = run(dir, 'pull');
    assert.match(output, /Swagger 2\.0 → OpenAPI 3\.0/);
    run(dir, 'generate');
    const generated = await readFile(path.join(dir, 'src/generated/api.ts'), 'utf8');
    assert.match(generated, /"Bearer"/);
    assert.match(generated, /id: number/);
    assert.match(generated, /active\?: boolean/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('local external refs are bundled into immutable snapshots and cannot escape the source directory', async () => {
  const { dir, source } = await fixture();
  try {
    const external = path.join(dir, 'schemas');
    await mkdir(external);
    await writeFile(
      path.join(external, 'thing.yaml'),
      'Item:\n  type: object\n  required: [id]\n  properties:\n    id:\n      type: string\n'
    );
    const document = sample();
    document.paths['/things/{id}'].get.responses['200'].content['application/json'].schema = {
      $ref: './schemas/thing.yaml#/Item'
    };
    await writeFile(source, JSON.stringify(document));
    const pull = run(dir, 'pull');
    assert.match(pull, /1 external refs/);
    run(dir, 'generate');
    const generated = await readFile(path.join(dir, 'src/generated/api.ts'), 'utf8');
    assert.match(generated, /getThing[\s\S]*?\{ id: string \}/);
    await writeFile(
      path.join(external, 'thing.yaml'),
      'Item:\n  type: object\n  required: [id]\n  properties:\n    id:\n      type: integer\n'
    );
    const changed = run(dir, 'pull');
    assert.match(changed, /修改 1/);
    assert.match(changed, /响应 200 的结构或媒体类型变化/);

    document.paths['/things/{id}'].get.responses['200'].content['application/json'].schema = {
      $ref: '../../../../etc/passwd#/x'
    };
    await writeFile(source, JSON.stringify(document));
    assert.throws(() => run(dir, 'pull'), /escapes the OpenAPI source directory/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
