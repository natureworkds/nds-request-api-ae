import { mediaHost } from './media-v3.mjs';

export function requestInputSpec(version = '3.0.3') {
  const nullable = version.startsWith('3.1') ? { type: ['string', 'null'] } : { type: 'string', nullable: true };
  const string = { type: 'string' },
    array = { type: 'array', items: string };
  const rgb = {
    type: 'object',
    properties: { R: { type: 'integer' }, G: { type: 'integer' } },
    additionalProperties: false
  };
  const file = version.startsWith('3.1')
    ? { type: 'string', contentMediaType: 'application/octet-stream' }
    : { type: 'string', format: 'binary' };
  const schema = name => ({ $ref: '#/components/schemas/' + name });
  const paths = {};
  const add = (route, id, parameters = [], body, method = 'get') => {
    paths[route] = {
      [method]: {
        operationId: id,
        security: [],
        parameters,
        ...(body ? { requestBody: body } : {}),
        responses: { 200: { description: 'echo', content: { 'application/json': { schema: schema('Echo') } } } }
      }
    };
  };
  for (const style of ['simple', 'label', 'matrix'])
    add('/' + style + '/{value}', 'get' + style[0].toUpperCase() + style.slice(1), [
      { name: 'value', in: 'path', required: true, style, explode: true, schema: { oneOf: [string, array, rgb] } }
    ]);
  add('/repeat/{value}/again/{value}', 'getRepeated', [{ name: 'value', in: 'path', required: true, schema: string }]);
  const query = (name, definition, style = 'form', explode = true, extra = {}) => ({
    name,
    in: 'query',
    schema: definition,
    style,
    explode,
    ...extra
  });
  const parameters = [
    query('required', { ...array, minItems: 1 }, 'form', true, { required: true }),
    query('csv', array, 'form', false),
    query('repeat', array),
    query('space', array, 'spaceDelimited', false),
    query('pipe', array, 'pipeDelimited', false),
    query('flat', rgb),
    query('deep', rgb, 'deepObject', true),
    query('term', string, 'form', true, { allowReserved: true }),
    query('zero', { type: 'integer', default: 9 }),
    query('flag', { type: 'boolean', default: true }),
    query('none', nullable),
    query('optional', { ...array, minItems: 2 })
  ];
  add('/query', 'getQuery', parameters);
  add('/query-auth', 'getQueryAuth', parameters);
  paths['/query-auth'].get.security = [{ ApiKey: [] }];
  add('/content', 'getContent', [
    { name: 'filter', in: 'query', required: true, content: { 'application/json': { schema: schema('JsonInput') } } },
    { name: 'X-Text', in: 'header', required: true, content: { 'text/plain': { schema: string } } },
    { name: 'X-Tags', in: 'header', schema: array, style: 'simple', explode: false },
    { name: 'Authorization', in: 'header', required: true, schema: string },
    { name: 'Accept', in: 'header', required: true, schema: string }
  ]);
  add('/content-path/{filter}', 'getContentPath', [
    { name: 'filter', in: 'path', required: true, content: { 'application/json': { schema: schema('JsonInput') } } }
  ]);
  add(
    '/json',
    'postJson',
    [],
    {
      required: true,
      content: {
        'application/json': { schema: schema('JsonInput') },
        'application/xml': { schema: schema('XmlInput') }
      }
    },
    'post'
  );
  add('/binary', 'postBinary', [], { required: true, content: { 'application/octet-stream': {} } }, 'post');
  add('/text', 'postText', [], { required: true, content: { 'text/plain': { schema: string } } }, 'post');
  add(
    '/form',
    'postForm',
    [],
    {
      required: true,
      content: {
        'application/x-www-form-urlencoded': {
          schema: schema('FormInput'),
          encoding: {
            title: { contentType: 'application/json' },
            csv: { style: 'form', explode: false },
            repeat: { style: 'form', explode: true },
            space: { style: 'spaceDelimited', explode: false },
            pipe: { style: 'pipeDelimited', explode: false },
            flat: { style: 'form', explode: true },
            deep: { style: 'deepObject', explode: true },
            term: { style: 'form', allowReserved: true }
          }
        }
      }
    },
    'post'
  );
  add(
    '/multipart',
    'postMultipart',
    [],
    {
      required: true,
      content: {
        'multipart/form-data': {
          schema: schema('UploadInput'),
          encoding: {
            meta: { contentType: 'application/json' },
            files: { contentType: 'image/png, image/jpeg' },
            note: { contentType: 'text/plain; charset=utf-8' }
          }
        }
      }
    },
    'post'
  );
  return {
    openapi: version,
    info: { title: 'Request input fixture', version: '1' },
    paths,
    components: {
      securitySchemes: { ApiKey: { type: 'apiKey', in: 'query', name: 'api-key' } },
      schemas: {
        Echo: {
          type: 'object',
          required: ['ok', 'url', 'method', 'raw', 'parts'],
          properties: {
            ok: { type: 'boolean' },
            url: string,
            method: string,
            raw: string,
            contentType: string,
            headerText: string,
            headerTags: string,
            parts: {
              type: 'array',
              items: {
                type: 'object',
                required: ['name', 'value'],
                properties: { name: string, value: string, type: string, filename: string }
              }
            }
          }
        },
        JsonInput: {
          type: 'object',
          required: ['title'],
          properties: { title: string, enabled: { type: 'boolean' }, optional: string },
          additionalProperties: false
        },
        XmlInput: { type: 'object', required: ['xmlRoot'], properties: { xmlRoot: string } },
        FormInput: {
          allOf: [
            {
              type: 'object',
              required: ['title'],
              properties: { title: string, zero: { type: 'integer' }, enabled: { type: 'boolean' } }
            },
            {
              type: 'object',
              properties: {
                profile: schema('JsonInput'),
                csv: array,
                repeat: array,
                space: array,
                pipe: array,
                flat: rgb,
                deep: rgb,
                term: string,
                optional: string
              }
            }
          ]
        },
        UploadInput: {
          type: 'object',
          required: ['file', 'meta'],
          properties: {
            file,
            files: { type: 'array', items: file },
            meta: schema('JsonInput'),
            tags: array,
            records: { type: 'array', items: schema('JsonInput') },
            zero: { type: 'integer' },
            enabled: { type: 'boolean' },
            note: string
          },
          additionalProperties: false
        }
      }
    }
  };
}

export async function echoRequest(req, res) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const bytes = Buffer.concat(chunks),
    contentType = req.headers['content-type'] ?? '';
  const parts = [];
  if (contentType.startsWith('multipart/form-data')) {
    const request = new Request('http://fixture.invalid/', {
      method: 'POST',
      headers: { 'content-type': contentType },
      body: bytes
    });
    for (const [name, value] of await request.formData())
      parts.push(
        typeof value === 'string'
          ? { name, value }
          : { name, value: await value.text(), type: value.type, filename: value.name }
      );
  }
  res.setHeader('Content-Type', 'application/json');
  res.end(
    JSON.stringify({
      ok: true,
      url: req.url,
      method: req.method,
      raw: bytes.toString(),
      contentType,
      headerText: req.headers['x-text'],
      headerTags: req.headers['x-tags'],
      parts
    })
  );
}
export const inputHost = (run, spec = requestInputSpec()) => mediaHost(run, spec, echoRequest);
