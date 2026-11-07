// Synthetic fixture conversion only; product Swagger2 conversion is performed by loadSource.
// Deliberately limited to the schema/body/response/API-key subset used by this matrix.
export function swaggerFixture(doc) {
  const rewrite = value => {
    if (Array.isArray(value)) return value.map(rewrite);
    if (!value || typeof value !== 'object') return value;
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [
        key === 'nullable' ? 'x-nullable' : key,
        key === '$ref' ? item.replace('#/components/schemas/', '#/definitions/') : rewrite(item)
      ])
    );
  };
  const result = {
    swagger: '2.0',
    info: doc.info,
    security: doc.security,
    consumes: ['application/json'],
    produces: ['application/json'],
    paths: {},
    definitions: rewrite(doc.components.schemas)
  };
  if (doc.components.securitySchemes) result.securityDefinitions = structuredClone(doc.components.securitySchemes);
  if (doc.servers) {
    const server = new URL(doc.servers[0].url);
    result.host = server.host;
    result.basePath = server.pathname;
    result.schemes = [server.protocol.slice(0, -1)];
  }
  for (const [route, pathItem] of Object.entries(doc.paths)) {
    result.paths[route] = {};
    for (const [method, operation] of Object.entries(pathItem)) {
      const { requestBody, responses, ...rest } = operation;
      const next = { ...rest, responses: {} };
      if (requestBody)
        next.parameters = [
          {
            in: 'body',
            name: 'body',
            required: requestBody.required,
            schema: rewrite(requestBody.content['application/json'].schema)
          }
        ];
      for (const [status, response] of Object.entries(responses))
        next.responses[status] = {
          description: response.description,
          ...(response.content ? { schema: rewrite(response.content['application/json'].schema) } : {})
        };
      result.paths[route][method] = next;
    }
  }
  return result;
}
