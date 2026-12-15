import { isRecord } from '../foundation/diagnostics.js';
import { resolvePointer } from '../model/schema-walk.js';
const allTypes = ['null', 'object', 'array', 'string', 'number', 'integer', 'boolean'];
const dynamic = [
  'if',
  'then',
  'else',
  'not',
  'patternProperties',
  'dependentSchemas',
  'unevaluatedProperties',
  '$dynamicRef',
  '$recursiveRef'
];
/** @typedef {Record<string,unknown>[]} Branch */
/** Conjunctive branches preserve allOf constraints instead of overwriting properties.
 * Only path-relevant structure is expanded; recursive child schemas are resolved on demand.
 * @param {Record<string,unknown>} spec @param {string} sourceId
 * @param {(code:string,message:string)=>never} error
 */
export function schemaAnalysis(spec, sourceId, error) {
  let remaining = 8192;
  const modern = String(spec.openapi).startsWith('3.1');
  /** @param {unknown} input @param {number} [depth] @param {Set<string>} [seen] @returns {Branch[]} */
  function expand(input, depth = 0, seen = new Set()) {
    if (--remaining < 0 || depth > 48) return error('UNWRAP_UNSUPPORTED', '投影schema分析超出有限预算。');
    if (input === false) return [];
    if (input === true) return [[{}]];
    if (!isRecord(input)) return error('UNWRAP_UNSUPPORTED', '投影位置没有可解释的schema。');
    if (typeof input.$ref === 'string') {
      const prefix = `urn:nds-api:source:${sourceId}`;
      const ref = input.$ref.startsWith(prefix + '#') ? input.$ref.slice(prefix.length) : input.$ref;
      if (!ref.startsWith('#') || seen.has(ref)) return error('UNWRAP_UNSUPPORTED', '投影当前层的引用循环或不可解析。');
      const target = resolvePointer(spec, ref);
      if (target === undefined) return error('UNWRAP_UNSUPPORTED', '投影引用目标不存在。');
      const { $ref: _, ...siblings } = input;
      return expand(modern ? { allOf: [target, siblings] } : target, depth + 1, new Set([...seen, ref]));
    }
    const { allOf, oneOf, anyOf, ...base } = input;
    let result = [[base]];
    const groups = [
      ...(Array.isArray(allOf) ? allOf.map(value => [value]) : []),
      ...(Array.isArray(oneOf) ? [oneOf] : []),
      ...(Array.isArray(anyOf) ? [anyOf] : [])
    ];
    for (const group of groups) {
      const alternatives = group.flatMap(value => expand(value, depth + 1, seen));
      if (result.length * alternatives.length > 128)
        return error('UNWRAP_UNSUPPORTED', '投影组合分支超过候选128条上限。');
      result = result.flatMap(a => alternatives.map(b => [...a, ...b]));
    }
    return result.filter(branch => types(branch).length);
  }
  /** @param {Branch} branch */
  function types(branch) {
    let result = [...allTypes];
    for (const schema of branch) {
      let permitted = Array.isArray(schema.type)
        ? schema.type.map(String)
        : typeof schema.type === 'string'
          ? [schema.type]
          : allTypes;
      if (permitted.includes('number')) permitted = [...permitted, 'integer'];
      if (!modern && typeof schema.type === 'string' && schema.nullable === true) permitted = [...permitted, 'null'];
      result = result.filter(type => permitted.includes(type));
      const enumeration = schema.enum;
      if (Array.isArray(enumeration))
        result = result.filter(type =>
          enumeration.some(value =>
            value === null
              ? type === 'null'
              : Array.isArray(value)
                ? type === 'array'
                : typeof value === type || (type === 'integer' && Number.isInteger(value))
          )
        );
      if (Object.hasOwn(schema, 'const')) {
        const value = schema.const;
        result = result.filter(type =>
          value === null
            ? type === 'null'
            : Array.isArray(value)
              ? type === 'array'
              : typeof value === type || (type === 'integer' && Number.isInteger(value))
        );
      }
    }
    return result;
  }
  /** @param {Branch} branch */
  const uncertain = branch => branch.some(schema => dynamic.some(key => Object.hasOwn(schema, key)));
  /** @param {Branch} branch @param {string} key */
  function property(branch, key) {
    const declared = branch.filter(schema => isRecord(schema.properties) && Object.hasOwn(schema.properties, key));
    if (!declared.length) return undefined;
    const values = declared.map(schema => /** @type {Record<string,unknown>} */ (schema.properties)[key]);
    if (!modern && values.some(value => expand(value).some(branch => branch.some(schema => schema.writeOnly === true))))
      return undefined;
    for (const schema of branch) {
      if (isRecord(schema.properties) && Object.hasOwn(schema.properties, key)) continue;
      if (schema.additionalProperties === false)
        return error('UNWRAP_UNSUPPORTED', 'allOf封闭对象禁止另一个分支声明的所选属性。');
      if (isRecord(schema.additionalProperties)) values.push(schema.additionalProperties);
    }
    const required = branch.some(schema => Array.isArray(schema.required) && schema.required.includes(key));
    return { schema: { allOf: values }, optional: !required };
  }
  /** @param {Branch[]} branches @param {readonly string[]} keys @returns {boolean|null} */
  function hasProperties(branches, keys) {
    let unknown = false,
      objects = 0;
    for (const branch of branches) {
      const nonNull = types(branch).filter(type => type !== 'null');
      if (!nonNull.length) continue;
      if (uncertain(branch)) {
        unknown = true;
        continue;
      }
      if (nonNull.some(type => type !== 'object')) return false;
      objects++;
      for (const key of keys) if (!property(branch, key)) return false;
    }
    return unknown ? null : objects > 0;
  }
  return { expand, types, uncertain, property, hasProperties, error };
}
