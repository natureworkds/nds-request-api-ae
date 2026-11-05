import type { RuntimeState } from './state.js';
import type { ApiErrorContext } from './error-types.js';
import { ApiAbortError } from '../errors.js';
import { candidateProfile } from './config.js';

/** Reserve before invoking a host callback; release only after its actual settlement. */
export function controlled<T>(
  state: RuntimeState,
  context: ApiErrorContext,
  callback: () => T | Promise<T>
): Promise<T> {
  const limit = state.config.resources?.sharedWork?.maxOutstanding ?? candidateProfile.sharedWork;
  if (state.sharedWork >= limit)
    return Promise.reject(
      new ApiAbortError('Control work capacity exceeded', {
        errorCode: 'API_SHARED_WORK_LIMIT',
        context: {
          ...context,
          resource: {
            resource: 'shared-work',
            scope: 'instance',
            limit,
            current: state.sharedWork,
            attempted: 1,
            unit: 'tasks'
          }
        }
      })
    );
  state.sharedWork++;
  let value: T | Promise<T>;
  try {
    value = callback();
  } catch (error) {
    state.sharedWork--;
    return Promise.reject(error);
  }
  if (!value || typeof (value as Promise<T>).then !== 'function') {
    state.sharedWork--;
    return Promise.resolve(value);
  }
  return Promise.resolve(value).then(
    result => {
      state.sharedWork--;
      return result;
    },
    error => {
      state.sharedWork--;
      throw error;
    }
  );
}
