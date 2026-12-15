import { isRecord, escapePointer } from '../foundation/diagnostics.js';
import { bound, child, dereference, required, types, unsupported } from './schema-domain.js';
import { accepts } from './schema-value.js';
/** Sufficient inclusion proof for a bounded subset, never treat failed proof as a counterexample.
 * @param {import('./schema-domain.js').Frame} a @param {import('./schema-domain.js').Frame} b
 * @param {'request'|'response'} direction @param {number} [depth] @param {{remaining:number}} [budget]
 * @returns {boolean}
 */
export function included(a, b, direction, depth = 0, budget = { remaining: 4096 }) {
  if (depth > 24 || --budget.remaining < 0) return false;
  a = dereference(a);
  b = dereference(b);
  if (a.value === false || b.value === true) return true;
  if (a.value === true) a = { ...a, value: {} };
  if (b.value === true) return true;
  if (!isRecord(a.value) || !isRecord(b.value) || unsupported(a) || unsupported(b)) return false;
  const left = a.value,
    right = b.value;
  // allOf is validated as a conjunction for witnesses, never flattened into an inclusion proof.
  if (left.allOf !== undefined || right.allOf !== undefined) return false;
  if (Array.isArray(left.enum) || Object.hasOwn(left, 'const')) {
    const values = Array.isArray(left.enum) ? left.enum : [left.const];
    return values.every(value => accepts(a, value, direction) === false || accepts(b, value, direction) === true);
  }
  if (Array.isArray(right.enum) || Object.hasOwn(right, 'const')) return false;
  const aTypes = types(a),
    bTypes = types(b);
  if ([...aTypes].some(type => !bTypes.has(type))) return false;
  if (aTypes.has('number') || aTypes.has('integer')) {
    for (const side of ['minimum', 'maximum']) {
      const [x, xe] = bound(a, /** @type {'minimum'|'maximum'} */ (side));
      const [y, ye] = bound(b, /** @type {'minimum'|'maximum'} */ (side));
      if ((side === 'minimum' ? x < y : x > y) || (x === y && ye && !xe)) return false;
    }
  }
  for (const [type, minimum, maximum] of /** @type {const} */ ([
    ['string', 'minLength', 'maxLength'],
    ['array', 'minItems', 'maxItems'],
    ['object', 'minProperties', 'maxProperties']
  ]))
    if (
      aTypes.has(type) &&
      (Number(left[minimum] ?? 0) < Number(right[minimum] ?? 0) ||
        Number(left[maximum] ?? Infinity) > Number(right[maximum] ?? Infinity))
    )
      return false;
  if (
    aTypes.has('array') &&
    !included(
      child(a, left.items ?? true, '/items'),
      child(b, right.items ?? true, '/items'),
      direction,
      depth + 1,
      budget
    )
  )
    return false;
  if (aTypes.has('object')) {
    if (required(b, direction).some(name => !required(a, direction).includes(name))) return false;
    const ap = isRecord(left.properties) ? left.properties : {},
      bp = isRecord(right.properties) ? right.properties : {};
    for (const name of new Set([...Object.keys(ap), ...Object.keys(bp)])) {
      const av = Object.hasOwn(ap, name),
        bv = Object.hasOwn(bp, name);
      if (
        !included(
          child(
            a,
            av ? ap[name] : (left.additionalProperties ?? true),
            av ? '/properties/' + escapePointer(name) : '/additionalProperties'
          ),
          child(
            b,
            bv ? bp[name] : (right.additionalProperties ?? true),
            bv ? '/properties/' + escapePointer(name) : '/additionalProperties'
          ),
          direction,
          depth + 1,
          budget
        )
      )
        return false;
    }
    if (
      !included(
        child(a, left.additionalProperties ?? true, '/additionalProperties'),
        child(b, right.additionalProperties ?? true, '/additionalProperties'),
        direction,
        depth + 1,
        budget
      )
    )
      return false;
  }
  return true;
}
