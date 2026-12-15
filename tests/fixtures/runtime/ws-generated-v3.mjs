export function wsHostSpec() {
  return {
    openapi: '3.1.0',
    info: { title: 'WS shared host fixture', version: '1' },
    servers: [{ url: 'https://must-not-contact.invalid/spec-only' }],
    security: [{ bearer: [] }],
    components: { securitySchemes: { bearer: { type: 'http', scheme: 'bearer' } } },
    paths: {
      '/http': {
        get: {
          operationId: 'read',
          tags: ['checks'],
          responses: {
            200: {
              description: 'original body',
              content: {
                'application/json': {
                  schema: { type: 'object', required: ['value'], properties: { value: { type: 'string' } } }
                }
              }
            }
          }
        }
      },
      '/events': {
        get: {
          operationId: 'watch',
          tags: ['checks'],
          responses: {
            200: { description: 'event stream', content: { 'text/event-stream': { schema: { type: 'string' } } } }
          }
        }
      }
    }
  };
}
