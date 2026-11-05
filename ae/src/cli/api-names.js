import { fail } from './diagnostics.js';
import { isSelectedOperation } from './api-model.js';
/** @typedef {{group:string,operation:string}} OperationName */
const forbidden = new Set([
  'then',
  'catch',
  'finally',
  'constructor',
  'prototype',
  '__proto__',
  'toString',
  'valueOf',
  'hasOwnProperty',
  'isPrototypeOf',
  'propertyIsEnumerable',
  '$meta',
  '$sources'
]);
const identifier = /^[A-Za-z_$][A-Za-z0-9_$]*$/u;
/** @param {string} value */
export const isGeneratedIdentifier = value => identifier.test(value) && !forbidden.has(value);

/** @param {string} value */
export function namespace(value) {
  const [first = '', ...rest] = value.split(/[-_]/u);
  return (
    first.charAt(0).toLowerCase() +
    first.slice(1) +
    rest.map(part => part.charAt(0).toUpperCase() + part.slice(1)).join('')
  );
}
/** @param {string} value @param {string} sourceId */
function valid(value, sourceId) {
  if (!isGeneratedIdentifier(value))
    fail('GENERATION_NAME_INVALID', '生成名字无效或命中保留键；请配置显式别名。', { sourceId });
  return value;
}
/** @param {string} route */
function pathGroup(route) {
  return (
    route
      .split('/')
      .find(
        part =>
          part &&
          !/^\{.*\}$/u.test(part) &&
          !/^(api|rest|open|internal|latest|v[1-9])$/u.test(part) &&
          identifier.test(namespace(part))
      ) ?? 'default'
  );
}
/** @param {string} value */
function title(value) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}
/** @param {string} method @param {string} route @param {string[]} groupPaths */
function derived(method, route, groupPaths) {
  const paths = [...new Set(groupPaths)].map(value => value.split('/').filter(Boolean));
  let prefix = 0;
  if (paths.length > 1)
    while (paths[0]?.[prefix] && paths.every(parts => parts[prefix] === paths[0]?.[prefix])) prefix++;
  return (
    method.toLowerCase() +
    route
      .split('/')
      .filter(Boolean)
      .slice(prefix)
      .map(part => (/^\{.*\}$/u.test(part) ? 'By' + title(part.slice(1, -1)) : part.split('-').map(title).join('')))
      .join('')
  );
}

/** Resolve G from explicit aliases, adopted N, and derived D. Never writes any baseline.
 * @param {ReturnType<import('./api-model.js').operations>} items
 * @param {import('./source-config.js').SourceConfig} source
 * @param {Record<string,OperationName>} [adopted]
 * @param {{acceptRenames?:boolean,acceptMoves?:boolean}} [accept]
 */
export function resolveNames(items, source, adopted = {}, accept = {}) {
  const usedAliases = new Set();
  const usedGroups = new Set();
  const identities = new Set(items.map(item => item.identity));
  for (const key of [...Object.keys(source.operationAliases), ...Object.keys(source.operationPolicy)])
    if (!identities.has(key))
      fail('CONFIG_OPERATION_UNMATCHED', '显式接口配置未匹配当前完整规范。', {
        sourceId: source.id,
        pointer: `/sources/${source.id}`
      });
  const grouped = items.map(item => {
    const tags = Array.isArray(item.operation.tags) ? item.operation.tags : [];
    const tag = typeof tags[0] === 'string' ? tags[0] : '';
    const key = source.grouping.by === 'single' ? '' : source.grouping.by === 'path' ? pathGroup(item.route) : tag;
    const alias = source.grouping.aliases[key];
    if (alias !== undefined) usedGroups.add(key);
    const candidate =
      source.grouping.by === 'single'
        ? 'default'
        : key && identifier.test(namespace(key))
          ? namespace(key)
          : namespace(pathGroup(item.route));
    return { ...item, groupAlias: alias, groupSuggestion: alias ?? candidate };
  });
  /** @type {Record<string,OperationName>} */
  const effective = Object.create(null);
  /** @type {Record<string,OperationName>} */
  const suggestions = Object.create(null);
  const symbols = new Set();
  for (const item of grouped) {
    const original =
      item.operation['x-nds-api-derived-operation-id'] === true
        ? ''
        : typeof item.operation.operationId === 'string'
          ? item.operation.operationId
          : '';
    const normalized = original
      .replace(/Using[A-Za-z0-9]+$/u, '')
      .replace(/[-.\s]/gu, '_')
      .replace(/^(?=\d)/u, '_');
    const operation =
      normalized && identifier.test(normalized)
        ? normalized
        : derived(
            item.method,
            item.route,
            grouped.filter(other => other.groupSuggestion === item.groupSuggestion).map(other => other.route)
          );
    suggestions[item.identity] = {
      group: item.groupSuggestion,
      operation
    };
    const previous = adopted[item.identity];
    const alias = source.operationAliases[item.identity];
    if (alias !== undefined) usedAliases.add(item.identity);
    const name = {
      group: valid(item.groupAlias ?? ((!accept.acceptMoves && previous?.group) || item.groupSuggestion), source.id),
      operation: valid(alias ?? ((!accept.acceptRenames && previous?.operation) || operation), source.id)
    };
    const symbol = `${name.group}.${name.operation}`;
    if (isSelectedOperation(item, source) && symbols.has(symbol))
      fail('GENERATION_NAME_CONFLICT', '同一 source 中存在相同导出路径；请配置别名。', { sourceId: source.id });
    if (isSelectedOperation(item, source)) symbols.add(symbol);
    effective[item.identity] = name;
  }
  for (const key of Object.keys(source.grouping.aliases))
    if (!usedGroups.has(key))
      fail('CONFIG_GROUP_ALIAS_UNMATCHED', '分组别名未匹配当前完整规范。', { sourceId: source.id });
  return { effective, suggestions, sourceKey: valid(namespace(source.id), source.id) };
}
