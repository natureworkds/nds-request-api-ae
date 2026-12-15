import { mkdtemp, mkdir, writeFile, symlink, rm, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateRootConfig } from '../../../ae/src/cli/sources/source-config.js';
import { loadSource } from '../../../ae/src/cli/sources/source-normalize.js';
import { prepareGeneratedTree } from '../../../ae/src/cli/generation/generator.js';
export const repository = fileURLToPath(new URL('../../../', import.meta.url));
const description = 'stream fixture';
export function streamSpec(version = '3.1.0') {
  const parameters = [
    { name: 'topic', in: 'path', required: true, schema: { type: 'string' } },
    {
      name: 'filter',
      in: 'query',
      required: true,
      style: 'deepObject',
      explode: true,
      schema: { type: 'object', required: ['name'], properties: { name: { type: 'string' } } }
    },
    { name: 'X-Trace', in: 'header', required: true, schema: { type: 'string' } }
  ];
  const operation = {
    operationId: 'watch',
    tags: ['events'],
    summary: 'Watch a topic',
    parameters,
    responses: {
      200: {
        description,
        content: { 'text/event-stream': { schema: { $ref: '#/components/schemas/DeclaredHttpBody' } } }
      },
      204: { description: 'stop' },
      403: {
        description: 'forbidden',
        content: {
          'application/json': {
            schema: { type: 'object', required: ['message'], properties: { message: { type: 'string' } } }
          }
        }
      }
    }
  };
  const post = {
    ...structuredClone(operation),
    operationId: 'subscribe',
    requestBody: {
      required: true,
      content: {
        'application/json': {
          schema: {
            type: 'object',
            required: ['cursor'],
            properties: { cursor: { type: 'string' } }
          }
        }
      }
    }
  };
  return {
    openapi: version,
    info: { title: 'SSE generated fixture', version: '1' },
    security: [],
    servers: [{ url: 'https://must-not-contact.invalid/spec-only' }],
    paths: { '/events/{topic}': { get: operation, post } },
    components: {
      schemas: {
        DeclaredHttpBody: {
          type: 'object',
          required: ['fakeMessageType'],
          properties: { fakeMessageType: { type: 'string' } }
        }
      }
    }
  };
}
export function swaggerStreamSpec() {
  return {
    swagger: '2.0',
    info: { title: 'Swagger stream', version: '1' },
    host: 'must-not-contact.invalid',
    basePath: '/spec-only',
    schemes: ['https'],
    paths: {
      '/events/{topic}': {
        get: {
          operationId: 'watch',
          tags: ['events'],
          produces: ['text/event-stream'],
          parameters: [{ name: 'topic', in: 'path', required: true, type: 'string' }],
          responses: { 200: { description, schema: { type: 'string' } }, 204: { description: 'stop' } }
        }
      }
    }
  };
}
/** Independent source-stage host, no link/install acceptance claim. */
export async function streamProject(spec = streamSpec(), extraSource = {}) {
  const root = await mkdtemp(path.join(tmpdir(), 'nds SSE generated '));
  await mkdir(path.join(root, 'node_modules'), { recursive: true });
  await symlink(
    path.join(repository, 'ae'),
    path.join(root, 'node_modules/quasar-app-extension-nds-request-api'),
    process.platform === 'win32' ? 'junction' : 'dir'
  );
  await writeFile(path.join(root, 'package.json'), '{"type":"module"}');
  await writeFile(path.join(root, '.gitattributes'), '*.ts text eol=lf\n*.json text eol=lf\n');
  await writeFile(path.join(root, 'events.json'), JSON.stringify(spec));
  const config = {
    version: 1,
    sources: [
      {
        id: 'push',
        origin: 'backend',
        output: 'src/api/push',
        spec: { type: 'file', path: 'events.json' },
        ...extraSource
      }
    ]
  };
  await writeFile(path.join(root, 'nds-api.config.json'), JSON.stringify(config));
  const source = validateRootConfig(config, root).sources[0];
  const loaded = await loadSource(root, source);
  return {
    root,
    config,
    source,
    loaded,
    async generate() {
      return await prepareGeneratedTree([{ source, canonical: loaded.canonical, locations: loaded.locations }], root);
    },
    async contents() {
      const files = [
        'src/api/bind.ts',
        'src/api/factory.ts',
        'src/api/index.ts',
        'src/api/push/push.ts',
        'src/api/push/index.ts',
        'src/api/push/mutator.ts'
      ];
      return Object.fromEntries(
        await Promise.all(files.map(async file => [file, await readFile(path.join(root, file), 'utf8')]))
      );
    },
    dispose: () => rm(root, { recursive: true, force: true })
  };
}
