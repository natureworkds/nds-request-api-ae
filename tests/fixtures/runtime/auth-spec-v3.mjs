export function authSpec(sourceId, external = false) {
  const schema = {
    type: 'object',
    required: ['ok', 'source'],
    properties: { ok: { type: 'boolean' }, source: { type: 'string', enum: [sourceId] } }
  };
  const response = value => ({ description: 'synthetic response', content: { 'application/json': { schema: value } } });
  const operation = (operationId, security) => ({
    operationId,
    ...(security ? { security } : {}),
    responses: {
      200: response(schema),
      401: response({
        type: 'object',
        required: ['code'],
        properties: { code: { type: 'string', enum: ['AUTH_FAILED'] } }
      })
    }
  });
  return {
    openapi: '3.1.0',
    info: { title: 'Synthetic auth ' + sourceId, version: '1' },
    servers: [{ url: 'https://generation-only.invalid/never-contact' }],
    security: [{ bearer: [] }],
    components: {
      securitySchemes: {
        bearer: external ? { $ref: './shared-auth.json#/Bearer' } : { type: 'http', scheme: 'bearer' },
        headerKey: { type: 'apiKey', in: 'header', name: 'X-Fixture-Key' },
        queryKey: { type: 'apiKey', in: 'query', name: 'unusual-credential' },
        oauth: {
          type: 'oauth2',
          flows: { clientCredentials: { tokenUrl: 'https://never-token.invalid/access', scopes: { read: 'Read' } } }
        },
        mtls: { type: 'mutualTLS' }
      }
    },
    paths: {
      '/secure': { get: operation('secure') },
      '/anonymous': { get: operation('anonymous', []) },
      '/and': { get: operation('andKeys', [{ headerKey: [], queryKey: [] }]) },
      '/choice': { get: operation('choice', [{ bearer: [] }, { headerKey: [] }]) },
      '/scope': { get: operation('scoped', [{ oauth: ['read'] }]) },
      '/named': { get: operation('named') },
      '/policy-none': { get: operation('policyNone') },
      '/unsupported': { get: operation('unsupported', [{ mtls: [] }]) }
    }
  };
}
