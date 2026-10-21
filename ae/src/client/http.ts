import type { NdsAPI } from './core/api.js';
import type { RequestOptions, TransportOptions } from './core/types.js';
import { withQuery } from './core/query.js';
export function createHttp(api: NdsAPI) {
  const send =
    (method: string) =>
    <T = unknown>(url: string, options: RequestOptions = {}): Promise<T> => {
      const { params, serializeParams, data, body: rawBody, origin, inter, ...rest } = options;
      if (data !== undefined && rawBody !== undefined) throw new TypeError('Specify either data or raw body, not both');
      const form = typeof FormData !== 'undefined' && data instanceof FormData;
      const urlEncoded = typeof URLSearchParams !== 'undefined' && data instanceof URLSearchParams;
      const requestBody: Pick<TransportOptions, 'body' | 'json'> =
        method === 'GET' || method === 'HEAD'
          ? {}
          : rawBody !== undefined
            ? { body: rawBody }
            : data === undefined
              ? {}
              : form || urlEncoded
                ? { body: data }
                : { json: data };
      return api.request<T>(
        withQuery(url, params, serializeParams),
        { ...rest, ...requestBody, method },
        origin,
        inter
      );
    };
  return {
    get: send('GET'),
    head: send('HEAD'),
    post: send('POST'),
    put: send('PUT'),
    delete: send('DELETE'),
    patch: send('PATCH'),
    upload: <T = unknown>(url: string, form: FormData, options: Omit<RequestOptions, 'data'> = {}) =>
      send('POST')<T>(url, { ...options, data: form }),
    cancelAllRequest: () => api.abort(),
    raw: api
  };
}
export async function useApi<T>(fn: () => Promise<T>): Promise<{ data: T | null; error: unknown }> {
  try {
    return { data: await fn(), error: null };
  } catch (error) {
    return { data: null, error };
  }
}
