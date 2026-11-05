import type {
  AuthProvider,
  AuthContextSnapshot,
  AuthRequirements,
  RuntimeAuthRequirement,
  AuthResolution,
  SchemeRequirement
} from '../auth-types.js';
import type { RuntimeState, OriginState } from './state.js';
import type { ApiErrorContext } from './error-types.js';
import type { InternalOptions, OperationDescriptor } from './operation.js';
import { ApiAuthError, ApiError } from '../errors.js';
import { cancelled, record, waitFor } from './guards.js';
import { controlled } from './control-work.js';
import { encodeCredential } from './auth-encode.js';
import { validateHeaders, requestHeaders } from './url.js';

export interface ResolvedAuth {
  readonly headers: Headers;
  readonly query: readonly (readonly [string, string])[];
  readonly credentials?: RequestCredentials;
  readonly provider?: AuthProvider;
  readonly snapshot?: AuthContextSnapshot;
  readonly manual: boolean;
}
function failure(errorCode: string, context: ApiErrorContext): never {
  throw new ApiAuthError('Authentication is not available for this operation', {
    errorCode,
    context,
    reason: 'rejected'
  });
}
function fallback(
  requirement: 'none' | RuntimeAuthRequirement | undefined,
  context: ApiErrorContext
): AuthRequirements {
  if (requirement === 'none') return [[]];
  if (!requirement || !record(requirement)) failure('AUTH_REQUIREMENT_UNRESOLVED', context);
  return [
    [{ key: `runtime:${context.originTag}`, name: 'runtime', documentId: 'runtime', scheme: requirement, scopes: [] }]
  ];
}
function headerName(requirement: SchemeRequirement): string | undefined {
  const scheme = requirement.scheme;
  if (
    (scheme.type === 'http' && ['bearer', 'basic'].includes(scheme.scheme.toLowerCase())) ||
    scheme.type === 'oauth2' ||
    scheme.type === 'openIdConnect'
  )
    return 'authorization';
  return scheme.type === 'apiKey' && scheme.in === 'header' ? scheme.name : undefined;
}
function manuallySupplied(requirement: SchemeRequirement, headers: Headers): boolean {
  const name = headerName(requirement);
  return !!name && !!headers.get(name)?.trim();
}
export async function resolveAuth(
  state: RuntimeState,
  origin: OriginState,
  options: InternalOptions,
  operation: OperationDescriptor | undefined,
  signal: AbortSignal,
  context: ApiErrorContext
): Promise<ResolvedAuth> {
  const headers = requestHeaders(options.headers, context);
  const auth = options.auth === undefined || options.auth === 'inherit' ? operation?.authPolicy : options.auth;
  const originAuth = origin.config.auth;
  if (
    auth &&
    typeof auth === 'object' &&
    (!Object.keys(auth).length || Object.keys(auth).some(key => !['provider', 'requirement'].includes(key)))
  )
    failure('AUTH_REQUIREMENT_UNRESOLVED', context);
  const requirements =
    auth === 'none'
      ? [[]]
      : typeof auth === 'object' && auth.requirement
        ? fallback(auth.requirement, context)
        : (operation?.requirements ??
          fallback(originAuth === 'none' ? 'none' : (originAuth?.fallback ?? state.config.auth?.fallback), context));
  if (requirements.length === 1 && requirements[0]!.length === 0) return { headers, query: [], manual: false };
  if (!requirements.length) failure('AUTH_REQUIREMENT_UNRESOLVED', context);
  if (
    requirements.some(branch =>
      branch.every(requirement => !requirement.scopes.length && manuallySupplied(requirement, headers))
    )
  )
    return { headers, query: [], manual: true };
  const requested = typeof auth === 'object' ? auth.provider : undefined;
  const selected = requested ?? (originAuth && originAuth !== 'none' ? originAuth.provider : undefined);
  let provider: AuthProvider | undefined;
  if (typeof selected === 'string') {
    const entry = state.config.auth?.providers?.[selected];
    if (!entry) failure('AUTH_PROVIDER_MISSING', context);
    if (!entry.allowOrigins.includes(origin.config.tag)) failure('AUTH_ORIGIN_NOT_ALLOWED', context);
    provider = entry.provider;
  } else if (selected && typeof selected === 'object') provider = selected;
  else if (selected !== false && state.config.auth?.provider) {
    if (!state.config.auth.inheritOrigins?.includes(origin.config.tag)) {
      if (requirements.some(branch => !branch.length)) return { headers, query: [], manual: false };
      failure('AUTH_ORIGIN_NOT_ALLOWED', context);
    }
    provider = state.config.auth.provider;
  }
  if (!provider) {
    if (requirements.some(branch => !branch.length)) return { headers, query: [], manual: false };
    failure('AUTH_PROVIDER_MISSING', context);
  }
  const schemes = [...new Map(requirements.flat().map(requirement => [requirement.key, requirement])).values()];
  const resolverContext = {
    originTag: origin.config.tag,
    ...(operation ? { sourceId: operation.meta.sourceId, operationId: operation.meta.operationId } : {}),
    operation: { method: options.method ?? 'GET', path: operation?.path ?? context.path! },
    requirements,
    schemes,
    signal
  };
  let resolution: AuthResolution | null;
  try {
    resolution = await waitFor(
      controlled(state, context, () => provider.resolve(resolverContext)),
      signal,
      context
    );
  } catch (cause) {
    if (signal.aborted || ApiError.is(cause)) throw cause;
    throw new ApiAuthError('Authentication provider failed', {
      errorCode: 'AUTH_PROVIDER_FAILED',
      context,
      cause,
      reason: 'rejected'
    });
  }
  cancelled(signal, context);
  if (
    resolution?.context &&
    (!resolution.context.id ||
      resolution.context.id.length > 256 ||
      !resolution.context.sessionEpoch ||
      resolution.context.sessionEpoch.length > 256 ||
      !Number.isSafeInteger(resolution.context.credentialVersion) ||
      resolution.context.credentialVersion < 0)
  )
    failure('AUTH_PROVIDER_FAILED', context);
  let lastFailure: unknown;
  for (const branch of requirements) {
    if (!branch.length) return { headers, query: [], manual: false };
    if (
      branch.some(requirement => !manuallySupplied(requirement, headers) && !resolution?.credentials?.[requirement.key])
    )
      continue;
    const injected = new Headers();
    const query = new Map<string, string>();
    let credentials: RequestCredentials | undefined;
    let manual = false;
    try {
      for (const requirement of branch) {
        if (manuallySupplied(requirement, headers)) {
          if (requirement.scopes.length) failure('AUTH_SCOPE_INSUFFICIENT', context);
          manual = true;
          continue;
        }
        const encoded = await waitFor(
          encodeCredential(state, requirement, resolution!.credentials[requirement.key]!, resolverContext, context),
          signal,
          context
        );
        for (const [key, value] of new Headers(encoded.headers)) {
          if (injected.has(key) && injected.get(key) !== value) failure('AUTH_INJECTION_CONFLICT', context);
          injected.set(key, value);
        }
        for (const [key, value] of encoded.query ?? []) {
          if (originAuth === 'none' || !originAuth?.allowQueryApiKey) failure('AUTH_QUERY_NOT_ALLOWED', context);
          if (query.has(key) && query.get(key) !== value) failure('AUTH_INJECTION_CONFLICT', context);
          query.set(key, value);
        }
        if (credentials && encoded.credentials && credentials !== encoded.credentials)
          failure('AUTH_INJECTION_CONFLICT', context);
        credentials = encoded.credentials ?? credentials;
      }
      validateHeaders(injected, context);
      for (const [key, value] of injected) {
        if (headers.has(key)) manual = true;
        else headers.set(key, value);
      }
      cancelled(signal, context);
      return {
        headers,
        query: [...query],
        manual,
        provider,
        ...(credentials ? { credentials } : {}),
        ...(resolution?.context ? { snapshot: Object.freeze({ ...resolution.context }) } : {})
      };
    } catch (error) {
      if (signal.aborted || !ApiError.is(error, 'auth')) throw error;
      lastFailure = error;
    }
  }
  if (lastFailure) throw lastFailure;
  failure('AUTH_CREDENTIAL_MISSING', context);
}
