import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, writeFile, mkdtemp, mkdir, symlink, rm } from 'node:fs/promises';
import path from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import http from 'node:http';
import { validateRootConfig } from '../ae/src/cli/source-config.js';
import { loadSource } from '../ae/src/cli/source-normalize.js';
import { prepareGeneratedTree } from '../ae/src/cli/generator.js';
import { verifyGeneratedTree } from '../ae/src/cli/generation-integrity.js';
import * as sdk from '../ae/dist/client/index.js';
const execute = promisify(execFile);
const root = fileURLToPath(new URL('../', import.meta.url));
const samples = JSON.parse(
  await readFile(new URL('../docs/development/request-api-ae-custom-definition.examples.json', import.meta.url))
);

test('real Orval outputs: typed default/source/factory calls, metadata, binary/JSON errors and isolated instances', async () => {
  const project = await mkdtemp(path.join(tmpdir(), 'nds generation '));
  const originalWindow = globalThis.window;
  const requests = [];
  const server = http.createServer(async (req, res) => {
    let body = '';
    for await (const chunk of req) body += chunk;
    requests.push({ url: req.url, method: req.method, body });
    res.setHeader('Content-Type', 'application/json');
    if (req.url.startsWith('/orders/export?ok=true')) {
      res.setHeader('Content-Type', 'application/octet-stream');
      res.end('fixture-file');
    } else if (req.url.startsWith('/orders/export')) {
      res.writeHead(400);
      res.end('{"message":"export unavailable"}');
    } else if (req.url === '/orders/missing') {
      res.writeHead(404);
      res.end('{"message":"missing"}');
    } else if (req.url === '/files/missing/download') {
      res.writeHead(404);
      res.end('{"message":"missing file"}');
    } else if (req.url.startsWith('/files/')) {
      res.setHeader('Content-Type', 'application/octet-stream');
      res.end('native-file');
    } else if (req.url.startsWith('/orders/page?'))
      res.end(
        '{"code":500,"message":"business field retained","data":{"current":1,"size":10,"pages":1,"total":1,"rows":[{"id":"one","name":"Order","status":"open"}]}}'
      );
    else if (req.url.startsWith('/orders?')) res.end('{"rows":[{"id":"one","status":"pending"}],"total":1}');
    else if (req.method === 'POST' && req.url === '/orders') {
      res.writeHead(201);
      res.end('{"id":"new","status":"pending"}');
    } else res.end('{"id":"one","status":"pending","remark":null}');
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const baseURL = `http://127.0.0.1:${server.address().port}`;
  const instances = [];
  try {
    const definition = { ndsApi: 1, schemas: {}, operations: {} };
    for (const sample of samples.valid.filter(sample => ['D01', 'D02', 'D03', 'D04'].includes(sample.id))) {
      Object.assign(definition.schemas, sample.input.schemas);
      Object.assign(definition.operations, sample.input.operations);
    }
    await writeFile(path.join(project, 'spec.json'), JSON.stringify(definition));
    await writeFile(
      path.join(project, 'native.yaml'),
      await readFile(path.join(root, 'tests/fixtures/openapi-p0-base.yaml'))
    );
    const config = validateRootConfig(
      {
        version: 1,
        sources: [
          {
            id: 'orders',
            origin: 'backend',
            output: 'src/api/orders',
            spec: { type: 'file', path: 'spec.json' },
            grouping: { by: 'single' }
          },
          { id: 'catalog', origin: 'backend', output: 'src/api/catalog', spec: { type: 'file', path: 'native.yaml' } }
        ]
      },
      project
    );
    await writeFile(
      path.join(project, 'tree.json'),
      JSON.stringify({
        openapi: '3.1.0',
        info: { title: 'tree', version: '1' },
        paths: {
          '/tree': {
            get: {
              operationId: 'getTree',
              responses: {
                200: {
                  description: 'ok',
                  content: { 'application/json': { schema: { $ref: './nodes.json#/$defs/Node' } } }
                }
              }
            }
          }
        }
      })
    );
    await writeFile(
      path.join(project, 'nodes.json'),
      JSON.stringify({
        $defs: {
          Node: {
            type: 'object',
            required: ['value'],
            properties: { value: { type: 'string' }, children: { type: 'array', items: { $ref: '#/$defs/Node' } } }
          },
          Unused: { $ref: './never-read.json' }
        }
      })
    );
    config.sources.push(
      validateRootConfig(
        {
          version: 1,
          sources: [
            {
              id: 'tree',
              origin: 'notConfigured',
              output: 'src/api/tree',
              spec: { type: 'file', path: 'tree.json' },
              grouping: { by: 'single' }
            }
          ]
        },
        project
      ).sources[0]
    );
    const source = config.sources[0];
    const frozen = await loadSource(project, source);
    const catalog = await loadSource(project, config.sources[1]);
    catalog.canonical.paths['/orders/page'].servers = [{ url: 'https://path.invalid/ignored' }];
    catalog.canonical.paths['/orders/page'].get.servers = [{ url: 'https://operation.invalid/ignored' }];
    catalog.canonical.components.schemas.Order.properties.servers = { type: 'string' };
    const tree = await loadSource(project, config.sources[2]);
    const generated = await prepareGeneratedTree(
      [
        { source, canonical: frozen.canonical },
        { source: config.sources[1], canonical: catalog.canonical },
        { source: config.sources[2], canonical: tree.canonical }
      ],
      project
    );
    assert.equal(catalog.canonical.paths['/orders/page'].get.servers[0].url, 'https://operation.invalid/ignored');
    await mkdir(path.join(project, 'node_modules'), { recursive: true });
    // B-stage source integration harness only. Installation/tarball acceptance is later and separate.
    await symlink(
      path.join(root, 'ae'),
      path.join(project, 'node_modules/quasar-app-extension-nds-request-api'),
      'dir'
    );
    await writeFile(path.join(project, 'package.json'), '{"type":"module"}');
    assert.equal(verifyGeneratedTree(project, generated).status, 'complete');
    await writeFile(path.join(project, 'host-error.ts'), 'const value: string = 123;');
    assert.equal(verifyGeneratedTree(project, generated).status, 'complete');
    const wrongExports = structuredClone(generated);
    Object.values(wrongExports[0].exports)[0].flat = 'notAnActualOrvalExport';
    assert.throws(
      () => verifyGeneratedTree(project, wrongExports),
      error => error.diagnostic?.code === 'GENERATION_EXPORT_INVALID'
    );
    const generatedEntry = path.join(project, 'src/api/index.ts');
    const entryText = await readFile(generatedEntry, 'utf8');
    await writeFile(generatedEntry, entryText + '\nconst invalidGeneratedValue: string = 123;\n');
    assert.throws(
      () => verifyGeneratedTree(project, generated),
      error => error.diagnostic?.code === 'GENERATION_TYPE_INVALID'
    );
    await writeFile(generatedEntry, entryText);
    const apiText = await readFile(path.join(project, 'src/api/orders/orders.ts'), 'utf8');
    assert.ok(apiText.includes('Order'));
    assert.ok(!apiText.includes('example.invalid'));
    await writeFile(
      path.join(project, 'tsconfig.json'),
      JSON.stringify({
        compilerOptions: {
          target: 'ES2022',
          module: 'ESNext',
          moduleResolution: 'Bundler',
          strict: true,
          noEmit: true,
          skipLibCheck: false,
          types: [],
          lib: ['ES2022', 'DOM', 'DOM.Iterable']
        },
        include: ['src/**/*.ts', 'usage.ts']
      })
    );
    await writeFile(
      path.join(project, 'usage.ts'),
      await readFile(path.join(root, 'tests/fixtures/generator-v3-usage.ts.txt'))
    );
    const typecheck = await execute(
      process.execPath,
      [path.join(root, 'node_modules/typescript/bin/tsc'), '-p', project],
      { cwd: project }
    ).catch(error => {
      throw new Error(error.stdout || error.message);
    });
    assert.equal(typecheck.stderr, '');
    const { api } = await import(pathToFileURL(path.join(project, 'src/api/index.ts')).href);
    const { createGeneratedApi } = await import(pathToFileURL(path.join(project, 'src/api/factory.ts')).href);
    const { createSourceApi } = await import(pathToFileURL(path.join(project, 'src/api/orders/index.ts')).href);
    await assert.rejects(api.orders.default.getOrder('one'), error => error.errorCode === 'API_DEFAULT_NOT_READY');
    globalThis.window = { location: new URL(baseURL) };
    const instance = await sdk.createNdsAPI({ origins: [{ tag: 'backend', baseURL, auth: 'none' }] });
    instances.push(instance);
    const bound = createGeneratedApi(instance);
    await assert.rejects(bound.tree.default.getTree(), error => error.errorCode === 'API_ORIGIN_NOT_CONFIGURED');
    const second = await sdk.createNdsAPI({ origins: [{ tag: 'backend', baseURL: baseURL + '/other', auth: 'none' }] });
    instances.push(second);
    await createGeneratedApi(second).orders.default.getOrder('one');
    assert.equal(requests.at(-1).url, '/other/orders/one');
    await sdk.initNdsRequest({ origins: [{ tag: 'backend', baseURL: baseURL + '/default', auth: 'none' }] });
    await api.orders.default.getOrder('one');
    assert.equal(requests.at(-1).url, '/default/orders/one');
    assert.equal((await bound.orders.default.getOrder('a/b')).status, 'pending');
    assert.equal(requests.at(-1).url, '/orders/a%2Fb');
    assert.equal(bound.orders.default.getOrder.$meta.path, '/orders/{id}');
    assert.ok(Object.isFrozen(bound.orders.default.getOrder.$meta));
    assert.equal(Object.getPrototypeOf(bound.orders), null);
    const full = await createSourceApi(instance).default.getOrder('one', { withResponse: true });
    assert.equal(full.status, 200);
    assert.equal(full.body, full.data);
    await assert.rejects(
      bound.orders.default.getOrder('missing'),
      error => bound.orders.default.getOrder.isError(error, 404) && error.response.body.message === 'missing'
    );
    const page = await bound.catalog.orders.listOrdersPage({ current: 1, size: 10 }, { withResponse: true });
    assert.equal(page.data.code, 500);
    assert.equal(page.body.data.total, 1);
    assert.equal(requests.at(-1).url, '/orders/page?current=1&size=10');
    const blob = await bound.catalog.files.downloadFile('one');
    assert.equal(await blob.text(), 'native-file');
    await assert.rejects(
      bound.catalog.files.downloadFile('missing'),
      error => error.response.body.message === 'missing file' && !bound.catalog.files.downloadFile.isError(error, 404)
    );
    await assert.rejects(
      bound.orders.default.getExport(),
      error =>
        bound.orders.default.getExport.isError(error, 400) && error.response.body.message === 'export unavailable'
    );
    const created = await bound.orders.default.post({ name: 'Order' }, { withResponse: true });
    assert.equal(created.status, 201);
    assert.equal(created.body.id, 'new');
    assert.equal(requests.at(-1).body, '{"name":"Order"}');
    instance.destroy();
    await assert.rejects(bound.orders.default.getOrder('one'), error => error.errorCode === 'API_INSTANCE_DESTROYED');
    assert.equal((await createGeneratedApi(second).orders.default.getOrder('one')).id, 'one');
    assert.throws(
      () => createGeneratedApi({}),
      error => error.errorCode === 'API_INSTANCE_INVALID'
    );
  } finally {
    for (const instance of instances) instance.destroy();
    sdk.destroyNdsRequest();
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
    if (originalWindow === undefined) delete globalThis.window;
    else globalThis.window = originalWindow;
    await rm(project, { recursive: true, force: true });
  }
});
