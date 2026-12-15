import { contexts, field, fields } from '../comparison/contract-contexts.js';
import { escapePointer, isRecord } from '../foundation/diagnostics.js';
import { equal } from '../comparison/schema-domain.js';
import { stableJSON } from '../sources/source-normalize.js';
/** @typedef {import('../comparison/contract-changes.js').ContractChange} Change */
/** @param {Record<string,unknown>} doc @param {string} sourceId */
function schemes(doc, sourceId) {
  const components = isRecord(doc.components) ? doc.components : {};
  const values = isRecord(components.securitySchemes) ? components.securitySchemes : {};
  return Object.fromEntries(
    Object.entries(values).map(([name, value]) => [
      name,
      Object.fromEntries(
        [...fields({ doc, sourceId, value, pointer: '/components/securitySchemes/' + escapePointer(name) })].map(
          ([key, field]) => [key, field.value]
        )
      )
    ])
  );
}
/** Protocol identity deliberately excludes display names and provider metadata, not query/header wire names.
 * @param {Record<string,unknown>|undefined} scheme
 */
function protocol(scheme) {
  if (!scheme) return null;
  if (
    scheme.type === 'apiKey' &&
    typeof scheme.name === 'string' &&
    ['header', 'query', 'cookie'].includes(String(scheme.in))
  )
    return stableJSON([scheme.type, scheme.in, scheme.in === 'header' ? scheme.name.toLowerCase() : scheme.name]);
  if (scheme.type === 'http' && typeof scheme.scheme === 'string')
    return stableJSON([scheme.type, scheme.scheme.toLowerCase()]);
  if (['oauth2', 'openIdConnect', 'mutualTLS'].includes(String(scheme.type))) return String(scheme.type);
  return null;
}
/** @param {unknown} value @param {Record<string,Record<string,unknown>>} definitions @returns {string[][]|null} */
function branches(value, definitions) {
  if (!Array.isArray(value)) return null;
  if (!value.length) return [[]];
  /** @type {string[][]} */
  const result = [];
  for (const branch of value) {
    if (!isRecord(branch)) return null;
    const requirements = [];
    for (const [name, scopes] of Object.entries(branch)) {
      const scheme = protocol(definitions[name]);
      if (!scheme || !Array.isArray(scopes) || scopes.some(scope => typeof scope !== 'string')) return null;
      requirements.push(`scheme:${scheme}`, ...scopes.map(scope => `scope:${scheme}:${scope}`));
    }
    result.push([...new Set(requirements)].sort());
  }
  return result;
}
/** Positive DNF: old implies new iff every old minimal credential set satisfies some new branch.
 * @param {string[][]} a @param {string[][]} b */
const implies = (a, b) =>
  a.every(branch => b.some(target => target.every(requirement => branch.includes(requirement))));
/** @param {unknown} value */
const names = value =>
  new Set(Array.isArray(value) ? value.flatMap(branch => (isRecord(branch) ? Object.keys(branch) : [])) : []);
