import type { AuthProvider, BearerAuthProviderOptions, AuthContextSnapshot } from './auth-types.js';
import { configError } from './core/foundation/guards.js';
export type * from './auth-types.js';

export function createBearerAuthProvider(options: BearerAuthProviderOptions): AuthProvider {
  if (!options || typeof options.readSnapshot !== 'function') configError('readSnapshot is required');
  if (options.subscribe !== undefined && typeof options.subscribe !== 'function')
    configError('subscribe must be a function');
  return {
    resolve(context) {
      const schemes = context.schemes.filter(
        ({ scheme }) =>
          scheme.type === 'oauth2' ||
          scheme.type === 'openIdConnect' ||
          (scheme.type === 'http' && scheme.scheme.toLowerCase() === 'bearer')
      );
      if (!schemes.length) return null;
      const value = options.readSnapshot();
      if (!value) return null;
      return {
        credentials: Object.fromEntries(
          schemes.map(scheme => [
            scheme.key,
            {
              kind: 'bearer' as const,
              token: value.token,
              ...(value.grantedScopes
                ? { grantedScopes: Array.isArray(value.grantedScopes) ? [...value.grantedScopes] : value.grantedScopes }
                : {})
            }
          ])
        ),
        ...(value.context ? { context: { ...value.context } } : {})
      };
    },
    ...(options.subscribe
      ? {
          context: {
            read(id: string): AuthContextSnapshot | null {
              const value = options.readSnapshot()?.context;
              return value?.id === id ? { ...value } : null;
            },
            subscribe(listener) {
              let previous = options.readSnapshot()?.context?.id;
              const stop = options.subscribe!(() => {
                const current = options.readSnapshot()?.context?.id;
                if (previous) listener(previous);
                if (current && current !== previous) listener(current);
                previous = current;
              });
              if (typeof stop !== 'function') configError('subscribe must return an unsubscribe function');
              return stop;
            }
          }
        }
      : {})
  };
}
