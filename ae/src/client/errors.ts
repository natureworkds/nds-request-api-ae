import type {
  ApiErrorKind,
  ApiErrorCode,
  ApiErrorContext,
  ApiErrorOptions,
  ApiErrorJson,
  ApiErrorResponse,
  ApiErrorMap,
  ApiErrorUnion,
  AuthRecoveryResult,
  ResourceFailureJson
} from './core/error-types.js';
export type * from './core/error-types.js';

const kinds = ['config', 'auth', 'http', 'business', 'network', 'timeout', 'abort', 'parse'] as const;
const names = {
  config: 'ApiConfigError',
  auth: 'ApiAuthError',
  http: 'ApiHttpError',
  business: 'ApiBusinessError',
  network: 'ApiNetworkError',
  timeout: 'ApiTimeoutError',
  abort: 'ApiAbortError',
  parse: 'ApiParseError'
};

export abstract class ApiError extends Error {
  readonly errorVersion = 1 as const;
  abstract readonly kind: ApiErrorKind;
  readonly errorCode: ApiErrorCode;
  readonly context: ApiErrorContext;
  readonly response?: ApiErrorResponse;
  readonly code?: string | number;
  override readonly cause?: unknown;
  protected constructor(message: string, options: ApiErrorOptions) {
    super(message);
    this.name = new.target.name;
    this.errorCode = options.errorCode;
    this.context = Object.freeze({ ...options.context });
    if (options.response !== undefined) this.response = options.response;
    if (options.code !== undefined) this.code = options.code;
    if (options.cause !== undefined) this.cause = options.cause;
  }
  toJSON(): ApiErrorJson {
    const errorCode = /^[A-Z][A-Z0-9_]{1,100}$/.test(this.errorCode) ? this.errorCode : 'API_UNKNOWN';
    const result: ApiErrorJson = {
      name: names[this.kind],
      kind: this.kind,
      errorCode,
      // Raw server/host messages, body, headers, URL and cause stay in memory.
      message: `${names[this.kind]}: ${errorCode}`,
      ...(this.response ? { status: this.response.status } : {}),
      ...(this.context.requestId ? { requestId: this.context.requestId } : {}),
      ...(this.context.operation ? { operation: this.context.operation } : {}),
      ...(this.context.method ? { method: this.context.method } : {}),
      ...(this.context.sourceId && this.context.operation && this.context.path
        ? { path: this.context.path.split('?')[0]!.split('#')[0]! }
        : {}),
      ...(typeof this.code === 'number' && Number.isFinite(this.code) ? { code: this.code } : {}),
      ...(this.context.redirect?.policy === 'deny' && this.context.redirect.requestState === 'may-have-executed'
        ? { redirect: { policy: 'deny' as const, requestState: 'may-have-executed' as const } }
        : {})
    };
    const resource = this.context.resource;
    if (!resource) return result;
    const safe: ResourceFailureJson = {
      resource: resource.resource,
      scope: resource.scope,
      limit: resource.limit,
      current: resource.current,
      unit: resource.unit,
      ...(resource.attempted !== undefined ? { attempted: resource.attempted } : {}),
      ...(resource.gapPossible !== undefined ? { gapPossible: resource.gapPossible } : {}),
      ...(resource.requestState !== undefined ? { requestState: resource.requestState } : {})
    };
    return { ...result, resource: safe };
  }
  static is(error: unknown): error is ApiErrorUnion;
  static is<K extends ApiErrorKind>(error: unknown, kind: K): error is ApiErrorMap[K];
  static is(error: unknown, kind?: ApiErrorKind): boolean {
    if (!error || typeof error !== 'object') return false;
    const value = error as Partial<ApiError>;
    return (
      value.errorVersion === 1 &&
      typeof value.errorCode === 'string' &&
      !!value.context &&
      kinds.includes(value.kind as ApiErrorKind) &&
      (!kind || value.kind === kind)
    );
  }
  static from(error: unknown, context: ApiErrorContext): ApiErrorUnion {
    if (ApiError.is(error)) return error;
    const options = { context, cause: error };
    if (error instanceof Error && error.name === 'AbortError')
      return new ApiAbortError('Request cancelled', { ...options, errorCode: 'API_ABORTED' });
    if (error instanceof Error && error.name === 'TimeoutError')
      return new ApiTimeoutError('Request timed out', { ...options, errorCode: 'API_TIMEOUT' });
    return new ApiNetworkError('Network request failed', { ...options, errorCode: 'API_NETWORK_FAILED' });
  }
}
export class ApiConfigError extends ApiError {
  readonly kind = 'config' as const;
  constructor(message: string, options: ApiErrorOptions) {
    super(message, options);
  }
}
export class ApiAuthError extends ApiError {
  readonly kind = 'auth' as const;
  readonly reason: 'expired' | 'rejected' | 'forbidden';
  readonly recovery?: AuthRecoveryResult;
  constructor(
    message: string,
    options: ApiErrorOptions & { readonly reason: ApiAuthError['reason']; readonly recovery?: AuthRecoveryResult }
  ) {
    super(message, options);
    this.reason = options.reason;
    if (options.recovery !== undefined) this.recovery = options.recovery;
  }
}
export class ApiHttpError extends ApiError {
  readonly kind = 'http' as const;
  constructor(message: string, options: ApiErrorOptions) {
    super(message, options);
  }
}
export class ApiBusinessError extends ApiError {
  readonly kind = 'business' as const;
  constructor(message: string, options: ApiErrorOptions) {
    super(message, options);
  }
}
export class ApiNetworkError extends ApiError {
  readonly kind = 'network' as const;
  constructor(message: string, options: ApiErrorOptions) {
    super(message, options);
  }
}
export class ApiTimeoutError extends ApiError {
  readonly kind = 'timeout' as const;
  constructor(message: string, options: ApiErrorOptions) {
    super(message, options);
  }
}
export class ApiAbortError extends ApiError {
  readonly kind = 'abort' as const;
  constructor(message: string, options: ApiErrorOptions) {
    super(message, options);
  }
}
export class ApiParseError extends ApiError {
  readonly kind = 'parse' as const;
  constructor(message: string, options: ApiErrorOptions) {
    super(message, options);
  }
}