/** @param {unknown} value @param {Record<string,Record<string,unknown>>} definitions */
function relevantNames(value, definitions) {
  if (!Array.isArray(value)) return names(value);
  const expanded = value.map(branch => ({ branch, terms: branches([branch], definitions)?.[0] }));
  return names(
    expanded
      .filter(
        item =>
          item.terms &&
          !expanded.some(
            other =>
              other.terms &&
              other.terms.length < (item.terms?.length ?? 0) &&
              other.terms.every(term => item.terms?.includes(term))
          )
      )
      .map(item => item.branch)
  );
}
/** @param {import('./report-types.js').Snapshot} baseline @param {import('./report-types.js').Snapshot} subject @param {string} sourceId */
export function securityChanges(baseline, subject, sourceId) {
  const previous = contexts(baseline.canonical, sourceId),
    current = contexts(subject.canonical, sourceId);
  const aSchemes = schemes(baseline.canonical, sourceId),
    bSchemes = schemes(subject.canonical, sourceId);
  const ar = { doc: baseline.canonical, value: baseline.canonical, pointer: '', sourceId };
  const br = { doc: subject.canonical, value: subject.canonical, pointer: '', sourceId };
  /** @type {Change[]} */
  const result = [];
  const usedNames = new Set(
    [...previous.values(), ...current.values()].flatMap(context => {
      const doc = context.operation.doc;
      return [...names(field(context.operation, 'security')?.value ?? doc.security)];
    })
  );
  for (const name of new Set([...Object.keys(aSchemes), ...Object.keys(bSchemes)])) {
    if (usedNames.has(name) || equal(aSchemes[name], bSchemes[name])) continue;
    const pointer = '/components/securitySchemes/' + escapePointer(name);
    result.push({
      beforePointer: pointer,
      afterPointer: pointer,
      value: {
        ruleId: 'UNUSED_COMPONENT_CHANGED',
        severity: 'INFO',
        scope: 'metadata',
        direction: 'none',
        compatibility: 'not-applicable',
        operationKeys: [],
        reasonCode: 'UNUSED_COMPONENT_CHANGED',
        message: '未被有效 operation 使用的认证 scheme 变化。',
        impact: '不制造接口 BREAKING；宿主保留的 resolver 配置仍可自主复核。'
      }
    });
  }
  for (const [identity, next] of current) {
    const old = previous.get(identity);
    if (!old) continue;
    const af = field(old.operation, 'security') ?? field(ar, 'security');
    const bf = field(next.operation, 'security') ?? field(br, 'security');
    const a = af?.value,
      b = bf?.value;
    const used = new Set([...names(a), ...names(b)]);
    const changedSchemes = [...used].filter(name => !equal(aSchemes[name], bSchemes[name]));
    if (equal(a, b) && !changedSchemes.length) continue;
    const ab = branches(a, aSchemes),
      bb = branches(b, bSchemes);
    const tightened = ab && bb && !implies(ab, bb);
    const relaxed = ab && bb && implies(ab, bb) && !implies(bb, ab);
    const equivalent = ab && bb && implies(ab, bb) && implies(bb, ab);
    const wireChanged = changedSchemes.some(
      name => aSchemes[name] && bSchemes[name] && protocol(aSchemes[name]) !== protocol(bSchemes[name])
    );
    const rename = equivalent && !equal([...relevantNames(a, aSchemes)].sort(), [...relevantNames(b, bSchemes)].sort());
    const renamedDetails =
      rename &&
      [...relevantNames(a, aSchemes)].some(
        name => ![...relevantNames(b, bSchemes)].some(other => equal(aSchemes[name], bSchemes[other]))
      );
    const metadata =
      renamedDetails ||
      changedSchemes.some(name => aSchemes[name] && bSchemes[name] && !equal(aSchemes[name], bSchemes[name]));
    const ruleId = tightened
      ? wireChanged
        ? 'SECURITY_SCHEME_CHANGED'
        : 'SECURITY_TIGHTENED'
      : relaxed
        ? 'SECURITY_RELAXED'
        : rename && !renamedDetails
          ? 'CLIENT_BINDING_CHANGED'
          : 'SECURITY_METADATA_REVIEW';
    if (equivalent && !rename && !metadata) continue;
    result.push({
      beforePointer: af?.pointer ?? old.operation.pointer,
      afterPointer: bf?.pointer ?? next.operation.pointer,
      evidence: {
        proof: tightened
          ? 'credential-expression-counterexample'
          : relaxed
            ? 'credential-expression-inclusion'
            : equivalent && !metadata
              ? 'wire-equivalence'
              : 'not-proved',
        changes: [
          {
            beforePointer: af?.pointer ?? old.operation.pointer,
            afterPointer: bf?.pointer ?? next.operation.pointer,
            key: 'security'
          }
        ]
      },
      value: {
        ruleId,
        severity: tightened ? 'BREAKING' : 'REVIEW',
        scope: rename ? 'client' : 'api',
        direction: 'security',
        compatibility: tightened ? 'breaking' : relaxed || (equivalent && !metadata) ? 'compatible' : 'unknown',
        operationKeys: [identity],
        reasonCode: ruleId,
        message: tightened
          ? '存在旧凭据组合不满足新的完整认证表达式。'
          : relaxed
            ? '整体认证表达式放宽；旧凭据组合仍满足，但授权范围需复核。'
            : rename
              ? 'scheme 标识变化而 wire 协议等价；复核宿主 resolver 映射。'
              : '有效认证声明/元数据变化，不能证明旧注入仍可用。',
        impact: '按完整 OR/AND/scope 表达式检查；不取 token、不探测服务，不把缺声明猜成匿名。'
      }
    });
  }
  return result;
}
