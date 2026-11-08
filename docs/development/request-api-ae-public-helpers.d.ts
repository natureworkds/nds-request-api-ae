/** A6 design v1.1, 2026-11-08. Frozen signatures; DEV-13 source implementation is partial acceptance, not an installed candidate. */
import type { HttpMethod, NdsAPI, RequestOptions } from './request-api-ae-public-core.js';
import type { GeneratedOperationReference } from './request-api-ae-public-generated.js';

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

export declare function createOperationContext<TInput>(
  instance: NdsAPI,
  options: OperationContextOptions<TInput>
): OperationContext<TInput>;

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

export declare function allSettledLimited<T extends readonly BatchTask<unknown>[]>(
  tasks: T,
  options: BatchOptions & { readonly failFast: true }
): Promise<BatchValues<T>>;
export declare function allSettledLimited<T extends readonly BatchTask<unknown>[]>(
  tasks: T,
  options?: BatchOptions & { readonly failFast?: false }
): Promise<BatchResults<T>>;
export declare function allSettledLimited<T extends readonly BatchTask<unknown>[]>(
  tasks: T,
  options: BatchOptions & { readonly failFast: boolean }
): Promise<BatchValues<T> | BatchResults<T>>;
