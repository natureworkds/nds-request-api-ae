import { escapePointer, isRecord } from '../foundation/diagnostics.js';
import { bound, child, dereference, equal, required, types, unsupported, valueType } from './schema-domain.js';
/** Bound private proof messages before serialization or copying large enum/object values.
 * This restricts proof work, not the SDK's actual request/response data limits.
 * @param {unknown} value
 */
export function withinProofBudget(value) {
  const queue = [value];
  let bytes = 0;
  for (let index = 0; index < queue.length; index++) {
    if (index >= 512 || bytes > 65536) return false;
    const item = queue[index];
    if (typeof item === 'string') bytes += item.length * 6;
    else if (item === null || typeof item === 'boolean' || (typeof item === 'number' && Number.isFinite(item)))
      bytes += 24;
    else if (Array.isArray(item)) {
      if (item.length > 512) return false;
      queue.push(...item);
    } else if (isRecord(item)) {
      const keys = Object.keys(item);
      if (keys.length > 512) return false;
      for (const key of keys) {
        bytes += key.length * 6 + 8;
        queue.push(item[key]);
      }
    } else return false;
  }
  return bytes <= 65536;
}
/** Conservative validator for the explicitly supported proof subset. No regex execution or host code.
 * @param {import('./schema-domain.js').Frame} input @param {unknown} value
 * @param {'request'|'response'} direction @param {number} [depth] @param {{remaining:number}} [budget] @returns {boolean|null}
 */
export function accepts(input, value, direction, depth = 0, budget = { remaining: 8192 }) {
  if (depth > 24 || --budget.remaining < 0) return null;
  if (depth === 0 && !withinProofBudget(value)) return null;
  const frame = dereference(input),
    schema = frame.value;
  if (typeof schema === 'boolean') return schema;
  if (!isRecord(schema)) return null;
  if (Array.isArray(schema.enum) && schema.enum.some(item => !withinProofBudget(item))) return null;
  if (Object.hasOwn(schema, 'const') && !withinProofBudget(schema.const)) return null;
  const type = valueType(value);
  if (!types(frame).has(type)) return false;
  if (Array.isArray(schema.enum) && !schema.enum.some(item => equal(item, value))) return false;
  if (Object.hasOwn(schema, 'const') && !equal(schema.const, value)) return false;
  let unknown = unsupported(frame);
  if (Array.isArray(schema.allOf))
    for (const [index, valueSchema] of schema.allOf.entries()) {
      const result = accepts(child(frame, valueSchema, '/allOf/' + index), value, direction, depth + 1, budget);
      if (result === false) return false;
      if (result === null) unknown = true;
    }
  if (typeof value === 'number') {
    const [min, minExclusive] = bound(frame, 'minimum'),
      [max, maxExclusive] = bound(frame, 'maximum');
    if (value < min || (value === min && minExclusive) || value > max || (value === max && maxExclusive)) return false;
  }
  if (
    typeof value === 'string' &&
    ([...value].length < Number(schema.minLength ?? 0) || [...value].length > Number(schema.maxLength ?? Infinity))
  )
    return false;
  if (Array.isArray(value)) {
    if (value.length < Number(schema.minItems ?? 0) || value.length > Number(schema.maxItems ?? Infinity)) return false;
    for (const item of value) {
      const result = accepts(child(frame, schema.items ?? true, '/items'), item, direction, depth + 1, budget);
      if (result === false) return false;
      if (result === null) unknown = true;
    }
  } else if (isRecord(value)) {
    const keys = Object.keys(value);
    if (keys.length < Number(schema.minProperties ?? 0) || keys.length > Number(schema.maxProperties ?? Infinity))
      return false;
    if (required(frame, direction).some(key => !Object.hasOwn(value, key))) return false;
    const properties = isRecord(schema.properties) ? schema.properties : {};
    for (const key of keys) {
      const declared = Object.hasOwn(properties, key);
      const result = accepts(
        child(
          frame,
          declared ? properties[key] : (schema.additionalProperties ?? true),
          declared ? '/properties/' + escapePointer(key) : '/additionalProperties'
        ),
        value[key],
        direction,
        depth + 1,
        budget
      );
      if (result === false) return false;
      if (result === null) unknown = true;
    }
  }
  return unknown ? null : true;
}

