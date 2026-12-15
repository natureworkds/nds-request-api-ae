import type { AuthContextSnapshot } from '../../auth-types.js';
import type { RuntimeState } from '../state.js';
import type { ResolvedAuth } from '../auth/auth.js';
import type { ApiErrorContext } from '../error-types.js';
import { ApiAuthError, ApiAbortError, ApiError } from '../../errors.js';
import { cancelled, waitFor } from '../foundation/guards.js';
import {
  contextKey,
  readContext,
  registerContext,
  sameSession,
  recoveryError,
  invalidateRecord
} from './recovery-context.js';
import { startRefresh } from './recovery-task.js';

export function assertAuthCurrent(
  state: RuntimeState,
  auth: ResolvedAuth,
  context: ApiErrorContext,
  exact = true
): void {
  if (!state.config.auth?.recovery || auth.manual || !auth.provider?.context || !auth.snapshot) return;
  const record = state.recovery.get(contextKey(auth.snapshot));
  const current = readContext(state, auth.provider.context, auth.snapshot.id, context, record?.task);
  if (
    !current ||
    !sameSession(current, auth.snapshot) ||
    (exact
      ? current.credentialVersion !== auth.snapshot.credentialVersion
      : current.credentialVersion < auth.snapshot.credentialVersion) ||
    (record && current.credentialVersion < record.highWater)
  )
    throw new ApiAuthError('Authentication snapshot changed before sending', {
      errorCode: 'AUTH_RECOVERY_FAILED',
      reason: 'expired',
      context,
      recovery: { outcome: 'stale', replay: 'not-attempted', reason: 'snapshot-changed' }
    });
}
export async function recoverAuth(
  state: RuntimeState,
  auth: ResolvedAuth,
  error: ApiAuthError,
  signal: AbortSignal
): Promise<AuthContextSnapshot> {
  try {
    return await recover(state, auth, error, signal);
  } catch (cause) {
    if (ApiError.is(cause, 'abort') && cause.context.resource && !cause.response && error.response)
      throw new ApiAbortError(cause.message, {
        errorCode: cause.errorCode,
        context: cause.context,
        response: error.response,
        cause
      });
    throw cause;
  }
}
async function recover(
  state: RuntimeState,
  auth: ResolvedAuth,
  error: ApiAuthError,
  signal: AbortSignal
): Promise<AuthContextSnapshot> {
  const config = state.config.auth?.recovery,
    context = error.context;
  if (!config || error.reason !== 'expired') throw error;
  if (auth.manual || !auth.provider?.context || !auth.snapshot)
    throw recoveryError(error, { outcome: 'not-attempted', replay: 'not-attempted', reason: 'context-unavailable' });
  const source = auth.provider.context,
    sent = auth.snapshot;
  let record = state.recovery.get(contextKey(sent));
  let current = readContext(state, source, sent.id, context, record?.task);
  if (!current || !sameSession(current, sent)) {
    if (record) invalidateRecord(state, record);
    throw recoveryError(error, { outcome: 'stale', replay: 'not-attempted', reason: 'session-invalidated' });
  }
  if (current.credentialVersion < sent.credentialVersion || (record && current.credentialVersion < record.highWater))
    throw recoveryError(error, { outcome: 'stale', replay: 'not-attempted', reason: 'version-regressed' });
  record ??= registerContext(state, source, current, context, error.response);
  current = readContext(state, source, sent.id, context, record.task);
  if (!current || !sameSession(current, sent) || current.credentialVersion < record.highWater)
    throw recoveryError(error, { outcome: 'stale', replay: 'not-attempted', reason: 'snapshot-changed' });
  record.highWater = Math.max(record.highWater, current.credentialVersion);
  if (!record.valid)
    throw recoveryError(error, { outcome: 'stale', replay: 'not-attempted', reason: 'session-invalidated' });
  let task = record.task ?? state.recoveryTasks.get(record.key);
  if (!task && record.failure && record.failedVersion === current.credentialVersion)
    throw recoveryError(error, { ...record.failure, replay: 'not-attempted' });
  // Check current failure/running state before reusing a newer token for an old 401.
  if (!task && current.credentialVersion > sent.credentialVersion) return current;
  if (!task && record.attemptedVersion === current.credentialVersion)
    throw recoveryError(error, { outcome: 'failed', replay: 'not-attempted', reason: 'version-already-attempted' });
  cancelled(signal, context);
  task ??= startRefresh(state, record, current, config, context);
  const decision = await waitFor(task.promise, signal, context);
  cancelled(signal, context);
  if (decision.outcome !== 'refreshed') throw recoveryError(error, { ...decision, replay: 'not-attempted' });
  const updated = readContext(state, source, sent.id, context, record.task);
  if (
    !record.valid ||
    !updated ||
    !sameSession(updated, sent) ||
    updated.credentialVersion <= sent.credentialVersion ||
    updated.credentialVersion < record.highWater
  )
    throw recoveryError(error, { outcome: 'stale', replay: 'not-attempted', reason: 'snapshot-changed' });
  return updated;
}
export function assertReplayAuth(
  state: RuntimeState,
  auth: ResolvedAuth,
  expected: AuthContextSnapshot,
  error: ApiAuthError
): void {
  const current = auth.snapshot,
    record = state.recovery.get(contextKey(expected));
  if (
    auth.manual ||
    !current ||
    !sameSession(current, expected) ||
    current.credentialVersion < expected.credentialVersion ||
    record?.failedVersion === current.credentialVersion ||
    (record?.task && record.attemptedVersion === current.credentialVersion)
  )
    throw recoveryError(error, { outcome: 'stale', replay: 'not-attempted', reason: 'replay-snapshot-invalid' });
}
export function failedReplay(state: RuntimeState, auth: ResolvedAuth, error: ApiAuthError): ApiAuthError {
  const record = auth.snapshot && state.recovery.get(contextKey(auth.snapshot));
  if (record && record.valid) {
    record.failedVersion = auth.snapshot!.credentialVersion;
    record.failure = { outcome: 'failed', reason: 'replayed-auth-rejected' };
    record.highWater = Math.max(record.highWater, auth.snapshot!.credentialVersion);
  }
  return recoveryError(error, { outcome: 'refreshed', replay: 'replayed', reason: 'replayed-auth-rejected' });
}
