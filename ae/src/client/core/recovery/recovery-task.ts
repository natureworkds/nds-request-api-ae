import type { AuthContextSnapshot, AuthRecoveryConfig } from '../../auth-types.js';
import type { RuntimeState } from '../state.js';
import type { ApiErrorContext } from '../error-types.js';
import type { RecoveryDecision, RecoveryRecord } from './recovery-context.js';
import { readContext, sameSession, recoveryError } from './recovery-context.js';
import { reserveControlWork } from '../scheduling/control-work.js';
import { ApiAuthError } from '../../errors.js';
import { deadlineTimer } from '../foundation/deadline.js';

export interface RecoveryTask {
  readonly promise: Promise<RecoveryDecision>;
  invalidate(decision: RecoveryDecision): void;
  current(): boolean;
  retain(promise: Promise<unknown>): void;
  readonly contextReadBlocked: boolean;
  retainInvalidContext(promise: Promise<unknown>): void;
}
export function startRefresh(
  state: RuntimeState,
  record: RecoveryRecord,
  snapshot: AuthContextSnapshot,
  config: AuthRecoveryConfig,
  context: ApiErrorContext
): RecoveryTask {
  const release = reserveControlWork(state, context);
  const controller = new AbortController(),
    deadline = performance.now() + config.timeoutMs;
  let resolve!: (decision: RecoveryDecision) => void;
  const promise = new Promise<RecoveryDecision>(done => {
    resolve = done;
  });
  let valid = true,
    settled = false,
    completed = false;
  let workDone = false,
    childWork = 0,
    contextReadBlocked = false;
  const releaseActual = () => {
    if (!workDone || childWork || settled) return;
    settled = true;
    if (record.task === task) delete record.task;
    if (state.recoveryTasks.get(record.key) === task) state.recoveryTasks.delete(record.key);
    release();
  };
  let stopTimer = () => {};
  const finish = (decision: RecoveryDecision) => {
    if (completed) return;
    completed = true;
    valid = false;
    stopTimer();
    if (record.valid && decision.outcome !== 'refreshed') {
      record.failure = decision;
      record.failedVersion = snapshot.credentialVersion;
    }
    resolve(decision);
    if (decision.outcome === 'failed' && config.onFailure) {
      const failure = new ApiAuthError('Authentication refresh failed', {
        errorCode: 'AUTH_RECOVERY_FAILED',
        reason: 'expired',
        context: { ...context, phase: 'auth' }
      });
      try {
        const returned: unknown = config.onFailure!(recoveryError(failure, { ...decision, replay: 'not-attempted' }));
        if (returned && typeof returned === 'object' && typeof Reflect.get(returned, 'then') === 'function')
          task.retain(Promise.resolve(returned));
      } catch {
        /* observer failures never start a second recovery chain */
      }
    }
  };
  const task: RecoveryTask = {
    promise,
    get contextReadBlocked() {
      return contextReadBlocked;
    },
    retainInvalidContext(promise) {
      contextReadBlocked = true;
      task.retain(promise);
    },
    retain(promise) {
      childWork++;
      void promise.then(
        () => {
          childWork--;
          releaseActual();
        },
        () => {
          childWork--;
          releaseActual();
        }
      );
    },
    invalidate(decision) {
      finish(decision); // revoke publication before dispatching abort listeners
      controller.abort();
    },
    current() {
      if (!valid || settled || state.destroyed || !record.valid || record.task !== task) return false;
      if (performance.now() >= deadline) {
        task.invalidate({ outcome: 'failed', reason: 'refresh-timeout' });
        return false;
      }
      try {
        const now = readContext(state, record.source, snapshot.id, context, task);
        if (now && sameSession(now, snapshot) && now.credentialVersion >= record.highWater) return true;
        task.invalidate({ outcome: 'stale', reason: 'snapshot-changed' });
        return false;
      } catch {
        task.invalidate({ outcome: 'stale', reason: 'context-source-invalid' });
        return false;
      }
    }
  };
  record.task = task;
  record.attemptedVersion = snapshot.credentialVersion;
  state.recoveryTasks.set(record.key, task);
  stopTimer = deadlineTimer(deadline, () => task.invalidate({ outcome: 'failed', reason: 'refresh-timeout' }));
  // Registration is synchronous; calling the host in a microtask prevents reentrancy
  // from observing a partially registered work item.
  void Promise.resolve()
    .then(async () => {
      if (!task.current()) return;
      const returned: unknown = config.refresh(
        Object.freeze({
          snapshot: Object.freeze({ ...snapshot }),
          signal: controller.signal,
          isCurrent: task.current
        })
      );
      if (
        !returned ||
        (typeof returned !== 'object' && typeof returned !== 'function') ||
        typeof Reflect.get(returned, 'then') !== 'function'
      ) {
        finish({ outcome: 'failed', reason: 'refresh-result-invalid' });
        return;
      }
      const result: unknown = await returned;
      if (!task.current()) {
        task.invalidate({ outcome: 'stale', reason: 'session-invalidated' });
        return;
      }
      if (
        !result ||
        typeof result !== 'object' ||
        !('kind' in result) ||
        !['published', 'failed'].includes(String(result.kind)) ||
        Object.keys(result).some(key => !['kind', 'reason'].includes(key)) ||
        ('reason' in result && result.reason !== undefined && typeof result.reason !== 'string')
      ) {
        finish({ outcome: 'failed', reason: 'refresh-result-invalid' });
        return;
      }
      const current = readContext(state, record.source, snapshot.id, context, task);
      if (
        result.kind === 'published' &&
        current &&
        sameSession(current, snapshot) &&
        current.credentialVersion > snapshot.credentialVersion &&
        current.credentialVersion >= record.highWater
      ) {
        record.highWater = current.credentialVersion;
        finish({ outcome: 'refreshed', reason: 'published' });
      } else
        finish({ outcome: 'failed', reason: result.kind === 'failed' ? 'refresh-rejected' : 'version-not-advanced' });
    })
    .catch(() => finish({ outcome: 'failed', reason: 'refresh-callback-failed' }))
    .finally(() => {
      if (!completed) finish({ outcome: 'stale', reason: 'session-invalidated' });
      workDone = true;
      releaseActual(); // actual callback and any illegal asynchronous substeps have settled
    });
  return task;
}
