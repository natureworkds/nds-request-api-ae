import { fail, isRecord, escapePointer } from '../foundation/diagnostics.js';
import { resolvedObject } from '../model/api-model.js';
import {
  inputSchema,
  inputType,
  inputShape,
  collectionShape,
  inputPointer,
  formSchema
} from './generator-input-schema.js';

/** @param {Record<string,unknown>} content */
export function preferredRequestMedia(content) {
  const score = (/** @type {string} */ value) =>
    /(?:^application\/json$|\+json$)/u.test(value.toLowerCase())
      ? 0
      : value === 'application/x-www-form-urlencoded'
        ? 1
        : value === 'multipart/form-data'
          ? 2
          : value.startsWith('text/')
            ? 3
            : 4;
  return Object.keys(content).sort((a, b) => score(a) - score(b) || (a < b ? -1 : a > b ? 1 : 0))[0] ?? '';
}
/** @param {string} value */
const jsonMedia = value => /(?:^application\/json$|\+json$)/u.test(value.split(';', 1)[0]?.trim().toLowerCase() ?? '');

/** @param {Record<string,unknown>} spec @param {unknown} definition @param {unknown} encoding
 * @param {string} sourceId @param {string} pointer @param {boolean} multipart
 */
function fieldPlan(spec, definition, encoding, sourceId, pointer, multipart) {
  const schema = inputSchema(spec, definition, sourceId);
  const type = inputType(schema);
  const item = type === 'array' ? inputSchema(spec, schema.items, sourceId) : schema;
  const itemType = inputType(item);
  const config = isRecord(encoding) ? encoding : {};
  const binary =
    item.format === 'binary' ||
    (typeof item.contentMediaType === 'string' &&
      !item.contentEncoding &&
      !jsonMedia(item.contentMediaType) &&
      !item.contentMediaType.startsWith('text/'));
  const byte = item.format === 'byte' || item.contentEncoding === 'base64';
  if (type === 'array' && itemType === 'array')
    fail('GENERATION_ENCODING_UNSUPPORTED', '嵌套表单数组没有已验证编码。', { sourceId, pointer, stage: 'generation' });
  const styleMode = !multipart && ['style', 'explode', 'allowReserved'].some(key => Object.hasOwn(config, key));
  const style = config.style ?? 'form';
  const explode = config.explode ?? style === 'form';
  if (
    styleMode &&
    (!['form', 'spaceDelimited', 'pipeDelimited', 'deepObject'].includes(String(style)) ||
      (style === 'deepObject' && (type !== 'object' || explode !== true)) ||
      (['spaceDelimited', 'pipeDelimited'].includes(String(style)) &&
        (!['array', 'object'].includes(type ?? '') || explode !== false)))
  )
    fail('GENERATION_ENCODING_UNSUPPORTED', '表单style/explode组合未定义或不支持。', {
      sourceId,
      pointer,
      stage: 'generation'
    });
  const headers = isRecord(config.headers) ? config.headers : {};
  if (multipart && Object.keys(headers).some(name => name.toLowerCase() !== 'content-type'))
    fail('GENERATION_ENCODING_UNSUPPORTED', '浏览器FormData不能设置自定义分部头。', {
      sourceId,
      pointer: pointer + '/headers',
      stage: 'generation'
    });
  if ((multipart && byte) || (!multipart && binary))
    fail(
      'GENERATION_ENCODING_UNSUPPORTED',
      multipart
        ? 'multipart的base64/Content-Transfer-Encoding没有已验证适配。'
        : 'urlencoded不接受原始Blob；请声明base64文本或改用multipart。',
      { sourceId, pointer, stage: 'generation' }
    );
  const contentType =
    typeof config.contentType === 'string'
      ? config.contentType
      : binary
        ? 'application/octet-stream'
        : itemType === 'object'
          ? 'application/json'
          : 'text/plain';
  if (!styleMode && !binary && !byte && !jsonMedia(contentType) && !contentType.toLowerCase().startsWith('text/plain'))
    fail('GENERATION_ENCODING_UNSUPPORTED', '此字段媒体不能从结构化值自动编码；请使用已序列化文本或二进制声明。', {
      sourceId,
      pointer: pointer + '/contentType',
      stage: 'generation'
    });
  if (!styleMode && !binary && !jsonMedia(contentType) && itemType === 'object')
    fail('GENERATION_ENCODING_UNSUPPORTED', '对象字段需要JSON媒体或显式style，不能自动转成普通文本。', {
      sourceId,
      pointer,
      stage: 'generation'
    });
  return {
    ...collectionShape(spec, schema, sourceId),
    itemNullable: inputShape(item).nullable,
    binary,
    contentType,
    mode: styleMode ? 'style' : jsonMedia(contentType) ? 'json' : binary ? 'binary' : 'text',
    ...(styleMode ? { style, explode, allowReserved: config.allowReserved === true } : {}),
    explicitContentType: Object.hasOwn(config, 'contentType')
  };
}

