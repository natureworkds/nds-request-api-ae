import type { AuthRequirements, RequestAuth } from '../auth-types.js';
import type { OperationMeta } from '../generated-types.js';
import type { HttpRequestOptions, HttpMethod } from './types.js';

export type Projection =
  | { readonly kind: 'identity' }
  | { readonly kind: 'property'; readonly key: string; readonly next: Projection }
  | { readonly kind: 'map'; readonly next: Projection };
/** Internal generated-support ABI; no extra user-facing RequestOptions fields. */
export interface OperationDescriptor {
  readonly meta: OperationMeta;
  readonly origin: string;
  readonly method: HttpMethod;
  readonly path: string;
  /** Pre-encoded generated query; never a public HttpRequestOptions extension. */
  readonly encodedQuery?: string;
  readonly requirements?: AuthRequirements;
  readonly authPolicy?: RequestAuth;
  readonly responseType?: HttpRequestOptions['responseType'];
  readonly responses?: Readonly<
    Record<
      string,
      readonly { readonly mediaType: string; readonly kind: NonNullable<HttpRequestOptions['responseType']> }[]
    >
  >;
  readonly statuses?: readonly number[];
  readonly projection?: Projection;
  readonly input?: unknown;
}
export const internalOperation = Symbol.for('nds-api.generated-request/1');
export type InternalOptions = HttpRequestOptions & { readonly [internalOperation]?: OperationDescriptor };
