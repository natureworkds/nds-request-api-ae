import type { ResponsePolicy, ResponseDecision, ResponsePolicyContext } from '../../policy-types.js';
import type { ApiErrorContext, ApiErrorResponse } from '../error-types.js';
import type { RuntimeState } from '../state.js';
import { ApiConfigError } from '../../errors.js';
import { reserveControlWork } from '../scheduling/control-work.js';
import { record } from '../foundation/guards.js';

function valid(value: unknown): value is ResponseDecision {
  if (!record(value) || 'then' in value || typeof value.kind !== 'string') return false;
  const fields =
    value.kind === 'pass'
      ? ['kind']
      : value.kind === 'invalid'
        ? ['kind', 'message']
        : value.kind === 'auth'
          ? ['kind', 'reason', 'code', 'message']
          : ['kind', 'code', 'message'];
  return (
    ['pass', 'business', 'auth', 'invalid'].includes(value.kind) &&
    Object.keys(value).every(key => fields.includes(key)) &&
    (value.code === undefined ||
      typeof value.code === 'string' ||
      (typeof value.code === 'number' && Number.isFinite(value.code))) &&
    (value.message === undefined || typeof value.message === 'string') &&
    (value.kind !== 'auth' ||
      (typeof value.reason === 'string' && ['expired', 'rejected', 'forbidden'].includes(value.reason)))
  );
}

/** Policy is synchronous. Illegal asynchronous work still retains capacity until
 * actual settlement and its rejection must not become an unhandled rejection. */
export function evaluatePolicy(
  state: RuntimeState,
  policy: ResponsePolicy,
  input: ResponsePolicyContext,
  context: ApiErrorContext,
  response: ApiErrorResponse
): ResponseDecision {
  const release = reserveControlWork(state, context);
  let asynchronous = false;
  try {
    const value: unknown = policy(input);
    if (
      value &&
      (typeof value === 'object' || typeof value === 'function') &&
      typeof Reflect.get(value, 'then') === 'function'
    ) {
      asynchronous = true;
      void Promise.resolve(value).then(release, release);
      throw new Error('Response policy must return a synchronous decision');
    }
    if (!valid(value)) throw new Error('Invalid response policy decision');
    return value;
  } catch (cause) {
    throw new ApiConfigError('Response policy failed', {
      errorCode: 'API_RESPONSE_POLICY_INVALID',
      context: { ...context, phase: 'response-policy' },
      response,
      cause
    });
  } finally {
    if (!asynchronous) release();
  }
}
