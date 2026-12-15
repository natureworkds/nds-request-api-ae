import type { AuthProvider, AuthRequirements, AuthResolution, RuntimeAuthRequirement } from '../../auth-types.js';
import type { RuntimeState, OriginState } from '../state.js';
import type { InternalOptions, OperationDescriptor } from '../operations/operation.js';
import type { ApiErrorContext } from '../error-types.js';
import { ApiAuthError } from '../../errors.js';
import { record } from '../foundation/guards.js';
import { validateRequirement, validateRequestAuth } from '../config/auth-config.js';
export function authFailure(code: string, context: ApiErrorContext): never {
  throw new ApiAuthError('Authentication requirement cannot be satisfied', {
    errorCode: code,
    context,
    reason: 'rejected'
  });
}
function fallback(value: 'none' | RuntimeAuthRequirement | undefined, context: ApiErrorContext): AuthRequirements {
  if (value === 'none') return [[]];
  if (value === undefined) authFailure('AUTH_REQUIREMENT_UNRESOLVED', context);
  validateRequirement(value, context);
  return [[{ key: `runtime:${context.originTag}`, name: 'runtime', documentId: 'runtime', scheme: value, scopes: [] }]];
}
export function chooseAuth(
  state: RuntimeState,
  origin: OriginState,
  options: InternalOptions,
  operation: OperationDescriptor | undefined,
  context: ApiErrorContext
) {
  validateRequestAuth(options.auth, context);
  validateRequestAuth(operation?.authPolicy, context);
  const request = options.auth,
    policy = operation?.authPolicy,
    configured = origin.config.auth;
  const requirements =
    request === 'none'
      ? [[]]
      : typeof request === 'object' && request.requirement
        ? fallback(request.requirement, context)
        : policy === 'none'
          ? [[]]
          : (operation?.requirements ??
            fallback(configured === 'none' ? 'none' : (configured?.fallback ?? state.config.auth?.fallback), context));
  const selected =
    (typeof request === 'object' ? request.provider : undefined) ??
    (typeof policy === 'object' ? policy.provider : undefined) ??
    (configured && configured !== 'none' ? configured.provider : undefined);
  const provider = (failureContext: ApiErrorContext = context): AuthProvider | undefined => {
    if (typeof selected === 'string') {
      const named = state.config.auth?.providers;
      if (!named || !Object.hasOwn(named, selected)) authFailure('AUTH_PROVIDER_MISSING', failureContext);
      const entry = named[selected]!;
      if (!entry.allowOrigins.includes(origin.config.tag)) authFailure('AUTH_ORIGIN_NOT_ALLOWED', failureContext);
      return entry.provider;
    }
    if (selected && typeof selected === 'object') return selected;
    if (selected !== false && state.config.auth?.provider) {
      if (!state.config.auth.inheritOrigins?.includes(origin.config.tag))
        authFailure('AUTH_ORIGIN_NOT_ALLOWED', failureContext);
      return state.config.auth.provider;
    }
    return undefined;
  };
  return { requirements, provider };
}
/** Snapshot resolver output before adapter awaits; never infer scopes/session from raw headers. */
export function authResolution(value: unknown, context: ApiErrorContext): AuthResolution | null {
  if (value === null) return null;
  if (
    !record(value) ||
    !record(value.credentials) ||
    Object.keys(value).some(key => !['credentials', 'context'].includes(key))
  )
    authFailure('AUTH_PROVIDER_FAILED', context);
  let snapshot: import('../../auth-types.js').AuthContextSnapshot | undefined;
  if (value.context !== undefined) {
    const c = value.context;
    if (
      !record(c) ||
      typeof c.id !== 'string' ||
      !c.id ||
      c.id.length > 256 ||
      typeof c.sessionEpoch !== 'string' ||
      !c.sessionEpoch ||
      c.sessionEpoch.length > 256 ||
      typeof c.credentialVersion !== 'number' ||
      !Number.isSafeInteger(c.credentialVersion) ||
      c.credentialVersion < 0
    )
      authFailure('AUTH_PROVIDER_FAILED', context);
    snapshot = Object.freeze({ id: c.id, sessionEpoch: c.sessionEpoch, credentialVersion: c.credentialVersion });
  }
  const credentials = Object.fromEntries(
    Object.entries(value.credentials).map(([key, credential]) => {
      if (!record(credential) || typeof credential.kind !== 'string') authFailure('AUTH_PROVIDER_FAILED', context);
      return [
        key,
        Object.freeze({
          ...credential,
          ...(Array.isArray(credential.grantedScopes)
            ? { grantedScopes: Object.freeze([...credential.grantedScopes]) }
            : {})
        })
      ];
    })
  );
  return {
    credentials: Object.freeze(credentials) as AuthResolution['credentials'],
    ...(snapshot ? { context: snapshot } : {})
  };
}
