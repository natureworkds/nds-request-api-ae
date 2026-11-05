/** Public runtime type shapes; semantic owner: API surface contract section 15. */
import { operationTarget } from './generated.js';

import type { HttpResult, NdsAPI, RequestOptions } from './core/types.js';
import type { ApiErrorUnion, ApiErrorResponse } from './errors.js';
import type { OperationIdentity } from './helper-types.js';
import type { SseClient, SseCallOptions } from './stream-types.js';

/** Generated-support symbol; not added to the public $meta object. */

export interface GeneratedOperationReference {
  readonly [operationTarget]: OperationIdentity;
}
export interface OperationMeta {
  readonly sourceId: string;
  readonly group: string;
  readonly operation: string;
  readonly operationId: string;
  readonly method: string;
  readonly path: string;
  readonly summary: string;
}
export interface SourceMeta {
  readonly sourceId: string;
  readonly origin: string;
  readonly groups: readonly string[];
}
export type GeneratedSource<TGroups extends object> = TGroups & { readonly $meta: Readonly<SourceMeta> };
export interface LoadSourceOptions {
  readonly instance?: NdsAPI;
  readonly signal?: AbortSignal;
}
export interface GeneratedOperation<
  P extends readonly unknown[],
  S extends HttpResult<unknown, unknown, number>,
  E extends Readonly<Record<number, unknown>>
> extends GeneratedOperationReference {
  (...args: [...P, options: RequestOptions & { readonly withResponse: true }]): Promise<S>;
  (...args: [...P, options?: RequestOptions & { readonly withResponse?: false }]): Promise<S['data']>;
  (...args: [...P, options: RequestOptions & { readonly withResponse: boolean }]): Promise<S['data'] | S>;
  readonly $meta: Readonly<OperationMeta>;
  isError<K extends keyof E & number>(
    error: unknown,
    status: K
  ): error is ApiErrorUnion & {
    readonly response: Omit<ApiErrorResponse, 'body' | 'status' | 'bodyState'> & {
      readonly body: E[K];
      readonly status: K;
      readonly bodyState: 'decoded';
    };
  };
}
export interface GeneratedStreamOperation<P extends readonly unknown[], TEvent> extends GeneratedOperationReference {
  readonly $meta: Readonly<OperationMeta>;
  stream(...args: [...P, options?: SseCallOptions]): SseClient<TEvent>;
}
