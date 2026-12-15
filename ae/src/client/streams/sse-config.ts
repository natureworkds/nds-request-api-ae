import type { RuntimeState } from '../core/state.js';
import type { HttpRequestOptions } from '../core/types.js';
import type { SseOptions } from '../stream-types.js';
import { ApiConfigError } from '../errors.js';
import { originFor } from '../core/state.js';
import { receiveLimits, validateRetry } from '../core/config/config.js';
import { checkKeys, positive, record, configError } from '../core/foundation/guards.js';
import { validateRequestAuth } from '../core/config/auth-config.js';
import { requestHeaders, requestURL } from '../core/foundation/url.js';
import { snapshotBody, validateReplay } from '../core/recovery/replay.js';
import { textBytes } from './resources.js';
import { internalOperation, type InternalOptions } from '../core/operations/operation.js';
import { assertCapabilities } from '../core/capabilities.js';

/** Validate and snapshot handle input before credentials, registration or network. */
export function sseConfig<T>(state: RuntimeState, provided: SseOptions<T>) {
  assertCapabilities('sse', { phase: 'stream', transport: 'sse', instanceId: state.id });
  if (!provided || typeof provided !== 'object')
    throw new ApiConfigError('SSE options are required', {
      errorCode: 'API_CONFIG_INVALID',
      context: { phase: 'init' }
    });
  const options = { ...provided };
  const operation = (options as InternalOptions)[internalOperation];
  const context = {
    instanceId: state.id,
    originTag: options.origin,
    path: operation?.path ?? options.path,
    method: options.method ?? 'GET',
    phase: 'stream' as const,
    transport: 'sse' as const,
    connectionId: `sse-${crypto.randomUUID()}`,
    ...(operation
      ? {
          sourceId: operation.meta.sourceId,
          group: operation.meta.group,
          operation: operation.meta.operation,
          operationId: operation.meta.operationId
        }
      : {})
  };
  checkKeys(
    options,
    [
      'origin',
      'path',
      'method',
      'query',
      'body',
      'json',
      'headers',
      'auth',
      'authReplay',
      'credentials',
      'timeoutMs',
      'retry',
      'signal',
      'decoder',
      'resumeFrom',
      'reconnect',
      'limits'
    ],
    context
  );
  const origin = originFor(state, options.origin, context);
  requestURL(origin.config.baseURL, options.path, options.query, context);
  validateRequestAuth(options.auth, context);
  validateReplay(options.authReplay, context);
  if (options.limits !== undefined && !record(options.limits)) configError('Invalid SSE limits');
  if (options.reconnect !== undefined && options.reconnect !== false && !record(options.reconnect))
    configError('Invalid SSE reconnect policy');
  if (options.retry !== undefined && options.retry !== false) validateRetry(options.retry);
  if (options.timeoutMs !== undefined) positive(options.timeoutMs, 1, 'timeoutMs');
  if (options.body !== undefined && options.json !== undefined) configError('json and body are mutually exclusive');
  if (options.resumeFrom !== undefined && typeof options.resumeFrom !== 'string') configError('Invalid SSE resumeFrom');
  const limits = receiveLimits(true, state.config.resources?.streams?.sse, origin.config.streams?.sse, options.limits);
  if (options.decoder !== undefined && typeof options.decoder !== 'function')
    throw new ApiConfigError('SSE decoder must be synchronous', { errorCode: 'API_CONFIG_INVALID', context });
  const reconnect =
    options.reconnect === false
      ? (false as const)
      : { limit: 5, baseDelayMs: 1000, maxDelayMs: 30000, ...options.reconnect };
  if (reconnect) validateRetry(reconnect);
  const headers = requestHeaders(options.headers, context);
  const lastId = options.resumeFrom ?? headers.get('Last-Event-ID') ?? '';
  if (typeof lastId !== 'string' || /[\u0000-\u001f\u007f]/.test(lastId) || textBytes(lastId) > limits.maxLineBytes)
    throw new ApiConfigError('Invalid SSE resumeFrom header', { errorCode: 'API_CONFIG_INVALID', context });
  headers.set('Accept', 'text/event-stream');
  const { path, decoder, resumeFrom: _resume, reconnect: _reconnect, limits: _limits, ...http } = options;
  const request: HttpRequestOptions = { ...http, headers, retry: options.retry ?? false };
  let snapshot: ReturnType<typeof snapshotBody>;
  try {
    snapshot = snapshotBody(request.json === undefined ? request.body : JSON.stringify(request.json));
  } catch (cause) {
    throw new ApiConfigError('SSE JSON body cannot be serialized', { errorCode: 'API_CONFIG_INVALID', context, cause });
  }
  if (request.json !== undefined && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  delete (request as { json?: unknown }).json;
  return { context, options, path, decoder, request, headers, snapshot, limits, reconnect, lastId };
}
