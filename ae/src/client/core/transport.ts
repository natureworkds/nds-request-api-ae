import { abortable } from './lifecycle.js';
import { ApiHttpError } from './errors.js';
import { readResponse } from './response.js';
import type { OriginConfig, TransportOptions } from './types.js';
const retryStatus = new Set([408, 429, 500, 502, 503, 504]);
export async function transport(
  url: string,
  options: TransportOptions,
  origin: Readonly<OriginConfig>,
  signal: AbortSignal
): Promise<unknown> {
  const { default: ky, NetworkError, TimeoutError } = await abortable(import('ky'), signal);
  const method = (options.method ?? 'GET').toUpperCase();
  const retry = { limit: 2, delay: 200, ...origin.retry, ...options.retry };
  if (!Number.isInteger(retry.limit) || retry.limit < 0 || !Number.isFinite(retry.delay) || retry.delay < 0)
    throw new TypeError('Invalid retry configuration');
  const allowed = (retry.methods ?? ['GET', 'HEAD']).map(value => value.toUpperCase()).includes(method);
  const headers = new Headers(origin.headers);
  new Headers(options.headers).forEach((value, key) => headers.set(key, value));
  const form = typeof FormData !== 'undefined' && options.body instanceof FormData;
  if (form) headers.delete('content-type');
  const timeout = options.timeout ?? origin.timeout ?? 30000;
  if (!Number.isFinite(timeout) || timeout <= 0) throw new TypeError('Invalid request timeout');
  for (let attempt = 0; ; attempt++) {
    signal.throwIfAborted();
    try {
      const response = await ky(url, {
        method,
        headers,
        signal,
        timeout,
        retry: 0,
        throwHttpErrors: false,
        ...(options.body !== undefined ? { body: options.body } : {}),
        ...(options.json !== undefined ? { json: options.json } : {})
      });
      return await readResponse(response, method, options.responseType ?? 'json');
    } catch (error) {
      signal.throwIfAborted();
      const transient =
        error instanceof ApiHttpError
          ? retryStatus.has(error.status)
          : error instanceof NetworkError || error instanceof TimeoutError || error instanceof TypeError;
      if (!allowed || !transient || attempt >= retry.limit) throw error;
      const delay = retry.delay * 2 ** attempt * (0.8 + Math.random() * 0.4);
      await new Promise<void>((resolve, reject) => {
        const cancel = () => {
          clearTimeout(timer);
          reject(signal.reason);
        };
        const timer = setTimeout(() => {
          signal.removeEventListener('abort', cancel);
          resolve();
        }, delay);
        signal.addEventListener('abort', cancel, { once: true });
        if (signal.aborted) cancel();
      });
    }
  }
}
