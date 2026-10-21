import { ApiBusinessError, ApiHttpError } from './errors.js';
import type { ResponseType } from './types.js';
export async function readResponse(response: Response, method: string, type: ResponseType): Promise<unknown> {
  if (!response.ok) {
    const body = await response.clone().text();
    let payload: unknown = body;
    if (body) {
      try {
        payload = JSON.parse(body);
      } catch {
        /* Preserve non-JSON error text. */
      }
    }
    throw new ApiHttpError(response, payload);
  }
  if (method === 'HEAD' || response.status === 204) return undefined;
  if (type === 'auto') {
    const contentType = response.headers.get('content-type')?.split(';', 1)[0]?.trim().toLowerCase() ?? '';
    if (contentType === 'application/json' || contentType.endsWith('+json')) {
      const text = await response.text();
      return text === '' ? undefined : JSON.parse(text);
    }
    if (contentType.startsWith('text/')) return response.text();
    return response.blob();
  }
  if (type === 'blob') return response.blob();
  if (type === 'arraybuffer') return response.arrayBuffer();
  const text = await response.text();
  if (type === 'text') return text;
  return text === '' ? undefined : JSON.parse(text);
}
export function unwrapBusiness(payload: unknown, successCode: string | number = 200): unknown {
  if (!payload || typeof payload !== 'object') return payload;
  const value = payload as Record<string, unknown>;
  if (Object.hasOwn(value, 'code') && value.code !== successCode) {
    throw new ApiBusinessError(value.code, payload, String(value.msg ?? value.message ?? 'API business error'));
  }
  if (Object.hasOwn(value, 'rows')) return payload;
  return Object.hasOwn(value, 'data') ? value.data : payload;
}