/** @param {Record<string,unknown>} spec @param {ReturnType<import('../model/api-model.js').operations>[number]} item @param {string} sourceId */
export function requestBodyPlan(spec, item, sourceId) {
  if (item.operation.requestBody === undefined) return undefined;
  const requestBody = resolvedObject(spec, item.operation.requestBody, sourceId);
  const content = isRecord(requestBody.content) ? requestBody.content : {};
  const mediaType = preferredRequestMedia(content);
  const base = mediaType.toLowerCase();
  const pointer = inputPointer(item) + '/requestBody/content/' + escapePointer(mediaType);
  if (
    !mediaType ||
    mediaType.includes(';') ||
    Object.keys(content).filter(key => key.toLowerCase() === base).length > 1 ||
    base.includes('*')
  )
    fail('GENERATION_MEDIA_UNSUPPORTED', '请求媒体必须有可确定的具体编码，参数化/重复/通配请求媒体尚不支持。', {
      sourceId,
      pointer,
      stage: 'generation'
    });
  const selected = isRecord(content[mediaType]) ? content[mediaType] : {};
  const kind =
    base === 'application/x-www-form-urlencoded'
      ? 'form'
      : base === 'multipart/form-data'
        ? 'multipart'
        : jsonMedia(base)
          ? 'json'
          : base.startsWith('text/') || base.endsWith('/xml') || base.endsWith('+xml')
            ? 'text'
            : 'binary';
  const body = { mediaType, kind, required: requestBody.required === true };
  if (!['form', 'multipart'].includes(kind)) {
    if (isRecord(selected.encoding) && Object.keys(selected.encoding).length)
      fail('GENERATION_ENCODING_UNSUPPORTED', 'encoding仅适用于表单媒体，不能用于此请求体。', {
        sourceId,
        pointer: pointer + '/encoding',
        stage: 'generation'
      });
    return body;
  }
  const schema = formSchema(spec, selected.schema, sourceId, pointer + '/schema');
  if (inputType(schema) !== 'object')
    fail('GENERATION_ENCODING_UNSUPPORTED', '表单顶层必须是对象。', { sourceId, pointer, stage: 'generation' });
  const properties = isRecord(schema.properties) ? schema.properties : {};
  const encoding = isRecord(selected.encoding) ? selected.encoding : {};
  for (const key of Object.keys(encoding))
    if (!Object.hasOwn(properties, key))
      fail('GENERATION_ENCODING_UNSUPPORTED', 'encoding字段没有对应的已声明表单属性。', {
        sourceId,
        pointer: pointer + '/encoding/' + escapePointer(key),
        stage: 'generation'
      });
  const fields = Object.fromEntries(
    Object.entries(properties).map(([key, value]) => [
      key,
      {
        ...fieldPlan(
          spec,
          value,
          encoding[key],
          sourceId,
          Object.hasOwn(encoding, key) ? pointer + '/encoding/' + escapePointer(key) : pointer + '/schema',
          kind === 'multipart'
        ),
        required: Array.isArray(schema.required) && schema.required.includes(key)
      }
    ])
  );
  for (const key of Array.isArray(schema.required) ? schema.required : [])
    if (typeof key !== 'string' || !Object.hasOwn(fields, key))
      fail('GENERATION_ENCODING_UNSUPPORTED', '必填表单字段缺少可编译定义。', {
        sourceId,
        pointer,
        stage: 'generation'
      });
  const additional = isRecord(schema.additionalProperties)
    ? fieldPlan(spec, schema.additionalProperties, {}, sourceId, pointer + '/schema', kind === 'multipart')
    : undefined;
  return { ...body, fields, ...(additional ? { additional } : {}) };
}
