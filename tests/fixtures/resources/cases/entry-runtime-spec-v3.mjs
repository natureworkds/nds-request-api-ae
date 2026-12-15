/** Synthetic declarations shared by real installed CLI generation and browser checks. */
export function entryRuntimeSpec({ retryState = false } = {}) {
  const body = {
    type: 'object',
    required: ['code', 'data', 'authorized'],
    properties: {
      code: { type: 'integer' },
      authorized: { type: 'boolean' },
      data: {
        type: 'object',
        required: ['value'],
        properties: { value: { type: 'string' } }
      }
    }
  };
  const response = schema => ({ description: 'Synthetic fixture', content: { 'application/json': { schema } } });
  const error = { type: 'object', required: ['code'], properties: { code: { type: 'string', enum: ['REJECTED'] } } };
  const operation = (operationId, extra = {}) => ({
    operationId,
    tags: ['checks'],
    responses: {
      200: response(body),
      401: response(error),
      422: response(error),
      ...(retryState ? { 503: response(error) } : {})
    },
    ...extra
  });
  const query = name => ({ name, in: 'query', required: true, schema: { type: 'string' } });
  return {
    openapi: '3.1.0',
    info: { title: 'Entry and resource fixture', version: '1' },
    security: [{ bearer: [] }],
    components: { securitySchemes: { bearer: { type: 'http', scheme: 'bearer' } } },
    paths: {
      '/echo': { get: operation('echo', { parameters: [query('label')] }) },
      '/anonymous': { get: operation('anonymous', { security: [] }) },
      '/failure': { get: operation('failure') },
      '/denied': { get: operation('denied') },
      '/malformed': { get: operation('malformed') },
      '/hold': { get: operation('hold', { parameters: [query('batch')] }) },
      '/write': {
        post: operation('write', {
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['value'],
                  properties: { value: { type: 'string' } }
                }
              }
            }
          }
        })
      },
      '/events': {
        get: operation('events', {
          security: [],
          responses: {
            200: { description: 'Events', content: { 'text/event-stream': { schema: { type: 'string' } } } }
          }
        })
      }
    }
  };
}
