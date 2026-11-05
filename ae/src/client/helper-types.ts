/** Public runtime type shapes; semantic owner: API surface contract section 15. */
import type { HttpMethod, NdsAPI, RequestOptions } from './core/types.js';
import type { GeneratedOperationReference } from './generated-types.js';

export interface OperationIdentity {
  readonly sourceId?: string;
  readonly origin: string;
  readonly method: HttpMethod;
  readonly path: string;
}

export interface OperationContextOptions<TInput> {
  readonly operation: OperationIdentity | GeneratedOperationReference;
  readonly input: TInput;
  readonly subject: string;
  readonly target: string;
  readonly key?: string;
  readonly expiresAt?: number;
}

export interface OperationContext<TInput> {
  readonly instanceId: string;
  readonly key: string;
  readonly input: TInput;
  readonly state: 'ready' | 'inflight' | 'succeeded' | 'failed' | 'unknown' | 'released';
  readonly requestOptions: Pick<RequestOptions, 'idempotency'>;
  release(): void;
}

export interface DedupeOptions {
  readonly key: string;
  readonly mode: 'join' | 'reject';
}

export type BatchTask<T> = (signal: AbortSignal) => Promise<T>;
export interface BatchOptions {
  readonly signal?: AbortSignal;
  readonly concurrency?: number;
  readonly failFast?: boolean;
}
export type BatchSettled<T> =
  | { readonly status: 'fulfilled'; readonly value: T }
  | { readonly status: 'rejected'; readonly reason: unknown };
export type BatchValues<T extends readonly BatchTask<unknown>[]> = { [K in keyof T]: Awaited<ReturnType<T[K]>> };
export type BatchResults<T extends readonly BatchTask<unknown>[]> = {
  [K in keyof T]: BatchSettled<Awaited<ReturnType<T[K]>>>;
};
