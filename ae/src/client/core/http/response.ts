import type { HttpResult } from '../types.js';
import type { ApiErrorContext, ApiErrorResponse } from '../error-types.js';
import type { ResponsePolicy, ResponseDecision } from '../../policy-types.js';
import type { RuntimeState } from '../state.js';
import type { InternalOptions, OperationDescriptor } from '../operations/operation.js';
import { ApiAuthError, ApiHttpError, ApiBusinessError, ApiParseError, ApiConfigError } from '../../errors.js';
import { responseKind, responseBranch } from './media.js';
import { evaluatePolicy } from './policy-decision.js';
import { idempotencyCode } from '../operations/idempotency-code.js';
import { projectResponse } from '../projection/projection.js';

export function responsePolicy(
  state: RuntimeState,
  operation: OperationDescriptor | undefined,
  options: InternalOptions
): ResponsePolicy | false | undefined {
  const policies = state.config.responsePolicies;
  const source = operation ? policies?.sources?.[operation.meta.sourceId] : undefined;
  const policy =
    options.responsePolicy ??
    (operation ? source?.operations?.[`${operation.method} ${operation.path}`] : undefined) ??
    source?.default ??
    policies?.default;
  if (policy !== undefined && policy !== false && typeof policy !== 'function')
    throw new ApiConfigError('Invalid response policy', {
      errorCode: 'API_RESPONSE_POLICY_INVALID',
      context: { phase: 'response-policy' }
    });
  return policy;
}
export async function consumeResponse(
  state: RuntimeState,
  response: Response,
  options: InternalOptions,
  operation: OperationDescriptor | undefined,
  context: ApiErrorContext,
  policy: ResponsePolicy | false | undefined,
  assertCurrent: () => void,
  protocol?: 'ws-ticket'
): Promise<HttpResult<unknown>> {
  const kind = responseKind(response, options, operation);
  let body: unknown;
  let decodedAs: 'json' | 'text' | 'blob' | 'void' | 'unavailable' = kind;
  let parseFailure: unknown;
  try {
    if (response.status === 204 || response.status === 205 || options.method === 'HEAD' || kind === 'void') {
      body = undefined;
      decodedAs = 'void';
    } else if (kind === 'blob') body = await response.blob();
    else {
      const text = await response.text();
      body = text;
      if (kind === 'json') {
        try {
          body = JSON.parse(text);
        } catch (error) {
          parseFailure = error;
          decodedAs = 'unavailable';
        }
      }
    }
  } catch (cause) {
    parseFailure = cause;
    decodedAs = 'unavailable';
  }
  // Reading a body can outlive the session that authorized its request.
  // Check before exposing decoded data to host policy or response/error copies.
  assertCurrent();
  const raw: ApiErrorResponse = {
    body,
    bodyState: decodedAs === 'unavailable' ? 'unavailable' : 'decoded',
    status: response.status,
    headers: response.headers,
    url: response.url
  };
  const decodingError =
    decodedAs === 'unavailable'
      ? new ApiParseError('Response could not be decoded', {
          context: { ...context, phase: 'parse' },
          response: raw,
          errorCode: 'API_PARSE_FAILED',
          cause: parseFailure
        })
      : undefined;
  const failureOptions = { context, response: raw, ...(decodingError ? { cause: decodingError } : {}) };
  if (response.status === 403)
    throw new ApiAuthError('Authentication forbidden', {
      ...failureOptions,
      errorCode: 'AUTH_FORBIDDEN',
      reason: 'forbidden'
    });
  if (!response.ok && response.status !== 401)
    throw new ApiHttpError('HTTP request failed', {
      ...failureOptions,
      ...idempotencyCode(response.status, body),
      errorCode: 'API_HTTP_FAILED'
    });
  if (response.ok && decodingError) throw decodingError;
  if (response.ok && operation?.statuses?.length && !operation.statuses.includes(response.status))
    throw new ApiParseError('Undeclared success status', {
      ...failureOptions,
      context: { ...context, phase: 'parse' },
      errorCode: 'API_PARSE_FAILED'
    });
  if (
    response.ok &&
    operation?.responses &&
    !operation.responseType &&
    !options.responseType &&
    ![204, 205].includes(response.status) &&
    options.method !== 'HEAD' &&
    !responseBranch(response, operation)
  )
    throw new ApiParseError('Undeclared or ambiguous response media type', {
      ...failureOptions,
      context: { ...context, phase: 'parse' },
      errorCode: 'API_PARSE_FAILED'
    });
  // A fixed internal wire classification is part of the already retained ticket
  // request, not a separately admitted host callback. This marker is never read
  // from public HttpRequestOptions; host policies keep their own accounting.
  let decision: ResponseDecision =
    protocol === 'ws-ticket' &&
    response.status === 401 &&
    decodedAs === 'json' &&
    body &&
    typeof body === 'object' &&
    Reflect.get(body, 'code') === 'AUTH_EXPIRED'
      ? { kind: 'auth', reason: 'expired' }
      : { kind: 'pass' };
  let policyError: ApiConfigError | undefined;
  if (policy && protocol !== 'ws-ticket') {
    try {
      decision = evaluatePolicy(
        state,
        policy,
        {
          body: body && typeof body === 'object' ? structuredClone(body) : body,
          status: response.status,
          headers: new Headers(response.headers),
          url: response.url,
          decodedAs,
          originTag: context.originTag!,
          ...(operation
            ? { sourceId: operation.meta.sourceId, operation: { method: operation.method, path: operation.path } }
            : {})
        },
        context,
        raw
      );
    } catch (cause) {
      // Capacity/cancellation errors remain local core errors. A faulty policy
      // cannot hide a received 401 or accidentally classify it as recoverable.
      if (response.status !== 401 || !(cause instanceof ApiConfigError)) throw cause;
      policyError = cause;
    }
  }
  if (response.status === 401) {
    const reason = !policyError && decision.kind === 'auth' ? decision.reason : 'rejected';
    throw new ApiAuthError('Authentication rejected', {
      ...failureOptions,
      ...(policyError
        ? {
            cause: decodingError
              ? new AggregateError([decodingError, policyError], 'Secondary response diagnostics')
              : policyError
          }
        : {}),
      errorCode: reason === 'expired' ? 'AUTH_EXPIRED' : reason === 'forbidden' ? 'AUTH_FORBIDDEN' : 'AUTH_REJECTED',
      reason,
      ...(decision.kind === 'auth' && decision.code !== undefined ? { code: decision.code } : {})
    });
  }
  if (decision.kind === 'invalid')
    throw new ApiParseError(decision.message ?? 'Invalid response policy input', {
      ...failureOptions,
      context: { ...context, phase: 'parse' },
      errorCode: 'API_RESPONSE_POLICY_INVALID'
    });
  if (decision.kind === 'auth')
    throw new ApiAuthError(decision.message ?? 'Authentication rejected', {
      ...failureOptions,
      errorCode:
        decision.reason === 'expired'
          ? 'AUTH_EXPIRED'
          : decision.reason === 'forbidden'
            ? 'AUTH_FORBIDDEN'
            : 'AUTH_REJECTED',
      reason: decision.reason,
      ...(decision.code !== undefined ? { code: decision.code } : {})
    });
  if (decision.kind === 'business')
    throw new ApiBusinessError(decision.message ?? 'Business request failed', {
      ...failureOptions,
      errorCode: 'API_BUSINESS_FAILED',
      ...(decision.code !== undefined ? { code: decision.code } : {})
    });
  const projection =
    kind === 'json' && ![204, 205].includes(response.status) && options.method !== 'HEAD'
      ? responseBranch(response, operation)?.projection
      : undefined;
  try {
    if (options.decoder) body = options.decoder(body);
    const data = projection ? projectResponse(body, projection) : body;
    return { body, data, status: response.status, headers: response.headers, url: response.url };
  } catch (cause) {
    throw new ApiParseError('Response decoder or projection failed', {
      ...failureOptions,
      errorCode: projection ? 'API_RESPONSE_PROJECTION_INVALID' : 'API_PARSE_FAILED',
      context: { ...context, phase: 'parse' },
      cause
    });
  }
}
