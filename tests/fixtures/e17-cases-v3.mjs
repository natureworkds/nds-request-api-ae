import { directionSpec, json, ref } from './direction-v3.mjs';
import { swaggerFixture } from './e17-swagger-v3.mjs';
const string = { type: 'string' };
const object = required => ({ type: 'object', properties: { id: string }, ...(required.length ? { required } : {}) });
const nullable = version => (version === '3.1.0' ? { type: ['string', 'null'] } : { type: 'string', nullable: true });
const pair = (id, name, before, after, rule, severity) => ({
  id,
  name,
  before,
  after,
  rule,
  severity,
  direction: name === 'Input' ? 'request' : 'response'
});
// Deterministic synthetic inputs; each case changes only the declared contract facet.
export function schemaCases(version) {
  const cases = [];
  for (const [ids, old, next, inputRule, outputRule] of [
    [[3, 4, 5, 6], object(['id']), object([]), 'REQUEST_REQUIRED_RELAXED', 'RESPONSE_REQUIRED_LOST'],
    [[7, 8, 9, 10], nullable(version), string, 'REQUEST_DOMAIN_NARROWED', 'RESPONSE_DOMAIN_NARROWED'],
    [
      [11, 12, 13, 14],
      { type: 'string', enum: ['A', 'B'] },
      { type: 'string', enum: ['A'] },
      'REQUEST_DOMAIN_NARROWED',
      'RESPONSE_DOMAIN_NARROWED'
    ]
  ]) {
    for (const [index, name, reverse] of [
      [0, 'Input', false],
      [1, 'Input', true],
      [2, 'Output', false],
      [3, 'Output', true]
    ]) {
      const required = ids[0] === 3;
      const breaking = required ? (name === 'Output') !== reverse : (name === 'Input') !== reverse;
      const rule =
        name === 'Input'
          ? reverse
            ? required
              ? 'REQUEST_REQUIRED_ADDED'
              : 'REQUEST_DOMAIN_WIDENED'
            : inputRule
          : reverse
            ? required
              ? 'RESPONSE_REQUIRED_STRENGTHENED'
              : 'RESPONSE_DOMAIN_WIDENED'
            : outputRule;
      cases.push(
        pair(
          `F${String(ids[index]).padStart(2, '0')}`,
          name,
          reverse ? next : old,
          reverse ? old : next,
          rule,
          breaking ? 'BREAKING' : 'INFO'
        )
      );
    }
  }
  cases.push(
    pair(
      'F15',
      'Input',
      { type: 'integer', minimum: 0 },
      { type: 'integer', minimum: 1 },
      'REQUEST_DOMAIN_NARROWED',
      'BREAKING'
    )
  );
  cases.push(
    pair(
      'F16',
      'Output',
      { type: 'integer', minimum: 0 },
      { type: 'integer', minimum: 1 },
      'RESPONSE_DOMAIN_NARROWED',
      'INFO'
    )
  );
  cases.push(
    pair(
      'F19',
      'Output',
      { type: 'object', properties: { p: string }, additionalProperties: true },
      { type: 'object', properties: {}, additionalProperties: true },
      'PROPERTY_CONSTRAINT_CHANGED',
      'BREAKING'
    )
  );
  cases.push(
    pair(
      'F20',
      'Input',
      { ...object([]), additionalProperties: true },
      { ...object([]), additionalProperties: false },
      'PROPERTY_CONSTRAINT_CHANGED',
      'BREAKING'
    )
  );
  if (version !== '2.0')
    cases.push(
      pair(
        'F21',
        'Output',
        { oneOf: [string, { type: 'number' }] },
        { oneOf: [string, { type: 'integer' }] },
        'SCHEMA_SEMANTICS_REVIEW',
        'REVIEW'
      )
    );
  return cases.map(item => {
    const before = directionSpec(version === '2.0' ? '3.0.3' : version),
      after = structuredClone(before);
    before.components.schemas[item.name] = structuredClone(item.before);
    after.components.schemas[item.name] = structuredClone(item.after);
    return { ...item, before, after };
  });
}
export function contractCases(version) {
  const cases = [];
  const add = (id, mutate, expect) => {
    const before = directionSpec(version === '2.0' ? '3.0.3' : version),
      after = structuredClone(before);
    mutate(before, after);
    cases.push({ id, before, after, ...expect });
  };
  add(
    'F01',
    (a, b) => {
      a.components.schemas.Input = object([]);
      b.components.schemas.Input = {
        ...object(['tenantId']),
        properties: { tenantId: { type: 'string', default: 'fixture' } }
      };
    },
    { rule: 'REQUEST_REQUIRED_ADDED', severity: 'BREAKING', direction: 'request' }
  );
  add(
    'F02',
    (a, b) => {
      b.paths['/new'] = {
        post: {
          operationId: 'newInput',
          requestBody: { required: true, content: json(object(['id'])) },
          responses: { 204: { description: 'empty' } }
        }
      };
    },
    { rule: 'OPERATION_ADDED', severity: 'INFO', noBreaking: true }
  );
  add(
    'F17',
    (a, b) => {
      for (const doc of [a, b]) doc.paths['/input'].post.requestBody.content = json(ref('Output'));
      b.components.schemas.Output.enum.push('C');
    },
    { rule: 'RESPONSE_DOMAIN_WIDENED', severity: 'BREAKING', direction: 'response', shared: true }
  );
  add(
    'F18',
    (a, b) => {
      a.components.schemas.Unused = string;
      b.components.schemas.Unused = { type: 'number' };
    },
    { rule: 'UNUSED_COMPONENT_CHANGED', severity: 'INFO', noBreaking: true, unused: true }
  );
  add(
    'F22',
    (a, b) => {
      for (const doc of [a, b])
        doc.components.schemas.Output = {
          type: 'object',
          properties: { next: ref('Output'), value: { type: 'string', enum: ['A'] } }
        };
      b.components.schemas.Output.properties.value.enum.push('B');
    },
    { rule: 'RESPONSE_DOMAIN_WIDENED', severity: 'BREAKING', direction: 'response' }
  );
  for (const [id, reverse] of [
    ['F23', false],
    ['F24', true]
  ])
    add(
      id,
      (a, b) => {
        for (const doc of [a, b])
          doc.components.securitySchemes = {
            a: { type: 'apiKey', in: 'header', name: 'X-A' },
            b: { type: 'apiKey', in: 'header', name: 'X-B' }
          };
        a.security = reverse ? [{ a: [], b: [] }] : [{ a: [] }, { b: [] }];
        b.security = reverse ? [{ a: [] }, { b: [] }] : [{ a: [], b: [] }];
      },
      {
        rule: reverse ? 'SECURITY_RELAXED' : 'SECURITY_TIGHTENED',
        severity: reverse ? 'REVIEW' : 'BREAKING',
        direction: 'security'
      }
    );
  for (const [id, rename] of [
    ['F25', false],
    ['F26', true]
  ])
    add(
      id,
      (a, b) => {
        for (const doc of [a, b]) {
          doc.components.securitySchemes = { key: { type: 'apiKey', in: 'header', name: 'X-Key' } };
          doc.security = [{ key: [] }];
        }
        if (rename) {
          b.components.securitySchemes.renamed = b.components.securitySchemes.key;
          delete b.components.securitySchemes.key;
          b.security = [{ renamed: [] }];
        } else b.components.securitySchemes.key.in = 'query';
      },
      {
        rule: rename ? 'CLIENT_BINDING_CHANGED' : 'SECURITY_SCHEME_CHANGED',
        severity: rename ? 'REVIEW' : 'BREAKING',
        noBreaking: rename
      }
    );
  add(
    'F27',
    (a, b) => {
      const old = a.paths['/output'].get.responses[200];
      a.paths['/output'].get.responses = { default: old };
      b.paths['/output'].get.responses = { default: structuredClone(old), 400: structuredClone(old) };
    },
    { noBreaking: true }
  );
  add(
    'F28',
    (a, b) => {
      b.paths['/output'].get.responses[400] = { description: 'new error', content: json({ type: 'number' }) };
    },
    { rule: 'RESPONSE_VARIANT_CHANGED', severity: 'BREAKING' }
  );
  add(
    'F31',
    (a, b) => {
      a.servers = [{ url: 'https://before.invalid/v1' }];
      b.servers = [{ url: 'https://after.invalid/v2' }];
    },
    { noBreaking: true, servers: true }
  );
  add(
    'F32',
    (a, b) => {
      b.paths['/output'].get.summary = 'Updated output';
      b.paths['/output'].get.description = 'Excluded operation description';
    },
    { rule: 'SUMMARY_CHANGED', severity: 'INFO', noBreaking: true }
  );
  add(
    'F36',
    (a, b) => {
      b.components.schemas.Input.enum.reverse();
      b.components.schemas.Output.example = 'excluded synthetic example';
    },
    { silent: true, noBreaking: true }
  );
  return cases;
}
export function e17Cases(version) {
  return [...schemaCases(version), ...contractCases(version)]
    .sort((a, b) => a.id.localeCompare(b.id, 'en'))
    .map(item => ({
      ...item,
      version,
      before: version === '2.0' ? swaggerFixture(item.before) : item.before,
      after: version === '2.0' ? swaggerFixture(item.after) : item.after
    }));
}
