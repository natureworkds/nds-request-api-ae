import { fail, isRecord, escapePointer } from '../foundation/diagnostics.js';
import { resolvedObject } from '../model/api-model.js';
import { requestBodyPlan } from './generator-body.js';
import { authenticationMetadata } from './generator-auth.js';

/** @param {string} media @param {unknown} schema */
export function mediaKind(media, schema) {
  media = media.toLowerCase();
  if ((media === '*/*' && schema !== undefined) || /(?:^application\/json$|\+json$)/u.test(media)) return 'json';
  if (media.startsWith('text/') || media.endsWith('/xml') || media.endsWith('+xml')) return 'text';
  return 'blob';
}
/** @param {Record<string,unknown>} spec @param {ReturnType<import('../model/api-model.js').operations>[number]} item @param {import('../sources/source-config.js').SourceConfig} source
 * @param {Record<string,unknown>} [canonical] @param {Record<string,import('../reports/report-types.js').Location>} [locations]
 * @param {Record<string,Record<string,import('../../client/core/projection/projection-types.js').ProjectionPlan>>} [plans] */
export function operationMetadata(spec, item, source, canonical = spec, locations, plans) {
  const operation = item.operation;
  const security = operation.security ?? spec.security;
  const requirements = authenticationMetadata(security, canonical, source, locations);
  /** @type {Record<string,{mediaType:string,kind:string,projection?:import('../../client/core/projection/projection-types.js').ProjectionPlan}[]>} */
  const responses = Object.create(null);
  const responseInput = isRecord(operation.responses) ? operation.responses : {};
  for (const [status, value] of Object.entries(responseInput)) {
    const response = resolvedObject(spec, value, source.id);
    const content = isRecord(response.content) ? response.content : {};
    const keys = Object.keys(content).sort();
    const normalized = new Set();
    responses[status.toUpperCase()] = keys.length
      ? keys.map(mediaType => {
          const normalizedType = mediaType.toLowerCase();
          if (mediaType.includes(';') || normalized.has(normalizedType))
            fail(
              'GENERATION_MEDIA_UNSUPPORTED',
              '响应媒体参数或大小写重复的媒体键尚无已验证适配，不能合并为一个类型。',
              {
                sourceId: source.id,
                stage: 'generation',
                pointer: `/paths/${escapePointer(item.route)}/${item.method.toLowerCase()}/responses/${escapePointer(status)}/content/${escapePointer(mediaType)}`
              }
            );
          normalized.add(normalizedType);
          const selected = isRecord(content[mediaType]) ? content[mediaType] : {};
          const projection = plans?.[status.toUpperCase()]?.[normalizedType];
          return {
            mediaType: normalizedType,
            kind: mediaKind(mediaType, selected.schema),
            ...(projection ? { projection } : {})
          };
        })
      : [{ mediaType: '', kind: 'void' }];
  }
  const body = requestBodyPlan(spec, item, source.id);
  const policy = source.operationPolicy[item.identity];
  return { requirements, responses, body, authPolicy: policy?.auth, responseType: policy?.responseType };
}
