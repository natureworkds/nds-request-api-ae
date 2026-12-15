import type { ApiErrorContext } from '../core/error-types.js';
import type { ApiErrorUnion } from '../errors.js';
import { ApiAuthError, ApiNetworkError, ApiTimeoutError, ApiError } from '../errors.js';
import { deadlineTimer } from '../core/foundation/deadline.js';

/** Owns exactly one native attempt; completion never exposes a native event/URL carrying a ticket. */
export class WsConnection {
  readonly socket: WebSocket;
  readonly opened: Promise<void>;
  readonly ended: Promise<ApiErrorUnion>;
  private resolveOpen!: () => void;
  private rejectOpen!: (error: ApiErrorUnion) => void;
  private resolveEnd!: (error: ApiErrorUnion) => void;
  private isOpen = false;
  private done = false;
  private stopTimer: () => void = () => {};
  private unwatch: () => void = () => {};
  constructor(
    url: URL,
    protocols: readonly string[] | undefined,
    timeoutMs: number,
    private readonly context: ApiErrorContext,
    private readonly assertCurrent: () => void,
    receive: (value: unknown) => void
  ) {
    // Native construction is the only place the ephemeral ticket URL is consumed.
    try {
      this.socket = new WebSocket(url, protocols ? [...protocols] : []);
    } catch {
      throw new ApiNetworkError('WS could not start', { errorCode: 'API_NETWORK_FAILED', context });
    }
    this.socket.binaryType = 'arraybuffer';
    this.opened = new Promise((resolve, reject) => {
      this.resolveOpen = resolve;
      this.rejectOpen = reject;
    });
    this.ended = new Promise(resolve => {
      this.resolveEnd = resolve;
    });
    const open = () => {
      if (this.done) return;
      try {
        assertCurrent();
        this.isOpen = true;
        this.stopTimer();
        this.resolveOpen();
      } catch (cause) {
        this.finish(ApiError.from(cause, context));
      }
    };
    const message = (event: MessageEvent) => {
      if (this.done || !this.isOpen) return;
      try {
        assertCurrent();
        receive(event.data);
      } catch (cause) {
        this.finish(ApiError.from(cause, context));
      }
    };
    const close = (event: CloseEvent) => {
      if (this.done) return;
      const details = {
        ...context,
        phase: this.isOpen ? ('stream' as const) : ('handshake' as const),
        closeCode: event.code,
        wasClean: event.wasClean
      };
      const options = { context: details, errorCode: 'API_NETWORK_FAILED' };
      this.finish(
        this.isOpen && [4401, 4403].includes(event.code)
          ? new ApiAuthError('WS authorization ended', {
              ...options,
              errorCode: event.code === 4401 ? 'AUTH_EXPIRED' : 'AUTH_FORBIDDEN',
              reason: event.code === 4401 ? 'expired' : 'forbidden'
            })
          : new ApiNetworkError('WS connection ended', options)
      );
    };
    // Error is observable even when a platform does not deliver a subsequent CloseEvent.
    const error = () =>
      this.finish(
        new ApiNetworkError('WS network failure', {
          errorCode: 'API_NETWORK_FAILED',
          context: { ...context, phase: this.isOpen ? 'stream' : 'handshake' }
        })
      );
    this.socket.addEventListener('open', open);
    this.socket.addEventListener('message', message);
    this.socket.addEventListener('close', close);
    this.socket.addEventListener('error', error);
    this.unwatch = () => {
      this.socket.removeEventListener('open', open);
      this.socket.removeEventListener('message', message);
      this.socket.removeEventListener('close', close);
      this.socket.removeEventListener('error', error);
    };
    this.stopTimer = deadlineTimer(performance.now() + timeoutMs, () =>
      this.finish(new ApiTimeoutError('WS handshake timed out', { errorCode: 'API_TIMEOUT', context }))
    );
  }
  /** Revoke delivery synchronously; native close cannot retract already queued sends. */
  finish(error: ApiErrorUnion, code?: number, reason?: string): void {
    if (this.done) return;
    this.done = true;
    this.stopTimer();
    this.unwatch();
    if (!this.isOpen) this.rejectOpen(error);
    this.resolveEnd(error);
    try {
      if (this.socket.readyState < 2) {
        if (code === undefined && reason === undefined) this.socket.close();
        else this.socket.close(code, reason);
      }
    } catch {
      /* The terminal decision has already been published. */
    }
  }
}
