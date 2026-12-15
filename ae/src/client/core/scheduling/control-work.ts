import type { RuntimeState, OriginState } from '../state.js';
import type { ApiErrorContext } from '../error-types.js';
import { ApiAbortError, ApiConfigError } from '../../errors.js';
import { candidateProfile } from '../config/config.js';

/** Reserve before invoking a host callback; release only after its actual settlement. */
export function controlled<T>(
  state: RuntimeState,
  context: ApiErrorContext,
  callback: () => T | Promise<T>
): Promise<T> {
  let release: () => void;
  try {
    release = reserveControlWork(state, context);
  } catch (error) {
    return Promise.reject(error);
  }
  let value: T | Promise<T>;
  try {
    value = callback();
    if (!value || typeof (value as Promise<T>).then !== 'function') {
      release();
      return Promise.resolve(value);
    }
    return Promise.resolve(value).then(
      result => {
        release();
        return result;
      },
      error => {
        release();
        throw error;
      }
    );
  } catch (error) {
    release();
    return Promise.reject(error);
  }
}

/** A synchronous hook may not escape accounting by returning an illegal Promise. */
export function controlledSync<T>(state: RuntimeState, context: ApiErrorContext, callback: () => T): T {
  const release = reserveControlWork(state, context);
  let retained = false;
  try {
    const value = callback();
    if (
      value &&
      (typeof value === 'object' || typeof value === 'function') &&
      typeof Reflect.get(value, 'then') === 'function'
    ) {
      retained = true;
      void Promise.resolve(value).then(release, release);
      throw new ApiConfigError('Authentication supports hook must be synchronous', {
        errorCode: 'API_CONFIG_INVALID',
        context
      });
    }
    return value;
  } finally {
    if (!retained) release();
  }
}

/** Shared accounting for callbacks which must also inspect the immediate return value. */
export function reserveControlWork(state: RuntimeState, context: ApiErrorContext): () => void {
  const limit = state.config.resources?.sharedWork?.maxOutstanding ?? candidateProfile.sharedWork;
  if (state.sharedWork >= limit)
    throw new ApiAbortError('Control work capacity exceeded', {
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
    });
  state.sharedWork++;
  let released = false;
  return () => {
    if (!released) {
      released = true;
      state.sharedWork--;
    }
  };
}

/** Private HTTP control lane: bounded independently of retained business calls. */
export function retainControlRequest(state: RuntimeState, origin: OriginState, context: ApiErrorContext): () => void {
  if (origin.controlOutstanding >= candidateProfile.controlPerOrigin)
    throw new ApiAbortError('Origin control work capacity exceeded', {
      errorCode: 'API_SHARED_WORK_LIMIT',
      context: {
        ...context,
        resource: {
          resource: 'shared-work',
          scope: 'origin',
          limit: candidateProfile.controlPerOrigin,
          current: origin.controlOutstanding,
          attempted: 1,
          unit: 'tasks'
        }
      }
    });
  const release = reserveControlWork(state, context);
  origin.controlOutstanding++;
  let held = true;
  return () => {
    if (!held) return;
    held = false;
    origin.controlOutstanding--;
    release();
  };
}
