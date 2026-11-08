import type { HttpRequestOptions } from './types.js';
import type { RuntimeState } from './state.js';
import type { ApiErrorContext } from './error-types.js';
import { ApiError, ApiTimeoutError, ApiConfigError, ApiAuthError } from '../errors.js';
import { originFor, retainCall } from './state.js';
import { checkKeys, cancelled, positive, sleep } from './guards.js';
import { requestURL, requestHeaders } from './url.js';
import { candidateProfile, validateRetry } from './config.js';
import { resolveAuth } from './auth.js';
import { linkSignals } from './signals.js';
import { internalOperation, type InternalOptions } from './operation.js';
import { consumeResponse, responsePolicy } from './response.js';
import { transport } from './transport.js';
import { validateRequestAuth } from './auth-config.js';
import { validateReplay, snapshotBody, replayAllowed } from './replay.js';
import { recoverAuth, assertReplayAuth, assertAuthCurrent, failedReplay } from './recovery.js';
import { recoveryError } from './recovery-context.js';
import type { AuthContextSnapshot } from '../auth-types.js';
import { deadlineTimer } from './deadline.js';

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
export interface OpenResponse {
  readonly response: Response;
  /** Private stream lease: reject publication after a session change. */
  assertCurrent(): void;
  close(): void;
}
export function request(state: RuntimeState, path: string, options: HttpRequestOptions): Promise<unknown> {
  return execute(state, path, options, false);
}
export function openResponse(state: RuntimeState, path: string, options: HttpRequestOptions): Promise<OpenResponse> {
  return execute(state, path, options, true) as Promise<OpenResponse>;
}
async function execute(
  state: RuntimeState,
  path: string,
  provided: HttpRequestOptions,
  raw: boolean
): Promise<unknown> {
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
  const policy = responsePolicy(state, operation, options);
  const timeout = positive(options.timeoutMs, origin.config.timeoutMs ?? candidateProfile.timeoutMs, 'timeoutMs');
  const releaseCall = retainCall(state, origin, context);
  const controller = new AbortController();
  let unlink: () => void;
  try {
    unlink = linkSignals(controller, [state.controller.signal, options.signal], context);
  } catch (cause) {
    releaseCall();
    throw new ApiConfigError('Invalid request cancellation source', {
      errorCode: 'API_CONFIG_INVALID',
      context,
      cause
    });
  }
  state.active.add(controller);
  const deadline = performance.now() + timeout;
  const checkDeadline = () => {
    if (performance.now() >= deadline && !controller.signal.aborted)
      controller.abort(
        new ApiTimeoutError('Request exceeded its total deadline', { errorCode: 'API_TIMEOUT', context })
      );
    cancelled(controller.signal, context);
  };
  const stopTimer = deadlineTimer(deadline, () =>
    controller.abort(new ApiTimeoutError('Request exceeded its total deadline', { errorCode: 'API_TIMEOUT', context }))
  );
  let retainedStream = false;
  let disposed = false;
  const close = () => {
    if (disposed) return;
    disposed = true;
    stopTimer();
    unlink();
    state.active.delete(controller);
  };
  const queueCall = { signal: controller.signal, context, elapsed: 0, sent: false };
  let attempt = 0;
  let replayed = false,
    expected: AuthContextSnapshot | undefined,
    originalError: ApiAuthError | undefined;
  try {
    for (;;) {
      checkDeadline();
      const auth = await resolveAuth(state, origin, { ...options, headers, method }, operation, controller.signal, {
        ...context,
        phase: 'auth'
      });
      if (expected && originalError) assertReplayAuth(state, auth, expected, originalError);
      const target = new URL(url);
      for (const [key, value] of auth.query) {
        if (target.searchParams.getAll(key).some(existing => existing !== value))
          throw new ApiAuthError('Authentication query conflicts with request input', {
            errorCode: 'AUTH_INJECTION_CONFLICT',
            context,
            reason: 'rejected'
          });
        if (!target.searchParams.has(key))
          target.search += (target.search ? '&' : '') + new URLSearchParams([[key, value]]).toString();
      }
      const releaseSlot = await origin.queue.acquire(queueCall);
      try {
        checkDeadline();
        if (expected && originalError) assertReplayAuth(state, auth, expected, originalError);
        assertAuthCurrent(state, auth, context);
        queueCall.sent = true;
        const attemptBody = body != null ? bodySnapshot.create() : undefined;
        const response = await transport(
          target,
          {
            method,
            headers: auth.headers,
            signal: controller.signal,
            ...(attemptBody != null ? { body: attemptBody } : {}),
            ...((options.credentials ?? origin.config.credentials ?? auth.credentials)
              ? { credentials: options.credentials ?? origin.config.credentials ?? auth.credentials }
              : {})
          },
          context,
          () => {
            checkDeadline();
            if (expected && originalError) assertReplayAuth(state, auth, expected, originalError);
            assertAuthCurrent(state, auth, context);
          }
        );
        checkDeadline();
        try {
          assertAuthCurrent(state, auth, context, false);
        } catch (error) {
          void response.body?.cancel().catch(() => {});
          throw error;
        }
        if (raw && response.ok) {
          retainedStream = true;
          stopTimer();
          return {
            response,
            assertCurrent: () => assertAuthCurrent(state, auth, context, false),
            close: () => {
              controller.abort();
              close();
            }
          } satisfies OpenResponse;
        }
        const result = await consumeResponse(state, response, { ...options, method }, operation, context, policy);
        checkDeadline();
        assertAuthCurrent(state, auth, context, false);
        return options.withResponse ? result : result.data;
      } catch (cause) {
        const error = ApiError.from(controller.signal.aborted ? controller.signal.reason : cause, context);
        if (!controller.signal.aborted && error.kind === 'auth' && error.response && state.config.auth?.recovery) {
          releaseSlot();
          if (replayed) throw failedReplay(state, auth, error);
          const updated = await recoverAuth(state, auth, error, controller.signal);
          if (!bodySnapshot.replayable || !replayAllowed(state, { ...options, method }, headers, context))
            throw recoveryError(error, {
              outcome: 'refreshed',
              replay: 'not-allowed',
              reason: bodySnapshot.replayable ? 'operation-not-authorized' : 'body-not-rebuildable'
            });
          expected = updated;
          originalError = error;
          replayed = true;
          continue;
        }
        const retryable =
          retry &&
          !replayed &&
          attempt < retry.limit &&
          ['GET', 'HEAD', 'OPTIONS'].includes(method) &&
          !controller.signal.aborted &&
          (error.kind === 'network' ||
            (error.kind === 'http' && [408, 429, 500, 502, 503, 504].includes(error.response?.status ?? 0)));
        if (!retryable) throw error;
        releaseSlot();
        const delay = Math.min((retry.baseDelayMs ?? 250) * 2 ** attempt++, retry.maxDelayMs ?? 3000);
        await sleep(delay, controller.signal, context);
      } finally {
        releaseSlot();
      }
    }
  } catch (cause) {
    throw ApiError.from(controller.signal.aborted ? controller.signal.reason : cause, context);
  } finally {
    releaseCall();
    if (!retainedStream) close();
  }
}
