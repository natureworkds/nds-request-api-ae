import type { NdsAPI } from './core/types.js';
import type { SseClient, SseOptions, SseEvent, StreamState } from './stream-types.js';
import { ApiError, ApiAbortError, ApiConfigError, ApiNetworkError, ApiParseError } from './errors.js';
import { getState } from './core/state.js';
import { cancelled, waitFor } from './core/guards.js';
import { linkSignals } from './core/signals.js';
import { deadlineTimer } from './core/deadline.js';
import { replayAllowed } from './core/replay.js';
import { openResponse, type OpenResponse } from './core/request.js';
import { StreamBudget, textBytes } from './streams/resources.js';
import { ReceiveHub } from './streams/consumers.js';
import { readSse } from './streams/sse-reader.js';
import { sseConfig } from './streams/sse-config.js';
export type { SseClient, SseOptions, SseCallOptions, SseEvent, StreamState, ReconnectPolicy } from './stream-types.js';

/** Creates a lazy, instance-owned fetch stream. Creation never reads credentials or sends. */
export function createSseClient<T = unknown>(instance: NdsAPI, provided: SseOptions<T>): SseClient<T> {
  const state = getState(instance);
  const {
    context,
    options,
    path,
    decoder,
    request,
    headers,
    snapshot,
    limits,
    reconnect,
    lastId: initialId
  } = sseConfig(state, provided);
  let lastId = initialId;
  const controller = new AbortController();
  const budget = new StreamBudget(state, context);
  let current: StreamState = 'idle',
    releaseConnection: (() => void) | undefined;
  let opening: Promise<void> | undefined, opened: OpenResponse | undefined;
  let cursorRelease: () => void = () => {},
    unlink: () => void = () => {},
    activated = false;
  let serverRetry: number | undefined,
    attempts = 0;
  const hub = new ReceiveHub<SseEvent<T>>(budget, limits, () => close());
  const close = (error?: import('./errors.js').ApiErrorUnion) => {
    if (current === 'closed') return;
    current = 'closed';
    controller.abort(error ?? new ApiAbortError('SSE closed', { errorCode: 'API_ABORTED', context }));
    opened?.close();
    opened = undefined;
    hub.end(error);
    releaseConnection?.();
    releaseConnection = undefined;
    cursorRelease();
    cursorRelease = () => {};
    unlink();
    state.disposables.delete(dispose);
  };
  const dispose = () => close(new ApiAbortError('SSE instance destroyed', { errorCode: 'API_ABORTED', context }));
  const onAbort = () => close(ApiError.from(controller.signal.reason, context));
  controller.signal.addEventListener('abort', onAbort, { once: true });
  const activate = () => {
    getState(instance);
    if (activated) return;
    activated = true;
    cursorRelease = budget.take(textBytes(lastId));
    try {
      unlink = linkSignals(controller, [state.controller.signal, options.signal], context);
      cancelled(controller.signal, context);
      state.disposables.add(dispose);
    } catch (cause) {
      unlink();
      cursorRelease();
      cursorRelease = () => {};
      if (ApiError.is(cause)) throw cause;
      throw new ApiConfigError('Invalid SSE signal', { errorCode: 'API_CONFIG_INVALID', context, cause });
    }
  };
  const handshake = async (): Promise<OpenResponse | undefined> => {
    if (lastId)
      headers.set(
        'Last-Event-ID',
        Array.from(new TextEncoder().encode(lastId), byte => String.fromCharCode(byte)).join('')
      );
    else headers.delete('Last-Event-ID');
    const body = snapshot.create();
    const response = await openResponse(state, path, {
      ...request,
      headers,
      ...(body !== undefined ? { body } : {}),
      signal: controller.signal
    });
    if (controller.signal.aborted) {
      response.close();
      cancelled(controller.signal, context);
    }
    if (response.response.status === 204) {
      response.close();
      return undefined;
    }
    if (
      response.response.status !== 200 ||
      response.response.headers.get('Content-Type')?.split(';')[0]?.trim().toLowerCase() !== 'text/event-stream' ||
      !response.response.body
    ) {
      response.close();
      throw new ApiParseError('Expected HTTP 200 text/event-stream', {
        errorCode: 'API_PARSE_FAILED',
        context: { ...context, phase: 'handshake' }
      });
    }
    return response;
  };
  const delay = async (ms: number) => {
    let stop = () => {};
    try {
      await waitFor(
        new Promise<void>(resolve => {
          stop = deadlineTimer(performance.now() + ms, resolve);
        }),
        controller.signal,
        context
      );
    } finally {
      stop();
    }
  };
  const pump = async (first: OpenResponse) => {
    let next: OpenResponse | undefined | null = first;
    for (;;) {
      let failure: import('./errors.js').ApiErrorUnion | undefined;
      try {
        if (next === null) {
          first.assertCurrent();
          next = await handshake();
          opened = next;
          first.assertCurrent();
        }
        opened = next;
        if (!next) {
          await hub.drain();
          close();
          return;
        }
        current = 'open';
        await readSse(
          next,
          budget,
          hub,
          limits,
          controller.signal,
          decoder,
          lastId,
          id => {
            const release = budget.take(textBytes(id));
            cursorRelease();
            cursorRelease = release;
            lastId = id;
          },
          ms => {
            serverRetry = Math.max(1, Math.min(ms, reconnect ? reconnect.maxDelayMs : 30000));
          }
        );
      } catch (cause) {
        failure = ApiError.from(controller.signal.aborted ? controller.signal.reason : cause, context);
      }
      opened = undefined;
      if (current === 'closed') return;
      if (failure && failure.kind !== 'network') throw failure;
      if (
        !reconnect ||
        attempts >= reconnect.limit ||
        !snapshot.replayable ||
        !replayAllowed(state, request, headers, context)
      ) {
        if (failure) throw failure;
        await hub.drain();
        close();
        return;
      }
      hub.notify(
        failure ?? new ApiNetworkError('SSE stream ended; reconnecting', { errorCode: 'API_NETWORK_FAILED', context })
      );
      current = 'reconnecting';
      const base = serverRetry ?? Math.min(reconnect.maxDelayMs, reconnect.baseDelayMs * 2 ** attempts);
      attempts++;
      await delay(Math.min(reconnect.maxDelayMs, base * (0.8 + Math.random() * 0.4)));
      next = null;
    }
  };
  const connect = (): Promise<void> => {
    if (current === 'closed')
      return Promise.reject(
        new ApiConfigError('SSE handle is closed', { errorCode: 'API_INSTANCE_NOT_READY', context })
      );
    if (opening) return opening;
    try {
      activate();
      cancelled(controller.signal, context);
      releaseConnection = budget.connection();
    } catch (cause) {
      const error = ApiError.from(cause, context);
      close(error);
      return Promise.reject(error);
    }
    current = 'connecting';
    opening = handshake()
      .then(response => {
        if (!response) {
          close();
          return;
        }
        current = 'open';
        void pump(response).catch(cause => close(ApiError.from(cause, context)));
      })
      .catch(cause => {
        const error = ApiError.from(cause, context);
        close(error);
        throw error;
      });
    return opening;
  };
  return Object.freeze({
    get state() {
      return state.destroyed ? 'closed' : current;
    },
    connect,
    close: () => close(),
    onError: (listener: (error: import('./errors.js').ApiErrorUnion) => void) => {
      const release = hub.onError(listener);
      try {
        if (current !== 'closed') activate();
      } catch (cause) {
        release();
        close(ApiError.from(cause, context));
        throw cause;
      }
      return () => {
        release();
        if (!hub.registered && current === 'idle') {
          unlink();
          unlink = () => {};
          cursorRelease();
          cursorRelease = () => {};
          state.disposables.delete(dispose);
          activated = false;
        }
      };
    },
    [Symbol.asyncIterator]: () => hub.iterator(connect)
  });
}
