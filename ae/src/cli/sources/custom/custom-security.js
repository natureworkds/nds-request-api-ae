import { fail, isRecord, escapePointer } from '../../foundation/diagnostics.js';
/** @typedef {import('./custom-types.js').Schema} Schema */

/** @param {Record<string, Schema>} schemes @param {string} sourceId */
export function securityChecker(schemes, sourceId) {
  /** @param {string} pointer @param {string} message @returns {never} */
  const invalid = (pointer, message) =>
    fail('CUSTOM_SECURITY_INVALID', message, { sourceId, stage: 'semantic', pointer });
  for (const [name, scheme] of Object.entries(schemes)) {
    const pointer = `/securitySchemes/${escapePointer(name)}`;
    if (
      scheme.bearerFormat !== undefined &&
      !(scheme.type === 'http' && typeof scheme.scheme === 'string' && scheme.scheme.toLowerCase() === 'bearer')
    )
      invalid(pointer, 'bearerFormat 只能用于 Bearer scheme。');
    if (scheme.type === 'apiKey') {
      if (typeof scheme.name !== 'string' || !scheme.name || /[\x00-\x1f\x7f]/u.test(scheme.name))
        invalid(pointer, 'API key 名称无效。');
      if (
        (scheme.in === 'header' || scheme.in === 'cookie') &&
        !/^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/u.test(String(scheme.name))
      )
        invalid(pointer, 'API key header/cookie 名称无效。');
    }
    const candidates = scheme.type === 'openIdConnect' ? [scheme.openIdConnectUrl] : [];
    if (isRecord(scheme.flows))
      for (const flow of Object.values(scheme.flows)) {
        if (isRecord(flow))
          for (const field of ['authorizationUrl', 'tokenUrl', 'refreshUrl'])
            if (flow[field] !== undefined) candidates.push(/** @type {string} */ (flow[field]));
      }
    for (const value of candidates) {
      try {
        const url = new URL(String(value), 'https://nds-api.invalid/');
        if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password)
          invalid(pointer, '认证端点必须为 HTTP(S) URL 或相对 URL，且不含用户信息。');
      } catch {
        invalid(pointer, '认证端点 URL 无效。');
      }
    }
  }
  /** @param {Record<string,string[]>[] | undefined} requirements @param {string} pointer */
  return function check(requirements, pointer) {
    for (const branch of requirements ?? [])
      for (const [name, scopes] of Object.entries(branch)) {
        const scheme = schemes[name];
        if (!Object.hasOwn(schemes, name) || !scheme) invalid(pointer, 'security 引用了未声明的 scheme。');
        if (scheme.type !== 'oauth2' && scheme.type !== 'openIdConnect' && scopes.length)
          invalid(pointer, '此 scheme 不接受 scope。');
        if (scheme.type === 'oauth2') {
          const declared = new Set();
          if (isRecord(scheme.flows))
            for (const flow of Object.values(scheme.flows))
              if (isRecord(flow) && isRecord(flow.scopes))
                for (const scope of Object.keys(flow.scopes)) declared.add(scope);
          if (scopes.some(scope => !declared.has(scope))) invalid(pointer, 'OAuth scope 未在 flows 中声明。');
        }
      }
  };
}
