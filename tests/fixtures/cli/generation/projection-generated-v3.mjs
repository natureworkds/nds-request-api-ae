import http from 'node:http';
import { createNdsAPI } from '../../../../ae/dist/client/index.js';
export const user = {
  type: 'object',
  required: ['id', 'name'],
  properties: { id: { type: 'number' }, name: { type: 'string' } }
};
export const responseConfig = {
  unwrap: [
    { when: { schemaNamePattern: 'RDeep' }, path: '/data/user' },
    { when: { hasProperties: ['value', 'kind'] }, map: { item: '/value', kind: '/kind' } },
    { when: { hasProperties: ['code', 'data'] }, path: '/data' },
    { when: { hasProperties: ['rows', 'total'] }, map: { items: '/rows', total: '/total' } }
  ]
};
export function projectionSpec(version = '3.1.0') {
  const nullable = schema =>
    version.startsWith('3.0') ? { ...schema, nullable: true } : { ...schema, type: [schema.type, 'null'] };
  const envelope = {
    type: 'object',
    required: ['code', 'data'],
    properties: { code: { type: 'number' }, data: { $ref: '#/components/schemas/User' } }
  };
  const page = {
    type: 'object',
    required: ['total'],
    properties: { rows: { type: 'array', items: { $ref: '#/components/schemas/User' } }, total: { type: 'number' } }
  };
  const nested = {
    type: 'object',
    properties: {
      data: nullable({
        type: 'object',
        required: ['user'],
        properties: { user: { $ref: '#/components/schemas/User' } }
      })
    }
  };
  const union = {
    oneOf: [
      {
        type: 'object',
        required: ['value', 'kind'],
        properties: { value: { type: 'string' }, kind: { type: 'string', enum: ['s'] } }
      },
      {
        type: 'object',
        required: ['value', 'kind'],
        properties: { value: { type: 'number' }, kind: { type: 'string', enum: ['n'] } }
      }
    ]
  };
  const content = schema => ({ 'application/json': { schema } });
  const error = {
    description: 'failed',
    content: content({ type: 'object', required: ['message'], properties: { message: { type: 'string' } } })
  };
  const response = schema => ({ description: 'success', content: content(schema) });
  const ref = name => ({ $ref: '#/components/schemas/' + name });
  const paths = {};
  for (const [route, name] of Object.entries({
    raw: 'Envelope',
    optional: 'Optional',
    nested: 'RDeep',
    rootnull: 'RootNull',
    page: 'Page',
    union: 'Union',
    array: 'Users',
    bad: 'Envelope',
    badnull: 'Envelope',
    error: 'Envelope'
  })) {
    paths['/' + route] = {
      get: { operationId: route, tags: ['checks'], responses: { 200: response(ref(name)), 422: error } }
    };
  }
  const parameter = { in: 'query', name: 'mode', schema: { type: 'string' } };
  paths['/statuses'] = {
    get: {
      operationId: 'statuses',
      tags: ['checks'],
      parameters: [parameter],
      responses: {
        200: response(ref('Envelope')),
        201: response(ref('Page')),
        204: { description: 'empty' },
        422: error
      }
    }
  };
  paths['/media'] = {
    get: {
      operationId: 'media',
      tags: ['checks'],
      parameters: [parameter],
      responses: {
        200: {
          description: 'two JSON media',
          content: {
            'application/json': { schema: ref('Envelope') },
            'application/problem+json': { schema: ref('Page') }
          }
        },
        422: error
      }
    }
  };
  const textResponse = { description: 'text', content: { 'text/plain': { schema: { type: 'string' } } } };
  const fileResponse = {
    description: 'file',
    content: { 'application/octet-stream': { schema: { type: 'string', format: 'binary' } } }
  };
  paths['/text'] = { get: { operationId: 'text', tags: ['checks'], responses: { 200: textResponse } } };
  paths['/file'] = { get: { operationId: 'file', tags: ['checks'], responses: { 200: fileResponse } } };
  return {
    openapi: version,
    info: { title: 'projection generated fixture', version: '1' },
    paths,
    components: {
      schemas: {
        User: user,
        Envelope: envelope,
        Optional: { ...envelope, required: ['code'] },
        RDeep: nested,
        RootNull: nullable(envelope),
        Page: page,
        Union: union,
        Users: { type: 'array', items: ref('User') }
      }
    }
  };
}
/** Independent loopback protocol service; no RuoYi data or installed-candidate claim. */
export async function withProjection(run) {
  const requests = [],
    instances = [];
  const person = { id: 1, name: 'fixture' };
  const bodies = new Map(
    Object.entries({
      raw: { code: 500, data: person },
      optional: { code: 0 },
      nested: { data: null },
      rootnull: null,
      page: { total: 0 },
      union: { value: 'fixture', kind: 's' },
      array: [person],
      bad: { code: 0 },
      badnull: { code: 0, data: null },
      error: { message: 'declared failure' }
    })
  );
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://fixture.invalid'),
      key = url.pathname.slice(1),
      mode = url.searchParams.get('mode');
    requests.push({ path: url.pathname, query: url.search, headers: { ...req.headers } });
    if (key === 'text') {
      res.setHeader('Content-Type', 'text/plain');
      res.end('plain');
      return;
    }
    if (key === 'file') {
      res.setHeader('Content-Type', 'application/octet-stream');
      res.end('binary');
      return;
    }
    if (key === 'statuses' && mode === 'empty') {
      res.writeHead(204).end();
      return;
    }
    res.setHeader('Content-Type', key === 'media' && mode === 'page' ? 'application/problem+json' : 'application/json');
    res.setHeader('X-Fixture', 'projection');
    if (key === 'error') res.statusCode = 422;
    if (key === 'statuses' && mode === 'page') res.statusCode = 201;
    const body = ['statuses', 'media'].includes(key)
      ? mode === 'page'
        ? bodies.get('page')
        : bodies.get('raw')
      : bodies.get(key);
    res.end(JSON.stringify(body));
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const baseURL = `http://127.0.0.1:${server.address().port}`,
    previous = globalThis.window;
  globalThis.window = { location: new URL(baseURL) };
  const create = async (config = {}) => {
    const instance = await createNdsAPI({ origins: [{ tag: 'backend', baseURL, auth: 'none' }], ...config });
    instances.push(instance);
    return instance;
  };
  try {
    return await run({ create, baseURL, bodies, requests });
  } finally {
    for (const instance of instances) instance.destroy();
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
    if (previous === undefined) delete globalThis.window;
    else globalThis.window = previous;
  }
}
