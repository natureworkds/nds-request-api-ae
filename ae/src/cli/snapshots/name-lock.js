import { fail, isRecord } from '../foundation/diagnostics.js';
import { isGeneratedIdentifier } from '../model/api-names.js';
import { sha256 } from '../foundation/local-files.js';

/** The on-disk lock records stable METHOD/path identities, never upstream operationId ordinals.
 * @param {Record<string,import('../model/api-names.js').OperationName>} names
 */
export function createNameLock(names) {
  const operations = Object.fromEntries(
    Object.keys(names)
      .sort()
      .map(identity => {
        const separator = identity.indexOf(' ');
        const value = names[identity];
        if (!value || !/^(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS|TRACE) \/\S*$/u.test(identity))
          fail('NAME_LOCK_INVALID', '不能为无效的 operation 身份创建命名锁。', { stage: 'naming' });
        return [
          sha256(identity),
          {
            group: value.group,
            name: value.operation,
            method: identity.slice(0, separator),
            path: identity.slice(separator + 1)
          }
        ];
      })
  );
  return { namesVersion: 1, operations };
}

/** @param {unknown} value @param {string} sourceId @returns {Record<string,import('../model/api-names.js').OperationName>} */
export function readNameLock(value, sourceId) {
  /** @returns {never} */
  const invalid = () =>
    fail('NAME_LOCK_INVALID', '命名锁版本、指纹或最终导出映射无法确认；保留原文件。', { sourceId, stage: 'naming' });
  if (
    !isRecord(value) ||
    value.namesVersion !== 1 ||
    !isRecord(value.operations) ||
    Object.keys(value).some(key => !['namesVersion', 'operations'].includes(key))
  )
    invalid();
  /** @type {Record<string,import('../model/api-names.js').OperationName>} */
  const result = Object.create(null);
  const symbols = new Set();
  for (const [fingerprint, entry] of Object.entries(/** @type {Record<string,unknown>} */ (value.operations))) {
    if (
      !isRecord(entry) ||
      Object.keys(entry).some(key => !['group', 'name', 'method', 'path'].includes(key)) ||
      typeof entry.group !== 'string' ||
      typeof entry.name !== 'string' ||
      typeof entry.method !== 'string' ||
      typeof entry.path !== 'string' ||
      !isGeneratedIdentifier(entry.group) ||
      !isGeneratedIdentifier(entry.name)
    )
      invalid();
    const identity = `${entry.method} ${entry.path}`;
    if (
      !/^(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS|TRACE) \/\S*$/u.test(identity) ||
      sha256(identity) !== fingerprint ||
      Object.hasOwn(result, identity)
    )
      invalid();
    const symbol = `${entry.group}.${entry.name}`;
    if (symbols.has(symbol)) invalid();
    symbols.add(symbol);
    result[identity] = { group: /** @type {string} */ (entry.group), operation: /** @type {string} */ (entry.name) };
  }
  return result;
}
