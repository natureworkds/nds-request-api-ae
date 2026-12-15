import { fail, isRecord, escapePointer } from '../../foundation/diagnostics.js';

/** Prefer one useful contextual diagnostic to a union schema's branch errors.
 * @param {Record<string,unknown>} value @param {string} sourceId
 */
export function diagnoseStructure(value, sourceId) {
  /** @param {string} code @param {string} message @param {string} pointer @returns {never} */
  const invalid = (code, message, pointer) => fail(code, message, { sourceId, stage: 'structure', pointer });
  /** @param {unknown} node @param {string} pointer */
  function schemaRefs(node, pointer) {
    if (!isRecord(node)) return;
    if (typeof node.$ref === 'string' && !/^#\/schemas\/[A-Za-z_][A-Za-z0-9_.-]*$/u.test(node.$ref))
      invalid('CUSTOM_REF_UNSUPPORTED', '模型引用只接受 #/schemas/Name。', `${pointer}/$ref`);
    if (isRecord(node.properties))
      for (const [name, child] of Object.entries(node.properties))
        schemaRefs(child, `${pointer}/properties/${escapePointer(name)}`);
    for (const key of ['items', 'additionalProperties'])
      if (isRecord(node[key])) schemaRefs(node[key], `${pointer}/${key}`);
  }
  if (isRecord(value.schemas))
    for (const [name, schema] of Object.entries(value.schemas)) schemaRefs(schema, `/schemas/${escapePointer(name)}`);
  if (isRecord(value.operations))
    for (const [identity, operation] of Object.entries(value.operations)) {
      if (!isRecord(operation)) continue;
      const pointer = `/operations/${escapePointer(identity)}`;
      if (!isRecord(operation.responses) || !Object.keys(operation.responses).length)
        invalid('CUSTOM_RESPONSE_MISSING', 'operation 必须声明 responses。', `${pointer}/responses`);
      for (const [status, response] of Object.entries(operation.responses)) {
        const path = `${pointer}/responses/${escapePointer(status)}`;
        if (!/^[2-5]\d\d$/u.test(status))
          invalid('CUSTOM_RESPONSE_UNSUPPORTED', 'response 必须使用精确的 200–599 状态码。', path);
        if (isRecord(response)) {
          if (response.kind === 'json' && !isRecord(response.schema))
            invalid('CUSTOM_RESPONSE_MISSING', 'JSON response 必须声明 schema。', path);
          schemaRefs(response.schema, `${path}/schema`);
        }
      }
      if (isRecord(operation.body)) schemaRefs(operation.body.schema, `${pointer}/body/schema`);
      for (const key of ['pathParams', 'query', 'headers'])
        if (isRecord(operation[key]))
          for (const [name, parameter] of Object.entries(operation[key])) {
            const path = `${pointer}/${key}/${escapePointer(name)}`;
            const schema = key === 'pathParams' ? parameter : isRecord(parameter) ? parameter.schema : undefined;
            if (isRecord(schema)) {
              const allowed =
                key === 'query'
                  ? ['string', 'number', 'integer', 'boolean', 'array']
                  : ['string', 'number', 'integer', 'boolean'];
              if (typeof schema.type !== 'string' || !allowed.includes(schema.type))
                invalid('CUSTOM_PARAMETER_UNSUPPORTED', '参数只接受此位置支持的标量或一维数组。', path);
              schemaRefs(schema, `${path}/schema`);
            }
          }
    }
}
