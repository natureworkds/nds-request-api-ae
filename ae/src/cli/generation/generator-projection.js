import { isRecord, escapePointer } from '../foundation/diagnostics.js';
import { resolvedObject } from '../model/api-model.js';
import { mediaKind } from './generator-metadata.js';
import { compileProjection } from '../projection/unwrap-plan.js';
import { responseConfigPointer } from '../sources/source-response-config.js';
/** Root name follows the first direct ref and its recorded original location, never a generated name.
 * @param {unknown} schema @param {string} sourceId @param {Record<string,import('../reports/report-types.js').Location>|undefined} locations
 */
function rootName(schema, sourceId, locations) {
  if (!isRecord(schema) || typeof schema.$ref !== 'string') return undefined;
  const prefix = `urn:nds-api:source:${sourceId}`;
  const local = schema.$ref.startsWith(prefix + '#') ? schema.$ref.slice(prefix.length) : schema.$ref;
  if (!local.startsWith('#')) return undefined;
  const pointer = decodeURIComponent(local.slice(1));
  const original = locations?.[pointer]?.pointer ?? pointer;
  const match = /^\/(?:components\/schemas|definitions|schemas)\/([^/]+)$/u.exec(original);
  return match?.[1]?.replaceAll('~1', '/').replaceAll('~0', '~');
}
/** @param {Record<string,unknown>} spec @param {ReturnType<import('../model/api-model.js').operations>[number]} item
 * @param {import('../sources/source-config.js').SourceConfig} source @param {Record<string,import('../reports/report-types.js').Location>|undefined} locations
 */
export function operationProjections(spec, item, source, locations) {
  const rules = /** @type {Record<string,unknown>[]} */ (source.response?.unwrap ?? []);
  /** @type {Record<string,Record<string,import('../../client/core/projection/projection-types.js').ProjectionPlan>>} */
  const plans = Object.create(null);
  const diagnostics = [];
  const responses = isRecord(item.operation.responses) ? item.operation.responses : {};
  for (const [status, value] of Object.entries(responses)) {
    const statusKey = status.toUpperCase();
    if (!/^2(?:\d\d|XX)$/u.test(statusKey) && statusKey !== 'DEFAULT') continue;
    const response = resolvedObject(spec, value, source.id);
    const content = isRecord(response.content) ? response.content : {};
    for (const [media, entry] of Object.entries(Object.keys(content).length ? content : { '': {} })) {
      const schema = isRecord(entry) ? entry.schema : undefined;
      const pointer = `/paths/${escapePointer(item.route)}/${item.method.toLowerCase()}/responses/${escapePointer(status)}/content/${escapePointer(media)}/schema`;
      const original = locations?.[pointer] ?? { documentId: `source:${source.id}`, pointer };
      const configPointer = responseConfigPointer(source.response) ?? '/response';
      const skipped =
        item.method === 'HEAD' ||
        ['204', '205'].includes(statusKey) ||
        mediaKind(media, schema) !== 'json' ||
        !media ||
        ['blob', 'void'].includes(String(source.operationPolicy[item.identity]?.responseType));
      const compiled = skipped
        ? { plan: undefined, selectedRule: null, shadowedRules: [], reason: 'non-applicable' }
        : rules.length
          ? compileProjection(
              spec,
              schema,
              rules,
              source.id,
              {
                pointer: configPointer,
                documentId: 'nds-api.config.json',
                suggestion: `检查规则及 ${item.identity} / ${statusKey} / ${media}；原规范 ${original.documentId}#${original.pointer}。`
              },
              rootName(schema, source.id, locations)
            )
          : { plan: undefined, selectedRule: null, shadowedRules: [], reason: 'identity-disabled' };
      if (compiled.plan) (plans[statusKey] ??= Object.create(null))[media.toLowerCase()] = compiled.plan;
      diagnostics.push({
        operationKey: item.identity,
        status: statusKey,
        mediaType: media.toLowerCase(),
        pointer,
        original,
        configPointer:
          compiled.selectedRule === null ? configPointer : `${configPointer}/unwrap/${compiled.selectedRule}`,
        ...compiled,
        plan: undefined
      });
    }
  }
  return { plans, diagnostics };
}
