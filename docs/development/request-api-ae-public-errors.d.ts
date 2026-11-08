/** A6 design v1.0, 2026-11-02. U14-3/C31; declarations only. */
/** Revision v1.1, 2026-11-04: C37 resource codes and safe numeric diagnostics; E24 pending. */
/** Revision v1.2, 2026-11-04: C38 shared work and bounded recovery records; E25 pending. */
/** Revision v1.3, 2026-11-05: C39 redirect abort and safe context; E26 pending, declarations only. */
/** Revision v1.4, 2026-11-08: C34 projection parse code has source validation; full E21 pending. */
export type ApiErrorKind = 'config' | 'auth' | 'http' | 'business' | 'network' | 'timeout' | 'abort' | 'parse';
export type ApiErrorCode =
  | 'API_CONFIG_INVALID'
  | 'API_DEFAULT_NOT_READY'
  | 'API_ALREADY_INITIALIZED'
  | 'API_INSTANCE_INVALID'
  | 'API_INSTANCE_NOT_READY'
  | 'API_INSTANCE_DESTROYED'
  | 'API_ORIGIN_NOT_CONFIGURED'
  | 'API_PLATFORM_UNSUPPORTED'
  | 'API_CAPABILITY_MISSING'
  | 'API_SOURCE_LOAD_FAILED'
  | 'API_RESPONSE_POLICY_INVALID'
  | 'API_RESPONSE_PROJECTION_INVALID'
  | 'API_DEDUPE_CONFLICT'
  | 'API_IDEMPOTENCY_CONTEXT_INVALID'
  | 'API_HTTP_FAILED'
  | 'API_BUSINESS_FAILED'
  | 'API_NETWORK_FAILED'
  | 'API_TIMEOUT'
  | 'API_ABORTED'
  | 'API_REDIRECT_BLOCKED'
  | 'API_PARSE_FAILED'
  | 'API_QUEUE_FULL'
  | 'API_QUEUE_TIMEOUT'
  | 'API_STREAM_CONNECTION_LIMIT'
  | 'API_STREAM_CONSUMER_LIMIT'
  | 'API_STREAM_BUFFER_OVERFLOW'
  | 'API_STREAM_CONSUMER_STALLED'
  | 'API_STREAM_MESSAGE_TOO_LARGE'
  | 'API_WS_SEND_BUFFER_FULL'
  | 'API_SHARED_WORK_LIMIT'
  | 'API_AUTH_CONTEXT_LIMIT'
  | 'AUTH_REQUIREMENT_UNRESOLVED'
  | 'AUTH_PROVIDER_MISSING'
  | 'AUTH_PROVIDER_FAILED'
  | 'AUTH_CREDENTIAL_MISSING'
  | 'AUTH_SCOPE_INSUFFICIENT'
  | 'AUTH_SCHEME_UNSUPPORTED'
  | 'AUTH_ORIGIN_NOT_ALLOWED'
  | 'AUTH_QUERY_NOT_ALLOWED'
  | 'AUTH_INJECTION_CONFLICT'
  | 'AUTH_REJECTED'
  | 'AUTH_EXPIRED'
  | 'AUTH_FORBIDDEN'
  | 'AUTH_RECOVERY_FAILED'
  | (string & {});

export interface ResourceFailureDetails {
  readonly resource:
    | 'http-retained'
    | 'http-queue-wait'
    | 'stream-connections'
    | 'stream-consumers'
    | 'stream-receive'
    | 'stream-parser'
    | 'shared-work'
    | 'auth-contexts'
    | 'ws-send';
  readonly scope: 'instance' | 'origin' | 'connection' | 'consumer';
  readonly limit: number;
  readonly current: number;
  readonly attempted?: number;
  readonly unit: 'calls' | 'connections' | 'consumers' | 'messages' | 'bytes' | 'milliseconds' | 'tasks' | 'contexts';
  readonly consumerId?: string;
  readonly gapPossible?: boolean;
  readonly requestState?: 'not-sent' | 'may-have-executed';
}
/** toJSON must whitelist fields at runtime; a TypeScript Omit is not redaction. */
export type ResourceFailureJson = Omit<ResourceFailureDetails, 'consumerId'>;

/** An observed browser redirect has no readable HTTP status, target or Location. */
export interface RedirectFailureDetails {
  readonly policy: 'deny';
  readonly requestState: 'may-have-executed';
}

