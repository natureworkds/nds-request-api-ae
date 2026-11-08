export const protocolResponse = { unwrap: [{ when: { always: true }, path: '/data' }] };
const object = properties => ({ type: 'object', required: Object.keys(properties), properties });
export const protocolEnvelope = object({ code: { type: 'number' }, data: object({ id: { type: 'string' } }) });
export function protocolSpec() {
  const json = { description: 'envelope', content: { 'application/json': { schema: protocolEnvelope } } };
  const operation = (operationId, responses) => ({ operationId, tags: ['checks'], responses });
  return {
    openapi: '3.1.0',
    info: { title: 'projection protocol boundaries', version: '1' },
    security: [],
    paths: {
      '/range': { get: operation('range', { '2XX': json }) },
      '/fallback': { get: operation('fallback', { default: json }) },
      '/head': { head: operation('head', { 200: json }) },
      '/empty': { get: operation('empty', { 204: { description: 'empty' }, 205: { description: 'reset' } }) },
      '/error': { get: operation('error', { 200: json, 422: json }) },
      '/events': {
        get: operation('events', {
          200: {
            description: 'events, not an HTTP JSON body',
            content: { 'text/event-stream': { schema: protocolEnvelope } }
          }
        })
      }
    }
  };
}
export function protocolCustom() {
  return {
    ndsApi: 1,
    schemas: { Envelope: protocolEnvelope },
    operations: {
      'GET /custom': {
        operationId: 'custom',
        tags: ['checks'],
        responses: {
          200: { kind: 'json', schema: { $ref: '#/schemas/Envelope' } },
          422: { kind: 'json', schema: { $ref: '#/schemas/Envelope' } }
        }
      }
    }
  };
}
