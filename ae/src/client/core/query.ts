import type { QueryParams } from './types.js';
export function toSearchParams(params: QueryParams): URLSearchParams {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    for (const item of Array.isArray(value) ? value : [value]) {
      if (item === null || item === undefined) continue;
      if (typeof item === 'object') throw new TypeError(`Nested query requires serializeParams: ${key}`);
      search.append(key, String(item));
    }
  }
  return search;
}
export function withQuery(url: string, params?: QueryParams, serialize = toSearchParams): string {
  if (!params) return url;
  const index = url.indexOf('#');
  const base = index < 0 ? url : url.slice(0, index);
  const hash = index < 0 ? '' : url.slice(index);
  const query = serialize(params).toString();
  if (!query) return url;
  return `${base}${base.includes('?') ? (/[?&]$/.test(base) ? '' : '&') : '?'}${query}${hash}`;
}
