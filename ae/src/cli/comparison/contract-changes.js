import { contexts, entries, field, mediaFor, responseFor } from './contract-contexts.js';
import { compareSchemas } from './schema-changes.js';
import { equal, dereference } from './schema-domain.js';
import { escapePointer } from '../foundation/diagnostics.js';
/** @typedef {import('./schema-domain.js').Frame} Frame */
/** @typedef {{beforePointer:string,afterPointer:string,value:Omit<import('../reports/report-types.js').Finding,'id'|'locations'|'actions'|'generatedSymbols'>,evidence?:unknown,excluded?:boolean}} ContractChange */
/** Bounded wire-context traversal. Schemas are compared in each effective direction, not by component names.
 * @param {import('../reports/report-types.js').Snapshot} before @param {import('../reports/report-types.js').Snapshot} after @param {string} sourceId
 */
export function contractChanges(before, after, sourceId) {
  const a = contexts(before.canonical, sourceId),
    b = contexts(after.canonical, sourceId);
  /** @type {ContractChange[]} */
  const result = [];
  /** @type {Set<string>} */
  const comparedResponses = new Set();
  /** @type {Map<string,ReturnType<typeof compareSchemas>>} */
  const schemaCache = new Map();
  /** @param {Frame} frame @param {string} name @returns {Frame} */
  const at = (frame, name) =>
    field(frame, name) ?? { ...frame, value: undefined, pointer: frame.pointer + '/' + escapePointer(name) };
  /** @param {string} identity @param {'request'|'response'} direction @param {Frame|undefined} old @param {Frame|undefined} next @param {string} ruleId @param {'BREAKING'|'REVIEW'|'INFO'} severity @param {string} message */
  const add = (identity, direction, old, next, ruleId, severity, message) =>
    result.push({
      beforePointer: old?.pointer ?? next?.pointer ?? '',
      afterPointer: next?.pointer ?? old?.pointer ?? '',
      value: {
        ruleId,
        severity,
        scope: 'api',
        direction,
        compatibility: severity === 'BREAKING' ? 'breaking' : severity === 'INFO' ? 'compatible' : 'unknown',
        operationKeys: [identity],
        reasonCode: ruleId,
        message,
        impact:
          direction === 'request'
            ? '旧调用的参数、请求体或编码可能不再被接受；核对旧请求与新规范。'
            : '旧客户端依赖的响应状态、媒体或数据约束可能失效；核对分支和消费假设。'
      }
    });
  /** @param {string} identity @param {'request'|'response'} direction @param {Frame} old @param {Frame} next */
  const schema = (identity, direction, old, next) => {
    const cacheKey = direction + '\n' + dereference(old).pointer + '\n' + dereference(next).pointer;
    if (!schemaCache.has(cacheKey)) schemaCache.set(cacheKey, compareSchemas(old, next, direction));
    const comparison = schemaCache.get(cacheKey);
    if (!comparison) return;
    const first = comparison.changes[0];
    result.push({
      beforePointer: first.beforePointer,
      afterPointer: first.afterPointer,
      evidence: { proof: comparison.proof, changes: comparison.changes },
      excluded: comparison.excluded,
      value: {
        ruleId: comparison.ruleId,
        severity: /** @type {'INFO'|'REVIEW'|'BREAKING'} */ (comparison.severity),
        compatibility: /** @type {'compatible'|'not-applicable'|'breaking'|'unknown'} */ (comparison.compatibility),
        scope: comparison.ruleId === 'MODEL_DOCUMENTATION_CHANGED' ? 'metadata' : 'api',
        direction,
        operationKeys: [identity],
        reasonCode: comparison.proof.toUpperCase().replaceAll('-', '_'),
        message: `${direction === 'request' ? '请求' : '响应'} schema 变化：${comparison.proof}（${comparison.changes.length}处）。`,
        impact:
          comparison.proof === 'counterexample-checked'
            ? direction === 'request'
              ? '存在旧契约允许、新契约拒绝的请求；反例只在内存校验，不写入报告。'
              : '存在新契约允许、旧契约不允许的响应；反例只在内存校验，不写入报告。'
            : comparison.proof === 'subset-proved'
              ? '已在有界支持子集中证明所需的值域包含关系；不证明服务端行为或业务语义。'
              : comparison.proof === 'documentation-only'
                ? '模型说明变化，结构约束不变；生成注释仍可能变化。'
                : '组合、递归、未知关键字或搜索预算使包含关系尚不能证明；不能据此断言兼容。'
      }
    });
    const unproved = comparison.unprovedChanges[0];
    if (comparison.severity !== 'REVIEW' && unproved) {
      add(
        identity,
        direction,
        { ...old, pointer: unproved.beforePointer },
        { ...next, pointer: unproved.afterPointer },
        'SCHEMA_SEMANTICS_REVIEW',
        'REVIEW',
        '已确认的包含关系/反例不代替其余未知关键字或预算缺口的逐项复核。'
      );
    }
  };
  /** @param {string} identity @param {'request'|'response'} direction @param {Frame} old @param {Frame} next */
  const wire = (identity, direction, old, next) => {
    for (const key of ['style', 'explode', 'allowReserved', 'allowEmptyValue', 'encoding', 'contentType'])
      if (!equal(field(old, key)?.value, field(next, key)?.value))
        add(
          identity,
          direction,
          at(old, key),
          at(next, key),
          'TYPE_OR_SERIALIZATION_CHANGED',
          'REVIEW',
          `${key} 编码/序列化声明变化；需复核实际字节协议。`
        );
    const as = field(old, 'schema'),
      bs = field(next, 'schema');
    if (as && bs) schema(identity, direction, as, bs);
    else if (as || bs)
      add(
        identity,
        direction,
        as ?? at(old, 'schema'),
        bs ?? at(next, 'schema'),
        'SCHEMA_SEMANTICS_REVIEW',
        'REVIEW',
        'schema 声明新增或消失，未将缺失声明推断成空数据。'
      );
  };
  /** @param {string} identity @param {'request'|'response'} direction @param {Frame|undefined} old @param {Frame|undefined} next */
  const content = (identity, direction, old, next) => {
    const ac = entries(old ? field(old, 'content') : undefined),
      bc = entries(next ? field(next, 'content') : undefined);
    for (const [media, value] of ac) {
      const replacement = mediaFor(bc, media);
      if (replacement) wire(identity, direction, value, replacement);
      else
        add(
          identity,
          direction,
          value,
          undefined,
          direction === 'request' ? 'TYPE_OR_SERIALIZATION_CHANGED' : 'STATUS_MEDIA_WITHDRAWN',
          'BREAKING',
          '旧媒体声明失去匹配覆盖；旧客户端依赖的媒体不再受保证。'
        );
    }
    for (const [media, value] of bc)
      if (!mediaFor(ac, media))
        add(
          identity,
          direction,
          undefined,
          value,
          direction === 'request' ? 'REQUEST_DOMAIN_WIDENED' : 'RESPONSE_VARIANT_CHANGED',
          direction === 'request' ? 'INFO' : 'REVIEW',
          '新增媒体分支；请求为新增接受能力，响应需复核协商与旧消费范围。'
        );
  };
  for (const [identity, next] of b) {
    const old = a.get(identity);
    if (!old) continue; // Entirely new operations are metadataChanges' responsibility.
    for (const [key, parameter] of old.parameters) {
      const replacement = next.parameters.get(key);
      if (!replacement)
        add(
          identity,
          'request',
          parameter,
          undefined,
          'TYPE_OR_SERIALIZATION_CHANGED',
          'REVIEW',
          '参数声明移除，服务端是否仍接受旧参数无法由缺失声明证明。'
        );
      else {
        const ar = field(parameter, 'required'),
          br = field(replacement, 'required');
        if ((ar?.value === true) !== (br?.value === true))
          add(
            identity,
            'request',
            ar ?? at(parameter, 'required'),
            br ?? at(replacement, 'required'),
            br?.value === true ? 'REQUEST_REQUIRED_ADDED' : 'REQUEST_REQUIRED_RELAXED',
            br?.value === true ? 'BREAKING' : 'INFO',
            '参数必填要求变化；default 不代替实际传值。'
          );
        wire(identity, 'request', parameter, replacement);
        content(identity, 'request', parameter, replacement);
      }
    }
    for (const [key, parameter] of next.parameters)
      if (!old.parameters.has(key)) {
        const required = field(parameter, 'required')?.value === true;
        add(
          identity,
          'request',
          undefined,
          parameter,
          required ? 'REQUEST_REQUIRED_ADDED' : 'REQUEST_DOMAIN_WIDENED',
          required ? 'BREAKING' : 'INFO',
          '已有 operation 新增请求参数。'
        );
      }
    if (old.body || next.body) {
      const ar = old.body ? field(old.body, 'required') : undefined,
        br = next.body ? field(next.body, 'required') : undefined;
      if ((ar?.value === true) !== (br?.value === true))
        add(
          identity,
          'request',
          ar ?? (old.body ? at(old.body, 'required') : undefined),
          br ?? (next.body ? at(next.body, 'required') : undefined),
          br?.value === true ? 'REQUEST_REQUIRED_ADDED' : 'REQUEST_REQUIRED_RELAXED',
          br?.value === true ? 'BREAKING' : 'INFO',
          '请求体必填要求变化；default 不消除必填。'
        );
      content(identity, 'request', old.body, next.body);
    }
    const ar = entries(old.responses),
      br = entries(next.responses);
    for (let code = 100; code <= 599; code++) {
      const av = responseFor(ar, String(code)),
        bv = responseFor(br, String(code));
      if (!av && !bv) continue;
      const empty = identity.startsWith('HEAD ') || [204, 205, 304].includes(code);
      const key = identity + '\n' + av?.pointer + '\n' + bv?.pointer + '\n' + empty;
      if (comparedResponses.has(key)) continue;
      comparedResponses.add(key);
      if (!av || !bv)
        add(
          identity,
          'response',
          av,
          bv,
          av ? 'STATUS_MEDIA_WITHDRAWN' : 'RESPONSE_VARIANT_CHANGED',
          'BREAKING',
          av ? '旧状态分支失去 exact/range/default 覆盖。' : '新状态分支超出旧 exact/range/default 的全部覆盖。'
        );
      else {
        if (!empty) content(identity, 'response', av, bv);
        const ah = entries(field(av, 'headers')),
          bh = entries(field(bv, 'headers'));
        for (const name of new Set([...ah.keys(), ...bh.keys()])) {
          const x = ah.get(name),
            y = bh.get(name);
          if (x && y) wire(identity, 'response', x, y);
          else
            add(
              identity,
              'response',
              x,
              y,
              'RESPONSE_VARIANT_CHANGED',
              'REVIEW',
              '响应 header 声明变化，未把未声明 header 当作禁止或保证存在。'
            );
        }
      }
    }
  }
  return result;
}
