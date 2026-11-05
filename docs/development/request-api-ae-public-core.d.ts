/**
 * A6 design declarations v1.0, 2026-11-02.
 * Revision v1.1, 2026-11-04: C37 resource configuration; declarations only, E24 pending.
 * Revision v1.2, 2026-11-04: C38 shared-work and auth-context budgets; E25 pending.
 * Initial U14-3/C31 contract. Not published exports or an implemented runtime.
 * Semantic owner: request-api-ae-api-surface-contract.md section 15.
 */
import type { AuthConfig, OriginAuth, RequestAuth, ReplayPermission } from './request-api-ae-public-auth.js';
import type { ResponsePolicies, ResponsePolicy } from './request-api-ae-public-policies.js';
import type { DedupeOptions, OperationContext } from './request-api-ae-public-helpers.js';

export type HttpMethod = 'GET' | 'HEAD' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' | 'OPTIONS' | 'TRACE';
export type Decoder<T> = (value: unknown) => T;
export type Unsubscribe = () => void;
export type InitializationState = 'uninitialized' | 'initializing' | 'ready' | 'failed' | 'destroyed';

export interface InitializationOptions {
  readonly signal?: AbortSignal;
}

/** Finite positive safe integers; effective defaults come from the tested runtime profile. */
export interface HttpQueueLimits {
  readonly maxOutstanding?: number;
  readonly maxQueueWaitMs?: number;
}
export interface ReceiveBufferLimits {
  readonly maxMessages?: number;
  readonly maxBufferedBytes?: number;
  readonly maxMessageBytes?: number;
  readonly maxConsumerStallMs?: number;
}
export interface SseResourceLimits extends ReceiveBufferLimits {
  readonly maxLineBytes?: number;
}
export interface WsResourceLimits extends ReceiveBufferLimits {
  readonly maxSendBufferedBytes?: number;
}
export interface OriginStreamLimits {
  readonly sse?: SseResourceLimits;
  readonly websocket?: WsResourceLimits;
}
export interface StreamResourceLimits extends OriginStreamLimits {
  readonly maxConnections?: number;
  readonly maxConsumersPerConnection?: number;
  readonly maxConsumers?: number;
  readonly maxBufferedBytes?: number;
}
export interface HttpResourceLimits {
  readonly maxOutstanding?: number;
  readonly queue?: HttpQueueLimits;
}
export interface SharedWorkLimits {
  /** Includes logically expired work until its actual callback Promise settles. */
  readonly maxOutstanding?: number;
}
export interface AuthContextLimits {
  /** Valid recovery records; no automatic eviction of failed-version decisions. */
  readonly maxContexts?: number;
}
export interface ResourceLimits {
  readonly http?: HttpResourceLimits;
  readonly streams?: StreamResourceLimits;
  readonly sharedWork?: SharedWorkLimits;
  readonly auth?: AuthContextLimits;
}

export interface OriginConfig {
  readonly tag: string;
  readonly baseURL: string;
  readonly wsBaseURL?: string;
  readonly auth?: 'none' | OriginAuth;
  readonly credentials?: RequestCredentials;
  readonly concurrency?: number;
  readonly timeoutMs?: number;
  readonly retry?: false | RetryPolicy;
  readonly queue?: HttpQueueLimits;
  readonly streams?: OriginStreamLimits;
}

export interface RetryPolicy {
  readonly limit: number;
  readonly baseDelayMs?: number;
  readonly maxDelayMs?: number;
}

export interface NdsRequestConfig {
  readonly origins: readonly OriginConfig[];
  readonly auth?: AuthConfig;
  readonly responsePolicies?: ResponsePolicies;
  readonly resources?: ResourceLimits;
}

export interface HttpResult<TBody, TData = TBody, TStatus extends number = number> {
  readonly body: TBody;
  readonly data: TData;
  readonly status: TStatus;
  readonly headers: Headers;
  readonly url: string;
}

export interface RequestOptions {
  readonly signal?: AbortSignal;
  readonly headers?: HeadersInit;
  readonly auth?: RequestAuth;
  readonly authReplay?: false | ReplayPermission;
  readonly credentials?: RequestCredentials;
  readonly timeoutMs?: number;
  readonly retry?: false | RetryPolicy;
  readonly responsePolicy?: ResponsePolicy | false;
  readonly withResponse?: boolean;
  readonly idempotency?: OperationContext<unknown>;
  readonly dedupe?: DedupeOptions;
}

export type QueryValue = string | number | boolean | null | undefined;
export type QueryParams = URLSearchParams | Readonly<Record<string, QueryValue | readonly QueryValue[]>>;

export interface HttpRequestOptions<TBody = unknown> extends RequestOptions {
  readonly origin: string;
  readonly method?: HttpMethod;
  readonly query?: QueryParams;
  readonly body?: BodyInit | null;
  readonly json?: unknown;
  readonly responseType?: 'json' | 'text' | 'blob' | 'void';
  readonly decoder?: Decoder<TBody>;
}

export interface HttpRequest {
  <TBody = unknown>(
    path: string,
    options: HttpRequestOptions<TBody> & { readonly withResponse: true }
  ): Promise<HttpResult<TBody>>;
  <TBody = unknown>(
    path: string,
    options: HttpRequestOptions<TBody> & { readonly withResponse?: false }
  ): Promise<TBody>;
  <TBody = unknown>(
    path: string,
    options: HttpRequestOptions<TBody> & { readonly withResponse: boolean }
  ): Promise<TBody | HttpResult<TBody>>;
}

export type HttpShortcutOptions<TBody = unknown> = Omit<HttpRequestOptions<TBody>, 'method'>;

export interface HttpShortcut {
  <TBody = unknown>(
    path: string,
    options: HttpShortcutOptions<TBody> & { readonly withResponse: true }
  ): Promise<HttpResult<TBody>>;
  <TBody = unknown>(
    path: string,
    options: HttpShortcutOptions<TBody> & { readonly withResponse?: false }
  ): Promise<TBody>;
  <TBody = unknown>(
    path: string,
    options: HttpShortcutOptions<TBody> & { readonly withResponse: boolean }
  ): Promise<TBody | HttpResult<TBody>>;
}

export interface HttpClient {
  readonly request: HttpRequest;
  readonly get: HttpShortcut;
  readonly head: HttpShortcut;
  readonly post: HttpShortcut;
  readonly put: HttpShortcut;
  readonly patch: HttpShortcut;
  readonly delete: HttpShortcut;
  readonly options: HttpShortcut;
}

export interface NdsAPI {
  readonly id: string;
  readonly runtimeProtocol: 1;
  readonly state: 'ready' | 'destroyed';
  readonly request: HttpRequest;
  destroy(): void;
}

export declare function initNdsRequest(config: NdsRequestConfig, options?: InitializationOptions): Promise<NdsAPI>;
export declare function createNdsAPI(config: NdsRequestConfig, options?: InitializationOptions): Promise<NdsAPI>;
export declare function getNdsRequest(): NdsAPI;
export declare function getNdsRequestState(): InitializationState;
export declare function destroyNdsRequest(): void;
export declare function createHttp(instance: NdsAPI): HttpClient;
export declare const http: HttpClient;

export * from './request-api-ae-public-errors.js';
export * from './request-api-ae-public-policies.js';
export * from './request-api-ae-public-helpers.js';
