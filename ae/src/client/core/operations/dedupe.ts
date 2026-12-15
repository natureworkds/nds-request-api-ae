import type { RuntimeState } from '../state.js';
import type { PreparedRequest } from '../http/request-input.js';
import type { ResolvedAuth } from '../auth/auth.js';
import type { HttpResult } from '../types.js';
import { ApiError, ApiAbortError, ApiConfigError, ApiTimeoutError } from '../../errors.js';
import { retainCall } from '../state.js';
import { linkSignals } from '../scheduling/signals.js';
import { deadlineTimer } from '../foundation/deadline.js';
import { waitFor, cancelled, record, checkKeys } from '../foundation/guards.js';
import { controlled } from '../scheduling/control-work.js';
import { resolveAuth } from '../auth/auth.js';
import { attachOperation } from './idempotency.js';
import { inputForContext } from './operation-input.js';
import { digest, stableInput } from './helper-input.js';
import { copyResult, copyFailure } from './dedupe-result.js';

export interface SharedRequest {
  readonly release: () => void;
  readonly auth: ResolvedAuth;
  readonly operationLease: Awaited<ReturnType<typeof attachOperation>>;
}
interface Flight {
  readonly fingerprint: string;
  readonly controller: AbortController;
  readonly promise: Promise<HttpResult<unknown>>;
  waiters: number;
  settled: boolean;
}
function objectId(state: RuntimeState, value: object | undefined): number {
  if (!value) return 0;
  let id = state.policyIds.get(value);
  if (id === undefined) {
    id = state.nextPolicyId++;
    state.policyIds.set(value, id);
  }
  return id;
}
/** One caller admission per waiter. The first permit is transferred to the physical request. */
export async function dedupeRequest(
  state: RuntimeState,
  prepared: PreparedRequest,
  execute: (input: PreparedRequest, shared: SharedRequest) => Promise<HttpResult<unknown>>
): Promise<unknown> {
  const { options, context, origin } = prepared;
  const input = options.dedupe;
  if (!record(input))
    throw new ApiConfigError('Dedupe needs explicit key/mode', { errorCode: 'API_CONFIG_INVALID', context });
  checkKeys(input, ['key', 'mode'], context);
  const spec = { ...input };
  if (typeof spec.key !== 'string' || !spec.key || spec.key.length > 255 || !['join', 'reject'].includes(spec.mode))
    throw new ApiConfigError('Invalid dedupe key/mode', { errorCode: 'API_CONFIG_INVALID', context });
  const release = retainCall(state, origin, context),
    controller = new AbortController();
  let unlink: () => void;
  try {
    unlink = linkSignals(controller, [state.controller.signal, options.signal], context);
  } catch {
    release();
    throw new ApiConfigError('Invalid dedupe cancellation source', { errorCode: 'API_CONFIG_INVALID', context });
  }
  state.active.add(controller);
  const deadline = performance.now() + prepared.timeout;
  const stop = deadlineTimer(deadline, () =>
    controller.abort(new ApiTimeoutError('Dedupe waiter deadline exceeded', { errorCode: 'API_TIMEOUT', context }))
  );
  let transferred = false,
    joined = false,
    flight: Flight | undefined,
    lease: Awaited<ReturnType<typeof attachOperation>>;
  try {
    cancelled(controller.signal, context);
    lease = await attachOperation(state, prepared, controller.signal);
    const auth = await resolveAuth(
      state,
      origin,
      { ...options, headers: prepared.headers, method: prepared.method },
      prepared.operation,
      controller.signal,
      { ...context, phase: 'auth' }
    );
    lease?.authorize(auth);
    const hash = await waitFor(
      controlled(state, context, async () => {
        const business = await inputForContext(prepared);
        const fingerprint = await digest(
          stableInput([
            spec.mode,
            business,
            prepared.operation?.meta,
            prepared.method,
            [...auth.headers].filter(([key]) => key !== 'x-request-id'),
            auth.query,
            auth.snapshot,
            auth.credentials,
            options.credentials,
            options.authReplay,
            prepared.retry,
            prepared.timeout,
            options.withResponse ?? false,
            options.responseType,
            objectId(state, options.decoder),
            objectId(state, prepared.policy || undefined),
            objectId(state, auth.provider),
            objectId(state, options.idempotency)
          ])
        );
        return { key: await digest(spec.key), fingerprint };
      }),
      controller.signal,
      context
    );
    cancelled(controller.signal, context);
    flight = state.dedupe.get(hash.key) as Flight | undefined;
    if (flight && (flight.fingerprint !== hash.fingerprint || spec.mode === 'reject'))
      throw new ApiConfigError('Dedupe key is already active with conflicting input/policy or reject mode', {
        errorCode: 'API_DEDUPE_CONFLICT',
        context
      });
    if (!flight) {
      const owned = new AbortController();
      const sharedOptions = { ...options, withResponse: true as const, signal: owned.signal };
      const work = { ...prepared, options: sharedOptions, timeout: Math.max(1, deadline - performance.now()) };
      const promise = Promise.resolve().then(() => execute(work, { release, auth, operationLease: lease }));
      const created: Flight = { fingerprint: hash.fingerprint, controller: owned, promise, waiters: 0, settled: false };
      state.dedupe.set(hash.key, created);
      flight = created;
      transferred = true;
      void promise.then(
        () => settled(),
        () => settled()
      );
      function settled() {
        created.settled = true;
        if (state.dedupe.get(hash.key) === created) state.dedupe.delete(hash.key);
      }
    }
    flight.waiters++;
    joined = true;
    const result = await waitFor(flight.promise, controller.signal, context);
    cancelled(controller.signal, context);
    const delivered = copyResult(result, options.withResponse, context);
    if (!transferred) lease?.finish();
    return delivered;
  } catch (cause) {
    const error = ApiError.from(controller.signal.aborted ? controller.signal.reason : cause, context);
    if (!transferred) lease?.finish(error);
    throw copyFailure(error, context);
  } finally {
    if (flight && joined) {
      flight.waiters--;
      if (!flight.waiters && !flight.settled) {
        for (const [key, value] of state.dedupe) if (value === flight) state.dedupe.delete(key);
        flight.controller.abort(new ApiAbortError('All dedupe waiters stopped', { errorCode: 'API_ABORTED', context }));
      }
    }
    stop();
    unlink();
    state.active.delete(controller);
    if (!transferred) release();
  }
}
