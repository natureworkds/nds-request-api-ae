import type { RuntimeState } from '../core/state.js';
import type { ApiErrorContext } from '../core/error-types.js';
import type { WsTicketConfig } from '../stream-types.js';
import type { AuthContextSnapshot } from '../auth-types.js';
import type { ResponsePolicy } from '../policy-types.js';
import {
  ApiError,
  ApiAuthError,
  ApiParseError,
  ApiAbortError,
  ApiConfigError,
  ApiHttpError,
  ApiNetworkError,
  ApiTimeoutError,
  ApiBusinessError
} from '../errors.js';
import { ticketResponse } from '../core/request.js';
import { textBytes } from './resources.js';
import { candidateProfile } from '../core/config.js';

const protocolPolicy: ResponsePolicy = ({ status, body }) =>
  status === 401 && body && typeof body === 'object' && Reflect.get(body, 'code') === 'AUTH_EXPIRED'
    ? { kind: 'auth', reason: 'expired' }
    : { kind: 'pass' };

/** One independent POST per connection attempt; never memoize or deduplicate tickets. */
export async function fetchTicket(
  state: RuntimeState,
  config: WsTicketConfig,
  context: ApiErrorContext,
  signal: AbortSignal,
  recover: boolean,
  expected?: { readonly snapshot: AuthContextSnapshot; readonly error: ApiAuthError }
) {
  const ticketContext = { ...context, originTag: config.origin, path: config.path, method: 'POST' };
  let response;
  try {
    response = await ticketResponse(
      state,
      config.path,
      {
        origin: config.origin,
        method: 'POST',
        signal,
        responseType: 'json',
        retry: false,
        authReplay: {
          basis: 'rejected-before-side-effect',
          reason: 'Standard ticket endpoint rejects auth before issuance'
        },
        ...(config.auth !== undefined ? { auth: config.auth } : {}),
        json: {
          audience: config.audience,
          ...(config.resource !== undefined ? { resource: config.resource } : {}),
          connectionId: context.connectionId
        }
      },
      { context: ticketContext, policy: protocolPolicy, recover, ...(expected ? { expected } : {}) }
    );
  } catch (cause) {
    // Ticket errors expose classification/status, never a reflected ticket, URL query or server headers.
    if (ApiError.is(cause, 'auth'))
      throw new ApiAuthError('WS ticket authentication failed', {
        errorCode: cause.errorCode,
        context: cause.context,
        reason: cause.reason,
        ...(cause.recovery ? { recovery: cause.recovery } : {}),
        ...(cause.response
          ? {
              response: {
                status: cause.response.status,
                body: undefined,
                bodyState: 'unavailable',
                headers: new Headers(),
                url: ''
              }
            }
          : {})
      });
    const error = ApiError.from(cause, ticketContext);
    const constructors = {
      config: ApiConfigError,
      http: ApiHttpError,
      business: ApiBusinessError,
      network: ApiNetworkError,
      timeout: ApiTimeoutError,
      abort: ApiAbortError,
      parse: ApiParseError
    };
    if (error.kind !== 'auth')
      throw new constructors[error.kind]('WS ticket request failed', {
        errorCode: error.errorCode,
        context: error.context,
        ...(error.response
          ? {
              response: {
                status: error.response.status,
                body: undefined,
                bodyState: 'unavailable',
                headers: new Headers(),
                url: ''
              }
            }
          : {})
      });
    throw error;
  }
  const value = response.body;
  const expiresAt = value && typeof value === 'object' ? Reflect.get(value, 'expiresAt') : undefined;
  const ticket = value && typeof value === 'object' ? Reflect.get(value, 'ticket') : undefined;
  const expiry = typeof expiresAt === 'string' ? Date.parse(expiresAt) : NaN;
  if (
    response.status !== 200 ||
    response.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase() !== 'application/json' ||
    !response.headers
      .get('cache-control')
      ?.split(',')
      .some(x => x.trim().toLowerCase() === 'no-store') ||
    typeof ticket !== 'string' ||
    !ticket ||
    /[\u0000-\u001f\u007f]/u.test(ticket) ||
    textBytes(ticket) > candidateProfile.ticketBytes ||
    !Number.isFinite(expiry) ||
    expiry <= Date.now() ||
    expiry > Date.now() + 60000
  )
    throw new ApiParseError('Expected a nonexpired, short-lived, noncacheable WS ticket', {
      errorCode: 'API_PARSE_FAILED',
      context: ticketContext
    });
  return { ticket: ticket as string, auth: response.auth, replayed: response.replayed };
}
