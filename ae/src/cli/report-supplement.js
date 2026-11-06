import { operations } from './api-model.js';
import { escapePointer, isRecord } from './diagnostics.js';
import { stableJSON } from './source-normalize.js';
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
    for (const [field, ruleId, label] of [
      ['operationId', 'OPERATION_ID_CHANGED', 'operationId 变化；不自动改写已采用导出。'],
      ['tags', 'GROUP_CHANGED', 'operation tags 顺序或内容变化；不自动采用新分组。'],
      ['summary', 'SUMMARY_CHANGED', '接口短说明变化。'],
      ['deprecated', 'DEPRECATION_CHANGED', '接口弃用标记变化。']
    ]) {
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

/** Canonical requirement sets preserve the source order elsewhere. Unknown declarations never mean anonymous.
 * @param {unknown} value @returns {string[][]|null}
 */
function branches(value) {
  if (!Array.isArray(value)) return null;
  if (!value.length) return [[]];
  const result = [];
  for (const branch of value) {
    if (!isRecord(branch)) return null;
    const requirements = [];
    for (const [name, scopes] of Object.entries(branch)) {
      if (!Array.isArray(scopes) || scopes.some(scope => typeof scope !== 'string')) return null;
      requirements.push(`scheme:${name}`, ...scopes.map(scope => `scope:${name}:${scope}`));
    }
    result.push(requirements.sort());
  }
  return result;
}
/** @param {string[][]} left @param {string[][]} right */
const implies = (left, right) =>
  left.every(branch => right.some(target => target.every(requirement => branch.includes(requirement))));

/** @param {import('./report-types.js').Snapshot} baseline @param {import('./report-types.js').Snapshot} subject @param {string} sourceId */
export function securityChanges(baseline, subject, sourceId) {
  const previous = new Map(operations(baseline.canonical, sourceId).map(item => [item.identity, item]));
  /** @type {Supplemental[]} */
  const result = [];
  for (const item of operations(subject.canonical, sourceId)) {
    const old = previous.get(item.identity);
    if (!old) continue;
    const pointer = `/paths/${escapePointer(item.route)}/${item.method.toLowerCase()}/security`;
    const before = old.operation.security ?? baseline.canonical.security;
    const after = item.operation.security ?? subject.canonical.security;
    if (stableJSON(before) !== stableJSON(after)) {
      const a = branches(before),
        b = branches(after);
      const tightened = a && b && implies(b, a) && !implies(a, b);
      const relaxed = a && b && implies(a, b) && !implies(b, a);
      result.push(
        change(
          pointer,
          item.identity,
          tightened ? 'SECURITY_TIGHTENED' : relaxed ? 'SECURITY_RELAXED' : 'SECURITY_METADATA_REVIEW',
          '有效认证要求发生变化；不根据路径或缺失声明推断匿名。',
          {
            severity: tightened ? 'BREAKING' : 'REVIEW',
            scope: 'api',
            direction: 'security',
            compatibility: tightened ? 'breaking' : relaxed ? 'compatible' : 'unknown',
            impact: '复核宿主 provider、认证分支、scope 证明和显式匿名配置。'
          }
        )
      );
    }
    const aComponents = baseline.canonical.components,
      bComponents = subject.canonical.components;
    const aSchemes = isRecord(aComponents) && isRecord(aComponents.securitySchemes) ? aComponents.securitySchemes : {};
    const bSchemes = isRecord(bComponents) && isRecord(bComponents.securitySchemes) ? bComponents.securitySchemes : {};
    const names = new Set(
      [...(branches(before) ?? []).flat(), ...(branches(after) ?? []).flat()]
        .filter(key => key.startsWith('scheme:'))
        .map(key => key.slice(7))
    );
    for (const name of names)
      if (stableJSON(aSchemes[name]) !== stableJSON(bSchemes[name])) {
        result.push(
          change(
            `/components/securitySchemes/${escapePointer(name)}`,
            item.identity,
            'SECURITY_METADATA_REVIEW',
            '接口使用的认证 scheme 声明发生变化。',
            {
              severity: 'REVIEW',
              scope: 'api',
              direction: 'security',
              compatibility: 'unknown',
              impact: '检查注入位置、名称、scheme 类型及 OAuth/OIDC 元数据；目前不证明旧凭据仍可使用。'
            }
          )
        );
      }
  }
  return result;
}
