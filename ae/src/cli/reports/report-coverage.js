import { isRecord, escapePointer } from '../foundation/diagnostics.js';
import { resolvePointer } from '../model/schema-walk.js';
import { equal } from '../comparison/schema-domain.js';
/** @typedef {import('../comparison/contract-changes.js').ContractChange} Change */
/** References reachable from operation paths; an unused component is not an API operation break.
 * @param {Record<string,unknown>} doc @param {string} sourceId
 */
function reachable(doc, sourceId) {
  const found = new Set(),
    visited = new Set();
  const queue = [doc.paths];
  for (let index = 0; index < queue.length; index++) {
    if (index > 50000) return null;
    const node = queue[index];
    if (Array.isArray(node)) queue.push(...node);
    else if (isRecord(node)) {
      if (typeof node.$ref === 'string') {
        const local = node.$ref.replace(`urn:nds-api:source:${sourceId}`, '');
        if (local.startsWith('#') && !visited.has(local)) {
          visited.add(local);
          const pointer = decodeURIComponent(local.slice(1));
          found.add(
            pointer
              .split('/')
              .slice(0, pointer.startsWith('/components/') ? 4 : 3)
              .join('/')
          );
          queue.push(resolvePointer(doc, local));
        }
      }
      queue.push(...Object.values(node));
    }
  }
  return found;
}
/** Every changed raw subtree is classified or explicitly located REVIEW; native silence is not coverage.
 * Inputs are the comparison views, whose known noise/security/server exclusions have dedicated owners.
 * @param {Record<string,unknown>} before @param {Record<string,unknown>} after @param {string} sourceId
 * @param {{beforePointer:string,afterPointer:string,evidence?:unknown}[]} handled
 * @returns {Change[]}
 */
export function coverageChanges(before, after, sourceId, handled) {
  const usedA = reachable(before, sourceId),
    usedB = reachable(after, sourceId);
  const covered = new Set(
    handled.flatMap(item => {
      const evidence = isRecord(item.evidence) ? item.evidence : {};
      if (Array.isArray(evidence.changes))
        return evidence.changes.flatMap(change =>
          isRecord(change) ? [String(change.beforePointer), String(change.afterPointer)] : []
        );
      return [item.beforePointer, item.afterPointer];
    })
  );
  const containers = new Set();
  for (const pointer of covered) {
    let ancestor = pointer;
    while (ancestor) {
      ancestor = ancestor.slice(0, ancestor.lastIndexOf('/'));
      containers.add(ancestor);
    }
  }
  /** @type {Change[]} */
  const result = [];
  let budget = 50000;
  /** @param {string} pointer @param {boolean} unused @param {boolean} [metadata] */
  const add = (pointer, unused, metadata = false) => {
    const ruleId = unused
      ? 'UNUSED_COMPONENT_CHANGED'
      : metadata
        ? 'MODEL_DOCUMENTATION_CHANGED'
        : 'UNCLASSIFIED_CONTRACT_CHANGE';
    result.push({
      beforePointer: pointer,
      afterPointer: pointer,
      value: {
        ruleId,
        scope: unused || metadata ? 'metadata' : 'api',
        direction: 'none',
        severity: unused || metadata ? 'INFO' : 'REVIEW',
        compatibility: unused || metadata ? 'not-applicable' : 'unknown',
        operationKeys: [],
        reasonCode: ruleId,
        message: unused
          ? '无有效 operation 引用的组件变化。'
          : metadata
            ? '文档元信息变化。'
            : '此位置的变化未被方向性规则充分覆盖。',
        impact: unused
          ? '不据此制造 API BREAKING；公开 DTO 与实际生成调用须另行检查。'
          : metadata
            ? '不据此推断服务行为改变。'
            : '需人工复核此具体契约位置；报告为 partial，不声称全部兼容。'
      }
    });
  };
  /** @param {unknown} a @param {unknown} b @param {string} pointer */
  const visit = (a, b, pointer) => {
    if (equal(a, b)) return;
    if (--budget < 0) {
      if (budget === -1) add(pointer, false);
      return;
    }
    let ancestor = pointer;
    for (;;) {
      if (covered.has(ancestor)) return;
      if (!ancestor) break;
      ancestor = ancestor.slice(0, ancestor.lastIndexOf('/'));
    }
    if (pointer.startsWith('/components/') || pointer.startsWith('/x-nds-api-resources/')) {
      const component = pointer
        .split('/')
        .slice(0, pointer.startsWith('/components/') ? 4 : 3)
        .join('/');
      if (
        pointer.split('/').length >= (pointer.startsWith('/components/') ? 4 : 3) &&
        pointer === component &&
        usedA &&
        usedB &&
        !usedA.has(component) &&
        !usedB.has(component)
      ) {
        add(pointer, true);
        return;
      }
    }
    if (pointer === '/info' || pointer === '/tags') {
      add(pointer, false, true);
      return;
    }
    if (Array.isArray(a) && Array.isArray(b)) {
      for (let index = 0; index < Math.max(a.length, b.length); index++)
        visit(a[index], b[index], pointer + '/' + index);
    } else if (isRecord(a) && isRecord(b)) {
      for (const key of [...new Set([...Object.keys(a), ...Object.keys(b)])].sort())
        visit(a[key], b[key], pointer + '/' + escapePointer(key));
    } else if (
      (containers.has(pointer) ||
        pointer === '/components' ||
        /^\/components\/[^/]+$/u.test(pointer) ||
        pointer === '/x-nds-api-resources') &&
      (!a || !b)
    ) {
      const x = isRecord(a) ? a : {},
        y = isRecord(b) ? b : {};
      for (const key of new Set([...Object.keys(x), ...Object.keys(y)]))
        visit(x[key], y[key], pointer + '/' + escapePointer(key));
    } else add(pointer, false);
  };
  visit(before, after, '');
  return result;
}
