import { isRecord } from '../foundation/diagnostics.js';
import { resolvePointer } from '../model/schema-walk.js';
import { stableJSON } from '../sources/source-normalize.js';
/** @typedef {{doc:Record<string,unknown>,value:unknown,pointer:string,sourceId:string}} Frame */
export const jsonTypes = ['null', 'boolean', 'string', 'integer', 'number', 'array', 'object'];
export const annotations = new Set(['title', 'description', 'example', 'examples', 'deprecated', '$comment']);
export const supported = new Set([
  'type',
  'nullable',
  'enum',
  'const',
  'minimum',
  'maximum',
  'exclusiveMinimum',
  'exclusiveMaximum',
  'minLength',
  'maxLength',
  'minItems',
  'maxItems',
  'minProperties',
  'maxProperties',
  'properties',
  'required',
  'additionalProperties',
  'items',
  'allOf',
  'readOnly',
  'writeOnly',
  ...annotations
]);
/** Resolve only frozen local references; cycles and 3.1 ref conjunctions remain explicitly unproved.
 * @param {Frame} frame @returns {Frame}
 */
export function dereference(frame) {
  const seen = new Set();
  while (isRecord(frame.value) && typeof frame.value.$ref === 'string') {
    const ref = frame.value.$ref;
    const prefix = `urn:nds-api:source:${frame.sourceId}`;
    const local = ref.startsWith(prefix + '#') ? ref.slice(prefix.length) : ref;
    if (!local.startsWith('#') || seen.has(local)) return { ...frame, value: { 'x-ae-unproved-ref': true } };
    seen.add(local);
    const siblings = Object.keys(frame.value).filter(key => key !== '$ref' && !annotations.has(key));
    if (String(frame.doc.openapi).startsWith('3.1') && siblings.length)
      return { ...frame, value: { 'x-ae-unproved-ref-conjunction': true } };
    frame = { ...frame, value: resolvePointer(frame.doc, local), pointer: decodeURIComponent(local.slice(1)) };
  }
  return frame;
}
/** @param {Frame} frame @param {unknown} value @param {string} suffix @returns {Frame} */
export const child = (frame, value, suffix) => ({ ...frame, value, pointer: frame.pointer + suffix });
/** @param {unknown} value */
export const valueType = value =>
  value === null
    ? 'null'
    : Array.isArray(value)
      ? 'array'
      : typeof value === 'object'
        ? 'object'
        : typeof value === 'number' && Number.isInteger(value)
          ? 'integer'
          : typeof value;
/** @param {Frame} frame */
export function types(frame) {
  const schema = isRecord(frame.value) ? frame.value : {};
  const raw = Array.isArray(schema.type) ? schema.type : typeof schema.type === 'string' ? [schema.type] : jsonTypes;
  const result = new Set(raw.map(String));
  if (result.has('number')) result.add('integer');
  if (!String(frame.doc.openapi).startsWith('3.1') && typeof schema.type === 'string' && schema.nullable === true)
    result.add('null');
  return result;
}
/** @param {Frame} frame */
export const unsupported = frame =>
  isRecord(frame.value) &&
  Object.keys(frame.value).some(
    key =>
      !supported.has(key) || (String(frame.doc.openapi).startsWith('3.1') && ['readOnly', 'writeOnly'].includes(key))
  );
/** @param {Frame} frame @param {'request'|'response'} direction */
export function required(frame, direction) {
  const schema = isRecord(frame.value) ? frame.value : {};
  const props = isRecord(schema.properties) ? schema.properties : {};
  return (Array.isArray(schema.required) ? schema.required.map(String) : []).filter(name => {
    if (String(frame.doc.openapi).startsWith('3.1')) return true;
    const field = dereference(child(frame, props[name], '/properties/' + name)).value;
    return !isRecord(field) || !(direction === 'request' ? field.readOnly === true : field.writeOnly === true);
  });
}
/** @param {Frame} frame @param {'minimum'|'maximum'} side @returns {[number,boolean]} */
export function bound(frame, side) {
  const schema = isRecord(frame.value) ? frame.value : {};
  const exclusive = schema[side === 'minimum' ? 'exclusiveMinimum' : 'exclusiveMaximum'];
  const ordinary = typeof schema[side] === 'number' ? schema[side] : side === 'minimum' ? -Infinity : Infinity;
  const value =
    typeof exclusive === 'number'
      ? side === 'minimum'
        ? Math.max(ordinary, exclusive)
        : Math.min(ordinary, exclusive)
      : ordinary;
  return [value, typeof exclusive === 'number' ? exclusive === value : exclusive === true];
}
/** @param {unknown} a @param {unknown} b */
export const equal = (a, b) =>
  a === b ||
  (a !== null && b !== null && typeof a === 'object' && typeof b === 'object' && stableJSON(a) === stableJSON(b));
