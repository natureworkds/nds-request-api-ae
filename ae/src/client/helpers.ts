import type { BatchTask, BatchOptions, BatchValues, BatchResults, BatchSettled } from './helper-types.js';
import { ApiAbortError, ApiConfigError } from './errors.js';
import { checkKeys } from './core/foundation/guards.js';
export type * from './helper-types.js';
export { createOperationContext } from './core/operations/idempotency.js';

export function allSettledLimited<T extends readonly BatchTask<unknown>[]>(
  tasks: T,
  options: BatchOptions & { readonly failFast: true }
): Promise<BatchValues<T>>;
export function allSettledLimited<T extends readonly BatchTask<unknown>[]>(
  tasks: T,
  options?: BatchOptions & { readonly failFast?: false }
): Promise<BatchResults<T>>;
export function allSettledLimited<T extends readonly BatchTask<unknown>[]>(
  tasks: T,
  options: BatchOptions & { readonly failFast: boolean }
): Promise<BatchValues<T> | BatchResults<T>>;
/** Finite per-invocation task scheduling. Never retries or rolls back remote effects. */
export async function allSettledLimited(
  provided: readonly BatchTask<unknown>[],
  options: BatchOptions = {}
): Promise<readonly unknown[]> {
  const context = { phase: 'request' as const };
  const invalid = () => new ApiConfigError('Invalid batch tasks/options', { errorCode: 'API_CONFIG_INVALID', context });
  if (!Array.isArray(provided) || !options || typeof options !== 'object' || Array.isArray(options)) throw invalid();
  options = { ...options };
  checkKeys(options, ['signal', 'concurrency', 'failFast'], context);
  if (options.failFast !== undefined && typeof options.failFast !== 'boolean') throw invalid();
  if (options.concurrency !== undefined && (!Number.isSafeInteger(options.concurrency) || options.concurrency <= 0))
    throw invalid();
  if (
    options.signal &&
    (typeof options.signal.aborted !== 'boolean' || typeof options.signal.addEventListener !== 'function')
  )
    throw invalid();
  // Snapshot and validate before executing even the first task; sparse arrays are invalid.
  const tasks = Array.from(provided);
  if (tasks.some(task => typeof task !== 'function')) throw invalid();
  const limit = Math.min(tasks.length, options.concurrency ?? tasks.length);
  const controller = new AbortController();
  const results: BatchSettled<unknown>[] = new Array(tasks.length);
  let next = 0,
    running = 0,
    completed = 0,
    ended = false;
  return new Promise((resolve, reject) => {
    const abortError = () =>
      new ApiAbortError('Batch cancelled; remote effects may already exist', {
        errorCode: 'API_ABORTED',
        context
      });
    const unlink = () => options.signal?.removeEventListener('abort', cancel);
    const finish = () => {
      if (ended) return;
      ended = true;
      unlink();
      resolve(
        options.failFast ? results.map(value => (value.status === 'fulfilled' ? value.value : undefined)) : results
      );
    };
    const stop = (reason: unknown, failFast: boolean) => {
      if (ended) return;
      // Revoke scheduling/delivery before dispatching arbitrary host abort handlers.
      ended = true;
      unlink();
      controller.abort(reason);
      if (failFast) reject(reason);
      else {
        for (let i = 0; i < tasks.length; i++) if (!results[i]) results[i] = { status: 'rejected', reason };
        resolve(results);
      }
    };
    const cancel = () => stop(abortError(), options.failFast === true);
    if (options.signal?.aborted) {
      cancel();
      return;
    }
    options.signal?.addEventListener('abort', cancel, { once: true });
    const settle = (index: number, result: BatchSettled<unknown>) => {
      running--;
      if (ended) return; // Late ignored-signal work cannot reopen a cancelled batch.
      results[index] = result;
      completed++;
      if (result.status === 'rejected' && options.failFast) {
        stop(result.reason, true);
        return;
      }
      if (completed === tasks.length) finish();
      else schedule();
    };
    const schedule = () => {
      while (!ended && running < limit && next < tasks.length) {
        const index = next++,
          task = tasks[index];
        if (!task) throw invalid(); // Already validated snapshot, retained as an indexed-access proof.
        running++;
        // Always attach both handlers; synchronous throws and late rejections have one exit.
        void Promise.resolve()
          .then(() => {
            if (ended) throw abortError();
            return task(controller.signal);
          })
          .then(
            value => settle(index, { status: 'fulfilled', value }),
            reason => settle(index, { status: 'rejected', reason })
          );
      }
    };
    if (!tasks.length) finish();
    else schedule();
  });
}
