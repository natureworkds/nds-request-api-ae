import type { HttpRequestOptions } from './types.js';
import type { RuntimeState } from './state.js';
import type { ApiErrorContext } from './error-types.js';
import type { AuthContextSnapshot } from '../auth-types.js';
import type { ResponsePolicy } from '../policy-types.js';
import { ApiConfigError, ApiAuthError } from '../errors.js';
import { originFor } from './state.js';
import { checkKeys, positive } from './guards.js';
import { requestURL, requestHeaders } from './url.js';
import { candidateProfile, validateRetry } from './config.js';
import { internalOperation, type InternalOptions } from './operation.js';
import { responsePolicy } from './response.js';
import { validateRequestAuth } from './auth-config.js';
import { validateReplay, snapshotBody } from './replay.js';
import { assertCapabilities } from './capabilities.js';

export interface TicketExecution {
  readonly context: ApiErrorContext;
  readonly policy: ResponsePolicy;
  readonly recover: boolean;
  readonly expected?: { readonly snapshot: AuthContextSnapshot; readonly error: ApiAuthError };
}
const requestKeys = [
  'origin',
  'method',
  'query',
  'body',
  'json',
  'responseType',
  'decoder',
  'signal',
  'headers',
  'auth',
  'authReplay',
  'credentials',
  'timeoutMs',
  'retry',
  'responsePolicy',
  'withResponse',
  'idempotency',
  'dedupe'
];
/** Shared HTTP/SSE/ticket validation and snapshots; never starts host work or network. */
export type PreparedRequest = ReturnType<typeof prepareRequest>;
export function prepareRequest(
  state: RuntimeState,
  path: string,
  provided: HttpRequestOptions,
  raw: boolean,
  ticket?: TicketExecution
) {
  assertCapabilities('http', {
    phase: ticket ? 'handshake' : 'request',
    transport: ticket ? 'websocket' : raw ? 'sse' : 'http',
    instanceId: state.id
  });
  const options: InternalOptions = { ...provided };
  const operation = options[internalOperation];
  const method = options.method ?? 'GET';
  const context: ApiErrorContext = {
    instanceId: state.id,
    originTag: options.origin,
    method,
    path: operation?.path ?? path,
    requestId: `req-${crypto.randomUUID()}`,
    phase: raw ? 'handshake' : 'request',
    transport: raw ? 'sse' : 'http',
    ...(ticket ? ticket.context : {}),
    ...(operation
      ? {
          sourceId: operation.meta.sourceId,
          group: operation.meta.group,
          operation: operation.meta.operation,
          operationId: operation.meta.operationId
        }
      : {})
  };
  checkKeys(options, requestKeys, context);
  if (typeof options.origin !== 'string' || !options.origin)
    throw new ApiConfigError('An origin is required', { errorCode: 'API_ORIGIN_NOT_CONFIGURED', context });
  if (options.withResponse !== undefined && typeof options.withResponse !== 'boolean')
    throw new ApiConfigError('withResponse must be boolean', { errorCode: 'API_CONFIG_INVALID', context });
  validateRequestAuth(options.auth, context);
  validateReplay(options.authReplay, context);
  if (options.credentials !== undefined && !['same-origin', 'omit', 'include'].includes(options.credentials))
    throw new ApiConfigError('Invalid credentials mode', { errorCode: 'API_CONFIG_INVALID', context });
  if (
    options.signal &&
    (typeof options.signal.aborted !== 'boolean' || typeof options.signal.addEventListener !== 'function')
  )
    throw new ApiConfigError('Invalid AbortSignal', { errorCode: 'API_CONFIG_INVALID', context });
  if (options.responseType !== undefined && !['json', 'text', 'blob', 'void'].includes(options.responseType))
    throw new ApiConfigError('Invalid responseType', { errorCode: 'API_CONFIG_INVALID', context });
  if (!['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'].includes(method))
    throw new ApiConfigError('Method is unavailable in the browser transport', {
      errorCode: 'API_CAPABILITY_MISSING',
      context
    });
  if (options.json !== undefined && options.body !== undefined)
    throw new ApiConfigError('json and body are mutually exclusive', { errorCode: 'API_CONFIG_INVALID', context });
  if (['GET', 'HEAD'].includes(method) && (options.body != null || options.json !== undefined))
    throw new ApiConfigError('GET/HEAD cannot carry a request body', { errorCode: 'API_CONFIG_INVALID', context });
  if (operation && (operation.origin !== options.origin || operation.method !== method))
    throw new ApiConfigError('Generated operation binding is inconsistent', {
      errorCode: 'API_CONFIG_INVALID',
      context
    });
  const origin = originFor(state, options.origin, context);
  const url = requestURL(origin.config.baseURL, path, options.query, context);
  if (operation?.encodedQuery !== undefined) {
    if (
      options.query ||
      typeof operation.encodedQuery !== 'string' ||
      /[#\s\u0000-\u001f]/u.test(operation.encodedQuery)
    )
      throw new ApiConfigError('Invalid generated query binding', { errorCode: 'API_CONFIG_INVALID', context });
    url.search = operation.encodedQuery;
  }
  const headers = requestHeaders(options.headers, context);
  let body = options.body;
  if (options.json !== undefined) {
    try {
      body = JSON.stringify(options.json);
    } catch (cause) {
      throw new ApiConfigError('JSON body cannot be serialized', { errorCode: 'API_CONFIG_INVALID', context, cause });
    }
    if (!headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  }
  const bodySnapshot = snapshotBody(body);
  const retry = options.retry ?? origin.config.retry ?? false;
  if (retry) validateRetry(retry);
  const policy = ticket ? ticket.policy : responsePolicy(state, operation, options);
  const timeout = positive(options.timeoutMs, origin.config.timeoutMs ?? candidateProfile.timeoutMs, 'timeoutMs');
  return { options, operation, method, context, origin, url, headers, body, bodySnapshot, retry, policy, timeout };
}
