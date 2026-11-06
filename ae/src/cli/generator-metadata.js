import { fail, isRecord, escapePointer } from './diagnostics.js';
import { resolvedObject } from './api-model.js';

/** @param {string} media @param {unknown} schema */
export function mediaKind(media, schema) {
  media = media.toLowerCase();
  if ((media === '*/*' && schema !== undefined) || /(?:^application\/json$|\+json$)/u.test(media)) return 'json';
  if (media.startsWith('text/') || media.endsWith('/xml') || media.endsWith('+xml')) return 'text';
  return 'blob';
}
/** @param {Record<string,unknown>} content */
export function preferredMedia(content) {
  return Object.keys(content).sort((a, b) => score(a) - score(b) || a.localeCompare(b))[0] ?? '';
}
/** @param {string} value */
function score(value) {
  return /(?:json$|\+json$)/u.test(value) ? 0 : value === '*/*' ? 1 : value.startsWith('text/') ? 2 : 3;
}

/** @param {Record<string,unknown>} spec @param {ReturnType<import('./api-model.js').operations>[number]} item @param {import('./source-config.js').SourceConfig} source */
export function operationMetadata(spec, item, source) {
  const operation = item.operation;
  const security = operation.security ?? spec.security;
  /** @type {unknown[] | undefined} */
  let requirements;
  if (security !== undefined) {
    if (!Array.isArray(security))
      fail('GENERATION_SECURITY_INVALID', 'security 必须是标准 AND/OR 数组。', { sourceId: source.id });
    const components = isRecord(spec.components) ? spec.components : {};
    const schemes = isRecord(components.securitySchemes) ? components.securitySchemes : {};
    requirements =
      security.length === 0
        ? [[]]
        : security.map(branch => {
            if (!isRecord(branch))
              fail('GENERATION_SECURITY_INVALID', 'security 分支必须是对象。', { sourceId: source.id });
            return Object.entries(branch).map(([name, scopes]) => {
              if (!Object.hasOwn(schemes, name))
                fail('GENERATION_SECURITY_INVALID', 'security 引用了未声明的 scheme。', { sourceId: source.id });
              const original = resolvedObject(spec, schemes[name], source.id);
              /** @type {Record<string,unknown>} */
              const scheme = { type: original.type };
              for (const field of ['scheme', 'bearerFormat', 'in', 'name', 'openIdConnectUrl'])
                if (original[field] !== undefined) scheme[field] = original[field];
              return {
                key: `${source.id}:source:${source.id}:${name}`,
                name,
                documentId: `source:${source.id}`,
                scheme,
                scopes
              };
            });
          });
  }
  /** @type {Record<string,{mediaType:string,kind:string}[]>} */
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
          return { mediaType: normalizedType, kind: mediaKind(mediaType, selected.schema) };
        })
      : [{ mediaType: '', kind: 'void' }];
  }
  const requestBody =
    operation.requestBody === undefined ? undefined : resolvedObject(spec, operation.requestBody, source.id);
  const content = isRecord(requestBody?.content) ? requestBody.content : {};
  const mediaType = preferredMedia(content);
  const selected = isRecord(content[mediaType]) ? content[mediaType] : {};
  if (isRecord(selected.encoding) && Object.keys(selected.encoding).length)
    fail('GENERATION_ENCODING_UNSUPPORTED', '此媒体的 encoding 尚无已验证适配；拒绝生成错误参数搬运。', {
      sourceId: source.id
    });
  const body = requestBody
    ? {
        mediaType,
        kind:
          mediaType === 'application/x-www-form-urlencoded'
            ? 'form'
            : mediaType === 'multipart/form-data'
              ? 'multipart'
              : mediaKind(mediaType, selected.schema) === 'blob'
                ? 'binary'
                : mediaKind(mediaType, selected.schema),
        required: requestBody.required === true
      }
    : undefined;
  const policy = source.operationPolicy[item.identity];
  return { requirements, responses, body, authPolicy: policy?.auth, responseType: policy?.responseType };
}

/** @param {ReturnType<import('./api-model.js').operations>[number]} item @param {import('@orval/core').GeneratorVerbOptions} verb @param {string} sourceId */
export function parameterExpression(item, verb, sourceId) {
  const variables = [...verb.route.matchAll(/\$\{([^}]+)\}/gu)].map(match => match[1]);
  const pathNames = [...item.route.matchAll(/\{([^}]+)\}/gu)].map(match => match[1]);
  return (
    '[' +
    item.parameters
      .map(parameter => {
        if (!['path', 'query', 'header'].includes(String(parameter.in)))
          fail('GENERATION_PARAMETER_UNSUPPORTED', '参数位置没有已验证的生成适配。', { sourceId });
        if (parameter.allowReserved === true || parameter.content !== undefined)
          fail('GENERATION_PARAMETER_UNSUPPORTED', '此参数的 allowReserved/content 编码尚未验通。', { sourceId });
        const pathVariable = variables[pathNames.indexOf(String(parameter.name))];
        const index =
          parameter.in === 'path'
            ? verb.props.findIndex(prop => prop.name === pathVariable)
            : verb.props.findIndex(prop => prop.type === (parameter.in === 'query' ? 'queryParam' : 'header'));
        if (index === -1) fail('GENERATION_PARAMETER_UNSUPPORTED', 'Orval 参数与原声明无法对应。', { sourceId });
        const value =
          parameter.in === 'path' ? `args[${index}]` : `args[${index}]?.[${JSON.stringify(parameter.name)}]`;
        const schema = isRecord(parameter.schema) ? parameter.schema : {};
        const descriptor = {
          name: parameter.name,
          in: parameter.in,
          required: parameter.required === true,
          ...(parameter.style === undefined ? {} : { style: parameter.style }),
          ...(parameter.explode === undefined ? {} : { explode: parameter.explode }),
          ...(typeof schema.minItems === 'number' ? { minItems: schema.minItems } : {})
        };
        return `{...${JSON.stringify(descriptor)},value:${value}}`;
      })
      .join(',') +
    ']'
  );
}
