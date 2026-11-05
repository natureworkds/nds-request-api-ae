/** A6 design v1.0, 2026-11-02. Q13 preserved; no default business policy. */
export type ResponseDecision =
  | { readonly kind: 'pass' }
  | { readonly kind: 'business'; readonly code?: string | number; readonly message?: string }
  | {
      readonly kind: 'auth';
      readonly reason: 'expired' | 'rejected' | 'forbidden';
      readonly code?: string | number;
      readonly message?: string;
    }
  | { readonly kind: 'invalid'; readonly message?: string };

export interface ResponsePolicyContext {
  readonly body: unknown;
  readonly status: number;
  readonly headers: Headers;
  readonly url: string;
  readonly decodedAs: 'json' | 'text' | 'blob' | 'void' | 'unavailable';
  readonly originTag: string;
  readonly sourceId?: string;
  readonly operation?: Readonly<{ method: string; path: string }>;
}

export type ResponsePolicy = (context: ResponsePolicyContext) => ResponseDecision;
export interface ResponsePolicies {
  readonly default?: ResponsePolicy | false;
  readonly sources?: Readonly<
    Record<
      string,
      {
        readonly default?: ResponsePolicy | false;
        readonly operations?: Readonly<Record<string, ResponsePolicy | false>>;
      }
    >
  >;
}

export interface BusinessResponsePolicyOptions {
  readonly code: string;
  readonly success: readonly (string | number)[];
  readonly message?: string;
  readonly auth?: Readonly<Partial<Record<'expired' | 'rejected' | 'forbidden', readonly (string | number)[]>>>;
}
export declare function createBusinessResponsePolicy(options: BusinessResponsePolicyOptions): ResponsePolicy;
