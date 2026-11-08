/** Public runtime type shapes; semantic owner: API surface contract section 15. */
import type {
  ApiError,
  ApiConfigError,
  ApiAuthError,
  ApiHttpError,
  ApiBusinessError,
  ApiNetworkError,
  ApiTimeoutError,
  ApiAbortError,
  ApiParseError
} from '../errors.js';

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

export type ResourceFailureJson = Omit<ResourceFailureDetails, 'consumerId'>;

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
