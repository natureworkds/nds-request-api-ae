import { validator } from '@exodus/schemasafe';
import { fail, escapePointer, isRecord } from '../../foundation/diagnostics.js';
/** @typedef {import('./custom-types.js').Schema} Schema */
const groups = {
  object: ['properties', 'required', 'additionalProperties', 'minProperties', 'maxProperties'],
  array: ['items', 'minItems', 'maxItems', 'uniqueItems'],
  string: ['minLength', 'maxLength', 'pattern', 'format'],
  number: ['minimum', 'maximum', 'exclusiveMinimum', 'exclusiveMaximum', 'multipleOf']
};

/** Only schema-bearing edges are rewritten; example data never participates.
 * @param {Schema} schema @param {'components/schemas'|'$defs'} [prefix] @returns {Schema}
 */
export function rewriteCustomSchema(schema, prefix = 'components/schemas') {
  const result = structuredClone(schema);
  if (typeof result.$ref === 'string') result.$ref = result.$ref.replace(/^#\/schemas\//u, `#/${prefix}/`);
  if (isRecord(result.properties)) {
    for (const [key, child] of Object.entries(result.properties))
      result.properties[key] = rewriteCustomSchema(/** @type {Schema} */ (child), prefix);
  }
  for (const key of ['items', 'additionalProperties'])
    if (isRecord(result[key])) result[key] = rewriteCustomSchema(/** @type {Schema} */ (result[key]), prefix);
  return result;
}

/** @param {Record<string, Schema>} schemas @param {string} sourceId */
export function createSchemaChecker(schemas, sourceId) {
  const context = { sourceId, stage: 'semantic' };
  /** @type {Record<string, Schema>} */
  const definitions = Object.create(null);
  for (const [name, schema] of Object.entries(schemas)) definitions[name] = rewriteCustomSchema(schema, '$defs');
  /** @param {Schema} node @param {string} pointer @param {Set<string>} [aliases] */
  function check(node, pointer, aliases = new Set()) {
    const detail = { ...context, pointer };
    if (typeof node.$ref === 'string') {
      if (!node.$ref.startsWith('#/schemas/'))
        fail('CUSTOM_REF_UNSUPPORTED', '自定义定义只接受 #/schemas/Name 引用。', detail);
      const name = node.$ref.slice('#/schemas/'.length);
      const target = schemas[name];
      if (!Object.hasOwn(schemas, name) || !target) fail('CUSTOM_REF_UNRESOLVED', '引用的模型不存在。', detail);
      if (aliases.has(name)) fail('CUSTOM_REF_UNRESOLVED', '纯引用别名链不能形成循环。', detail);
      if (typeof target.$ref === 'string')
        check(target, `/schemas/${escapePointer(name)}`, new Set([...aliases, name]));
      return;
    }
    const type = Array.isArray(node.type) ? node.type[0] : node.type;
    if (node.readOnly === true && node.writeOnly === true)
      fail('CUSTOM_SCHEMA_INVALID', 'readOnly 和 writeOnly 不能同时为 true。', detail);
    for (const [kind, keywords] of Object.entries(groups))
      for (const keyword of keywords) {
        if (node[keyword] !== undefined && type !== kind && !(kind === 'number' && type === 'integer'))
          fail('CUSTOM_SCHEMA_INVALID', `关键词 ${keyword} 不适用于声明的类型。`, detail);
      }
    if (type === 'array' && !isRecord(node.items)) fail('CUSTOM_SCHEMA_INVALID', 'array 必须声明 items。', detail);
    const properties = isRecord(node.properties) ? node.properties : {};
    if (
      Array.isArray(node.required) &&
      node.required.some(key => typeof key !== 'string' || !Object.hasOwn(properties, key))
    )
      fail('CUSTOM_SCHEMA_INVALID', 'required 必须指向已声明的 properties。', detail);
    for (const [min, max] of [
      ['minItems', 'maxItems'],
      ['minLength', 'maxLength'],
      ['minProperties', 'maxProperties']
    ]) {
      if (min && max && typeof node[min] === 'number' && typeof node[max] === 'number' && node[min] > node[max])
        fail('CUSTOM_SCHEMA_INVALID', '约束的下界大于上界。', detail);
    }
    const lower = Math.max(
      typeof node.minimum === 'number' ? node.minimum : -Infinity,
      typeof node.exclusiveMinimum === 'number' ? node.exclusiveMinimum : -Infinity
    );
    const upper = Math.min(
      typeof node.maximum === 'number' ? node.maximum : Infinity,
      typeof node.exclusiveMaximum === 'number' ? node.exclusiveMaximum : Infinity
    );
    if (
      lower > upper ||
      (lower === upper && (node.exclusiveMinimum === lower || node.exclusiveMaximum === upper)) ||
      (type === 'integer' && Math.ceil(lower) > Math.floor(upper))
    )
      fail('CUSTOM_SCHEMA_INVALID', '数值约束形成空值域。', detail);
    if (typeof node.pattern === 'string') {
      try {
        new RegExp(node.pattern, 'u');
      } catch {
        fail('CUSTOM_SCHEMA_INVALID', 'pattern 不是有效的正则表达式。', detail);
      }
    }
    for (const [name, child] of Object.entries(properties))
      check(/** @type {Schema} */ (child), `${pointer}/properties/${escapePointer(name)}`);
    for (const key of ['items', 'additionalProperties'])
      if (isRecord(node[key])) check(/** @type {Schema} */ (node[key]), `${pointer}/${key}`);
    const values = [
      ...(Array.isArray(node.enum) ? node.enum : []),
      ...(Object.hasOwn(node, 'default') ? [node.default] : []),
      ...(Array.isArray(node.examples) ? node.examples : [])
    ];
    if (values.length) {
      let validate;
      try {
        validate = validator(
          /** @type {import('@exodus/schemasafe').Schema} */ ({
            $schema: 'https://json-schema.org/draft/2020-12/schema',
            $defs: { ...definitions },
            ...rewriteCustomSchema(node, '$defs')
          }),
          { mode: 'lax' }
        );
      } catch {
        fail('CUSTOM_SCHEMA_INVALID', '模型注释值无法可靠校验。', detail);
      }
      for (const value of values)
        if (value === undefined || !validate(value))
          fail('CUSTOM_SCHEMA_INVALID', 'enum/default/examples 中的值不满足模型约束。', detail);
    }
  }
  return check;
}
