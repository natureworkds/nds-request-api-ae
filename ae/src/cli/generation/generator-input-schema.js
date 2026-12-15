import { fail, isRecord, escapePointer } from '../foundation/diagnostics.js';
import { resolvedObject } from '../model/api-model.js';

/** @param {ReturnType<import('../model/api-model.js').operations>[number]} item */
export const inputPointer = item => `/paths/${escapePointer(item.route)}/${item.method.toLowerCase()}`;

/** Resolve only the shape needed for serialization; this is not a DTO validator.
 * @param {Record<string,unknown>} spec @param {unknown} value @param {string} sourceId
 * @returns {Record<string,unknown>}
 */
export function inputSchema(spec, value, sourceId) {
  if (!isRecord(value)) return {};
  return resolvedObject(spec, value, sourceId);
}
/** @param {Record<string,unknown>} schema */
export function inputType(schema) {
  const types = Array.isArray(schema.type) ? schema.type.filter(type => type !== 'null') : [schema.type];
  return types.length === 1 && typeof types[0] === 'string' ? types[0] : undefined;
}
/** @param {Record<string,unknown>} schema */
export const inputShape = schema => ({
  ...(inputType(schema) ? { type: inputType(schema) } : {}),
  nullable:
    schema.nullable === true || (Array.isArray(schema.type) && schema.type.includes('null')) || schema.type === 'null',
  ...(typeof schema.minItems === 'number' ? { minItems: schema.minItems } : {})
});

/** @param {Record<string,unknown>} spec @param {Record<string,unknown>} schema @param {string} sourceId */
export function collectionShape(spec, schema, sourceId) {
  const properties = isRecord(schema.properties) ? schema.properties : {};
  return {
    ...inputShape(schema),
    itemNullable: inputShape(inputSchema(spec, schema.items, sourceId)).nullable,
    nullableKeys: Object.entries(properties)
      .filter(([, value]) => inputShape(inputSchema(spec, value, sourceId)).nullable)
      .map(([key]) => key),
    additionalNullable: inputShape(inputSchema(spec, schema.additionalProperties, sourceId)).nullable
  };
}

/** Flat form-property ownership must be unambiguous. JSON bodies need no such reduction.
 * @param {Record<string,unknown>} spec @param {unknown} value @param {string} sourceId @param {string} pointer
 * @param {number} [depth] @returns {Record<string,unknown>}
 */
export function formSchema(spec, value, sourceId, pointer, depth = 0) {
  const schema = inputSchema(spec, value, sourceId);
  if (depth > 32 || schema.oneOf || schema.anyOf || schema.if || schema.patternProperties)
    fail('GENERATION_ENCODING_UNSUPPORTED', '表单顶层组合或递归不能确定唯一的字段编码。', {
      sourceId,
      pointer,
      stage: 'generation'
    });
  /** @type {Record<string,unknown>} */
  const properties = { ...(isRecord(schema.properties) ? schema.properties : {}) };
  const required = new Set(Array.isArray(schema.required) ? schema.required : []);
  let additional = schema.additionalProperties;
  for (const child of Array.isArray(schema.allOf) ? schema.allOf : []) {
    const branch = formSchema(spec, child, sourceId, pointer, depth + 1);
    for (const [key, definition] of Object.entries(isRecord(branch.properties) ? branch.properties : {})) {
      if (Object.hasOwn(properties, key) && JSON.stringify(properties[key]) !== JSON.stringify(definition))
        fail('GENERATION_ENCODING_UNSUPPORTED', '表单组合对同一字段给出不同定义，不能覆盖编码语义。', {
          sourceId,
          pointer,
          stage: 'generation'
        });
      properties[key] = definition;
    }
    for (const key of Array.isArray(branch.required) ? branch.required : []) required.add(key);
    if (branch.additionalProperties !== undefined) {
      if (additional !== undefined && JSON.stringify(additional) !== JSON.stringify(branch.additionalProperties))
        fail('GENERATION_ENCODING_UNSUPPORTED', '表单组合的附加字段约束不能安全合并。', {
          sourceId,
          pointer,
          stage: 'generation'
        });
      additional = branch.additionalProperties;
    }
  }
  return {
    ...schema,
    type: schema.type ?? 'object',
    properties,
    required: [...required],
    ...(additional !== undefined ? { additionalProperties: additional } : {})
  };
}
