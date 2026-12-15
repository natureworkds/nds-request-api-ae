import { createHash } from 'node:crypto';
import { fail, isRecord } from '../foundation/diagnostics.js';
import { resolvedObject } from '../model/api-model.js';
import { isIgnoredHeader } from './generator-parameters.js';
import { inputPointer } from './generator-input-schema.js';
import { idempotencyHeader, isIdempotencyHeader } from './generator-idempotency.js';

/** Hoist request schemas so selecting one request codec does not discard the
 * models of other media. Only the private Orval view is changed.
 * @param {Record<string,unknown>} view @param {ReturnType<import('../model/api-model.js').operations>} items @param {string} sourceId
 */
export function prepareInputView(view, items, sourceId) {
  const idempotency = new Map();
  const components = isRecord(view.components) ? view.components : {};
  const schemas = isRecord(components.schemas) ? components.schemas : {};
  components.schemas = schemas;
  view.components = components;
  for (const item of items) {
    const managed = idempotencyHeader(view, item, sourceId);
    if (managed) idempotency.set(item.identity, managed);
    item.parameters = item.parameters.filter(
      parameter => !isIgnoredHeader(parameter) && !isIdempotencyHeader(parameter)
    );
    item.operation.parameters = item.parameters.map(parameter => {
      if (!isRecord(parameter.content)) return parameter;
      const entries = Object.values(parameter.content);
      if (entries.length !== 1 || !isRecord(entries[0]))
        fail('GENERATION_PARAMETER_UNSUPPORTED', '参数content必须声明单一媒体。', {
          sourceId,
          pointer: inputPointer(item) + '/parameters',
          stage: 'generation'
        });
      const { content: _, ...copy } = parameter;
      return { ...copy, schema: entries[0].schema ?? {} };
    });
    if (item.operation.requestBody === undefined) continue;
    const body = resolvedObject(view, item.operation.requestBody, sourceId);
    const content = isRecord(body.content) ? body.content : {};
    for (const [media, value] of Object.entries(content)) {
      if (
        !isRecord(value) ||
        !isRecord(value.schema) ||
        (typeof value.schema.$ref === 'string' && Object.keys(value.schema).length === 1)
      )
        continue;
      const name =
        'NdsRequest' +
        createHash('sha256')
          .update(item.identity + '\0' + media)
          .digest('hex')
          .slice(0, 12);
      if (Object.hasOwn(schemas, name))
        fail('GENERATION_NAME_CONFLICT', '请求模型派生名与已有模型冲突。', { sourceId, stage: 'generation' });
      schemas[name] = value.schema;
      value.schema = { $ref: '#/components/schemas/' + name };
    }
    item.operation.requestBody = body;
  }
  for (const item of items) delete item.pathItem.parameters;
  return idempotency;
}
