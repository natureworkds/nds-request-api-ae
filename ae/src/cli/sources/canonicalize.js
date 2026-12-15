import { isRecord, escapePointer, fail } from '../foundation/diagnostics.js';
import { resolvePointer } from '../model/schema-walk.js';
import { resolvedObject, methods } from '../model/api-model.js';
import { frozenReference } from '../model/source-identity.js';
/** @typedef {'document'|'tag'|'paths'|'components'|'responses'|'encoding'|'path'|'operation'|'parameter'|'header'|'response'|'requestBody'|'media'|'callback'|'schema'|'example'|'link'|'opaque'} Role */
/** @typedef {{node:Record<string,unknown>,key:string,pointer:string,role:Role,order:{value:unknown,index:number,key:string}[]}} Plan */
const schemaMaps = ['properties', 'patternProperties', '$defs', 'definitions', 'dependentSchemas'];
const schemaSingles = [
  'items',
  'additionalItems',
  'additionalProperties',
  'unevaluatedProperties',
  'unevaluatedItems',
  'contains',
  'propertyNames',
  'not',
  'if',
  'then',
  'else',
  'contentSchema'
];
const schemaArrays = ['allOf', 'anyOf', 'oneOf', 'prefixItems'];
/** Recognized structural children only; everything else is retained as data. */
/** @type {Record<Role,readonly string[]>} */
const structural = {
  document: ['paths', 'webhooks', 'components', 'tags', 'x-nds-api-resources'],
  tag: [],
  paths: [],
  responses: [],
  encoding: ['headers'],
  components: [
    'schemas',
    'parameters',
    'headers',
    'responses',
    'requestBodies',
    'callbacks',
    'pathItems',
    'examples',
    'links'
  ],
  path: [...methods, 'parameters'],
  operation: ['parameters', 'requestBody', 'responses', 'callbacks'],
  parameter: ['schema', 'content', 'examples'],
  header: ['schema', 'content', 'examples'],
  response: ['content', 'headers', 'links'],
  requestBody: ['content'],
  media: ['schema', 'examples', 'encoding'],
  schema: [...schemaMaps, ...schemaSingles, ...schemaArrays, 'dependencies', 'required'],
  callback: [],
  example: [],
  link: [],
  opaque: []
};

/** Normalize only recognized unordered collections. All plans use old coordinates;
 * refs and original-position keys are translated together after the plans are known.
 * @param {Record<string,unknown>} input @param {Record<string,import('../reports/report-types.js').Location>} originalLocations
 * @param {string} sourceId
 */
