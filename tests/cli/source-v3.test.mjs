import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, writeFile, mkdtemp, mkdir, rm, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { createHash } from 'node:crypto';
import { parseDocumentBytes } from '../../ae/src/cli/foundation/document-parser.js';
import { validateRootConfig, readRootConfigSnapshot } from '../../ae/src/cli/sources/source-config.js';
import { convertCustomDefinition } from '../../ae/src/cli/sources/custom/custom-definition.js';
import { loadSource, stableJSON } from '../../ae/src/cli/sources/source-normalize.js';
import { localReferenceView } from '../../ae/src/cli/sources/source-references.js';

const samples = JSON.parse(
  await readFile(new URL('../../docs/development/request-api-ae-custom-definition.examples.json', import.meta.url))
);
const source = spec =>
  validateRootConfig(
    { version: 1, sources: [{ id: 'orders', origin: 'backend', output: 'src/api/orders', spec }] },
    '/project'
  ).sources[0];
const code = expected => error => error?.diagnostic?.code === expected;
const document = schema => ({
  openapi: '3.1.0',
  info: { title: 'test', version: '1' },
  paths: {
    '/value': { get: { responses: { 200: { description: 'ok', content: { 'application/json': { schema } } } } } }
  }
});
const schemaAt = value => value.paths['/value'].get.responses[200].content['application/json'].schema;

test('custom definition: all eight accepted samples and twenty precise failure diagnostics', () => {
  for (const sample of samples.valid)
    assert.doesNotThrow(() => convertCustomDefinition(sample.input, 'orders'), sample.id);
  for (const sample of samples.invalid)
    assert.throws(() => convertCustomDefinition(sample.input, 'orders'), code(sample.expectedCode), sample.id);
  const missing = {
    ndsApi: 1,
    operations: { 'GET /x': { responses: { 200: { kind: 'json', schema: { $ref: '#/schemas/toString' } } } } }
  };
  assert.throws(() => convertCustomDefinition(missing, 'orders'), code('CUSTOM_REF_UNRESOLVED'));
  delete missing.operations['GET /x'].responses[200].schema.$ref;
  missing.security = [{ toString: [] }];
  assert.throws(() => convertCustomDefinition(missing, 'orders'), code('CUSTOM_SECURITY_INVALID'));
  const custom = structuredClone(samples.valid[0].input);
  custom.schemas.Example = {
    type: 'object',
    properties: { $ref: { type: 'string' } },
    default: { $ref: '#/schemas/not-a-ref' }
  };
  assert.equal(
    convertCustomDefinition(custom, 'orders').canonical.components.schemas.Example.default.$ref,
    '#/schemas/not-a-ref'
  );
});

test('strict parsing rejects duplicate keys, invalid JSON, non-finite numbers and YAML aliases', () => {
  for (const input of ['{"ndsApi":1,"ndsApi":1}', '{"a":1,}', '{"a":NaN}'])
    assert.throws(() => parseDocumentBytes(input, { sourceId: 'orders', jsonOnly: true }), code('CUSTOM_JSON_INVALID'));
  assert.throws(() => parseDocumentBytes('a: .inf', { sourceId: 'orders' }), code('SOURCE_PARSE_INVALID'));
  assert.throws(
    () => parseDocumentBytes('a: &a {name: test}\nb: *a', { sourceId: 'orders' }),
    code('SOURCE_RESOURCE_LIMIT')
  );
});

test('root config rejects unknown fields, output overlap, forbidden headers and runtime configuration', () => {
  const base = {
    version: 1,
    sources: [{ id: 'orders', origin: 'backend', output: 'src/api/orders', spec: { type: 'file', path: 'spec.json' } }]
  };
  for (const mutate of [
    x => (x.sources[0].baseURL = '/api'),
    x => (x.sources[0].output = '../escape'),
    x => (x.sources[0].spec.headersEnv = {}),
    x => (x.sources[0].spec.redirects = 'follow'),
    x => (x.sources[0].id = 'index'),
    x => (x.sources[0].id = 'mutator'),
    x => (x.sources[0].operationAliases = { 'GET /x': 'then' })
  ]) {
    const value = structuredClone(base);
    mutate(value);
    assert.throws(() => validateRootConfig(value, '/project'));
  }
  const overlap = structuredClone(base);
  overlap.sources.push({ ...overlap.sources[0], id: 'other', output: 'src/api/orders/nested' });
  assert.throws(() => validateRootConfig(overlap, '/project'), code('CONFIG_OUTPUT_CONFLICT'));
});

