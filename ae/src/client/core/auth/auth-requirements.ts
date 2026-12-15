import type { AuthRequirements, AuthScheme, SchemeRequirement } from '../../auth-types.js';
import type { ApiErrorContext } from '../error-types.js';
import { configError, record } from '../foundation/guards.js';
import { validateRequirement } from '../config/auth-config.js';
const text = (value: unknown): value is string =>
  typeof value === 'string' && !!value && !/[\u0000-\u001f\u007f]/.test(value);
function scheme(value: unknown, context: ApiErrorContext): AuthScheme {
  if (!record(value)) configError('Invalid generated authentication scheme', 'API_CONFIG_INVALID', context);
  if (value.type === 'apiKey') {
    validateRequirement(value, context);
    return Object.freeze({ ...value });
  }
  if (
    value.type === 'http' &&
    text(value.scheme) &&
    (value.bearerFormat === undefined || typeof value.bearerFormat === 'string')
  )
    return Object.freeze({
      type: 'http',
      scheme: value.scheme,
      ...(typeof value.bearerFormat === 'string' ? { bearerFormat: value.bearerFormat } : {})
    });
  if (value.type === 'oauth2' || value.type === 'mutualTLS') return Object.freeze({ type: value.type });
  if (value.type === 'openIdConnect' && text(value.openIdConnectUrl))
    return Object.freeze({ type: 'openIdConnect', openIdConnectUrl: value.openIdConnectUrl });
  configError('Invalid generated authentication scheme', 'API_CONFIG_INVALID', context);
}
/** Clone all provider-facing metadata; duplicate keys may vary scopes but cannot change identity. */
export function snapshotRequirements(value: unknown, context: ApiErrorContext): AuthRequirements {
  if (!Array.isArray(value) || !value.length)
    configError('Invalid authentication branches', 'API_CONFIG_INVALID', context);
  const identities = new Map<string, string>();
  return Object.freeze(
    value.map(branch => {
      if (!Array.isArray(branch)) configError('Invalid authentication branch', 'API_CONFIG_INVALID', context);
      return Object.freeze(
        branch.map((entry): SchemeRequirement => {
          if (
            !record(entry) ||
            !text(entry.key) ||
            !text(entry.name) ||
            !text(entry.documentId) ||
            !Array.isArray(entry.scopes) ||
            entry.scopes.some(scope => !text(scope))
          )
            configError('Invalid authentication metadata', 'API_CONFIG_INVALID', context);
          const requirement = Object.freeze({
            key: entry.key,
            name: entry.name,
            documentId: entry.documentId,
            scheme: scheme(entry.scheme, context),
            scopes: Object.freeze([...entry.scopes])
          });
          const identity = JSON.stringify([requirement.name, requirement.documentId, requirement.scheme]);
          if (identities.has(requirement.key) && identities.get(requirement.key) !== identity)
            configError('Conflicting authentication scheme identity', 'API_CONFIG_INVALID', context);
          identities.set(requirement.key, identity);
          return requirement;
        })
      );
    })
  );
}
export function manualRequirement(requirement: SchemeRequirement, headers: Headers): boolean {
  const scheme = requirement.scheme;
  if (scheme.type === 'apiKey' && scheme.in === 'header') return !!headers.get(scheme.name)?.trim();
  const prefix =
    scheme.type === 'http'
      ? scheme.scheme.toLowerCase()
      : ['oauth2', 'openIdConnect'].includes(scheme.type)
        ? 'bearer'
        : '';
  if (!['basic', 'bearer'].includes(prefix)) return false;
  const authorization = headers.get('authorization')?.trim();
  return !!authorization && new RegExp(`^${prefix} +\\S.*$`, 'i').test(authorization);
}
