import type { AuthContextSnapshot, AuthContextSource } from '../../auth-types.js';
import type { RuntimeState } from '../state.js';
import type { ApiErrorContext, AuthRecoveryResult } from '../error-types.js';
import type { RecoveryTask } from './recovery-task.js';
import { ApiAbortError, ApiAuthError, ApiConfigError } from '../../errors.js';
import { authResolution } from '../auth/auth-choice.js';
import { candidateProfile } from '../config/config.js';
import { controlledSync } from '../scheduling/control-work.js';

export interface RecoveryDecision {
  readonly outcome: 'refreshed' | 'failed' | 'stale';
  readonly reason: string;
}
export interface RecoveryRecord {
  readonly key: string;
  readonly source: AuthContextSource;
  readonly snapshot: AuthContextSnapshot;
  highWater: number;
  attemptedVersion?: number;
  failedVersion?: number;
  failure?: RecoveryDecision;
  task?: RecoveryTask;
  stop?: () => void;
  dispose?: () => void;
  valid: boolean;
}
export const contextKey = (s: AuthContextSnapshot): string => JSON.stringify([s.id, s.sessionEpoch]);
export function sameSession(a: AuthContextSnapshot, b: AuthContextSnapshot): boolean {
  return a.id === b.id && a.sessionEpoch === b.sessionEpoch;
}
export function readContext(
  state: RuntimeState,
  source: AuthContextSource,
  id: string,
  context: ApiErrorContext,
  owned?: RecoveryTask
): AuthContextSnapshot | null {
  if (owned?.contextReadBlocked)
    throw new ApiConfigError('Invalid asynchronous context remains outstanding', {
      errorCode: 'API_CONFIG_INVALID',
      context
    });
  // Reads while a refresh owns a work permit are steps of that same task.
  const read = () => source.read(id);
  let value;
  try {
    value = owned ? read() : controlledSync(state, context, read);
  } catch (cause) {
    if (cause instanceof ApiAbortError) throw cause;
    throw new ApiConfigError('Authentication context read failed', { errorCode: 'API_CONFIG_INVALID', context, cause });
  }
  if (value && typeof Reflect.get(value, 'then') === 'function') {
    owned?.retainInvalidContext(Promise.resolve(value));
    throw new ApiConfigError('Context reads must be synchronous', { errorCode: 'API_CONFIG_INVALID', context });
  }
  if (value === null) return null;
  const snapshot = authResolution({ credentials: {}, context: value }, context)?.context;
  if (!snapshot || snapshot.id !== id)
    throw new ApiConfigError('Invalid authentication context snapshot', { errorCode: 'API_CONFIG_INVALID', context });
  return snapshot;
}
export function recoveryError(error: ApiAuthError, recovery: AuthRecoveryResult): ApiAuthError {
  return new ApiAuthError('Authentication recovery did not complete this operation', {
    errorCode: error.errorCode,
    context: error.context,
    reason: error.reason,
    ...(error.response ? { response: error.response } : {}),
    ...(error.cause !== undefined ? { cause: error.cause } : {}),
    ...(error.code !== undefined ? { code: error.code } : {}),
    recovery: Object.freeze(recovery)
  });
}
export function invalidateRecord(state: RuntimeState, record: RecoveryRecord): void {
  if (!record.valid) return;
  record.valid = false;
  if (state.recovery.get(record.key) === record) state.recovery.delete(record.key);
  record.task?.invalidate({ outcome: 'stale', reason: 'session-invalidated' });
  const stop = record.stop;
  delete record.stop;
  state.disposables.delete(record.dispose!);
  try {
    stop?.();
  } catch {
    /* subscriptions cannot retain an invalid record */
  }
}
// One subscription and disposal callback per bounded record, never per waiter.
export function registerContext(
  state: RuntimeState,
  source: AuthContextSource,
  snapshot: AuthContextSnapshot,
  context: ApiErrorContext,
  response: ApiAuthError['response']
): RecoveryRecord {
  const key = contextKey(snapshot),
    existing = state.recovery.get(key);
  if (existing) return existing;
  const limit = state.config.resources?.auth?.maxContexts ?? candidateProfile.authContexts;
  if (state.recovery.size >= limit)
    throw new ApiAbortError('Authentication context capacity exceeded', {
      errorCode: 'API_AUTH_CONTEXT_LIMIT',
      context: {
        ...context,
        phase: 'auth',
        resource: {
          resource: 'auth-contexts',
          scope: 'instance',
          limit,
          current: state.recovery.size,
          attempted: 1,
          unit: 'contexts',
          requestState: 'may-have-executed'
        }
      },
      ...(response ? { response } : {})
    });
  const record: RecoveryRecord = { key, source, snapshot, highWater: snapshot.credentialVersion, valid: true };
  record.dispose = () => invalidateRecord(state, record);
  state.recovery.set(key, record);
  state.disposables.add(record.dispose);
  const observerContext: ApiErrorContext = { phase: 'auth', instanceId: state.id };
  try {
    const stop = controlledSync(state, context, () =>
      source.subscribe(id => {
        if (id !== snapshot.id || !record.valid) return;
        try {
          const current = readContext(state, source, id, observerContext, record.task);
          if (!current || !sameSession(current, snapshot)) invalidateRecord(state, record);
          else if (current.credentialVersion < record.highWater) {
            record.failure = { outcome: 'stale', reason: 'version-regressed' };
            record.failedVersion = record.highWater;
            record.task?.invalidate(record.failure);
          } else record.highWater = current.credentialVersion;
        } catch {
          record.failure = { outcome: 'stale', reason: 'context-source-invalid' };
          record.failedVersion = record.highWater;
          record.task?.invalidate(record.failure);
          const stop = record.stop;
          delete record.stop;
          try {
            stop?.();
          } catch {
            /* invalid sources cannot create more retained substeps */
          }
        }
      })
    );
    if (typeof stop !== 'function') throw new Error('subscribe must return an unsubscribe function');
    record.stop = stop;
    if (!record.valid) {
      delete record.stop;
      stop();
    }
    return record;
  } catch (cause) {
    invalidateRecord(state, record);
    throw new ApiConfigError('Authentication context subscription failed', {
      errorCode: 'API_CONFIG_INVALID',
      context,
      cause
    });
  }
}
