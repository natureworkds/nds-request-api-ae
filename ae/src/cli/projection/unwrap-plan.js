import { fail, isRecord } from '../foundation/diagnostics.js';
import { schemaAnalysis } from './unwrap-schema.js';
import { globMatches, pointerTokens } from './unwrap-rules.js';
/** @typedef {import('../../client/core/projection/projection-types.js').ProjectionGuard} Guard */
/** @typedef {import('../../client/core/projection/projection-types.js').ProjectionSelector} Selector */
/** @param {Record<string,unknown>} spec @param {unknown} schema @param {Record<string,unknown>[]} rules
 * @param {string} sourceId @param {ConstructorParameters<typeof import('../foundation/diagnostics.js').CliError>[2]} detail
 * @param {string|undefined} name
 */
export function compileProjection(spec, schema, rules, sourceId, detail, name) {
  let selected = -1;
  const error = (/** @type {string} */ code, /** @type {string} */ message) =>
    fail(code, message, {
      ...detail,
      pointer:
        selected >= 0 ? `${detail?.pointer ?? '/response'}/unwrap/${selected}` : (detail?.pointer ?? '/response'),
      sourceId,
      stage: 'projection'
    });
  const analysis = schemaAnalysis(spec, sourceId, error);
  /** @type {ReturnType<typeof analysis.expand>|undefined} */
  let branches;
  const matches = rules.map((rule, index) => {
    /** @param {boolean|null} value */
    const choose = value => {
      if (selected < 0 && value === true) selected = index;
      if (selected < 0 && value === null) {
        selected = index;
        return error('UNWRAP_MATCH_INDETERMINATE', `规则${index}的匹配无法确定。`);
      }
      return value;
    };
    try {
      const when = /** @type {Record<string,unknown>} */ (rule.when);
      if (when.always === true) return choose(true);
      const named =
        typeof when.schemaNamePattern === 'string'
          ? name !== undefined && globMatches(when.schemaNamePattern, name)
          : true;
      if (!named) return false;
      if (!Array.isArray(when.hasProperties)) return choose(true);
      branches ??= analysis.expand(schema);
      return choose(analysis.hasProperties(branches, when.hasProperties.map(String)));
    } catch (cause) {
      if (isRecord(cause) && isRecord(cause.diagnostic) && cause.diagnostic.code === 'UNWRAP_UNSUPPORTED') {
        if (selected >= 0) return null;
        selected = index;
        return error('UNWRAP_UNSUPPORTED', '当前规则的投影匹配超过可证明范围或预算。');
      }
      throw cause;
    }
  });
  if (selected < 0) return { plan: undefined, selectedRule: null, shadowedRules: [], reason: 'unmatched' };
  const rule = rules[selected];
  if (!rule) return error('UNWRAP_RULE_INVALID', '所选规则不存在。');
  /** @type {Selector} */
  const selector =
    typeof rule.path === 'string'
      ? { kind: 'path', path: pointerTokens(rule.path) }
      : {
          kind: 'map',
          fields: Object.entries(/** @type {Record<string,string>} */ (rule.map)).map(([key, path]) => [
            key,
            pointerTokens(path)
          ])
        };
  const report = {
    selectedRule: selected,
    shadowedRules: matches.flatMap((value, i) => (i > selected && value === true ? [i] : [])),
    reason: selector.kind
  };
  const pathsForBudget = selector.kind === 'path' ? [selector.path] : selector.fields.map(([, path]) => path);
  if (pathsForBudget.length > 256 || pathsForBudget.some(path => path.length > 64))
    return error('UNWRAP_UNSUPPORTED', '投影所选路径超过候选字段/深度预算。');
  if (selector.kind === 'path' && !selector.path.length) return { plan: undefined, ...report };
  // Optional shadow diagnostics own a separate budget from the selected executable plan.
  const executable = schemaAnalysis(spec, sourceId, error);
  const planBranches = executable.expand(schema);
  /** @type {WeakMap<Guard,number>} */
  const counts = new WeakMap();
  /** @param {Guard} value @param {number} count */
  const counted = (value, count) => {
    if (count > 128) return error('UNWRAP_UNSUPPORTED', '投影类型展开的相关组合超过候选128分支预算。');
    counts.set(value, count);
    return value;
  };
  const paths = selector.kind === 'path' ? [selector.path] : selector.fields.map(([, path]) => path);
  /** @param {import('./unwrap-schema.js').Branch} branch @param {readonly (readonly string[])[]} paths @param {boolean} optional @returns {Guard} */
  function guard(branch, paths, optional) {
    const types = executable.types(branch),
      nullable = types.includes('null'),
      nonNullAllowed = types.some(type => type !== 'null');
    const nonEmpty = paths.filter(path => path.length);
    if (!nonEmpty.length) return counted({ nullable, optional, nonNull: nonNullAllowed }, 1);
    if (executable.uncertain(branch)) return error('UNWRAP_UNSUPPORTED', '所选路径涉及条件或动态对象约束。');
    const nonNull = types.filter(type => type !== 'null');
    if (!nonNull.length) return counted({ nullable, optional, nonNull: false }, 1);
    if (nonNull.some(type => type !== 'object' && type !== 'array'))
      return error('UNWRAP_PATH_NOT_DECLARED', '路径不能从unknown或非对象继续访问。');
    if (nonNull.includes('array')) return error('UNWRAP_UNSUPPORTED', '投影不能穿过数组内部。');
    const names = [...new Set(nonEmpty.map(path => path[0]))];
    let combinations = 1;
    const children = names.map(key => {
      if (key === undefined) return error('UNWRAP_UNSUPPORTED', '无有效字段路径。');
      const prop = executable.property(branch, key);
      if (!prop) return error('UNWRAP_PATH_NOT_DECLARED', '所选路径没有明确的响应属性声明。');
      const childBranches = executable.expand(prop.schema);
      const selectedPaths = nonEmpty.filter(path => path[0] === key);
      const alternatives = childBranches.map(child =>
        guard(
          child,
          nonEmpty.filter(path => path[0] === key).map(path => path.slice(1)),
          prop.optional
        )
      );
      if (!alternatives.length) return error('UNWRAP_UNSUPPORTED', '所选属性为不可成立的schema。');
      if (selector.kind === 'map' && selectedPaths.some(path => path.length > 1))
        combinations *=
          alternatives.reduce((total, alternative) => total + (counts.get(alternative) ?? 1), 0) +
          (prop.optional ? 1 : 0);
      if (combinations > 128) return error('UNWRAP_UNSUPPORTED', '嵌套map独立节点的组合超过候选128分支预算。');
      return /** @type {[string,Guard[]]} */ ([key, alternatives]);
    });
    return counted({ nullable, optional, nonNull: true, children }, combinations + (nullable ? 1 : 0));
  }
  const guards = planBranches.map(branch => guard(branch, paths, false));
  if (!guards.length) return error('UNWRAP_UNSUPPORTED', '响应schema没有可成立分支。');
  if (guards.reduce((total, value) => total + (counts.get(value) ?? 1), 0) > 128)
    return error('UNWRAP_UNSUPPORTED', '根与嵌套map的相关组合超过候选128分支预算。');
  return { plan: { selector, branches: guards }, ...report };
}
