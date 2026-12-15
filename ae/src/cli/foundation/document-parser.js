import { parseDocument } from 'yaml';
import { fail, isRecord } from './diagnostics.js';

/** @param {Uint8Array | string} content @param {{ sourceId: string, documentId?: string, jsonOnly?: boolean }} context @returns {Record<string, unknown>} */
export function parseDocumentBytes(content, context) {
  let source;
  try {
    source = typeof content === 'string' ? content : new TextDecoder('utf-8', { fatal: true }).decode(content);
  } catch {
    fail('SOURCE_ENCODING_INVALID', '输入不是有效的 UTF-8。', context);
  }
  const json = context.jsonOnly || /^[\s]*[\[{]/u.test(source);
  if (json) {
    try {
      JSON.parse(source);
    } catch {
      fail(context.jsonOnly ? 'CUSTOM_JSON_INVALID' : 'SOURCE_PARSE_INVALID', 'JSON 语法无效。', context);
    }
  }
  const parsed = parseDocument(source, { uniqueKeys: true, strict: true, version: '1.2', merge: false });
  if (parsed.errors.length || parsed.warnings.length) {
    const duplicate = parsed.errors.some(error => error.code === 'DUPLICATE_KEY');
    fail(
      context.jsonOnly ? 'CUSTOM_JSON_INVALID' : 'SOURCE_PARSE_INVALID',
      duplicate ? '输入包含重复键。' : '输入无法解析为有效文档。',
      context
    );
  }
  let result;
  try {
    result = parsed.toJS({ maxAliasCount: 0 });
  } catch {
    fail('SOURCE_RESOURCE_LIMIT', '不接受 YAML 别名或循环结构。', context);
  }
  const pending = [{ value: result, depth: 0 }];
  let count = 0;
  while (pending.length) {
    const entry = pending.pop();
    if (!entry) break;
    if (++count > 200000 || entry.depth > 128) fail('SOURCE_RESOURCE_LIMIT', '文档节点数或深度超出读取预算。', context);
    if (typeof entry.value === 'number' && !Number.isFinite(entry.value))
      fail('SOURCE_PARSE_INVALID', '不接受非有限数值。', context);
    if (entry.value && typeof entry.value === 'object') {
      for (const child of Object.values(entry.value)) pending.push({ value: child, depth: entry.depth + 1 });
    } else if (!['string', 'number', 'boolean', 'undefined'].includes(typeof entry.value) && entry.value !== null) {
      fail('SOURCE_PARSE_INVALID', '输入必须能无损表示为 JSON 数据。', context);
    }
  }
  if (!isRecord(result)) fail('SOURCE_PARSE_INVALID', '文档根节点必须为对象。', context);
  return result;
}
