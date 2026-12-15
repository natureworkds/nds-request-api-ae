import type { AuthCredential, AuthInjection, AuthResolverContext, SchemeRequirement } from '../../auth-types.js';
import type { RuntimeState } from '../state.js';
import type { ApiErrorContext } from '../error-types.js';
import { ApiAuthError, ApiConfigError, ApiError } from '../../errors.js';
import { controlled, controlledSync } from '../scheduling/control-work.js';

function invalid(context: ApiErrorContext, errorCode = 'AUTH_CREDENTIAL_MISSING'): never {
  throw new ApiAuthError('Authentication requirement cannot be satisfied', { errorCode, context, reason: 'rejected' });
}
function safe(value: string, context: ApiErrorContext): string {
  if (typeof value !== 'string' || !value || /[\u0000-\u001f\u007f]/.test(value)) invalid(context);
  return value;
}
export async function encodeCredential(
  state: RuntimeState,
  requirement: SchemeRequirement,
  credential: AuthCredential,
  resolverContext: AuthResolverContext,
  context: ApiErrorContext
): Promise<AuthInjection> {
  const scheme = requirement.scheme;
  if (!credential || typeof credential !== 'object') invalid(context);
  if (scheme.type === 'mutualTLS') invalid(context, 'AUTH_SCHEME_UNSUPPORTED');
  if (credential.kind === 'custom') {
    const adapter = state.config.auth?.adapters?.find(entry => entry.id === credential.adapterId);
    if (!adapter) invalid(context, 'AUTH_SCHEME_UNSUPPORTED');
    try {
      const supports = controlledSync(state, context, () => adapter.supports(requirement));
      if (typeof supports !== 'boolean') throw new Error('Invalid adapter supports result');
      if (!supports) invalid(context, 'AUTH_SCHEME_UNSUPPORTED');
      return await controlled(state, context, () => adapter.encode(credential, { ...resolverContext, requirement }));
    } catch (cause) {
      if (ApiError.is(cause, 'abort') || ApiError.is(cause, 'auth') || ApiError.is(cause, 'config')) throw cause;
      throw new ApiConfigError('Authentication adapter failed', { errorCode: 'API_CONFIG_INVALID', context, cause });
    }
  }
  if (
    requirement.scopes.length &&
    (credential.kind !== 'bearer' ||
      !Array.isArray(credential.grantedScopes) ||
      credential.grantedScopes.some(scope => typeof scope !== 'string' || !scope) ||
      requirement.scopes.some(scope => !credential.grantedScopes?.includes(scope)))
  )
    invalid(context, 'AUTH_SCOPE_INSUFFICIENT');
  if (
    (scheme.type === 'http' && scheme.scheme.toLowerCase() === 'bearer') ||
    scheme.type === 'oauth2' ||
    scheme.type === 'openIdConnect'
  ) {
    if (credential.kind !== 'bearer') invalid(context);
    const token = safe(credential.token, context);
    if (/\s/u.test(token)) invalid(context);
    return { headers: { Authorization: `Bearer ${token}` } };
  }
  if (scheme.type === 'http' && scheme.scheme.toLowerCase() === 'basic') {
    if (
      credential.kind !== 'basic' ||
      typeof credential.username !== 'string' ||
      typeof credential.password !== 'string' ||
      /:/.test(credential.username) ||
      /[\u0000-\u001f\u007f]/.test(credential.username + credential.password)
    )
      invalid(context);
    const text = `${credential.username}:${credential.password}`;
    if (
      !['ascii', 'utf-8'].includes(credential.charset) ||
      (credential.charset === 'ascii' && /[^\x00-\x7f]/.test(text))
    )
      invalid(context);
    const bytes = new TextEncoder().encode(text);
    return {
      headers: { Authorization: `Basic ${btoa(Array.from(bytes, byte => String.fromCharCode(byte)).join(''))}` }
    };
  }
  if (scheme.type === 'apiKey') {
    safe(scheme.name, context);
    if (scheme.in === 'cookie') {
      if (credential.kind !== 'browser-cookie' || !['same-origin', 'include'].includes(credential.credentials))
        invalid(context);
      return { credentials: credential.credentials };
    }
    if (credential.kind !== 'api-key') invalid(context);
    const value = safe(credential.value, context);
    if (scheme.in === 'header') {
      if (!value.trim() || value !== value.trim()) invalid(context);
      return { headers: { [scheme.name]: value } };
    }
    if (scheme.in === 'query') {
      const origin = state.origins.get(context.originTag!)?.config;
      if (!origin?.auth || origin.auth === 'none' || origin.auth.allowQueryApiKey !== true)
        invalid(context, 'AUTH_QUERY_NOT_ALLOWED');
      return { query: [[scheme.name, value]] };
    }
  }
  invalid(context, 'AUTH_SCHEME_UNSUPPORTED');
}
