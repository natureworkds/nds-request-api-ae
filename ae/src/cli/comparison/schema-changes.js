import { escapePointer, isRecord } from '../foundation/diagnostics.js';
import { annotations, child, dereference, equal, supported } from './schema-domain.js';
import { included } from './schema-inclusion.js';
import { accepts, samples } from './schema-value.js';
/** @typedef {{key:string,beforePointer:string,afterPointer:string}} Delta */
/** Physical deltas through shared/recursive refs; each pair is visited once, without flattening compositions.
 * @param {import('./schema-domain.js').Frame} a @param {import('./schema-domain.js').Frame} b
 */
function deltas(a, b) {
  /** @type {Delta[]} */
  const result = [];
  const seen = new Set();
  let exceeded = false;
  /** @param {import('./schema-domain.js').Frame} a @param {import('./schema-domain.js').Frame} b @param {number} depth */
  const visit = (a, b, depth) => {
    a = dereference(a);
    b = dereference(b);
    const key = a.pointer + '\n' + b.pointer;
    if (seen.has(key)) return;
    if (depth > 24 || seen.size >= 4096 || result.length >= 4096) {
      if (!exceeded) result.push({ key: 'analysis-budget', beforePointer: a.pointer, afterPointer: b.pointer });
      exceeded = true;
      return;
    }
    seen.add(key);
    const left = isRecord(a.value) ? a.value : {},
      right = isRecord(b.value) ? b.value : {};
    if (
      String(a.doc.openapi).startsWith('3.1') !== String(b.doc.openapi).startsWith('3.1') &&
      ['readOnly', 'writeOnly', 'nullable'].some(field => Object.hasOwn(left, field) || Object.hasOwn(right, field))
    )
      result.push({ key: 'schema-dialect', beforePointer: a.pointer, afterPointer: b.pointer });
    if (typeof a.value === 'boolean' || typeof b.value === 'boolean') {
      if (!equal(a.value, b.value)) result.push({ key: 'schema', beforePointer: a.pointer, afterPointer: b.pointer });
      return;
    }
    for (const field of new Set([...Object.keys(left), ...Object.keys(right)])) {
      if (result.length >= 4096) {
        if (!exceeded) result.push({ key: 'analysis-budget', beforePointer: a.pointer, afterPointer: b.pointer });
        exceeded = true;
        break;
      }
      if (['example', 'examples'].includes(field)) continue;
      const suffix = '/' + escapePointer(field);
      if (
        ['enum', 'required', 'type'].includes(field) &&
        Array.isArray(left[field]) &&
        Array.isArray(right[field]) &&
        equal(
          left[field].map(value => JSON.stringify(value)).sort(),
          right[field].map(value => JSON.stringify(value)).sort()
        )
      ) {
        if (!equal(left[field], right[field]))
          result.push({
            key: 'excluded-set-order',
            beforePointer: a.pointer + suffix,
            afterPointer: b.pointer + suffix
          });
        continue;
      }
      if (field === 'properties' && isRecord(left[field]) && isRecord(right[field])) {
        const ap = left[field],
          bp = right[field];
        for (const name of new Set([...Object.keys(ap), ...Object.keys(bp)])) {
          const property = suffix + '/' + escapePointer(name);
          if (Object.hasOwn(ap, name) && Object.hasOwn(bp, name))
            visit(child(a, ap[name], property), child(b, bp[name], property), depth + 1);
          else
            result.push({ key: 'properties', beforePointer: a.pointer + property, afterPointer: b.pointer + property });
        }
      } else if (
        ['allOf', 'oneOf', 'anyOf', 'prefixItems'].includes(field) &&
        Array.isArray(left[field]) &&
        Array.isArray(right[field])
      ) {
        const ap = left[field],
          bp = right[field];
        for (let index = 0; index < Math.max(ap.length, bp.length); index++)
          visit(child(a, ap[index], suffix + '/' + index), child(b, bp[index], suffix + '/' + index), depth + 1);
      } else if (
        ['items', 'additionalProperties', 'not', 'if', 'then', 'else', 'contains'].includes(field) &&
        isRecord(left[field]) &&
        isRecord(right[field])
      )
        visit(child(a, left[field], suffix), child(b, right[field], suffix), depth + 1);
      else if (!equal(left[field], right[field]))
        result.push({ key: field, beforePointer: a.pointer + suffix, afterPointer: b.pointer + suffix });
    }
  };
  visit(a, b, 0);
  return result.sort(
    (a, b) => a.beforePointer.localeCompare(b.beforePointer, 'en') || a.afterPointer.localeCompare(b.afterPointer, 'en')
  );
}
/** @param {import('./schema-domain.js').Frame} before @param {import('./schema-domain.js').Frame} after @param {'request'|'response'} direction */
export function compareSchemas(before, after, direction) {
  const [first, ...rest] = deltas(before, after);
  if (!first) return null;
  /** @type {[Delta,...Delta[]]} */
  const changes = [first, ...rest];
  const semantic = changes.filter(change => !annotations.has(change.key) && change.key !== 'excluded-set-order');
  const from = direction === 'request' ? before : after,
    to = direction === 'request' ? after : before;
  const unprovedChanges = semantic.filter(change => !supported.has(change.key) && change.key !== 'schema');
  const subset =
    semantic.length === 0 ||
    (!semantic.some(change => change.key === 'analysis-budget') && included(from, to, direction));
  const validation = { remaining: 1000000 };
  const witness =
    !subset &&
    [...samples(from, direction), ...samples(to, direction)].some(
      value =>
        accepts(from, value, direction, 0, validation) === true &&
        accepts(to, value, direction, 0, validation) === false
    );
  const severity = subset ? 'INFO' : witness ? 'BREAKING' : 'REVIEW';
  const required =
    semantic.some(change => change.key === 'required') &&
    semantic.every(change => change.key === 'required' || (direction === 'request' && change.key === 'properties'));
  const property = semantic.some(change =>
    ['properties', 'additionalProperties', 'unevaluatedProperties'].includes(change.key)
  );
  const ruleId = !semantic.length
    ? 'MODEL_DOCUMENTATION_CHANGED'
    : required
      ? direction === 'request'
        ? subset
          ? 'REQUEST_REQUIRED_RELAXED'
          : 'REQUEST_REQUIRED_ADDED'
        : subset
          ? 'RESPONSE_REQUIRED_STRENGTHENED'
          : 'RESPONSE_REQUIRED_LOST'
      : property
        ? 'PROPERTY_CONSTRAINT_CHANGED'
        : severity === 'REVIEW'
          ? 'SCHEMA_SEMANTICS_REVIEW'
          : direction === 'request'
            ? subset
              ? 'REQUEST_DOMAIN_WIDENED'
              : 'REQUEST_DOMAIN_NARROWED'
            : subset
              ? 'RESPONSE_DOMAIN_NARROWED'
              : 'RESPONSE_DOMAIN_WIDENED';
  return {
    changes,
    excluded: changes.every(change => change.key === 'excluded-set-order'),
    unprovedChanges,
    ruleId,
    severity,
    compatibility: !semantic.length ? 'not-applicable' : subset ? 'compatible' : witness ? 'breaking' : 'unknown',
    proof: !semantic.length
      ? 'documentation-only'
      : subset
        ? 'subset-proved'
        : witness
          ? 'counterexample-checked'
          : 'not-proved'
  };
}
