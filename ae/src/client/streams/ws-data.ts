import type { ApiErrorContext } from '../core/error-types.js';
import type { WsData } from '../stream-types.js';
import { ApiConfigError } from '../errors.js';
import { textBytes } from './resources.js';

export function dataBytes(value: unknown, context: ApiErrorContext): number {
  if (typeof value === 'string') return textBytes(value);
  if (value instanceof Blob) return value.size;
  if (value instanceof ArrayBuffer || ArrayBuffer.isView(value)) return value.byteLength;
  throw new ApiConfigError('WS data requires native binary/text or an explicit encoder', {
    errorCode: 'API_CONFIG_INVALID',
    context
  });
}
export function wireData(value: WsData): string | Blob | ArrayBuffer | Uint8Array<ArrayBuffer> {
  return ArrayBuffer.isView(value) ? new Uint8Array(value.buffer, value.byteOffset, value.byteLength).slice() : value;
}
export function validClose(code: number | undefined, reason: string | undefined, context: ApiErrorContext): void {
  if (
    (code !== undefined && (!Number.isInteger(code) || (code !== 1000 && (code < 3000 || code > 4999)))) ||
    (reason !== undefined && (typeof reason !== 'string' || textBytes(reason) > 123))
  )
    throw new ApiConfigError('Invalid client WS close code/reason', { errorCode: 'API_CONFIG_INVALID', context });
}
