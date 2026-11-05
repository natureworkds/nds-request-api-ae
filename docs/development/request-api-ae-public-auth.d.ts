/** A6 design v1.0, 2026-11-02. U14-3/C31; not implemented or published. */
/** Revision v1.1, 2026-11-04: C38 work lifetime/fencing and bounded recovery metadata. Design only. */
import type { HttpMethod, Unsubscribe } from './request-api-ae-public-core.js';
import type { ApiAuthError } from './request-api-ae-public-errors.js';

export type AuthScheme =
  | { readonly type: 'http'; readonly scheme: string; readonly bearerFormat?: string }
  | { readonly type: 'apiKey'; readonly in: 'header' | 'query' | 'cookie'; readonly name: string }
  | { readonly type: 'oauth2' }
  | { readonly type: 'openIdConnect'; readonly openIdConnectUrl: string }
  | { readonly type: 'mutualTLS' };

export interface SchemeRequirement {
  readonly key: string;
  readonly name: string;
  readonly documentId: string;
  readonly scheme: AuthScheme;
  readonly scopes: readonly string[];
}

/** Each inner array is AND; the outer array is OR; [] inside is anonymous. */
export type AuthRequirements = readonly (readonly SchemeRequirement[])[];

export type AuthCredential =
  | { readonly kind: 'bearer'; readonly token: string; readonly grantedScopes?: readonly string[] }
  | { readonly kind: 'api-key'; readonly value: string }
  | {
      readonly kind: 'basic';
      readonly username: string;
      readonly password: string;
      readonly charset: 'ascii' | 'utf-8';
    }
  | { readonly kind: 'browser-cookie'; readonly credentials: 'same-origin' | 'include' }
  | { readonly kind: 'custom'; readonly adapterId: string; readonly value: unknown };

export interface AuthContextSnapshot {
  readonly id: string;
  /** Must not be reused after invalidation. */
  readonly sessionEpoch: string;
  /** Finite safe integer, monotonically increasing within one sessionEpoch. */
  readonly credentialVersion: number;
}

export interface AuthResolverContext {
  readonly originTag: string;
  readonly sourceId?: string;
  readonly operationId?: string;
  readonly operation: Readonly<{ method: HttpMethod; path: string }>;
  readonly requirements: AuthRequirements;
  readonly schemes: readonly SchemeRequirement[];
  readonly signal: AbortSignal;
}

export interface AuthResolution {
  readonly credentials: Readonly<Record<string, AuthCredential>>;
  readonly context?: AuthContextSnapshot;
}

export type AuthResolver = (context: AuthResolverContext) => AuthResolution | null | Promise<AuthResolution | null>;

export interface AuthContextSource {
  read(contextId: string): AuthContextSnapshot | null;
  subscribe(listener: (contextId: string) => void): Unsubscribe;
}

export interface AuthProvider {
  readonly resolve: AuthResolver;
  readonly context?: AuthContextSource;
}

export interface BearerAuthSnapshot {
  readonly token: string;
  readonly grantedScopes?: readonly string[];
  readonly context?: AuthContextSnapshot;
}

export interface BearerAuthProviderOptions {
  readonly readSnapshot: () => BearerAuthSnapshot | null;
  readonly subscribe?: (listener: () => void) => Unsubscribe;
}

export declare function createBearerAuthProvider(options: BearerAuthProviderOptions): AuthProvider;

export type RuntimeAuthRequirement =
  | { readonly type: 'http'; readonly scheme: 'bearer' | 'basic' }
  | { readonly type: 'apiKey'; readonly in: 'header' | 'query' | 'cookie'; readonly name: string };

export interface OriginAuth {
  readonly provider?: AuthProvider | string | false;
  readonly fallback?: 'none' | RuntimeAuthRequirement;
  readonly allowQueryApiKey?: boolean;
}

export type RequestAuth =
  | 'inherit'
  | 'none'
  | { readonly provider: AuthProvider | string; readonly requirement?: RuntimeAuthRequirement }
  | { readonly requirement: RuntimeAuthRequirement; readonly provider?: AuthProvider | string };

export interface NamedAuthProvider {
  readonly provider: AuthProvider;
  readonly allowOrigins: readonly string[];
}

export interface AuthConfig {
  readonly provider?: AuthProvider;
  readonly inheritOrigins?: readonly string[];
  readonly providers?: Readonly<Record<string, NamedAuthProvider>>;
  readonly fallback?: 'none' | RuntimeAuthRequirement;
  readonly adapters?: readonly AuthSchemeAdapter[];
  readonly recovery?: false | AuthRecoveryConfig;
}

export interface AuthInjection {
  readonly headers?: HeadersInit;
  readonly query?: readonly (readonly [string, string])[];
  readonly credentials?: RequestCredentials;
}

export interface AuthSchemeAdapter {
  readonly id: string;
  supports(requirement: SchemeRequirement): boolean;
  encode(
    credential: AuthCredential,
    context: AuthResolverContext & { readonly requirement: SchemeRequirement }
  ): AuthInjection | Promise<AuthInjection>;
}

export interface ReplayPermission {
  readonly basis: 'rejected-before-side-effect' | 'semantic-idempotency' | 'server-idempotency';
  readonly reason: string;
}

export interface ReplayContext {
  readonly originTag: string;
  readonly sourceId?: string;
  readonly operation: Readonly<{ method: HttpMethod; path: string }>;
}

export interface AuthRefreshContext {
  readonly snapshot: AuthContextSnapshot;
  readonly signal: AbortSignal;
  /** Includes instance/task generation; host still checks session/version atomically before publishing. */
  readonly isCurrent: () => boolean;
}

export type AuthRefreshResult = { readonly kind: 'published' } | { readonly kind: 'failed'; readonly reason?: string };

export interface AuthRecoveryConfig {
  readonly timeoutMs: number;
  /** Promise covers actual refresh lifetime; timeout/abort do not prove that it has settled. */
  readonly refresh: (context: AuthRefreshContext) => Promise<AuthRefreshResult>;
  readonly replay?: (context: ReplayContext) => false | ReplayPermission;
  readonly onFailure?: (error: ApiAuthError) => void;
}