export function canonicalize(input, originalLocations, sourceId) {
  const canonical = structuredClone(input);
  /** @type {{value:unknown,pointer:string,role:Role}[]} */
  const queue = [{ value: canonical, pointer: '', role: 'document' }];
  /** @type {WeakMap<object,Set<Role>>} */
  const roles = new WeakMap();
  /** @type {Plan[]} */
  const plans = [];
  /** @type {Set<Record<string,unknown>>} */
  const references = new Set();
  /** @type {Set<string>} */
  const opaque = new Set();
  /** @type {string[]} */
  const semanticPointers = [];
  const prefix = `urn:nds-api:source:${sourceId}#`;
  let count = 0;
  /** @param {unknown} value @param {string} pointer @param {Role} role */
  const enqueue = (value, pointer, role) => {
    if (isRecord(value)) queue.push({ value, pointer, role });
  };
  /** @param {Record<string,unknown>} node @param {string} key @param {string} pointer @param {Role} role */
  const map = (node, key, pointer, role) => {
    const entries = node[key];
    if (isRecord(entries))
      for (const [name, value] of Object.entries(entries))
        enqueue(value, `${pointer}/${key}/${escapePointer(name)}`, role);
  };
  /** @param {Record<string,unknown>} node @param {string} key @param {string} pointer @param {Role} role @param {(value:unknown)=>string} identity */
  const sort = (node, key, pointer, role, identity) => {
    const values = node[key];
    if (!Array.isArray(values)) return;
    const order = values.map((value, index) => ({ value, index, key: identity(value) }));
    if (new Set(order.map(item => item.key)).size !== order.length)
      fail('SOURCE_COLLECTION_DUPLICATE', '无序集合存在重复项，不能自动去重或覆盖。', {
        sourceId,
        pointer: `${pointer}/${key}`,
        stage: 'normalization'
      });
    order.sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
    plans.push({ node, key, pointer: `${pointer}/${key}`, role, order });
  };
  for (let cursor = 0; cursor < queue.length; cursor++) {
    if (++count > 500000) fail('SOURCE_RESOURCE_LIMIT', '规范化节点数量超限。', { sourceId, stage: 'normalization' });
    const item = queue[cursor];
    if (!item || !isRecord(item.value)) continue;
    const { value: node, pointer, role } = item;
    const seen = roles.get(node) ?? new Set();
    if (seen.has(role)) continue;
    seen.add(role);
    roles.set(node, seen);
    if (role === 'opaque') opaque.add(pointer);
    else semanticPointers.push(pointer);
    if (!['callback', 'paths', 'responses'].includes(role))
      for (const [key, value] of Object.entries(node)) {
        if ((isRecord(value) || Array.isArray(value)) && !structural[role].includes(key))
          opaque.add(`${pointer}/${escapePointer(key)}`);
      }
    if (role !== 'opaque' && typeof node.$ref === 'string' && node.$ref.startsWith(prefix)) {
      const fragment = '#' + node.$ref.slice(prefix.length);
      const target = resolvePointer(canonical, fragment);
      if (target === undefined)
        fail('SOURCE_REF_UNRESOLVED', '规范化前的冻结引用不存在。', { sourceId, pointer, stage: 'normalization' });
      enqueue(target, decodeURIComponent(fragment.slice(1)), role);
      references.add(node);
    }
    if (role === 'document') {
      enqueue(node.paths, pointer + '/paths', 'paths');
      map(node, 'webhooks', pointer, 'path');
      enqueue(node.components, pointer + '/components', 'components');
      if (Array.isArray(node.tags)) {
        sort(node, 'tags', pointer, role, value => String(isRecord(value) ? value.name : ''));
        node.tags.forEach((value, index) => enqueue(value, `${pointer}/tags/${index}`, 'tag'));
      }
    } else if (role === 'components') {
      for (const [key, kind] of Object.entries({
        schemas: 'schema',
        parameters: 'parameter',
        headers: 'header',
        responses: 'response',
        requestBodies: 'requestBody',
        callbacks: 'callback',
        pathItems: 'path',
        examples: 'example',
        links: 'link'
      }))
        map(node, key, pointer, /** @type {Role} */ (kind));
    } else if (role === 'paths' || role === 'responses') {
      for (const [key, value] of Object.entries(node)) {
        if (role === 'paths' ? key.startsWith('/') : key === 'default' || /^[1-5](?:\d\d|XX)$/u.test(key))
          enqueue(value, `${pointer}/${escapePointer(key)}`, role === 'paths' ? 'path' : 'response');
        else if (key !== '$ref') opaque.add(`${pointer}/${escapePointer(key)}`);
      }
    } else if (role === 'schema') {
      if (Array.isArray(node.required) && node.required.every(value => typeof value === 'string'))
        sort(node, 'required', pointer, role, value => String(value));
      for (const key of schemaMaps) map(node, key, pointer, role);
      for (const key of schemaSingles) {
        if (Array.isArray(node[key]))
          node[key].forEach((value, index) => enqueue(value, `${pointer}/${key}/${index}`, role));
        else enqueue(node[key], `${pointer}/${key}`, role);
      }
      for (const key of schemaArrays)
        if (Array.isArray(node[key]))
          node[key].forEach((value, index) => enqueue(value, `${pointer}/${key}/${index}`, role));
      if (isRecord(node.dependencies))
        for (const [key, value] of Object.entries(node.dependencies))
          enqueue(value, `${pointer}/dependencies/${escapePointer(key)}`, role);
    } else if (role === 'path' || role === 'operation') {
      sort(node, 'parameters', pointer, role, value => {
        const parameter = resolvedObject(canonical, value, sourceId);
        return String(parameter.in) + '\u0000' + String(parameter.name);
      });
      if (Array.isArray(node.parameters))
        node.parameters.forEach((value, index) => enqueue(value, `${pointer}/parameters/${index}`, 'parameter'));
      if (role === 'path') for (const method of methods) enqueue(node[method], `${pointer}/${method}`, 'operation');
      else {
        enqueue(node.requestBody, `${pointer}/requestBody`, 'requestBody');
        enqueue(node.responses, pointer + '/responses', 'responses');
        map(node, 'callbacks', pointer, 'callback');
      }
    } else if (role === 'parameter' || role === 'header') {
      enqueue(node.schema, `${pointer}/schema`, 'schema');
      map(node, 'content', pointer, 'media');
      map(node, 'examples', pointer, 'example');
    } else if (role === 'response' || role === 'requestBody') {
      map(node, 'content', pointer, 'media');
      if (role === 'response') {
        map(node, 'headers', pointer, 'header');
        map(node, 'links', pointer, 'link');
      }
    } else if (role === 'media') {
      enqueue(node.schema, `${pointer}/schema`, 'schema');
      map(node, 'examples', pointer, 'example');
      map(node, 'encoding', pointer, 'encoding');
    } else if (role === 'encoding') {
      map(node, 'headers', pointer, 'header');
    } else if (role === 'callback')
      for (const [key, value] of Object.entries(node))
        if (key !== '$ref' && !key.startsWith('x-')) enqueue(value, `${pointer}/${escapePointer(key)}`, 'path');
        else if (key.startsWith('x-')) opaque.add(`${pointer}/${escapePointer(key)}`);
  }
  /** @type {Map<string,string>} */
  const moves = new Map();
  const skipped = [];
  // A node used both as schema and as literal data cannot be rewritten safely.
  // Conservatively retain all array positions, including referenced positions.
  const ambiguous = semanticPointers.some(pointer => {
    for (;;) {
      if (opaque.has(pointer)) return true;
      if (!pointer) return false;
      pointer = pointer.slice(0, pointer.lastIndexOf('/'));
    }
  });
  for (const plan of plans) {
    if (ambiguous || (roles.get(plan.node)?.size ?? 0) > 1) {
      skipped.push(plan.pointer);
      continue;
    }
    plan.node[plan.key] = plan.order.map(item => item.value);
    for (const [index, item] of plan.order.entries())
      if (index !== item.index) moves.set(`${plan.pointer}/${item.index}`, String(index));
  }
  /** Each permutation changes one index token; match original coordinates even for
   * nested arrays, so an outer move cannot hide an inner move.
   * @param {string} pointer
   */
  const translate = pointer => {
    const tokens = pointer.split('/');
    return tokens.map((token, index) => moves.get(tokens.slice(0, index + 1).join('/')) ?? token).join('/');
  };
  for (const node of references)
    if (typeof node.$ref === 'string') {
      const before = decodeURIComponent(node.$ref.slice(prefix.length)),
        after = translate(before);
      if (before !== after) node.$ref = frozenReference(sourceId, after);
    }
  return {
    canonical,
    locations: Object.fromEntries(
      Object.entries(originalLocations).map(([pointer, location]) => [translate(pointer), { ...location }])
    ),
    profile: 'canonical-collections-v1',
    skippedCollections: skipped.map(translate).sort()
  };
}
