import { fail } from '../foundation/diagnostics.js';
/** @param {string} value */
export function pointerTokens(value) {
  if (value === '') return [];
  if (!value.startsWith('/') || /~(?![01])/u.test(value)) throw new Error('Invalid JSON Pointer');
  return value
    .slice(1)
    .split('/')
    .map(token => token.replaceAll('~1', '/').replaceAll('~0', '~'));
}
/** Parse a finite glob, never a host regex, shell glob or executable expression.
 * @param {string} value @returns {{kind:'literal'|'star'|'one',value:string}[]}
 */
function tokens(value) {
  const chars = Array.from(value),
    result = [];
  for (let index = 0; index < chars.length; index++) {
    const char = chars[index];
    if (char === undefined) throw new Error('Invalid glob cursor');
    if (char === '\\') {
      const next = chars[++index];
      if (!next || !['*', '?', '\\'].includes(next)) throw new Error('Invalid glob escape');
      result.push({ kind: /** @type {const} */ ('literal'), value: next });
    } else
      result.push({
        kind: /** @type {'star'|'one'|'literal'} */ (char === '*' ? 'star' : char === '?' ? 'one' : 'literal'),
        value: char
      });
  }
  return result;
}
/** Linear-space bounded DP; ? consumes one Unicode code point.
 * @param {string} pattern @param {string} name
 */
export function globMatches(pattern, name) {
  const glob = tokens(pattern),
    chars = Array.from(name);
  if (glob.length * chars.length > 1000000)
    fail('UNWRAP_UNSUPPORTED', '投影glob匹配超过有限预算。', { stage: 'projection' });
  let previous = Array.from({ length: chars.length + 1 }, (_, i) => i === 0);
  for (const token of glob) {
    const next = Array(chars.length + 1).fill(false);
    next[0] = token.kind === 'star' && previous[0];
    for (let i = 1; i <= chars.length; i++)
      next[i] =
        token.kind === 'star'
          ? next[i - 1] || previous[i]
          : previous[i - 1] && (token.kind === 'one' || token.value === chars[i - 1]);
    previous = next;
  }
  return previous[chars.length];
}
/** @param {Record<string,unknown>} response @param {string} pointer */
export function validateRuleSyntax(response, pointer) {
  const rules = Array.isArray(response.unwrap) ? response.unwrap : [];
  for (const [index, rule] of rules.entries()) {
    try {
      if (rule.when.always === true && index !== rules.length - 1) throw new Error('always must be last');
      if (rule.when.schemaNamePattern !== undefined) tokens(rule.when.schemaNamePattern);
      for (const path of rule.path !== undefined ? [rule.path] : Object.values(rule.map)) pointerTokens(path);
    } catch {
      fail('UNWRAP_RULE_INVALID', '投影规则的glob、Pointer或always顺序不合法。', {
        pointer: `${pointer}/unwrap/${index}`,
        stage: 'configuration'
      });
    }
  }
}
