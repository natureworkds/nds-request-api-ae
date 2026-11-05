/** Public runtime type shapes; semantic owner: API surface contract section 15. */
import type {
  Decoder,
  HttpRequestOptions,
  NdsAPI,
  RequestOptions,
  SseResourceLimits,
  Unsubscribe,
  WsResourceLimits
} from './core/types.js';
import type { ApiErrorUnion } from './errors.js';
import type { RequestAuth } from './auth-types.js';

export type StreamState = 'idle' | 'connecting' | 'open' | 'reconnecting' | 'closed';
export interface ReconnectPolicy {
  readonly limit: number;
  readonly baseDelayMs?: number;
  readonly maxDelayMs?: number;
}
export interface SseEvent<T> {
  readonly id?: string;
  readonly event: string;
  readonly data: T;
  readonly rawData: string;
}
export interface SseOptions<T = unknown> extends Omit<
  HttpRequestOptions<unknown>,
  'withResponse' | 'responseType' | 'decoder' | 'json' | 'responsePolicy'
> {
  readonly path: string;
  readonly json?: unknown;
  readonly decoder?: Decoder<T>;
  readonly resumeFrom?: string;
  readonly reconnect?: false | ReconnectPolicy;
  readonly limits?: SseResourceLimits;
}
export interface SseCallOptions extends Omit<RequestOptions, 'withResponse' | 'responsePolicy'> {
  readonly resumeFrom?: string;
  readonly reconnect?: false | ReconnectPolicy;
  readonly limits?: SseResourceLimits;
}
export interface SseClient<T = unknown> extends AsyncIterable<SseEvent<T>> {
  /** Handle/connection state; one failed consumer does not close a healthy peer's handle. */
  readonly state: StreamState;
  connect(): Promise<void>;
  close(): void;
  onError(listener: (error: ApiErrorUnion) => void): Unsubscribe;
}

export type WsData = string | ArrayBuffer | Blob | ArrayBufferView;
export interface WsTicketConfig {
  readonly origin: string;
  readonly path: string;
  readonly audience: string;
  readonly resource?: string;
  readonly auth?: RequestAuth;
}
export interface WsOptions<TReceive = unknown, TSend = WsData> {
  readonly origin: string;
  readonly path: string;
  readonly ticket: WsTicketConfig;
  readonly signal?: AbortSignal;
  readonly protocols?: readonly string[];
  readonly decoder?: Decoder<TReceive>;
  readonly encoder?: (message: TSend) => WsData;
  readonly reconnect?: false | ReconnectPolicy;
  readonly limits?: WsResourceLimits;
  readonly heartbeat?:
    | false
    | {
        readonly intervalMs: number;
        readonly timeoutMs: number;
        readonly ping: TSend;
        readonly isPong: (message: TReceive) => boolean;
      };
}
export interface WsClient<TReceive = unknown, TSend = WsData> {
  /** Shared by consumers of this handle, not by unrelated handles. Closed is terminal. */
  readonly state: StreamState;
  readonly bufferedAmount: number;
  connect(): Promise<void>;
  send(message: TSend): Promise<void>;
  messages(): AsyncIterable<TReceive>;
  onMessage(listener: (message: TReceive) => void): Unsubscribe;
  onError(listener: (error: ApiErrorUnion) => void): Unsubscribe;
  close(code?: number, reason?: string): void;
}