export interface ApiErrorContext {
  readonly instanceId?: string;
  readonly originTag?: string;
  readonly sourceId?: string;
  readonly group?: string;
  readonly operation?: string;
  readonly operationId?: string;
  readonly method?: string;
  readonly path?: string;
  readonly url?: string;
  readonly requestId?: string;
  readonly phase:
    | 'init'
    | 'routing'
    | 'auth'
    | 'queue'
    | 'request'
    | 'response-policy'
    | 'parse'
    | 'handshake'
    | 'stream'
    | 'module-load';
  readonly transport?: 'http' | 'sse' | 'websocket';
  readonly stage?: 'queued' | 'inflight';
  readonly schemeKeys?: readonly string[];
  readonly connectionId?: string;
  readonly closeCode?: number;
  readonly wasClean?: boolean;
  readonly resource?: ResourceFailureDetails;
  readonly redirect?: RedirectFailureDetails;
}

export interface ApiErrorResponse {
  readonly body: unknown;
  readonly bodyState: 'decoded' | 'unavailable' | 'truncated';
  readonly status: number;
  readonly headers: Headers;
  readonly url: string;
}

export interface AuthRecoveryResult {
  readonly outcome: 'not-attempted' | 'refreshed' | 'failed' | 'stale';
  readonly replay: 'not-attempted' | 'replayed' | 'not-allowed';
  readonly reason?: string;
}

export interface ApiErrorOptions {
  readonly errorCode: ApiErrorCode;
  readonly context: ApiErrorContext;
  readonly response?: ApiErrorResponse;
  readonly cause?: unknown;
  readonly code?: string | number;
}

export interface ApiErrorJson {
  readonly name: string;
  readonly kind: ApiErrorKind;
  readonly errorCode: ApiErrorCode;
  readonly message: string;
  readonly status?: number;
  readonly requestId?: string;
  readonly operation?: string;
  readonly method?: string;
  readonly path?: string;
  readonly code?: string | number;
  readonly resource?: ResourceFailureJson;
  readonly redirect?: RedirectFailureDetails;
}

export declare abstract class ApiError extends Error {
  readonly errorVersion: 1;
  abstract readonly kind: ApiErrorKind;
  readonly errorCode: ApiErrorCode;
  readonly context: ApiErrorContext;
  readonly response?: ApiErrorResponse;
  readonly code?: string | number;
  readonly cause?: unknown;
  protected constructor(message: string, options: ApiErrorOptions);
  toJSON(): ApiErrorJson;
  static is(error: unknown): error is ApiErrorUnion;
  static is<K extends ApiErrorKind>(error: unknown, kind: K): error is ApiErrorMap[K];
  static from(error: unknown, context: ApiErrorContext): ApiErrorUnion;
}

export declare class ApiConfigError extends ApiError {
  readonly kind: 'config';
  constructor(message: string, options: ApiErrorOptions);
}
export declare class ApiAuthError extends ApiError {
  readonly kind: 'auth';
  readonly reason: 'expired' | 'rejected' | 'forbidden';
  readonly recovery?: AuthRecoveryResult;
  constructor(
    message: string,
    options: ApiErrorOptions & { readonly reason: ApiAuthError['reason']; readonly recovery?: AuthRecoveryResult }
  );
}
export declare class ApiHttpError extends ApiError {
  readonly kind: 'http';
  constructor(message: string, options: ApiErrorOptions);
}
export declare class ApiBusinessError extends ApiError {
  readonly kind: 'business';
  constructor(message: string, options: ApiErrorOptions);
}
export declare class ApiNetworkError extends ApiError {
  readonly kind: 'network';
  constructor(message: string, options: ApiErrorOptions);
}
export declare class ApiTimeoutError extends ApiError {
  readonly kind: 'timeout';
  constructor(message: string, options: ApiErrorOptions);
}
export declare class ApiAbortError extends ApiError {
  readonly kind: 'abort';
  constructor(message: string, options: ApiErrorOptions);
}
export declare class ApiParseError extends ApiError {
  readonly kind: 'parse';
  constructor(message: string, options: ApiErrorOptions);
}

export interface ApiErrorMap {
  readonly config: ApiConfigError;
  readonly auth: ApiAuthError;
  readonly http: ApiHttpError;
  readonly business: ApiBusinessError;
  readonly network: ApiNetworkError;
  readonly timeout: ApiTimeoutError;
  readonly abort: ApiAbortError;
  readonly parse: ApiParseError;
}
export type ApiErrorUnion = ApiErrorMap[ApiErrorKind];
