import type { HttpResult } from '../types.js';
import type { ApiErrorContext } from '../error-types.js';
import {
  ApiError,
  ApiAuthError,
  ApiConfigError,
  ApiHttpError,
  ApiBusinessError,
  ApiNetworkError,
  ApiTimeoutError,
  ApiAbortError,
  ApiParseError
} from '../../errors.js';
/** Data/error ownership is per waiter, not a shared mutable response object. */
export function copyResult(result: HttpResult<unknown>, full: boolean | undefined, context: ApiErrorContext): unknown {
  try {
    const { body, data } = structuredClone({ body: result.body, data: result.data });
    return full ? { ...result, body, data, headers: new Headers(result.headers) } : data;
  } catch {
    throw new ApiConfigError('Dedupe cannot independently deliver this decoder output', {
      errorCode: 'API_CAPABILITY_MISSING',
      context
    });
  }
}
export function copyFailure(cause: unknown, context: ApiErrorContext): unknown {
  try {
    const error = ApiError.from(cause, context);
    const options = {
      errorCode: error.errorCode,
      context: { ...structuredClone(error.context), ...(context.requestId ? { requestId: context.requestId } : {}) },
      ...(error.code !== undefined ? { code: error.code } : {}),
      ...(error.response
        ? {
            response: {
              ...error.response,
              body: structuredClone(error.response.body),
              headers: new Headers(error.response.headers)
            }
          }
        : {})
    };
    if (error.kind === 'auth')
      return new ApiAuthError(error.message, {
        ...options,
        reason: error.reason,
        ...(error.recovery ? { recovery: { ...error.recovery } } : {})
      });
    const constructors = {
      config: ApiConfigError,
      http: ApiHttpError,
      business: ApiBusinessError,
      network: ApiNetworkError,
      timeout: ApiTimeoutError,
      abort: ApiAbortError,
      parse: ApiParseError
    };
    return new constructors[error.kind](error.message, options);
  } catch {
    return new ApiConfigError('Dedupe cannot independently deliver this error payload', {
      errorCode: 'API_CAPABILITY_MISSING',
      context
    });
  }
}
