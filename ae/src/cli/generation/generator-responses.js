import { fail } from '../foundation/diagnostics.js';

/** @param {string} key @param {number} status */
function matches(key, status) {
  return key === String(status) || key.toUpperCase() === `${Math.floor(status / 100)}XX`;
}

/** Preserve status correlation using actual Orval schema types and AE's selected decoder.
 * @param {import('@orval/core').GeneratorVerbOptions} verb
 * @param {ReturnType<import('./generator-metadata.js').operationMetadata>} metadata @param {string} method
 */
export function responseTypes(verb, metadata, method) {
  const declarations = [...verb.response.types.success, ...verb.response.types.errors];
  /** @param {number} status */
  function effective(status) {
    const keys = Object.keys(metadata.responses);
    const key =
      keys.find(key => key === String(status)) ??
      keys.find(key => matches(key, status)) ??
      keys.find(key => key === 'DEFAULT');
    if (!key) return undefined;
    if (method === 'HEAD' || status === 204 || status === 205) return [{ body: 'void', data: 'void' }];
    const candidates = declarations.filter(value => value.key.toUpperCase() === key);
    const values = (metadata.responses[key] ?? []).map(media => {
      const kind = status >= 200 && status < 300 && metadata.responseType ? metadata.responseType : media.kind;
      if (kind === 'void') return { body: 'void', data: 'void' };
      if (kind === 'blob') return { body: 'Blob', data: 'Blob' };
      if (kind === 'text') return { body: 'string', data: 'string' };
      if (media.kind !== 'json') return { body: 'unknown', data: 'unknown' };
      const declared = candidates.find(value => value.contentType?.toLowerCase() === media.mediaType);
      if (!declared?.value)
        fail('GENERATION_RESPONSE_UNSUPPORTED', 'Orval没有给出此状态/媒体的准确类型，不能用另一媒体的类型代替。', {
          stage: 'generation'
        });
      const selector = status >= 200 && status < 300 ? media.projection?.selector : undefined;
      return {
        body: declared.value,
        data: selector ? `ProjectionData<${declared.value},${JSON.stringify(selector)}>` : declared.value
      };
    });
    return values;
  }
  /** @type {Map<string,{body:string,data:string,statuses:number[]}>} */
  const success = new Map();
  /** @type {Map<string,number[]>} */
  const errors = new Map();
  for (let status = 100; status <= 599; status++) {
    const values = effective(status);
    if (!values?.length) continue;
    if (status >= 200 && status < 300)
      for (const value of values) {
        const key = JSON.stringify(value),
          entry = success.get(key) ?? { ...value, statuses: [] };
        if (!entry.statuses.includes(status)) entry.statuses.push(status);
        success.set(key, entry);
      }
    else {
      const value = [...new Set(values.map(item => item.body))].join('|'),
        statuses = errors.get(value) ?? [];
      statuses.push(status);
      errors.set(value, statuses);
    }
  }
  return {
    success: [...success.values()]
      .map(({ body, data, statuses }) => `HttpResult<${body},${data},${statuses.join('|')}>`)
      .join('|'),
    errors: [...errors].map(([value, statuses]) => `Record<${statuses.join('|')},${value}>`).join('&') || '{}',
    statuses: [...new Set([...success.values()].flatMap(value => value.statuses))].sort((a, b) => a - b),
    errorStatuses: [...errors.values()].flat().sort((a, b) => a - b)
  };
}
