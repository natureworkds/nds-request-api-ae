import { spec, response } from './canonical-source-v3.mjs';
// One real specification fixture shared by CLI regression and evidence capture.
export function operationIdSpec() {
  const model = {
    type: 'object',
    required: ['code', 'data'],
    properties: {
      code: { type: 'integer' },
      data: { type: 'array', items: { type: 'object', required: ['id'], properties: { id: { type: 'string' } } } }
    }
  };
  const success = () => ({
    security: [],
    responses: {
      200: response({ $ref: '#/components/schemas/Result' }),
      404: response({ type: 'object', required: ['message'], properties: { message: { type: 'string' } } })
    }
  });
  const input = spec();
  input.paths = {};
  input.components = {
    schemas: { Result: model },
    pathItems: {
      Shared: {
        parameters: [{ in: 'path', name: 'id', required: true, schema: { type: 'string' } }],
        get: success()
      }
    }
  };
  for (const group of ['orders', 'reports']) {
    input.paths[`/${group}/page`] = { get: success() };
    input.paths[`/${group}/{id}`] = { $ref: '#/components/pathItems/Shared' };
  }
  return input;
}
