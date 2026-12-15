import { fail, isRecord, escapePointer } from '../foundation/diagnostics.js';
import { resolvePointer } from '../model/schema-walk.js';
/** Preserve a security scheme's recorded original document before Orval transforms its private view.
 * @param {Record<string,unknown>} canonical @param {string} sourceId @param {string} name
 * @param {Record<string,import('../reports/report-types.js').Location>|undefined} locations
 */
function schemeAt(canonical, sourceId, name, locations) {
  let pointer = `/components/securitySchemes/${escapePointer(name)}`;
  let value = resolvePointer(canonical, '#' + pointer);
  const seen = new Set();
  while (isRecord(value) && typeof value.$ref === 'string') {
    if (seen.has(pointer))
      fail('GENERATION_SECURITY_INVALID', '认证 scheme 引用循环。', { sourceId, stage: 'generation' });
    seen.add(pointer);
    const prefix = `urn:nds-api:source:${sourceId}`;
    const reference = value.$ref.startsWith(prefix + '#') ? value.$ref.slice(prefix.length) : value.$ref;
    if (!reference.startsWith('#'))
      fail('GENERATION_SECURITY_INVALID', '认证 scheme 不是已冻结引用。', { sourceId, stage: 'generation' });
    pointer = decodeURIComponent(reference.slice(1));
    value = resolvePointer(canonical, reference);
  }
  if (!isRecord(value))
    fail('GENERATION_SECURITY_INVALID', 'security 引用了未声明的 scheme。', { sourceId, stage: 'generation' });
  const location = locations?.[pointer];
  if (pointer.startsWith('/x-nds-api-resources/') && !location)
    fail('GENERATION_SECURITY_LOCATION_MISSING', '外部认证 scheme 缺少原始来源记录。', {
      sourceId,
      stage: 'generation'
    });
  return { value, documentId: location?.documentId ?? `source:${sourceId}` };
}
/** @param {unknown} security @param {Record<string,unknown>} canonical
 * @param {import('../sources/source-config.js').SourceConfig} source
 * @param {Record<string,import('../reports/report-types.js').Location>|undefined} locations
 */
export function authenticationMetadata(security, canonical, source, locations) {
  if (security === undefined) return undefined;
  if (!Array.isArray(security))
    fail('GENERATION_SECURITY_INVALID', 'security 必须是标准 AND/OR 数组。', { sourceId: source.id });
  if (!security.length) return [[]];
  return security.map(branch => {
    if (!isRecord(branch)) fail('GENERATION_SECURITY_INVALID', 'security 分支必须是对象。', { sourceId: source.id });
    return Object.entries(branch).map(([name, scopes]) => {
      if (!Array.isArray(scopes) || scopes.some(scope => typeof scope !== 'string' || !scope))
        fail('GENERATION_SECURITY_INVALID', 'security scopes 必须是字符串数组。', { sourceId: source.id });
      const { value: original, documentId } = schemeAt(canonical, source.id, name, locations);
      /** @type {Record<string,unknown>} */
      const scheme = { type: original.type };
      for (const field of ['scheme', 'bearerFormat', 'in', 'name', 'openIdConnectUrl'])
        if (original[field] !== undefined) scheme[field] = original[field];
      return { key: `${source.id}:${documentId}:${name}`, name, documentId, scheme, scopes };
    });
  });
}
