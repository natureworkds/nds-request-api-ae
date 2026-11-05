import type { QueryParams } from './types.js';
import type { ApiErrorContext } from './error-types.js';
import { configError } from './guards.js';
import { ApiConfigError } from '../errors.js';

const forbiddenHeaders =
  /^(?:cookie|set-cookie|host|connection|content-length|transfer-encoding|upgrade|proxy-.*|sec-.*)$/i;
export function requestHeaders(value: HeadersInit | undefined, context: ApiErrorContext): Headers {
  try {
    const headers = new Headers(value);
    validateHeaders(headers, context);
    return headers;
  } catch (cause) {
    if (cause instanceof ApiConfigError) throw cause;
    throw new ApiConfigError('Invalid request headers', { errorCode: 'API_CONFIG_INVALID', context, cause });
  }
}
export function validateHeaders(headers: Headers, context: ApiErrorContext): void {
  for (const name of headers.keys())
    if (forbiddenHeaders.test(name)) configError('Unsupported browser request header', 'API_CONFIG_INVALID', context);
}
export function appendQuery(url: URL, query?: QueryParams): void {
  if (!query) return;
  if (query instanceof URLSearchParams) {
    for (const [key, value] of query) url.searchParams.append(key, value);
    return;
  }
  for (const [key, value] of Object.entries(query)) {
    const values = Array.isArray(value) ? value : [value];
    for (const entry of values)
      if (entry !== null && entry !== undefined) {
        if (
          !['string', 'number', 'boolean'].includes(typeof entry) ||
          (typeof entry === 'number' && !Number.isFinite(entry))
        )
          configError('Query values must be scalar or scalar arrays');
        url.searchParams.append(key, String(entry));
      }
  }
}
export function requestURL(
  baseURL: string,
  path: string,
  query: QueryParams | undefined,
  context: ApiErrorContext
): URL {
  if (typeof path !== 'string' || !path.startsWith('/') || path.startsWith('//') || /[?#\\\u0000-\u001f]/.test(path))
    configError(
      'Request path must be a relative operation path without query or fragment',
      'API_CONFIG_INVALID',
      context
    );
  if (
    path.split('/').some(segment => {
      try {
        return ['.', '..'].includes(decodeURIComponent(segment));
      } catch {
        return true;
      }
    })
  )
    configError('Invalid operation path segments', 'API_CONFIG_INVALID', context);
  const base = new URL(baseURL, window.location.href);
  const url = new URL(`${base.href.replace(/\/$/, '')}/${path.replace(/^\//, '')}`);
  if (base.origin !== url.origin)
    configError('Operation cannot replace the configured origin', 'API_CONFIG_INVALID', context);
  appendQuery(url, query);
  return url;
}
