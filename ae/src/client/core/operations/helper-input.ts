import { ApiConfigError } from '../../errors.js';
import type { ApiErrorContext } from '../error-types.js';
const inputLimit = 4 * 1024 * 1024;
export function invalidInput(
  context: ApiErrorContext,
  message = 'Operation input is unsupported or inconsistent'
): never {
  throw new ApiConfigError(message, { errorCode: 'API_IDEMPOTENCY_CONTEXT_INVALID', context });
}
/** Bounded data snapshot. Never invokes accessors or accepts arbitrary host class instances. */
export function copyInput<T>(input: T, context: ApiErrorContext): { value: T; bytes: number } {
  let bytes = 0,
    nodes = 0;
  const seen = new Set<object>();
  const count = (size: number) => {
    bytes += size;
    if (bytes > inputLimit) invalidInput(context, 'Helper input exceeds the candidate 4MiB limit');
  };
  const copy = (value: unknown, depth: number): unknown => {
    if (++nodes > 10000 || depth > 64) invalidInput(context, 'Helper input exceeds structural limits');
    if (value === null || value === undefined || typeof value === 'boolean') {
      count(8);
      return value;
    }
    if (typeof value === 'number' && Number.isFinite(value)) {
      count(8);
      return value;
    }
    if (typeof value === 'string') {
      if (value.length > inputLimit) invalidInput(context);
      count(new TextEncoder().encode(value).length);
      return value;
    }
    if (!value || typeof value !== 'object' || seen.has(value)) invalidInput(context);
    if (
      Array.isArray(value) &&
      (value.length > 10000 ||
        Array.from({ length: value.length }, (_, index) => index).some(index => !Object.hasOwn(value, index)))
    )
      invalidInput(context, 'Helper arrays must be dense and bounded');
    if (value instanceof Blob) {
      if (
        Object.getPrototypeOf(value) !== Blob.prototype &&
        !(typeof File === 'function' && Object.getPrototypeOf(value) === File.prototype)
      )
        invalidInput(context);
      count(value.size);
      if (
        value.type.length > inputLimit ||
        (typeof File === 'function' && value instanceof File && value.name.length > inputLimit)
      )
        invalidInput(context);
      count(new TextEncoder().encode(value.type).length);
      if (typeof File === 'function' && value instanceof File) count(new TextEncoder().encode(value.name).length + 8);
      return typeof File === 'function' && value instanceof File
        ? new File([value], value.name, { type: value.type, lastModified: value.lastModified })
        : new Blob([value], { type: value.type });
    }
    if (value instanceof ArrayBuffer) {
      if (Object.getPrototypeOf(value) !== ArrayBuffer.prototype) invalidInput(context);
      count(value.byteLength);
      return value.slice(0);
    }
    if (ArrayBuffer.isView(value)) {
      if (Object.getPrototypeOf(value).constructor?.name !== Object.prototype.toString.call(value).slice(8, -1))
        invalidInput(context);
      if (!(value.buffer instanceof ArrayBuffer))
        invalidInput(context, 'Shared mutable buffers cannot be operation snapshots');
      count(value.buffer.byteLength);
      return structuredClone(value);
    }
    if (value instanceof URLSearchParams) {
      if (Object.getPrototypeOf(value) !== URLSearchParams.prototype) invalidInput(context);
      count(new TextEncoder().encode(value.toString()).length);
      return new URLSearchParams(value);
    }
    seen.add(value);
    try {
      if (value instanceof FormData) {
        if (Object.getPrototypeOf(value) !== FormData.prototype) invalidInput(context);
        const result = new FormData();
        for (const [key, entry] of value) {
          if (key.length > inputLimit) invalidInput(context);
          count(new TextEncoder().encode(key).length);
          result.append(key, copy(entry, depth + 1) as string | Blob);
        }
        return result;
      }
      if (
        Array.isArray(value)
          ? Object.getPrototypeOf(value) !== Array.prototype
          : ![Object.prototype, null].includes(Object.getPrototypeOf(value))
      )
        invalidInput(context);
      if (Object.getOwnPropertySymbols(value).length) invalidInput(context);
      const result: Record<string, unknown> | unknown[] = Array.isArray(value)
        ? new Array(value.length)
        : Object.create(Object.getPrototypeOf(value));
      for (const [key, descriptor] of Object.entries(Object.getOwnPropertyDescriptors(value))) {
        if (Array.isArray(value) && key === 'length') continue;
        if (!descriptor.enumerable || !('value' in descriptor))
          invalidInput(context, 'Helper input must contain only enumerable data properties');
        if (key.length > inputLimit) invalidInput(context);
        count(new TextEncoder().encode(key).length);
        Object.defineProperty(result, key, {
          value: copy(descriptor.value, depth + 1),
          enumerable: true,
          writable: true,
          configurable: true
        });
      }
      return result;
    } finally {
      seen.delete(value);
    }
  };
  return { value: copy(input, 0) as T, bytes };
}
export function stableInput(value: unknown): string {
  if (value === undefined) return 'undefined';
  if (Array.isArray(value)) return '[' + Array.from(value, stableInput).join(',') + ']';
  if (value && typeof value === 'object')
    return (
      '{' +
      Object.keys(value)
        .sort()
        .map(key => JSON.stringify(key) + ':' + stableInput(Reflect.get(value, key)))
        .join(',') +
      '}'
    );
  return JSON.stringify(value);
}
export async function digest(value: string | Uint8Array<ArrayBuffer>): Promise<string> {
  if (typeof value === 'string' && value.length > inputLimit * 8) invalidInput({ phase: 'request' });
  if (!globalThis.crypto?.subtle)
    throw new ApiConfigError('Helper fingerprints require Web Crypto', {
      errorCode: 'API_CAPABILITY_MISSING',
      context: { phase: 'request' }
    });
  const bytes = typeof value === 'string' ? new TextEncoder().encode(value) : value;
  if (bytes.length > inputLimit * 8)
    invalidInput({ phase: 'request' }, 'Helper fingerprint material exceeds its candidate limit');
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), byte =>
    byte.toString(16).padStart(2, '0')
  ).join('');
}
/** Fingerprint actual transmitted content; never uses a body hash as a business operation key. */
export async function bodyFingerprint(value: BodyInit | null | undefined, context: ApiErrorContext): Promise<string> {
  if (value == null) return 'none';
  if (typeof value === 'string') return 'text:' + (await digest(value));
  if (value instanceof URLSearchParams) return 'form:' + (await digest(value.toString()));
  if (value instanceof Blob) {
    if (value.size > inputLimit) invalidInput(context);
    return (
      'blob:' +
      value.type +
      ':' +
      (typeof File === 'function' && value instanceof File ? value.name : '') +
      ':' +
      (await digest(new Uint8Array(await value.arrayBuffer())))
    );
  }
  if (value instanceof ArrayBuffer || ArrayBuffer.isView(value)) {
    if (value.byteLength > inputLimit) invalidInput(context);
    return (
      'binary:' +
      (await digest(
        value instanceof ArrayBuffer
          ? new Uint8Array(value)
          : new Uint8Array(value.buffer, value.byteOffset, value.byteLength).slice()
      ))
    );
  }
  if (value instanceof FormData) {
    const entries = [];
    for (const [key, entry] of value) entries.push([key, await bodyFingerprint(entry, context)]);
    return 'multipart:' + (await digest(JSON.stringify(entries)));
  }
  invalidInput(context, 'Streaming bodies cannot be fingerprinted by helpers');
}
