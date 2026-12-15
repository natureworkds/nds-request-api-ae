import { createHash } from 'node:crypto';
import { isRecord, fail, escapePointer } from '../foundation/diagnostics.js';
import { resolvePointer } from './schema-walk.js';
import { frozenReference } from './source-identity.js';
import { methods } from './api-model.js';
/** @typedef {{value:unknown,pointer:string}} Field */

/** Keep physical field provenance while resolving a frozen Path Item. Siblings
 * have the same precedence as api-model; schemas are never dereferenced here.
 * @param {Record<string,unknown>} spec @param {unknown} input @param {string} pointer @param {string} sourceId @param {boolean} [rejectOverlap]
 */
export function operationFields(spec, input, pointer, sourceId, rejectOverlap = false) {
  /** @type {Map<string,Field>} */
  const fields = new Map();
  const seen = new Set();
  while (isRecord(input)) {
    if (seen.has(pointer)) fail('GENERATION_REFERENCE_INVALID', 'Path Item 引用循环。', { sourceId, pointer });
    seen.add(pointer);
    for (const [key, value] of Object.entries(input))
      if (key !== '$ref') {
        if (rejectOverlap && fields.has(key))
          fail('SOURCE_PATH_ITEM_AMBIGUOUS', 'Path Item与引用目标同时定义相同字段，标准未定义覆盖行为。', {
            sourceId,
            pointer: pointer + '/' + escapePointer(key)
          });
        if (!fields.has(key)) fields.set(key, { value, pointer: pointer + '/' + escapePointer(key) });
      }
    if (typeof input.$ref !== 'string') return fields;
    const prefix = `urn:nds-api:source:${sourceId}`;
    if (!input.$ref.startsWith(prefix + '#'))
      fail('GENERATION_REFERENCE_INVALID', '只处理已冻结的 Path Item 引用。', { sourceId, pointer });
    const reference = input.$ref.slice(prefix.length);
    input = resolvePointer(spec, reference);
    pointer = decodeURIComponent(reference.slice(1));
  }
  fail('GENERATION_REFERENCE_INVALID', 'Path Item 引用未指向对象。', { sourceId, pointer });
}

/** Reserve all declared IDs, including inbound callbacks/webhooks and unused
 * reusable Path Items. A reference revisits the same physical definition once.
 * Missing inbound IDs are optional and are not turned into client operations.
 * @param {Record<string,unknown>} spec @param {string} sourceId
 */
export function declaredOperationIds(spec, sourceId) {
  /** @type {{value:unknown,pointer:string,callback:boolean}[]} */
  const queue = [];
  /** @param {unknown} value @param {string} pointer @param {boolean} [callback] */
  const map = (value, pointer, callback = false) => {
    if (isRecord(value))
      for (const [key, child] of Object.entries(value))
        if (!key.startsWith('x-')) queue.push({ value: child, pointer: pointer + '/' + escapePointer(key), callback });
  };
  map(spec.paths, '/paths');
  map(spec.webhooks, '/webhooks');
  if (isRecord(spec.components)) {
    map(spec.components.pathItems, '/components/pathItems');
    map(spec.components.callbacks, '/components/callbacks', true);
  }
  /** @type {Map<string,string>} */
  const ids = new Map();
  const seen = new Set();
  for (let index = 0; index < queue.length; index++) {
    const item = queue[index];
    if (!item) continue;
    if (index >= 500000) fail('SOURCE_RESOURCE_LIMIT', '接口声明图超过节点预算。', { sourceId });
    const key = `${item.callback}:${item.pointer}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const fields = operationFields(spec, item.value, item.pointer, sourceId);
    if (item.callback) {
      for (const [name, field] of fields) if (!name.startsWith('x-')) queue.push({ ...field, callback: false });
      continue;
    }
    for (const method of methods) {
      const field = fields.get(method);
      if (!field || !isRecord(field.value)) continue;
      const id = field.value.operationId;
      if (typeof id === 'string') {
        if (ids.has(id) && ids.get(id) !== field.pointer)
          fail('SOURCE_OPERATION_ID_DUPLICATE', 'operationId在HTTP/callback/webhook声明中重复。', {
            sourceId,
            pointer: field.pointer + '/operationId'
          });
        ids.set(id, field.pointer);
      }
      map(field.value.callbacks, field.pointer + '/callbacks', true);
    }
  }
  return ids;
}

/** A shared reference target cannot carry two route-specific IDs. Fork only its
 * Path Item context; keep the caller's own siblings and preserve payload/schema
 * and callback definitions through references to their original physical nodes.
 * @param {Record<string,unknown>} spec @param {string} route @param {string} sourceId
 * @param {Record<string,import('../reports/report-types.js').Location>} locations
 */
export function forkOperationContext(spec, route, sourceId, locations) {
  const paths = spec.paths;
  const pointer = '/paths/' + escapePointer(route);
  const node = isRecord(paths) ? paths[route] : undefined;
  if (!isRecord(node) || typeof node.$ref !== 'string')
    fail('SOURCE_OPERATION_CONTEXT_INVALID', '不能为非引用 Path Item 创建独立上下文。', { sourceId, pointer });
  const fields = operationFields(spec, node, pointer, sourceId);
  const resources = isRecord(spec['x-nds-api-resources']) ? spec['x-nds-api-resources'] : Object.create(null);
  const key = 'pathitem-' + createHash('sha256').update(route).digest('hex');
  if (Object.hasOwn(resources, key) || Object.keys(resources).length >= 1024)
    fail('SOURCE_RESOURCE_LIMIT', '独立 Path Item 上下文超过预算或标识冲突。', { sourceId, pointer });
  const destination = '/x-nds-api-resources/' + key;
  /** @type {Record<string,unknown>} */
  const fork = Object.create(null);
  /** @param {string} before @param {string} after @param {unknown} value */
  const mapLocations = (before, after, value) => {
    if (locations[before]) locations[after] = { ...locations[before] };
    if (Array.isArray(value))
      value.forEach((child, index) => mapLocations(before + '/' + index, after + '/' + index, child));
    else if (isRecord(value))
      for (const [name, child] of Object.entries(value))
        mapLocations(before + '/' + escapePointer(name), after + '/' + escapePointer(name), child);
  };
  /** @param {unknown} value @param {string} at */
  const link = (value, at) =>
    isRecord(value) && typeof value.$ref === 'string'
      ? structuredClone(value)
      : { $ref: frozenReference(sourceId, at) };
  for (const [name, field] of fields) {
    if (Object.hasOwn(node, name)) continue;
    let value = structuredClone(field.value);
    if (methods.includes(name) && isRecord(value)) {
      if (Array.isArray(value.parameters))
        value.parameters = value.parameters.map((child, index) => link(child, field.pointer + '/parameters/' + index));
      if (value.requestBody !== undefined) value.requestBody = link(value.requestBody, field.pointer + '/requestBody');
      for (const collection of ['responses', 'callbacks']) {
        const entries = value[collection];
        if (isRecord(entries))
          for (const [member, child] of Object.entries(entries))
            if (!member.startsWith('x-'))
              entries[member] = link(child, field.pointer + '/' + collection + '/' + escapePointer(member));
      }
    } else if (name === 'parameters' && Array.isArray(value))
      value = value.map((child, index) => link(child, field.pointer + '/' + index));
    fork[name] = value;
    mapLocations(field.pointer, destination + '/' + escapePointer(name), value);
  }
  const bytes = Buffer.byteLength(JSON.stringify(fork));
  resources[key] = fork;
  spec['x-nds-api-resources'] = resources;
  node.$ref = frozenReference(sourceId, destination);
  return bytes;
}