test('root JSON reads freeze exact bytes and reject symlinks without resolving sources or credentials', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'nds root config '));
  const file = path.join(root, 'nds-api.config.json');
  const bytes = JSON.stringify({
    version: 1,
    sources: [
      {
        id: 'orders',
        origin: 'backend',
        output: 'src/api/orders',
        spec: {
          type: 'url',
          url: 'https://never-read.invalid/spec',
          headersEnv: { Authorization: 'NOT_READ_DURING_CONFIG' }
        }
      }
    ]
  });
  try {
    await writeFile(file, bytes);
    const snapshot = await readRootConfigSnapshot(root);
    assert.equal(snapshot.readOnly['nds-api.config.json'], createHash('sha256').update(bytes).digest('hex'));
    assert.equal(snapshot.config.sources[0].id, 'orders');
    await rm(file);
    await writeFile(path.join(root, 'linked.json'), bytes);
    try {
      await symlink(path.join(root, 'linked.json'), file, 'file');
    } catch (error) {
      if (process.platform !== 'win32' || error?.code !== 'EPERM') throw error;
      await mkdir(path.join(root, 'linked-config-dir'));
      await symlink(path.join(root, 'linked-config-dir'), file, 'junction');
    }
    await assert.rejects(readRootConfigSnapshot(root), code('CONFIG_READ_FAILED'));
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('local source freezes necessary references, recursion, resource IDs and original example data', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'nds source '));
  try {
    await mkdir(path.join(root, 'spec'));
    const input = document({ $ref: './models.json#/$defs/Order' });
    input.components = {
      schemas: {
        Local: {
          $id: 'local.json',
          $defs: { Value: { type: 'string', $anchor: 'value' } },
          properties: { child: { $ref: '#value' } },
          type: 'object',
          examples: [{ $ref: 'https://secret.invalid/example' }]
        }
      }
    };
    await writeFile(path.join(root, 'spec/root.json'), JSON.stringify(input));
    await writeFile(
      path.join(root, 'spec/models.json'),
      JSON.stringify({
        $defs: {
          Order: { type: 'object', properties: { next: { $ref: '#/$defs/Order' } } },
          Unused: { $ref: './must-not-read.json' }
        }
      })
    );
    const result = await loadSource(root, source({ type: 'file', path: 'spec/root.json' }));
    assert.equal(result.dependencies.length, 2);
    const reference = schemaAt(result.canonical).$ref;
    assert.match(reference, /^urn:nds-api:source:orders#\/x-nds-api-resources\/target-[a-f0-9]{64}$/u);
    const key = reference.slice(reference.lastIndexOf('/') + 1);
    assert.equal(result.canonical.components.schemas.Local.$id, 'local.json');
    const view = await localReferenceView(result.canonical, 'orders');
    assert.equal(view['x-nds-api-resources'][key].properties.next.$ref, '#/x-nds-api-resources/' + key);
    assert.equal(view.components.schemas.Local.properties.child.$ref, '#/components/schemas/Local/%24defs/Value');
    assert.equal(view.components.schemas.Local.examples[0].$ref, 'https://secret.invalid/example');
    assert.equal(result.specSha256, createHash('sha256').update(stableJSON(result.canonical)).digest('hex'));
    assert.equal(result.locations['/x-nds-api-resources/' + key].pointer, '/$defs/Order');
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('local references cannot escape the source directory through paths or symlinks', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'nds-source-access-'));
  try {
    await mkdir(path.join(root, 'spec'));
    await writeFile(path.join(root, 'outside.json'), '{}');
    try {
      await symlink(path.join(root, 'outside.json'), path.join(root, 'spec/link.json'));
    } catch (error) {
      if (process.platform !== 'win32' || error?.code !== 'EPERM') throw error;
      await mkdir(path.join(root, 'outside-dir'));
      await symlink(path.join(root, 'outside-dir'), path.join(root, 'spec/link.json'), 'junction');
    }
    for (const ref of ['../outside.json', './link.json', 'https://example.invalid/no']) {
      await writeFile(path.join(root, 'spec/root.json'), JSON.stringify(document({ $ref: ref })));
      await assert.rejects(
        loadSource(root, source({ type: 'file', path: 'spec/root.json' })),
        code('SOURCE_ACCESS_DENIED')
      );
    }
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('source URL redirect policy validates every hop and uses the final representation as the ref base', async () => {
  const requests = [];
  let crossed = 0;
  const second = http.createServer((_req, res) => {
    crossed++;
    res.end('{}');
  });
  await new Promise(resolve => second.listen(0, '127.0.0.1', resolve));
  const secondURL = `http://127.0.0.1:${second.address().port}`;
  const server = http.createServer((req, res) => {
    requests.push({ path: req.url, auth: req.headers.authorization });
    if (req.url === '/start') {
      res.writeHead(302, { location: '/final/spec.json' });
      res.end();
    } else if (req.url === '/cross') {
      res.writeHead(302, { location: secondURL + '/secret?token=do-not-log' });
      res.end();
    } else if (req.url === '/loop') {
      res.writeHead(302, { location: '/loop' });
      res.end();
    } else if (req.url === '/final/spec.json') {
      res.end(JSON.stringify(document({ $ref: './model.json' })));
    } else if (req.url === '/final/model.json') {
      res.end('{"type":"string"}');
    } else {
      res.writeHead(404);
      res.end();
    }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const baseURL = `http://127.0.0.1:${server.address().port}`;
  const spec = { type: 'url', url: baseURL + '/start', headersEnv: { Authorization: 'SPEC_TOKEN' } };
  try {
    await assert.rejects(loadSource('/project', source(spec), {}), code('SOURCE_ENV_MISSING'));
    assert.equal(requests.length, 0);
    await assert.rejects(
      loadSource('/project', source(spec), { SPEC_TOKEN: 'fake-test-token' }),
      code('SOURCE_REDIRECT_BLOCKED')
    );
    const result = await loadSource('/project', source({ ...spec, redirects: 'same-origin' }), {
      SPEC_TOKEN: 'fake-test-token'
    });
    assert.equal(result.dependencies.length, 2);
    assert.ok(requests.some(request => request.path === '/final/model.json' && request.auth === 'fake-test-token'));
    await assert.rejects(
      loadSource('/project', source({ ...spec, url: baseURL + '/cross', redirects: 'same-origin' }), {
        SPEC_TOKEN: 'fake-test-token'
      }),
      error => code('SOURCE_REDIRECT_BLOCKED')(error) && !JSON.stringify(error.diagnostic).includes('do-not-log')
    );
    assert.equal(crossed, 0);
    await assert.rejects(
      loadSource('/project', source({ ...spec, url: baseURL + '/loop', redirects: 'same-origin' }), {
        SPEC_TOKEN: 'fake-test-token'
      }),
      code('SOURCE_REDIRECT_LOOP')
    );
  } finally {
    await Promise.all([new Promise(resolve => server.close(resolve)), new Promise(resolve => second.close(resolve))]);
  }
});

test('Swagger 2.0 is converted without losing parameter, response, security and server facts', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'nds-swagger2-'));
  try {
    const swagger = {
      swagger: '2.0',
      info: { title: 'legacy', version: '1' },
      host: 'example.invalid',
      basePath: '/v2',
      schemes: ['https'],
      securityDefinitions: { token: { type: 'apiKey', in: 'header', name: 'X-Token' } },
      security: [{ token: [] }],
      paths: {
        '/orders/{id}': {
          get: {
            operationId: 'getOrder',
            parameters: [{ in: 'path', name: 'id', required: true, type: 'string' }],
            responses: { 200: { description: 'ok', schema: { $ref: '#/definitions/Order' } } }
          }
        }
      },
      definitions: { Order: { type: 'object', properties: { id: { type: 'string' } } } }
    };
    await writeFile(path.join(root, 'spec.json'), JSON.stringify(swagger));
    const result = await loadSource(root, source({ type: 'file', path: 'spec.json' }));
    assert.match(result.canonical.openapi, /^3\.0\./);
    assert.equal(result.canonical.paths['/orders/{id}'].get.parameters[0].schema.type, 'string');
    assert.equal(result.canonical.components.securitySchemes.token.name, 'X-Token');
    assert.deepEqual(result.canonical.security, [{ token: [] }]);
    assert.equal(result.canonical.servers[0].url, 'https://example.invalid/v2');
    swagger.paths['/orders/{id}'].get.responses[200].schema.$ref = './model.json#/Order';
    await writeFile(
      path.join(root, 'model.json'),
      JSON.stringify({ Order: { type: 'object', properties: { title: { type: 'string', 'x-nullable': true } } } })
    );
    await writeFile(path.join(root, 'spec.json'), JSON.stringify(swagger));
    const external = await loadSource(root, source({ type: 'file', path: 'spec.json' }));
    const name = Object.keys(external.canonical.components.schemas).find(key => /^NdsExternal[a-f0-9]{64}$/u.test(key));
    assert.ok(name);
    assert.equal(external.canonical.components.schemas[name].properties.title.nullable, true);
    assert.equal(external.canonical.components.schemas[name].properties.title['x-nullable'], undefined);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
