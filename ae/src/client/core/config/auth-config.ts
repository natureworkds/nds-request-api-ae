import type { AuthProvider, RuntimeAuthRequirement, RequestAuth } from '../../auth-types.js';
import type { ApiErrorContext } from '../error-types.js';
import { configError, checkKeys, record } from '../foundation/guards.js';
const token = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
export function validateRequirement(
  value: unknown,
  context?: ApiErrorContext
): asserts value is RuntimeAuthRequirement {
  if (!record(value)) configError('Invalid authentication requirement', 'API_CONFIG_INVALID', context);
  if (value.type === 'http') {
    checkKeys(value, ['type', 'scheme'], context);
    if (!['bearer', 'basic'].includes(String(value.scheme)))
      configError('Invalid HTTP authentication fallback', 'API_CONFIG_INVALID', context);
  } else if (value.type === 'apiKey') {
    checkKeys(value, ['type', 'in', 'name'], context);
    if (
      !['header', 'query', 'cookie'].includes(String(value.in)) ||
      typeof value.name !== 'string' ||
      !value.name ||
      /[\u0000-\u001f\u007f]/.test(value.name) ||
      (value.in !== 'query' && !token.test(value.name))
    )
      configError('Invalid API key requirement', 'API_CONFIG_INVALID', context);
  } else configError('Unsupported runtime authentication fallback', 'API_CONFIG_INVALID', context);
}
export function validateProvider(value: unknown, context?: ApiErrorContext): asserts value is AuthProvider {
  if (!record(value) || typeof value.resolve !== 'function')
    configError('Invalid authentication provider', 'API_CONFIG_INVALID', context);
  if (
    value.context !== undefined &&
    (!record(value.context) ||
      typeof value.context.read !== 'function' ||
      typeof value.context.subscribe !== 'function')
  )
    configError('Invalid authentication context source', 'API_CONFIG_INVALID', context);
}
export function copyProvider(provider: AuthProvider): AuthProvider {
  validateProvider(provider);
  return Object.freeze({
    resolve: provider.resolve.bind(provider),
    ...(provider.context
      ? {
          context: Object.freeze({
            read: provider.context.read.bind(provider.context),
            subscribe: provider.context.subscribe.bind(provider.context)
          })
        }
      : {})
  });
}
export function validateRequestAuth(
  value: unknown,
  context: ApiErrorContext
): asserts value is RequestAuth | undefined {
  if (value === undefined || value === 'inherit' || value === 'none') return;
  if (!record(value) || (value.provider === undefined && value.requirement === undefined))
    configError('Invalid authentication override', 'API_CONFIG_INVALID', context);
  checkKeys(value, ['provider', 'requirement'], context);
  if (value.provider !== undefined) {
    if (typeof value.provider === 'string') {
      if (!value.provider) configError('Empty named provider', 'API_CONFIG_INVALID', context);
    } else validateProvider(value.provider, context);
  }
  if (value.requirement !== undefined) validateRequirement(value.requirement, context);
}
export function validateAuthOptions(input: import('../../auth-types.js').AuthConfig | undefined): void {
  if (input === undefined) return;
  if (!record(input)) configError('Invalid authentication configuration');
  if (input.fallback !== undefined && input.fallback !== 'none') validateRequirement(input.fallback);
  if (input.provider !== undefined) validateProvider(input.provider);
  if (input.inheritOrigins !== undefined) originList(input.inheritOrigins, false);
  if (input.providers !== undefined && !record(input.providers)) configError('Invalid named providers');
  for (const [name, entry] of Object.entries(input.providers ?? {})) {
    if (!name || !record(entry)) configError('Invalid named provider');
    checkKeys(entry, ['provider', 'allowOrigins']);
    originList(entry.allowOrigins, true);
    validateProvider(entry.provider);
  }
  if (input.adapters !== undefined && !Array.isArray(input.adapters)) configError('Invalid authentication adapters');
  for (const adapter of input.adapters ?? [])
    if (
      !record(adapter) ||
      typeof adapter.id !== 'string' ||
      !adapter.id ||
      typeof adapter.supports !== 'function' ||
      typeof adapter.encode !== 'function'
    )
      configError('Invalid authentication adapter');
}
function originList(value: unknown, nonempty: boolean): void {
  if (
    !Array.isArray(value) ||
    (nonempty && !value.length) ||
    value.some(item => typeof item !== 'string' || !item) ||
    new Set(value).size !== value.length
  )
    configError('Authentication origin list must contain unique nonempty tags', 'AUTH_ORIGIN_NOT_ALLOWED');
}
