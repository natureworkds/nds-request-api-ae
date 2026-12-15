import { fail, isRecord } from '../foundation/diagnostics.js';
import { inputSchema, inputPointer } from './generator-input-schema.js';

export const isIdempotencyHeader = (/** @type {Record<string,unknown>} */ value) =>
  value.in === 'header' && String(value.name).toLowerCase() === 'idempotency-key';
/** Managed credential-like slot: avoid a second required host argument, retain string constraints.
 * @param {Record<string,unknown>} spec
 * @param {ReturnType<import('../model/api-model.js').operations>[number]} item
 * @param {string} sourceId
 */
export function idempotencyHeader(spec, item, sourceId) {
  const parameter = item.parameters.find(isIdempotencyHeader);
  if (!parameter) return undefined;
  const bad = () =>
    fail('GENERATION_PARAMETER_UNSUPPORTED', 'Idempotency-Key 注入槽只支持 simple 字符串 schema；不能静默丢弃约束。', {
      sourceId,
      pointer: inputPointer(item) + '/parameters',
      stage: 'generation'
    });
  if (parameter.content || (parameter.style !== undefined && parameter.style !== 'simple')) bad();
  const schema = inputSchema(spec, parameter.schema, sourceId);
  const assertions = new Set(['type', 'minLength', 'maxLength', 'enum', 'const', 'pattern']);
  const annotations = new Set([
    'title',
    'description',
    'format',
    'default',
    'example',
    'examples',
    'deprecated',
    'readOnly',
    'writeOnly',
    'nullable',
    '$schema',
    '$id',
    '$comment',
    'xml',
    'externalDocs'
  ]);
  if (Object.keys(schema).some(key => !assertions.has(key) && !annotations.has(key) && !key.startsWith('x-'))) bad();
  if (schema.type !== undefined && schema.type !== 'string') bad();
  for (const key of ['minLength', 'maxLength'])
    if (schema[key] !== undefined && (!Number.isSafeInteger(schema[key]) || Number(schema[key]) < 0)) bad();
  if (
    schema.enum !== undefined &&
    (!Array.isArray(schema.enum) || schema.enum.some(value => typeof value !== 'string'))
  )
    bad();
  if (schema.const !== undefined && typeof schema.const !== 'string') bad();
  if (schema.pattern !== undefined) {
    if (typeof schema.pattern !== 'string') bad();
    try {
      new RegExp(String(schema.pattern), 'u');
    } catch {
      bad();
    }
  }
  return {
    required: parameter.required === true,
    ...Object.fromEntries(Object.entries(schema).filter(([key]) => assertions.has(key)))
  };
}
