import { operations } from '../model/api-model.js';
import { escapePointer, isRecord } from '../foundation/diagnostics.js';
import { stableJSON } from '../sources/source-normalize.js';
/** @typedef {{pointer:string,value:Omit<import('./report-types.js').Finding,'id'|'locations'|'actions'|'generatedSymbols'>}} Supplemental */
/** @param {string} pointer @param {string} identity @param {string} ruleId @param {string} message @param {Partial<Supplemental['value']>} [details] @returns {Supplemental} */
const change = (pointer, identity, ruleId, message, details = {}) => ({
  pointer,
  value: {
    ruleId,
    severity: 'INFO',
    scope: 'metadata',
    direction: 'none',
    compatibility: 'not-applicable',
    operationKeys: [identity],
    reasonCode: ruleId,
    message,
    impact: '规范元信息发生变化，实际名字选择仍遵循 alias、已采用命名锁和派生建议的顺序。',
    ...details
  }
});

/** @param {import('./report-types.js').Snapshot} baseline @param {import('./report-types.js').Snapshot} subject @param {string} sourceId */
export function metadataChanges(baseline, subject, sourceId) {
  const previous = new Map(operations(baseline.canonical, sourceId).map(item => [item.identity, item]));
  const current = new Map(operations(subject.canonical, sourceId).map(item => [item.identity, item]));
  /** @type {Supplemental[]} */
  const result = [];
  for (const [identity, item] of previous)
    if (!current.has(identity))
      result.push(
        change(
          `/paths/${escapePointer(item.route)}/${item.method.toLowerCase()}`,
          identity,
          'OPERATION_REMOVED',
          '删除已有 operation。',
          {
            severity: 'BREAKING',
            scope: 'api',
            compatibility: 'breaking',
            impact: '旧客户端的接口调用不再受此规范保证。'
          }
        )
      );
  for (const item of operations(subject.canonical, sourceId)) {
    const old = previous.get(item.identity);
    if (!old) {
      result.push(
        change(
          `/paths/${escapePointer(item.route)}/${item.method.toLowerCase()}`,
          item.identity,
          'OPERATION_ADDED',
          '新增 operation。',
          { scope: 'api', compatibility: 'compatible', impact: '旧客户端无需调用此新增接口，可按需接入。' }
        )
      );
      continue;
    }
    const pointer = `/paths/${escapePointer(item.route)}/${item.method.toLowerCase()}`;
    if (
      old.operation.operationId === item.operation.operationId &&
      (old.operation['x-nds-api-derived-operation-id'] === true) !==
        (item.operation['x-nds-api-derived-operation-id'] === true)
    )
      result.push(
        change(
          pointer + '/operationId',
          item.identity,
          'OPERATION_ID_ORIGIN_CHANGED',
          'operationId的声明来源变化；AE派生与上游声明分开，不自动改写已采用导出。',
          { severity: 'REVIEW' }
        )
      );
    for (const [field, ruleId, label] of /** @type {const} */ ([
      ['operationId', 'OPERATION_ID_CHANGED', 'operationId 变化；不自动改写已采用导出。'],
      ['tags', 'GROUP_CHANGED', 'operation tags 顺序或内容变化；不自动采用新分组。'],
      ['summary', 'SUMMARY_CHANGED', '接口短说明变化。'],
      ['deprecated', 'DEPRECATION_CHANGED', '接口弃用标记变化。']
    ])) {
      if (stableJSON(old.operation[field]) === stableJSON(item.operation[field])) continue;
      result.push(
        change(`${pointer}/${field}`, item.identity, ruleId, label, {
          severity: field === 'operationId' || field === 'tags' ? 'REVIEW' : 'INFO'
        })
      );
    }
  }
  return result;
}

export { securityChanges } from './report-security.js';
