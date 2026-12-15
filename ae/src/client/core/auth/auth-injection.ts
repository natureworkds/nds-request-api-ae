import type { AuthInjection } from '../../auth-types.js';
import type { ApiErrorContext } from '../error-types.js';
import { ApiConfigError } from '../../errors.js';
import { record, configError } from '../foundation/guards.js';
import { requestHeaders } from '../foundation/url.js';
/** Normalize without coercing host objects/strings into material and check duplicate header slots. */
export function injection(value: unknown, context: ApiErrorContext): AuthInjection {
  try {
    if (!record(value) || Object.keys(value).some(key => !['headers', 'query', 'credentials'].includes(key)))
      configError('Invalid adapter output', 'API_CONFIG_INVALID', context);
    const slots = new Map<string, string>();
    if (value.headers !== undefined && !(value.headers instanceof Headers)) {
      if (!Array.isArray(value.headers) && !record(value.headers))
        configError('Invalid adapter headers', 'API_CONFIG_INVALID', context);
      const entries = Array.isArray(value.headers) ? value.headers : Object.entries(value.headers);
      for (const entry of entries) {
        if (!Array.isArray(entry) || entry.length !== 2 || typeof entry[0] !== 'string' || typeof entry[1] !== 'string')
          configError('Invalid adapter header pair', 'API_CONFIG_INVALID', context);
        const key = entry[0].toLowerCase();
        if (slots.has(key) && slots.get(key) !== entry[1])
          configError('Conflicting adapter headers', 'API_CONFIG_INVALID', context);
        slots.set(key, entry[1]);
      }
    }
    const headers = requestHeaders(value.headers as HeadersInit | undefined, context);
    const query: [string, string][] = [];
    if (value.query !== undefined) {
      if (!Array.isArray(value.query)) configError('Invalid adapter query', 'API_CONFIG_INVALID', context);
      for (const entry of value.query) {
        if (
          !Array.isArray(entry) ||
          entry.length !== 2 ||
          typeof entry[0] !== 'string' ||
          !entry[0] ||
          typeof entry[1] !== 'string' ||
          !entry[1] ||
          /[\u0000-\u001f\u007f]/.test(entry.join(''))
        )
          configError('Invalid adapter query pair', 'API_CONFIG_INVALID', context);
        query.push([entry[0], entry[1]]);
      }
    }
    if (
      value.credentials !== undefined &&
      (typeof value.credentials !== 'string' || !['same-origin', 'include', 'omit'].includes(value.credentials))
    )
      configError('Invalid adapter credentials mode', 'API_CONFIG_INVALID', context);
    if (headers.keys().next().done && !query.length && value.credentials === undefined)
      configError('Authentication adapter returned no injection', 'API_CONFIG_INVALID', context);
    return {
      headers,
      query,
      ...(value.credentials !== undefined ? { credentials: value.credentials as RequestCredentials } : {})
    };
  } catch (cause) {
    if (cause instanceof ApiConfigError) throw cause;
    throw new ApiConfigError('Invalid authentication injection', { errorCode: 'API_CONFIG_INVALID', context, cause });
  }
}
