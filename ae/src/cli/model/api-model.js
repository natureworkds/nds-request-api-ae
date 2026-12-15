import { fail, isRecord, escapePointer } from '../foundation/diagnostics.js';
import { resolvePointer } from './schema-walk.js';
export const methods = ['get', 'head', 'post', 'put', 'patch', 'delete', 'options', 'trace'];

/** @param {Record<string,unknown>} spec @param {unknown} value @param {string} sourceId @returns {Record<string,unknown>} */
export function resolvedObject(spec, value, sourceId) {
  const seen = new Set();
  while (isRecord(value) && typeof value.$ref === 'string') {
    const ref = value.$ref;
    const local = ref.startsWith(`urn:nds-api:source:${sourceId}#`)
      ? ref.slice(`urn:nds-api:source:${sourceId}`.length)
      : ref;
    if (!local.startsWith('#') || seen.has(ref))
      fail('GENERATION_REFERENCE_INVALID', '此引用不能在冻结视图中解析为非循环对象。', { sourceId });
    seen.add(ref);
    const resolved = resolvePointer(spec, local);
    if (!isRecord(resolved)) fail('GENERATION_REFERENCE_INVALID', '此引用未指向对象。', { sourceId });
    const { $ref: _, ...siblings } = value;
    value = { ...resolved, ...siblings };
  }
  if (!isRecord(value)) fail('GENERATION_SCHEMA_INVALID', '此位置必须为规范对象。', { sourceId });
  return value;
}

/** @param {Record<string,unknown>} spec @param {string} sourceId */
export function operations(spec, sourceId) {
  if (!isRecord(spec.paths)) fail('SOURCE_OPENAPI_INVALID', '规范缺少 paths 对象。', { sourceId });
  const result = [];
  const ids = new Set();
  for (const route of Object.keys(spec.paths).sort()) {
    if (!route.startsWith('/')) continue;
    const pathItem = resolvedObject(spec, spec.paths[route], sourceId);
    for (const method of methods) {
      if (!Object.hasOwn(pathItem, method)) continue;
      const operation = resolvedObject(spec, pathItem[method], sourceId);
      if (typeof operation.operationId === 'string') {
        if (ids.has(operation.operationId))
          fail('SOURCE_OPERATION_ID_DUPLICATE', 'operationId 在文档中重复。', {
            sourceId,
            pointer: `/paths/${escapePointer(route)}/${method}/operationId`
          });
        ids.add(operation.operationId);
      }
      /** @type {Map<string,Record<string,unknown>>} */
      const parameters = new Map();
      /** @type {Record<string,string>} */
      const parameterPointers = Object.create(null);
      for (const [scope, pointer] of /** @type {[unknown,string][]} */ ([
        [pathItem.parameters, `/paths/${escapePointer(route)}/parameters`],
        [operation.parameters, `/paths/${escapePointer(route)}/${method}/parameters`]
      ])) {
        const local = new Set();
        for (const [index, item] of (Array.isArray(scope) ? scope : []).entries()) {
          const param = resolvedObject(spec, item, sourceId);
          const key = `${param.in}:${param.in === 'header' ? String(param.name).toLowerCase() : param.name}`;
          if (local.has(key)) fail('SOURCE_PARAMETER_DUPLICATE', '同一作用域的参数位置和名称重复。', { sourceId });
          local.add(key);
          parameters.set(key, param);
          parameterPointers[key] = pointer + '/' + index;
        }
      }
      result.push({
        identity: `${method.toUpperCase()} ${route}`,
        method: method.toUpperCase(),
        route,
        operation,
        pathItem,
        parameters: [...parameters.values()],
        parameterPointers
      });
    }
  }
  return result;
}

/** @param {ReturnType<typeof operations>[number]} item @param {import('../sources/source-config.js').SourceConfig} source */
export const isSelectedOperation = (item, source) =>
  (!source.include?.tags ||
    (Array.isArray(item.operation.tags) &&
      item.operation.tags.some(tag => source.include?.tags?.includes(String(tag))))) &&
  (!source.include?.operationIds || source.include.operationIds.includes(String(item.operation.operationId)));
