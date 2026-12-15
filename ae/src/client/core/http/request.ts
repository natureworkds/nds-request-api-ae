import type { HttpRequestOptions, HttpResult } from '../types.js';
import type { RuntimeState } from '../state.js';
import type { ApiErrorContext } from '../error-types.js';
import { ApiError, ApiTimeoutError, ApiConfigError, ApiAuthError } from '../../errors.js';
import { retainCall } from '../state.js';
import { cancelled, sleep } from '../foundation/guards.js';
import { resolveAuth, type ResolvedAuth } from '../auth/auth.js';
import { retainControlRequest } from '../scheduling/control-work.js';
import { linkSignals } from '../scheduling/signals.js';
import { consumeResponse } from './response.js';
import { transport } from './transport.js';
import { replayAllowed } from '../recovery/replay.js';
import { recoverAuth, assertReplayAuth, assertAuthCurrent, failedReplay } from '../recovery/recovery.js';
import { recoveryError } from '../recovery/recovery-context.js';
import type { AuthContextSnapshot } from '../../auth-types.js';
import { deadlineTimer } from '../foundation/deadline.js';
import { prepareRequest, type TicketExecution, type PreparedRequest } from './request-input.js';
import { attachOperation } from '../operations/idempotency.js';
import { dedupeRequest, type SharedRequest } from '../operations/dedupe.js';

export interface OpenResponse {
  readonly response: Response;
  /** Private stream lease: reject publication after a session change. */
  assertCurrent(): void;
  close(): void;
}
export async function request(state: RuntimeState, path: string, options: HttpRequestOptions): Promise<unknown> {
  const prepared = prepareRequest(state, path, options, false);
  if (options.dedupe !== undefined)
    return dedupeRequest(
      state,
      prepared,
      (input, shared) => executePrepared(state, input, false, undefined, shared) as Promise<HttpResult<unknown>>
    );
  return executePrepared(state, prepared, false);
}
export function openResponse(state: RuntimeState, path: string, options: HttpRequestOptions): Promise<OpenResponse> {
  return execute(state, path, options, true) as Promise<OpenResponse>;
}
export interface TicketResponse extends HttpResult<unknown> {
  readonly auth: ResolvedAuth;
  readonly replayed: boolean;
}
/** Internal only: uses the same final Fetch/auth/recovery chain without host business policy. */
export function ticketResponse(
  state: RuntimeState,
  path: string,
  options: HttpRequestOptions,
  execution: TicketExecution
): Promise<TicketResponse> {
  return execute(state, path, options, false, execution) as Promise<TicketResponse>;
}
async function execute(
  state: RuntimeState,
  path: string,
  provided: HttpRequestOptions,
  raw: boolean,
  ticket?: TicketExecution
): Promise<unknown> {
  return executePrepared(state, prepareRequest(state, path, provided, raw, ticket), raw, ticket);
}
async function executePrepared(
  state: RuntimeState,
  prepared: PreparedRequest,
  raw: boolean,
  ticket?: TicketExecution,
  shared?: SharedRequest
): Promise<unknown> {
  const { options, operation, method, context, origin, url, headers, body, bodySnapshot, retry, policy, timeout } =
    prepared;
  const releaseCall =
    shared?.release ?? (ticket ? retainControlRequest(state, origin, context) : retainCall(state, origin, context));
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
    expected: AuthContextSnapshot | undefined = ticket?.expected?.snapshot,
    originalError: ApiAuthError | undefined = ticket?.expected?.error;
  let operationLease: Awaited<ReturnType<typeof attachOperation>>;
  let initialAuth = shared?.auth;
  try {
    if ((raw || ticket) && options.idempotency !== undefined)
      throw new ApiConfigError('Operation contexts apply to ordinary HTTP only', {
        errorCode: 'API_CAPABILITY_MISSING',
        context
      });
    operationLease = shared
      ? shared.operationLease
      : await attachOperation(
          state,
          { options, operation, method, context, origin, url, headers, body, bodySnapshot, retry, policy, timeout },
          controller.signal
        );
    for (;;) {
      checkDeadline();
      const auth =
        initialAuth ??
        (await resolveAuth(state, origin, { ...options, headers, method }, operation, controller.signal, {
          ...context,
          phase: 'auth'
        }));
      initialAuth = undefined;
      operationLease?.authorize(auth);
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
      const releaseSlot = await origin.queue.acquire(queueCall, !!ticket);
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
            // Each SSE handle and reconnect needs an independent network response.
            ...(raw ? { cache: 'no-store' as const } : {}),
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
            operationLease?.authorize(auth);
            operationLease?.markSent();
          }
        );
        checkDeadline();
        operationLease?.observe(response.headers);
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
        const result = await consumeResponse(
          state,
          response,
          { ...options, method },
          operation,
          context,
          policy,
          () => {
            checkDeadline();
            assertAuthCurrent(state, auth, context, false);
          },
          ticket ? 'ws-ticket' : undefined
        );
        checkDeadline();
        assertAuthCurrent(state, auth, context, false);
        return ticket
          ? ({ ...result, auth, replayed } satisfies TicketResponse)
          : options.withResponse
            ? result
            : result.data;
      } catch (cause) {
        const error = ApiError.from(controller.signal.aborted ? controller.signal.reason : cause, context);
        if (
          !controller.signal.aborted &&
          error.kind === 'auth' &&
          error.response &&
          state.config.auth?.recovery &&
          ticket?.recover !== false
        ) {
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
    const error = ApiError.from(controller.signal.aborted ? controller.signal.reason : cause, context);
    operationLease?.finish(error);
    throw error;
  } finally {
    operationLease?.finish();
    releaseCall();
    if (!retainedStream) close();
  }
}
