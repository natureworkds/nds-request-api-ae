import type { AuthProvider, AuthContextSnapshot } from '../../auth-types.js';
import type { RuntimeState, OriginState } from '../state.js';
import type { ApiErrorContext } from '../error-types.js';
import type { InternalOptions, OperationDescriptor } from '../operations/operation.js';
import { ApiAuthError, ApiError } from '../../errors.js';
import { cancelled, waitFor } from '../foundation/guards.js';
import { controlled } from '../scheduling/control-work.js';
import { encodeCredential } from './auth-encode.js';
import { chooseAuth, authFailure, authResolution } from './auth-choice.js';
import { snapshotRequirements, manualRequirement } from './auth-requirements.js';
import { requestHeaders } from '../foundation/url.js';
import { injection } from './auth-injection.js';
export interface ResolvedAuth {
  readonly headers: Headers;
  readonly query: readonly (readonly [string, string])[];
  readonly credentials?: RequestCredentials;
  readonly provider?: AuthProvider;
  readonly snapshot?: AuthContextSnapshot;
  readonly manual: boolean;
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
  const choice = chooseAuth(state, origin, options, operation, context);
  const requirements = snapshotRequirements(choice.requirements, context);
  context = { ...context, schemeKeys: Object.freeze([...new Set(requirements.flat().map(item => item.key))]) };
  if (requirements[0]!.length === 0) return { headers, query: [], manual: false };
  if (
    requirements.every(branch =>
      branch.some(
        item =>
          item.scheme.type === 'mutualTLS' ||
          (item.scheme.type === 'http' &&
            !['basic', 'bearer'].includes(item.scheme.scheme.toLowerCase()) &&
            !state.config.auth?.adapters?.length)
      )
    )
  )
    authFailure('AUTH_SCHEME_UNSUPPORTED', context);
  if (
    requirements.some(
      branch => branch.length && branch.every(item => !item.scopes.length && manualRequirement(item, headers))
    )
  )
    return { headers, query: [], manual: true };
  let provider: AuthProvider | undefined;
  try {
    provider = choice.provider(context);
  } catch (error) {
    if (!ApiError.is(error, 'auth') || !requirements.some(branch => !branch.length)) throw error;
  }
  if (!provider) {
    if (requirements.some(branch => !branch.length)) return { headers, query: [], manual: false };
    if (
      requirements.some(
        branch => branch.every(item => manualRequirement(item, headers)) && branch.some(item => item.scopes.length)
      )
    )
      authFailure('AUTH_SCOPE_INSUFFICIENT', context);
    authFailure('AUTH_PROVIDER_MISSING', context);
  }
  const schemes = [
    ...new Map(requirements.flat().map(item => [JSON.stringify([item.key, item.scopes]), item])).values()
  ];
  const resolverContext = Object.freeze({
    originTag: origin.config.tag,
    ...(operation ? { sourceId: operation.meta.sourceId, operationId: operation.meta.operationId } : {}),
    operation: Object.freeze({ method: options.method ?? 'GET', path: operation?.path ?? context.path! }),
    requirements,
    schemes: Object.freeze(schemes),
    signal
  });
  let resolution;
  try {
    resolution = authResolution(
      await waitFor(
        controlled(state, context, () => provider.resolve(resolverContext)),
        signal,
        context
      ),
      context
    );
  } catch (cause) {
    if (
      signal.aborted ||
      ApiError.is(cause, 'abort') ||
      (ApiError.is(cause, 'auth') && cause.errorCode === 'AUTH_PROVIDER_FAILED')
    )
      throw cause;
    throw new ApiAuthError('Authentication provider failed', {
      errorCode: 'AUTH_PROVIDER_FAILED',
      context,
      cause,
      reason: 'rejected'
    });
  }
  cancelled(signal, context);
  let lastFailure: unknown;
  for (const branch of requirements) {
    if (!branch.length) return { headers, query: [], manual: false };
    if (
      branch.some(
        item => !manualRequirement(item, headers) && (!resolution || !Object.hasOwn(resolution.credentials, item.key))
      )
    )
      continue;
    const injected = new Headers(),
      query = new Map<string, string>();
    let credentials: RequestCredentials | undefined,
      manual = false;
    try {
      for (const requirement of branch) {
        if (manualRequirement(requirement, headers)) {
          if (requirement.scopes.length) authFailure('AUTH_SCOPE_INSUFFICIENT', context);
          manual = true;
          continue;
        }
        const encoded = injection(
          await waitFor(
            encodeCredential(state, requirement, resolution!.credentials[requirement.key]!, resolverContext, context),
            signal,
            context
          ),
          context
        );
        for (const [key, value] of new Headers(encoded.headers)) {
          if (
            key === 'authorization' &&
            resolution!.credentials[requirement.key]?.kind !== 'custom' &&
            headers.has(key) &&
            !manualRequirement(requirement, headers) &&
            headers.get(key) !== value
          )
            authFailure('AUTH_INJECTION_CONFLICT', context);
          if (injected.has(key) && injected.get(key) !== value) authFailure('AUTH_INJECTION_CONFLICT', context);
          injected.set(key, value);
        }
        for (const [key, value] of encoded.query ?? []) {
          if (origin.config.auth === 'none' || origin.config.auth?.allowQueryApiKey !== true)
            authFailure('AUTH_QUERY_NOT_ALLOWED', context);
          if (query.has(key) && query.get(key) !== value) authFailure('AUTH_INJECTION_CONFLICT', context);
          query.set(key, value);
        }
        if (credentials && encoded.credentials && credentials !== encoded.credentials)
          authFailure('AUTH_INJECTION_CONFLICT', context);
        credentials = encoded.credentials ?? credentials;
      }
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
        ...(resolution?.context ? { snapshot: resolution.context } : {})
      };
    } catch (error) {
      if (signal.aborted || !ApiError.is(error, 'auth')) throw error;
      lastFailure = error;
    }
  }
  if (lastFailure) throw lastFailure;
  authFailure('AUTH_CREDENTIAL_MISSING', context);
}
