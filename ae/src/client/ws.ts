import type { NdsAPI } from './core/api.js';
import { StreamPool } from './streams/pool.js';
import { notify } from './streams/notify.js';
export interface WsOptions {
  url: string;
  protocols?: string | string[];
  retryDelay?: number;
  retryLimit?: number;
  heartbeat?: {
    message: string;
    isHeartbeatResponse: (data: unknown) => boolean;
    interval: number;
    pongTimeout: number;
  };
  onOpen?: () => void;
  onMessage?: (data: unknown) => void;
  onClose?: (event: CloseEvent) => void;
  onFailed?: () => void;
}
export class WsClient {
  private socket: WebSocket | undefined;
  private retryTimer: ReturnType<typeof setTimeout> | undefined;
  private heartbeatTimer: ReturnType<typeof setTimeout> | undefined;
  private pongTimer: ReturnType<typeof setTimeout> | undefined;
  private disposed = false;
  private attempts = 0;
  private unregister: (() => void) | undefined;
  private readonly options: WsOptions;
  constructor(options: WsOptions, owner?: NdsAPI) {
    const url = new URL(options.url);
    if (!['ws:', 'wss:'].includes(url.protocol) || url.username || url.password)
      throw new TypeError('Invalid WebSocket URL');
    if (
      !Number.isFinite(options.retryDelay ?? 1000) ||
      (options.retryDelay ?? 1000) < 0 ||
      !Number.isInteger(options.retryLimit ?? 3) ||
      (options.retryLimit ?? 3) < 0
    )
      throw new TypeError('Invalid WebSocket retry');
    if (
      options.heartbeat &&
      ![options.heartbeat.interval, options.heartbeat.pongTimeout].every(value => Number.isFinite(value) && value > 0)
    )
      throw new TypeError('Invalid WebSocket heartbeat');
    this.options = {
      ...options,
      ...(Array.isArray(options.protocols) ? { protocols: [...options.protocols] } : {}),
      ...(options.heartbeat ? { heartbeat: { ...options.heartbeat } } : {})
    };
    this.unregister = owner?.registerDisposable(() => this.destroy());
  }
  get state(): number {
    return this.socket?.readyState ?? WebSocket.CLOSED;
  }
  get pendingTimers(): number {
    return [this.retryTimer, this.heartbeatTimer, this.pongTimer].filter(Boolean).length;
  }
  connect(): void {
    if (this.disposed) throw new Error('WebSocket client has been destroyed');
    if (this.retryTimer || (this.socket && this.socket.readyState < WebSocket.CLOSING)) return;
    const socket = new WebSocket(this.options.url, this.options.protocols);
    this.socket = socket;
    socket.onopen = () => {
      if (this.disposed || this.socket !== socket) return;
      notify(() => this.options.onOpen?.());
      this.scheduleHeartbeat(socket);
    };
    socket.onmessage = event => {
      if (this.disposed || this.socket !== socket) return;
      // A handshake alone does not prove a healthy session; messages/pong reset the budget.
      this.attempts = 0;
      if (this.options.heartbeat?.isHeartbeatResponse(event.data)) {
        if (this.pongTimer) clearTimeout(this.pongTimer);
        this.pongTimer = undefined;
        this.scheduleHeartbeat(socket);
        return;
      }
      notify(() => this.options.onMessage?.(event.data));
    };
    socket.onerror = () => {
      /* Native WebSocket reports closure separately; one reconnect is scheduled in onclose. */
    };
    socket.onclose = event => {
      if (this.socket !== socket) return;
      this.clearHeartbeat();
      this.detach(socket);
      this.socket = undefined;
      if (this.disposed) return;
      notify(() => this.options.onClose?.(event));
      if (this.disposed) return;
      if (this.attempts++ >= (this.options.retryLimit ?? 3)) {
        notify(() => this.options.onFailed?.());
        return;
      }
      this.retryTimer = setTimeout(() => {
        this.retryTimer = undefined;
        this.connect();
      }, this.options.retryDelay ?? 1000);
    };
  }
  send(data: Parameters<WebSocket['send']>[0]): void {
    if (this.disposed || this.socket?.readyState !== WebSocket.OPEN) throw new Error('WebSocket is not open');
    this.socket.send(data);
  }
  private scheduleHeartbeat(socket: WebSocket): void {
    const heartbeat = this.options.heartbeat;
    if (!heartbeat || this.disposed || socket.readyState !== WebSocket.OPEN || this.pongTimer || this.heartbeatTimer)
      return;
    this.heartbeatTimer = setTimeout(() => {
      this.heartbeatTimer = undefined;
      if (this.disposed || this.socket !== socket || socket.readyState !== WebSocket.OPEN) return;
      socket.send(heartbeat.message);
      // One outstanding ping owns one deadline; interval ticks cannot continually postpone timeout.
      this.pongTimer = setTimeout(() => {
        this.pongTimer = undefined;
        socket.close(4000, 'Heartbeat timeout');
      }, heartbeat.pongTimeout);
    }, heartbeat.interval);
  }
  private clearHeartbeat(): void {
    if (this.heartbeatTimer) clearTimeout(this.heartbeatTimer);
    if (this.pongTimer) clearTimeout(this.pongTimer);
    this.heartbeatTimer = undefined;
    this.pongTimer = undefined;
  }
  private detach(socket: WebSocket): void {
    socket.onopen = null;
    socket.onmessage = null;
    socket.onclose = null;
    socket.onerror = null;
  }
  destroy(): void {
    if (this.disposed) return;
    this.disposed = true;
    if (this.retryTimer) clearTimeout(this.retryTimer);
    this.retryTimer = undefined;
    this.clearHeartbeat();
    if (this.socket) {
      this.detach(this.socket);
      this.socket.close(1000, 'Client disposed');
      this.socket = undefined;
    }
    this.unregister?.();
    this.unregister = undefined;
  }
}
export const createWsPool = (owner: NdsAPI): StreamPool<WsClient, WsOptions> =>
  new StreamPool(owner, options => new WsClient(options, owner));
