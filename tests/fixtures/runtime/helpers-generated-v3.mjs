export function helperSpec(version = '3.1.0') {
  const json = schema => ({ 'application/json': { schema } });
  const result = {
    type: 'object',
    required: ['code', 'data'],
    properties: {
      code: { type: 'number' },
      data: { type: 'object', required: ['id'], properties: { id: { type: 'number' } } }
    }
  };
  const input = { type: 'object', required: ['name'], properties: { name: { type: 'string' } } };
  const write = {
    operationId: 'write',
    tags: ['jobs'],
    parameters: [
      {
        in: 'header',
        name: 'Idempotency-Key',
        required: true,
        schema: { type: 'string', minLength: 3, maxLength: 255, pattern: '^[A-Za-z0-9._:-]+$' }
      }
    ],
    requestBody: { required: true, content: json(input) },
    responses: {
      200: { description: 'success', content: json(result) },
      409: {
        description: 'conflict',
        content: json({
          type: 'object',
          required: ['code'],
          properties: { code: { type: 'string' }, detail: { type: 'string' } }
        })
      }
    }
  };
  const read = {
    type: 'object',
    required: ['path', 'data'],
    properties: {
      path: { type: 'string' },
      data: { type: 'object', required: ['value'], properties: { value: { type: 'number' } } }
    }
  };
  return {
    openapi: version,
    info: { title: 'helpers', version: '1' },
    paths: {
      '/write': { post: write },
      '/lost': { post: { ...structuredClone(write), operationId: 'lost' } },
      '/read': {
        get: { operationId: 'read', tags: ['jobs'], responses: { 200: { description: 'read', content: json(read) } } }
      },
      '/read/{name}': {
        get: {
          operationId: 'named',
          tags: ['jobs'],
          parameters: [
            { in: 'path', name: 'name', required: true, schema: { type: 'string' } },
            { in: 'query', name: 'page', required: true, schema: { type: 'integer' } }
          ],
          responses: {
            200: {
              description: 'read',
              content: json({ type: 'object', required: ['path'], properties: { path: { type: 'string' } } })
            }
          }
        }
      }
    }
  };
}
