import { ApiAbortError, ApiError } from '../../errors.js';
import type { ApiErrorContext } from '../error-types.js';

export function linkSignals(
  controller: AbortController,
  signals: readonly (AbortSignal | undefined)[],
  context: ApiErrorContext
): () => void {
  const releases: (() => void)[] = [];
  for (const signal of signals) {
    if (!signal) continue;
    const abort = () =>
      controller.abort(
        ApiError.is(signal.reason)
          ? signal.reason
          : new ApiAbortError('Request cancelled', {
              errorCode: 'API_ABORTED',
              context,
              cause: signal.reason
            })
      );
    if (signal.aborted) abort();
    else {
      signal.addEventListener('abort', abort, { once: true });
      releases.push(() => signal.removeEventListener('abort', abort));
    }
  }
  return () => {
    for (const release of releases) release();
  };
}