/** A bounded witness search, never a claim that enumeration proves inclusion.
 * Samples are private and never included in reports (they may originate from enum data).
 * @param {import('./schema-domain.js').Frame} input @param {'request'|'response'} direction
 * @param {number} [depth] @param {{remaining:number,validation?:{remaining:number}}} [budget] @returns {unknown[]}
 */
export function samples(input, direction, depth = 0, budget = { remaining: 256 }) {
  if (depth > 8 || --budget.remaining < 0) return [];
  const validation = (budget.validation ??= { remaining: 200000 });
  const frame = dereference(input),
    schema = isRecord(frame.value) ? frame.value : {};
  /** @type {unknown[]} */
  const result = [null, false, true, 0, 1, -1, 0.5, '', 'a', 'other', [], {}];
  if (Array.isArray(schema.enum)) result.push(...schema.enum.slice(0, 128));
  if (Object.hasOwn(schema, 'const')) result.push(schema.const);
  for (const side of ['minimum', 'maximum']) {
    const [point] = bound(frame, /** @type {'minimum'|'maximum'} */ (side));
    if (Number.isFinite(point)) result.push(point, point - 1, point + 1, point - 0.5, point + 0.5);
  }
  for (const key of ['minLength', 'maxLength']) {
    const length = Number(schema[key]);
    if (length >= 0 && length <= 128) result.push('a'.repeat(length), 'a'.repeat(length + 1));
  }
  if (types(frame).has('array')) {
    const items = samples(child(frame, schema.items ?? true, '/items'), direction, depth + 1, budget);
    for (const value of items.slice(0, 40)) result.push([value]);
    for (const count of [Number(schema.minItems), Number(schema.maxItems), Number(schema.maxItems) + 1])
      if (count >= 0 && count <= 32)
        result.push(
          Array(count).fill(
            items.find(value => accepts(child(frame, schema.items ?? true, '/items'), value, direction) === true)
          )
        );
  }
  if (types(frame).has('object')) {
    const properties = isRecord(schema.properties) ? schema.properties : {};
    const fields = Object.entries(properties)
      .slice(0, 64)
      .map(([name, value]) => {
        const field = child(frame, value, '/properties/' + escapePointer(name));
        return { name, values: samples(field, direction, depth + 1, budget), field };
      });
    /** @type {Record<string,unknown>} */
    const base = Object.create(null);
    for (const name of required(frame, direction)) {
      const field = fields.find(field => field.name === name);
      if (field)
        base[name] = field.values.find(value => accepts(field.field, value, direction, 0, validation) === true);
    }
    result.push(base);
    for (const field of fields) {
      const missing = { ...base };
      delete missing[field.name];
      result.push(missing);
      const valid = field.values.filter(value => accepts(field.field, value, direction, 0, validation) === true);
      for (const value of [...valid.slice(0, 96), ...field.values.slice(0, 12)])
        result.push({ ...base, [field.name]: value });
    }
    const extra = '__ae_extra_property__';
    if (!Object.hasOwn(properties, extra)) for (const value of [null, 1, 'a']) result.push({ ...base, [extra]: value });
  }
  if (Array.isArray(schema.allOf)) {
    const facets = schema.allOf.map((value, index) => {
      const facet = child(frame, value, '/allOf/' + index);
      return samples(facet, direction, depth + 1, budget).filter(
        value => accepts(facet, value, direction, 0, validation) === true
      );
    });
    const base = Object.assign(Object.create(null), ...facets.map(values => values.find(isRecord) ?? {}));
    for (const values of facets)
      for (const value of values.slice(0, 128)) result.push(isRecord(value) ? { ...base, ...value } : value);
  }
  const retained = new Map();
  let bytes = 0;
  for (const value of result.slice(0, 2048)) {
    if (!withinProofBudget(value)) continue;
    const key = JSON.stringify(value);
    if (retained.has(key)) continue;
    bytes += Buffer.byteLength(key);
    if (bytes > 2 * 1024 * 1024) break;
    retained.set(key, value);
  }
  const unique = [...retained.values()];
  const checked = unique.map(value => ({ value, valid: accepts(frame, value, direction, 0, validation) === true }));
  return [...checked.filter(item => item.valid), ...checked.filter(item => !item.valid)].map(item => item.value);
}
