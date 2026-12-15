import type { NdsAPI } from './core/types.js';
import type { WsClient, WsOptions, WsData, StreamState } from './stream-types.js';
import type { ResolvedAuth } from './core/auth/auth.js';
import type { AuthContextSnapshot } from './auth-types.js';
import { ApiError, ApiAbortError, ApiConfigError, type ApiErrorUnion, type ApiAuthError } from './errors.js';
import { getState } from './core/state.js';
import { cancelled, sleep } from './core/foundation/guards.js';
import { linkSignals } from './core/scheduling/signals.js';
import { controlledSync } from './core/scheduling/control-work.js';
import { assertAuthCurrent, recoverAuth } from './core/recovery/recovery.js';
import { StreamBudget } from './streams/resources.js';
import { wsConfig } from './streams/ws-config.js';
import { fetchTicket } from './streams/ws-ticket.js';
import { WsConnection } from './streams/ws-connection.js';
import { validClose } from './streams/ws-data.js';
import { wsMessages } from './streams/ws-messages.js';
import { heartbeat } from './streams/ws-heartbeat.js';
export type { WsClient, WsOptions, WsData, WsTicketConfig, StreamState, ReconnectPolicy } from './stream-types.js';

/** One lazy native connection per handle. Only connect starts a WS/ticket attempt. */
export function createWsClient<R = unknown, S = WsData>(instance: NdsAPI, provided: WsOptions<R, S>): WsClient<R, S> {
  const state = getState(instance);
  const { options, context, url, limits, reconnect, timeoutMs } = wsConfig(state, provided);
  const streamContext = { ...context, phase: 'stream' as const };
  const controller = new AbortController(),
    budget = new StreamBudget(state, streamContext);
  let current: StreamState = 'idle',
    connection: WsConnection | undefined,
    auth: ResolvedAuth | undefined;
  let opening: Promise<void> | undefined,
    resolveOpen: (() => void) | undefined,
    rejectOpen: ((error: ApiErrorUnion) => void) | undefined;
  let activated = false,
    running = false,
    authRetried = false,
    attempts = 0;
  let releaseConnection = () => {},
    unlink = () => {},
    unwatchAuth = () => {},
    stopHeartbeat = () => {};
  let heart: ReturnType<typeof heartbeat<R, S>> | undefined;
  const finish = (error?: ApiErrorUnion, code?: number, reason?: string) => {
    if (current === 'closed') return;
    current = 'closed';
    const failure =
      error ?? new ApiAbortError('WS handle closed', { errorCode: 'API_ABORTED', context: streamContext });
    controller.abort(failure);
    stopHeartbeat();
    unwatchAuth();
    connection?.finish(failure, code, reason);
    connection = undefined;
    hub.end(error);
    rejectOpen?.(failure);
    rejectOpen = undefined;
    resolveOpen = undefined;
    releaseConnection();
    releaseConnection = () => {};
    unlink();
    state.disposables.delete(dispose);
  };
  const dispose = () =>
    finish(new ApiAbortError('WS instance destroyed', { errorCode: 'API_ABORTED', context: streamContext }));
  controller.signal.addEventListener('abort', () => finish(ApiError.from(controller.signal.reason, streamContext)), {
    once: true
  });
  const activate = () => {
    getState(instance);
    if (current === 'closed')
      throw new ApiConfigError('WS handle is closed', { errorCode: 'API_INSTANCE_NOT_READY', context });
    if (activated) return;
    activated = true;
    try {
      unlink = linkSignals(controller, [state.controller.signal, options.signal], streamContext);
      cancelled(controller.signal, streamContext);
      state.disposables.add(dispose);
    } catch (cause) {
      unlink();
      throw cause;
    }
  };
  const checkCurrent = () => {
    cancelled(controller.signal, streamContext);
    if (auth) assertAuthCurrent(state, auth, streamContext, false);
  };
  const { hub, send, receive, onMessage, messages } = wsMessages(
    budget,
    options,
    limits,
    () => (current === 'open' ? connection?.socket : undefined),
    checkCurrent,
    activate,
    finish,
    { active: () => !!heart?.active, receive: value => heart?.received(value) }
  );
  const watchAuth = (owned: WsConnection) => {
    unwatchAuth();
    unwatchAuth = () => {};
    if (!state.config.auth?.recovery || !auth?.provider?.context || !auth.snapshot) return;
    const stop = controlledSync(state, streamContext, () =>
      auth!.provider!.context!.subscribe(() => {
        if (connection !== owned || current === 'closed') return;
        try {
          checkCurrent();
        } catch (cause) {
          owned.finish(ApiError.from(cause, streamContext));
        }
      })
    );
    if (typeof stop !== 'function')
      throw new ApiConfigError('Authentication subscribe must return a release function', {
        errorCode: 'API_CONFIG_INVALID',
        context: streamContext
      });
    unwatchAuth = () => {
      try {
        const returned: unknown = stop();
        if (returned && typeof Reflect.get(Object(returned), 'then') === 'function')
          void Promise.resolve(returned).catch(() => {});
      } catch {
        /* Unsubscribe cannot block other owners from being released. */
      }
    };
    checkCurrent();
  };
  const run = async () => {
    let expected: { snapshot: AuthContextSnapshot; error: ApiAuthError } | undefined;
    for (;;) {
      try {
        checkCurrent();
        const ticket = await fetchTicket(state, options.ticket, context, controller.signal, !authRetried, expected);
        cancelled(controller.signal, context);
        auth = ticket.auth;
        checkCurrent();
        const target = new URL(url);
        target.searchParams.set('ticket', ticket.ticket);
        target.searchParams.set('connectionId', context.connectionId);
        const owned = new WsConnection(target, options.protocols, timeoutMs, context, checkCurrent, receive);
        connection = owned;
        try {
          watchAuth(owned);
        } catch (cause) {
          owned.finish(ApiError.from(cause, streamContext));
        }
        await owned.opened;
        checkCurrent();
        current = 'open';
        resolveOpen?.();
        resolveOpen = undefined;
        rejectOpen = undefined;
        opening = undefined;
        heart = heartbeat(
          state,
          options.heartbeat,
          streamContext,
          send,
          error => hub.notify(error),
          error => owned.finish(error)
        );
        stopHeartbeat = () => {
          heart?.stop();
          heart = undefined;
        };
        throw await owned.ended;
      } catch (cause) {
        stopHeartbeat();
        unwatchAuth();
        unwatchAuth = () => {};
        connection = undefined;
        if (current === 'closed') return;
        const error = ApiError.from(controller.signal.aborted ? controller.signal.reason : cause, context);
        if (
          error.kind === 'auth' &&
          error.reason === 'expired' &&
          error.context.closeCode === 4401 &&
          !authRetried &&
          auth &&
          state.config.auth?.recovery
        ) {
          authRetried = true;
          current = 'reconnecting';
          hub.notify(error);
          cancelled(controller.signal, context);
          expected = { snapshot: await recoverAuth(state, auth, error, controller.signal), error };
          continue;
        }
        if (!['network', 'timeout'].includes(error.kind) || !reconnect || attempts >= reconnect.limit) throw error;
        current = 'reconnecting';
        hub.notify(error);
        cancelled(controller.signal, context);
        const ms = Math.min(reconnect.maxDelayMs, reconnect.baseDelayMs * 2 ** attempts++);
        await sleep(Math.min(reconnect.maxDelayMs, ms * (0.8 + Math.random() * 0.4)), controller.signal, context);
      }
    }
  };
  const connect = (): Promise<void> => {
    if (current === 'open') return Promise.resolve();
    if (opening) return opening;
    try {
      activate();
      if (!running) releaseConnection = budget.connection();
    } catch (cause) {
      const error = ApiError.from(cause, context);
      finish(error);
      return Promise.reject(error);
    }
    opening = new Promise((resolve, reject) => {
      resolveOpen = resolve;
      rejectOpen = reject;
    });
    if (!running) {
      running = true;
      current = 'connecting';
      void run().catch(cause => finish(ApiError.from(cause, context)));
    }
    return opening;
  };
  const releaseIdle = () => {
    if (current === 'idle' && !hub.registered) {
      unlink();
      unlink = () => {};
      state.disposables.delete(dispose);
      activated = false;
    }
  };
  const observe = (register: () => () => void): (() => void) => {
    activate();
    try {
      const release = register();
      return () => {
        release();
        releaseIdle();
      };
    } catch (cause) {
      releaseIdle();
      throw cause;
    }
  };
  return Object.freeze({
    get state() {
      return state.destroyed ? 'closed' : current;
    },
    get bufferedAmount() {
      return connection?.socket.bufferedAmount ?? 0;
    },
    connect,
    send,
    close(code?: number, reason?: string) {
      if (current === 'closed') return;
      validClose(code, reason, streamContext);
      finish(undefined, code, reason);
    },
    onError: (listener: (error: ApiErrorUnion) => void) => observe(() => hub.onError(listener)),
    onMessage: (listener: (message: R) => void) => observe(() => onMessage(listener)),
    messages
  });
}
