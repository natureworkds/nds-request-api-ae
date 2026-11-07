import { ApiConfigError, ApiAbortError, ApiError } from '../errors.js';
import type { ApiErrorContext } from './error-types.js';

export const initContext = { phase: 'init' } as const;
export function configError(
  message: string,
  errorCode = 'API_CONFIG_INVALID',
  context: ApiErrorContext = initContext
): never {
  throw new ApiConfigError(message, { errorCode, context });
}
export function positive(value: unknown, fallback: number, name: string): number {
  if (value === undefined) return fallback;
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value <= 0) configError(`Invalid ${name}`);
  return value;
}
export function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}
export function checkKeys(value: object, allowed: readonly string[], context: ApiErrorContext = initContext): void {
  for (const key of Object.keys(value))
    if (!allowed.includes(key)) configError(`Unknown option: ${key}`, 'API_CONFIG_INVALID', context);
}
export function cancelled(signal: AbortSignal, context: ApiErrorContext): void {
  if (signal.aborted) throw cancellation(signal, context);
}
function cancellation(signal: AbortSignal, context: ApiErrorContext) {
  return ApiError.is(signal.reason)
    ? signal.reason
    : new ApiAbortError('Request cancelled', { errorCode: 'API_ABORTED', context, cause: signal.reason });
}
export function waitFor<T>(promise: Promise<T>, signal: AbortSignal, context: ApiErrorContext): Promise<T> {
  if (signal.aborted) {
    void promise.catch(() => {});
    return Promise.reject(cancellation(signal, context));
  }
  return new Promise((resolve, reject) => {
    const abort = () => reject(cancellation(signal, context));
    signal.addEventListener('abort', abort, { once: true });
    promise.then(resolve, reject).finally(() => signal.removeEventListener('abort', abort));
  });
}
export function sleep(ms: number, signal: AbortSignal, context: ApiErrorContext): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(signal.reason);
      return;
    }
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', abort);
      resolve();
    }, ms);
    const abort = () => {
      clearTimeout(timer);
      reject(signal.reason ?? new ApiAbortError('Request cancelled', { errorCode: 'API_ABORTED', context }));
    };
    signal.addEventListener('abort', abort, { once: true });
  });
}
