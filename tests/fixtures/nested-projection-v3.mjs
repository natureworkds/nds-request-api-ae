export const nestedResponse = {
  unwrap: [
    {
      when: { schemaNamePattern: 'Deep' },
      map: { item: '/data/payload/value', kind: '/data/payload/kind', header: '/data/header' }
    },
    { when: { schemaNamePattern: 'Whole' }, map: { body: '', item: '/data/value', kind: '/data/kind' } },
    { when: { schemaNamePattern: 'Numeric' }, map: { item: '/data/0/value', kind: '/data/0/kind' } },
    {
      when: { schemaNamePattern: 'Independent' },
      map: {
        left: '/data/left/value',
        leftKind: '/data/left/kind',
        right: '/data/right/value',
        rightKind: '/data/right/kind'
      }
    },
    { when: { always: true }, map: { item: '/data/value', kind: '/data/kind' } }
  ]
};
const object = (properties, required = Object.keys(properties)) => ({
  type: 'object',
  properties,
  ...(required.length ? { required } : {})
});
export function nestedSpec(version = '3.1.0') {
  const choice = {
    oneOf: [
      object({ value: { type: 'string' }, kind: { type: 'string', enum: ['s'] } }),
      object({ value: { type: 'number' }, kind: { type: 'string', enum: ['n'] } })
    ]
  };
  // In OAS3.0 nullable does not bypass an allOf branch that excludes null.
  const nullableChoice = version.startsWith('3.0')
    ? {
        anyOf: choice.oneOf.map(branch => ({ ...branch, nullable: true }))
      }
    : { anyOf: [choice, { type: 'null' }] };
  const schemas = {
    Nested: object({ data: choice }),
    Optional: object({ data: choice }, []),
    Nullable: object({ data: nullableChoice }),
    Deep: object({ data: object({ payload: choice, header: { type: 'string', enum: ['fixture'] } }, ['header']) }),
    Whole: object({ data: choice }, []),
    Numeric: object({ data: object({ 0: choice }) }),
    Independent: object({ data: object({ left: choice, right: choice }) })
  };
  const paths = {};
  for (const [operation, name] of [
    ['union', 'Nested'],
    ['optional', 'Optional'],
    ['nullable', 'Nullable'],
    ['deep', 'Deep'],
    ['whole', 'Whole'],
    ['numeric', 'Numeric'],
    ['independent', 'Independent']
  ]) {
    const content = { 'application/json': { schema: { $ref: '#/components/schemas/' + name } } };
    const success = { description: 'nested projection', content };
    paths['/' + operation] = { get: { operationId: operation, tags: ['checks'], responses: { 200: success } } };
  }
  return { openapi: version, info: { title: 'nested projection', version: '1' }, paths, components: { schemas } };
}
