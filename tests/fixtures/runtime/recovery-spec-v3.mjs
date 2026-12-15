export function recoverySpec(source) {
  const response = {
    type: 'object',
    required: ['ok', 'source', 'amount'],
    properties: {
      ok: { type: 'boolean' },
      source: { type: 'string', enum: [source] },
      amount: { type: 'integer' }
    }
  };
  const responses = {
    200: { description: 'ok', content: { 'application/json': { schema: response } } },
    401: {
      description: 'authentication failure',
      content: {
        'application/json': {
          schema: {
            type: 'object',
            required: ['code', 'source'],
            properties: {
              code: { type: 'string', enum: ['EXPIRED', 'UNKNOWN'] },
              source: { type: 'string', enum: [source] }
            }
          }
        }
      }
    }
  };
  return {
    openapi: '3.1.0',
    info: { title: source, version: '1' },
    security: [{ Bearer: [] }],
    components: { securitySchemes: { Bearer: { type: 'http', scheme: 'bearer' } } },
    paths: {
      '/read': { get: { operationId: 'read', responses } },
      '/unknown': { get: { operationId: 'unknown', responses } },
      '/write': {
        post: {
          operationId: 'write',
          responses,
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: { type: 'object', required: ['amount'], properties: { amount: { type: 'integer' } } }
              }
            }
          }
        }
      }
    }
  };
}
