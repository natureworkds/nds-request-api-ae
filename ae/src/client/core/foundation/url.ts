import type { QueryParams } from '../types.js';
import type { ApiErrorContext } from '../error-types.js';
import { configError } from './guards.js';
import { ApiConfigError } from '../../errors.js';

// WHATWG Fetch forbidden request headers; reject rather than let browser guards silently remove them.
const forbiddenHeaders =
  /^(?:accept-charset|accept-encoding|access-control-request-headers|access-control-request-method|connection|content-length|cookie2?|date|dnt|expect|host|keep-alive|origin|referer|set-cookie|te|trailer|transfer-encoding|upgrade|via|proxy-.*|sec-.*)$/i;
const methodHeaders = /^(?:x-http-method|x-http-method-override|x-method-override)$/i;
function headerValues(value: string): string[] {
  const result: string[] = [];
  let quoted = false,
    escaped = false,
    start = 0;
  for (let i = 0; i < value.length; i++) {
    const character = value[i];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (quoted && character === '\\') {
      escaped = true;
      continue;
    }
    if (character === '"') quoted = !quoted;
    if (!quoted && character === ',') {
      result.push(value.slice(start, i));
      start = i + 1;
    }
  }
  result.push(value.slice(start));
  return result.map(part => part.replace(/^[ \t]+|[ \t]+$/g, ''));
}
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
  for (const [name, value] of headers)
    if (
      forbiddenHeaders.test(name) ||
      (methodHeaders.test(name) && headerValues(value).some(method => /^(?:CONNECT|TRACE|TRACK)$/i.test(method)))
    )
      configError('Unsupported browser request header', 'API_CONFIG_INVALID', context);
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
