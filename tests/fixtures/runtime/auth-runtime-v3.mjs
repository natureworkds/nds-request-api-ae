export const internal = Symbol.for('nds-api.generated-request/1');
export const scheme = (key, type, scopes = []) => ({
  key,
  name: key,
  documentId: 'source:fixture',
  scheme: type,
  scopes
});
export const bearer = scheme('bearer', { type: 'http', scheme: 'bearer' });
export const basic = scheme('basic', { type: 'http', scheme: 'basic' });
export const operation = (requirements, authPolicy) => ({
  origin: 'a',
  method: 'GET',
  path: '/raw',
  requirements,
  authPolicy,
  meta: { sourceId: 'fixture', operationId: 'read', group: 'default', operation: 'read', method: 'GET', path: '/raw' }
});
export const provider = (kind = 'bearer', value = 'fixture-token') => ({
  resolve: ({ schemes }) => ({
    credentials: Object.fromEntries(
      schemes.map(s => [s.key, kind === 'bearer' ? { kind, token: value } : { kind, adapterId: 'custom', value }])
    )
  })
});
