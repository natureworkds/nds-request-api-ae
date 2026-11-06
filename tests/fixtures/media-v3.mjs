import { mkdtemp, mkdir, writeFile, readFile, symlink, rm } from 'node:fs/promises';
import path from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import http from 'node:http';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import ts from 'typescript';
import { createNdsAPI } from '../../ae/dist/client/index.js';
import { validateRootConfig } from '../../ae/src/cli/source-config.js';
import { loadSource } from '../../ae/src/cli/source-normalize.js';
import { prepareGeneratedTree } from '../../ae/src/cli/generator.js';
import { assertGeneratedIntegrity } from './generator-integrity-v3.mjs';
const repository = fileURLToPath(new URL('../../', import.meta.url));
const execute = promisify(execFile);
const schema = name => ({ schema: { $ref: '#/components/schemas/' + name } });
export function mediaSpec() {
  const response = content => ({ description: 'fixture', ...(content ? { content } : {}) });
  const json = { 'application/json': schema('Item') };
  const paths = {};
  const add = (route, operationId, responses, method = 'get') => {
    paths[route] = { [method]: { operationId, security: [], responses } };
  };
  add('/media', 'getMedia', {
    200: response({
      ...json,
      'application/vnd.nds+json': schema('Alternate'),
      'application/xml': schema('XmlModel'),
      'application/octet-stream': {}
    })
  });
  add('/wild', 'getWild', {
    200: response({
      '*/*': schema('Item'),
      'text/*': { schema: { type: 'string' } },
      'text/plain': { schema: { type: 'string' } }
    })
  });
  add('/problem', 'getProblem', {
    200: response(json),
    400: response({ 'application/json': schema('Problem'), 'text/plain': { schema: { type: 'string' } } })
  });
  add('/status', 'getStatus', {
    200: response(json),
    201: response({ 'application/vnd.nds+json': schema('Alternate') }),
    '2XX': response({ 'text/plain': { schema: { type: 'string' } } }),
    default: response({ 'application/json': schema('Problem') })
  });
  add('/empty', 'getEmpty', { 204: response(json) });
  add('/reset', 'getReset', { 205: response(json) });
  add('/head', 'getHead', { 200: response(json), 400: response(json) }, 'head');
  add('/single', 'getSingle', { 200: response(json) });
  add('/unmatched', 'getUnmatched', { 200: response(json) });
  add('/download', 'getDownload', { 200: response() });
  return {
    openapi: '3.1.0',
    info: { title: 'Media fixture', version: '1' },
    paths,
    components: {
      schemas: {
        Item: { type: 'object', required: ['id'], properties: { id: { type: 'string' } } },
        Alternate: { type: 'object', required: ['label'], properties: { label: { type: 'string' } } },
        XmlModel: { type: 'object', required: ['xmlField'], properties: { xmlField: { type: 'string' } } },
        Problem: { type: 'object', required: ['message'], properties: { message: { type: 'string' } } }
      }
    }
  };
}
export async function verifyMediaTypes(project) {
  await writeFile(
    path.join(project, 'usage.ts'),
    await readFile(path.join(repository, 'tests/fixtures/media-v3-usage.ts.txt'))
  );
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
  const result = await execute(process.execPath, [
    path.join(repository, 'node_modules/typescript/bin/tsc'),
    '-p',
    project
  ]).catch(error => {
    throw new Error(error.stdout || error.message);
  });
  if (result.stderr) throw new Error(result.stderr);
  const config = ts.readConfigFile(path.join(project, 'tsconfig.json'), ts.sys.readFile);
  const parsed = ts.parseJsonConfigFileContent(config.config, ts.sys, project);
  const program = ts.createProgram(parsed.fileNames, parsed.options),
    checker = program.getTypeChecker();
  const inferred = {};
  const visit = node => {
    if (ts.isVariableDeclaration(node) && ['body', 'full', 'head', 'empty', 'reset'].includes(node.name.getText()))
      inferred[node.name.getText()] = checker.typeToString(
        checker.getTypeAtLocation(node.name),
        undefined,
        ts.TypeFormatFlags.NoTruncation
      );
    ts.forEachChild(node, visit);
  };
  visit(program.getSourceFile(path.join(project, 'usage.ts')));
  return { command: 'Node22 typescript/bin/tsc -p <temporary host>', exitCode: 0, inferred };
}
export async function mediaHost(run, spec = mediaSpec()) {
  const project = await mkdtemp(path.join(tmpdir(), 'nds response media '));
  const prior = globalThis.window;
  const requests = [];
  const server = http.createServer((req, res) => {
    const variant = req.headers['x-fixture-variant'] ?? 'json';
    requests.push({ method: req.method, path: req.url, variant, accept: req.headers.accept });
    res.setHeader('Content-Type', 'application/json');
    let body = '{"id":"fixture"}';
    if (req.url === '/media') {
      if (variant === 'alternate') {
        res.setHeader('Content-Type', 'Application/Vnd.Nds+Json; charset=utf-8');
        body = '{"label":"alternate"}';
      }
      if (variant === 'xml') {
        res.setHeader('Content-Type', 'application/xml');
        body = '<item>fixture</item>';
      }
      if (variant === 'binary') {
        res.setHeader('Content-Type', 'application/octet-stream');
        body = 'fixture-bytes';
      }
      if (variant === 'missing') res.removeHeader('Content-Type');
    }
    if (req.url === '/wild') {
      res.setHeader(
        'Content-Type',
        variant === 'exact' ? 'text/plain' : variant === 'range' ? 'text/csv' : 'image/png'
      );
      body = variant === 'global' ? body : 'fixture-text';
    }
    if (req.url === '/problem') {
      res.statusCode = 400;
      if (variant === 'text') {
        res.setHeader('Content-Type', 'text/plain');
        body = 'fixture-problem';
      } else if (variant === 'undeclared') {
        res.setHeader('Content-Type', 'text/html');
        body = '<problem/>';
      } else if (variant === 'malformed') body = '{';
      else if (variant === 'missing') {
        res.removeHeader('Content-Type');
        body = 'fixture-problem';
      } else body = '{"message":"fixture-problem"}';
    }
    if (req.url === '/status') {
      res.statusCode = Number(variant);
      if (res.statusCode === 201) {
        res.setHeader('Content-Type', 'application/vnd.nds+json');
        body = '{"label":"created"}';
      } else if (res.statusCode === 202) {
        res.setHeader('Content-Type', 'text/plain');
        body = 'accepted';
      } else if (res.statusCode >= 400) body = '{"message":"default-problem"}';
    }
    if (req.url === '/empty' || req.url === '/reset') res.statusCode = req.url === '/empty' ? 204 : 205;
    if (req.url === '/head' && variant === 'error') res.statusCode = 400;
    if (req.url === '/single') res.removeHeader('Content-Type');
    if (req.url === '/unmatched' || req.url === '/download') {
      res.setHeader('Content-Type', 'application/octet-stream');
      body = 'fixture-bytes';
    }
    res.end(body);
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  let instance;
  try {
    await mkdir(path.join(project, 'node_modules'));
    await symlink(
      path.join(repository, 'ae'),
      path.join(project, 'node_modules/quasar-app-extension-nds-request-api'),
      'dir'
    );
    await writeFile(path.join(project, 'package.json'), '{"type":"module"}');
    await writeFile(path.join(project, 'spec.json'), JSON.stringify(spec));
    const source = validateRootConfig(
      {
        version: 1,
        sources: [
          {
            id: 'transport',
            origin: 'backend',
            output: 'src/api/transport',
            spec: { type: 'file', path: 'spec.json' },
            grouping: { by: 'single' },
            operationPolicy: spec.paths['/download'] ? { 'GET /download': { responseType: 'blob' } } : {}
          }
        ]
      },
      project
    ).sources[0];
    const frozen = await loadSource(project, source);
    const original = JSON.stringify(frozen.canonical);
    const generated = await prepareGeneratedTree([{ source, canonical: frozen.canonical }], project);
    if (JSON.stringify(frozen.canonical) !== original) throw new Error('Canonical contract mutated');
    await assertGeneratedIntegrity(project, generated, { transport: frozen.canonical });
    const baseURL = `http://127.0.0.1:${server.address().port}`;
    globalThis.window = { location: new URL(baseURL) };
    instance = await createNdsAPI({ origins: [{ tag: 'backend', baseURL, auth: 'none' }] });
    const { createGeneratedApi } = await import(pathToFileURL(path.join(project, 'src/api/factory.ts')).href);
    const api = createGeneratedApi(instance).transport.default;
    await run({
      project,
      repository,
      api,
      instance,
      requests,
      frozen,
      generated,
      read: file => readFile(path.join(project, file), 'utf8')
    });
  } finally {
    instance?.destroy();
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
    if (prior === undefined) delete globalThis.window;
    else globalThis.window = prior;
    await rm(project, { recursive: true, force: true });
  }
}
