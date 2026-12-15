/** Structured, non-secret diagnostics shared by local development commands. */
export class CliError extends Error {
  /** @param {string} code @param {string} message @param {{ sourceId?: string, stage?: string, pointer?: string, documentId?: string, suggestion?: string, exitCode?:1|2, hashes?:{expected:readonly (string|null)[],actual:string|null}, materials?:readonly string[] }} [detail] */
  constructor(code, message, detail = {}) {
    super(message);
    this.name = 'CliError';
    this.exitCode = detail.exitCode ?? 1;
    this.diagnostic = Object.freeze({
      code,
      level: 'error',
      message,
      sourceId: detail.sourceId ?? '',
      stage: detail.stage ?? 'input',
      location: {
        documentId: detail.documentId ?? `source:${detail.sourceId ?? 'config'}`,
        pointer: detail.pointer ?? ''
      },
      suggestion: detail.suggestion ?? '根据诊断中的阶段和位置处理后重试；遗留事务以恢复结果为准。',
      ...(detail.hashes ? { hashes: detail.hashes } : {}),
      ...(detail.materials ? { materials: detail.materials } : {})
    });
  }
}

/** @param {string} code @param {string} message @param {ConstructorParameters<typeof CliError>[2]} [detail] @returns {never} */
export function fail(code, message, detail) {
  throw new CliError(code, message, detail);
}

/** @param {string} token */
export const escapePointer = token => token.replaceAll('~', '~0').replaceAll('/', '~1');

/** @param {unknown} value @returns {value is Record<string, unknown>} */
export const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value);

/** @template {string} T @param {unknown} value @param {readonly T[]} choices @returns {value is T} */
export const isLiteral = (value, choices) => typeof value === 'string' && choices.includes(/** @type {T} */ (value));

/** @param {unknown} value @param {string} pointer @returns {Record<string, unknown>} */
export function object(value, pointer) {
  if (!isRecord(value)) fail('CONFIG_INVALID', '此位置必须为对象。', { pointer, stage: 'configuration' });
  return value;
}

/** @param {Record<string, unknown>} value @param {readonly string[]} allowed @param {string} pointer */
export function keys(value, allowed, pointer) {
  for (const key of Object.keys(value)) {
    if (!allowed.includes(key))
      fail('CONFIG_FIELD_UNKNOWN', `不支持字段 ${key}。`, {
        pointer: `${pointer}/${escapePointer(key)}`,
        stage: 'configuration'
      });
  }
}

/** @param {unknown} value @param {string} pointer @returns {string} */
export function textValue(value, pointer) {
  if (typeof value !== 'string' || !value.trim() || /[\x00-\x1f\x7f]/u.test(value)) {
    fail('CONFIG_INVALID', '此位置必须为非空字符串，且不能包含控制字符。', { pointer, stage: 'configuration' });
  }
  return value;
}
