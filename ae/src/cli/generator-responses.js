/** @param {string} key @param {number} status */
function matches(key, status) {
  return key === String(status) || key.toUpperCase() === `${Math.floor(status / 100)}XX`;
}

/** Preserve status correlation using actual Orval schema types and AE's selected decoder.
 * @param {import('@orval/core').GeneratorVerbOptions} verb
 * @param {ReturnType<import('./generator-metadata.js').operationMetadata>} metadata
 */
export function responseTypes(verb, metadata) {
  const declarations = [...verb.response.types.success, ...verb.response.types.errors];
  /** @param {number} status */
  function effective(status) {
    const keys = Object.keys(metadata.responses);
    const key =
      keys.find(key => key === String(status)) ??
      keys.find(key => matches(key, status)) ??
      keys.find(key => key === 'DEFAULT');
    if (!key) return undefined;
    const media = metadata.responses[key]?.[0];
    const kind = status >= 200 && status < 300 && metadata.responseType ? metadata.responseType : media?.kind;
    const candidates = declarations.filter(value => value.key.toUpperCase() === key);
    const declared =
      candidates.find(value => value.contentType === media?.mediaType) ??
      candidates.find(value => kind === 'json' && /json|\*\/\*/u.test(value.contentType ?? '')) ??
      candidates[0];
    const value =
      kind === 'void'
        ? 'void'
        : kind === 'blob'
          ? 'Blob'
          : kind === 'text'
            ? 'string'
            : media?.kind !== 'json'
              ? 'unknown'
              : (declared?.value ?? 'unknown');
    return value;
  }
  /** @type {Map<string,number[]>} */
  const success = new Map();
  /** @type {Map<string,number[]>} */
  const errors = new Map();
  for (let status = 100; status <= 599; status++) {
    const value = effective(status);
    if (!value) continue;
    const map = status >= 200 && status < 300 ? success : errors;
    const values = map.get(value) ?? [];
    values.push(status);
    map.set(value, values);
  }
  return {
    success: [...success].map(([value, statuses]) => `HttpResult<${value},${value},${statuses.join('|')}>`).join('|'),
    errors: [...errors].map(([value, statuses]) => `Record<${statuses.join('|')},${value}>`).join('&') || '{}',
    statuses: [...success.values()].flat().sort((a, b) => a - b),
    errorStatuses: [...errors.values()].flat().sort((a, b) => a - b)
  };
}
