import { operations } from './api-model.js';
import { isRecord, fail, escapePointer } from '../foundation/diagnostics.js';
import { deriveOperationName } from './operation-names.js';
import { operationFields, forkOperationContext, declaredOperationIds } from './operation-context.js';
const marker = 'x-nds-api-derived-operation-id';
/** Fill IDs only for callable HTTP path operations. The canonical namespace uses
 * the complete path; public grouping/aliases/N remain a separate naming concern.
 * @param {Record<string,unknown>} input @param {Record<string,import('../reports/report-types.js').Location>} originalLocations
 * @param {string} sourceId
 */
export function fillOperationIds(input, originalLocations, sourceId) {
  const canonical = structuredClone(input),
    locations = { ...originalLocations };
  /** @type {{operationKey:string,operationId:string,location:import('../reports/report-types.js').Location}[]} */
  const derived = [];
  if (!isRecord(canonical.paths)) return { canonical, locations, profile: 'path-full-v1', derived };
  const paths = canonical.paths;
  const items = operations(canonical, sourceId);
  const ids = declaredOperationIds(canonical, sourceId);
  const contexts = items.map(item => {
    const pathPointer = '/paths/' + escapePointer(item.route);
    const field = operationFields(canonical, paths[item.route], pathPointer, sourceId).get(item.method.toLowerCase());
    if (!field || !isRecord(field.value))
      fail('SOURCE_OPERATION_CONTEXT_INVALID', '接口位置未指向对象。', { sourceId, pointer: pathPointer });
    if (Object.hasOwn(field.value, marker))
      fail('SOURCE_FIELD_RESERVED', '上游 operation 不能占用 AE 派生来源标记。', {
        sourceId,
        pointer: field.pointer + '/' + marker
      });
    if (typeof field.value.$ref === 'string')
      fail('SOURCE_OPERATION_CONTEXT_INVALID', 'Operation Object 不能以引用替代；请使用标准 Path Item 引用。', {
        sourceId,
        pointer: field.pointer
      });
    const generated = !Object.hasOwn(field.value, 'operationId');
    const operationId = generated ? deriveOperationName(item.method, item.route, []) : String(field.value.operationId);
    if (generated) {
      if (ids.has(operationId))
        fail('SOURCE_OPERATION_ID_CONFLICT', '完整路径派生的内部 operationId 与另一接口冲突。', {
          sourceId,
          pointer: field.pointer,
          suggestion: '在上游文档给冲突接口提供不同的 operationId；宿主 alias 仅改变公开名字，工具不自动追加编号。'
        });
      ids.set(operationId, item.identity);
    }
    return { ...item, field, generated, operationId, pathPointer };
  });
  /** @type {Map<string,typeof contexts>} */
  const usages = new Map();
  for (const item of contexts) {
    const peers = usages.get(item.field.pointer) ?? [];
    peers.push(item);
    usages.set(item.field.pointer, peers);
  }
  const forks = new Set();
  for (const peers of usages.values())
    if (peers.length > 1 && peers[0]?.generated) {
      const owner =
        peers.find(item => item.field.pointer === item.pathPointer + '/' + item.method.toLowerCase()) ?? peers[0];
      for (const item of peers) if (item !== owner) forks.add(item.route);
    }
  let extraBytes = 0;
  // All forks precede assignments so an owner's derived ID cannot be mistaken for
  // a backend-provided ID when another context copies the original Path Item.
  for (const route of [...forks].sort()) {
    extraBytes += forkOperationContext(canonical, route, sourceId, locations);
    if (extraBytes > 25 * 1024 * 1024)
      fail('SOURCE_RESOURCE_LIMIT', '独立 Path Item 上下文的新增字节超过预算。', { sourceId });
  }
  for (const item of contexts)
    if (item.generated) {
      const field = operationFields(canonical, paths[item.route], item.pathPointer, sourceId).get(
        item.method.toLowerCase()
      );
      if (!field || !isRecord(field.value))
        fail('SOURCE_OPERATION_CONTEXT_INVALID', '派生接口的目标位置失效。', { sourceId });
      field.value.operationId = item.operationId;
      field.value[marker] = true;
      const location = originalLocations[item.field.pointer] ?? {
        documentId: `source:${sourceId}`,
        pointer: item.field.pointer
      };
      locations[field.pointer + '/operationId'] = { ...location };
      derived.push({ operationKey: item.identity, operationId: item.operationId, location });
    }
  operations(canonical, sourceId);
  declaredOperationIds(canonical, sourceId);
  return { canonical, locations, profile: 'path-full-v1', derived };
}
