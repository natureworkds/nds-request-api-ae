import type { OperationContext, OperationContextOptions, OperationIdentity } from '../../helper-types.js';
import type { AuthContextSnapshot, AuthContextSource } from '../../auth-types.js';
import type { ResolvedAuth } from '../auth/auth.js';
import type { RuntimeState } from '../state.js';
import type { PreparedRequest } from '../http/request-input.js';
import { ApiConfigError, ApiError } from '../../errors.js';
import { getState, originFor } from '../state.js';
import { operationTarget } from '../../generated.js';
import { copyInput, invalidInput } from './helper-input.js';
import { requestURL } from '../foundation/url.js';
import { record, checkKeys, cancelled, waitFor } from '../foundation/guards.js';
import { controlled } from '../scheduling/control-work.js';
import { readContext, sameSession } from '../recovery/recovery-context.js';
import { contextFingerprint, inputForContext } from './operation-input.js';

export interface ContextRecord {
  readonly key: string;
  readonly identity: OperationIdentity;
  readonly bytes: number;
  readonly subject: string;
  readonly target: string;
  snapshot: unknown;
  prepare: ((input: unknown) => unknown) | undefined;
  expected: Promise<string> | undefined;
  session: AuthContextSnapshot | null | undefined;
  source: AuthContextSource | undefined;
  expiresAt: number | undefined;
  current: OperationContext<unknown>['state'];
  active: number;
  uncertain: boolean;
  released: boolean;
}

/** One explicit business intent. No implicit persistence, refresh or retry permission. */
export function createOperationContext<T>(
  instance: import('../types.js').NdsAPI,
  options: OperationContextOptions<T>
): OperationContext<T> {
  const state = getState(instance),
    context = { instanceId: state.id, phase: 'request' as const };
  if (!record(options)) invalidInput(context);
  checkKeys(options, ['operation', 'input', 'subject', 'target', 'key', 'expiresAt'], context);
  for (const label of [options.subject, options.target])
    if (typeof label !== 'string' || !label.trim() || label.length > 1024) invalidInput(context);
  const reference = options.operation;
  const generated =
    reference && (typeof reference === 'function' || typeof reference === 'object')
      ? Reflect.get(reference, operationTarget)
      : undefined;
  const identity = generated ?? reference;
  if (!record(identity)) invalidInput(context, 'An explicit operation identity is required');
  if (
    typeof identity.origin !== 'string' ||
    typeof identity.path !== 'string' ||
    typeof identity.method !== 'string' ||
    (identity.sourceId !== undefined && typeof identity.sourceId !== 'string')
  )
    invalidInput(context);
  checkKeys(identity, ['sourceId', 'origin', 'method', 'path'], context);
  if (!['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'].includes(String(identity.method)))
    invalidInput(context);
  const origin = originFor(state, String(identity.origin), context);
  requestURL(origin.config.baseURL, String(identity.path), undefined, context);
  const key = options.key ?? crypto.randomUUID();
  if (typeof key !== 'string' || !/^[A-Za-z0-9._:-]{1,255}$/.test(key))
    invalidInput(context, 'Idempotency key does not match the declared profile');
  if (options.expiresAt !== undefined && (!Number.isSafeInteger(options.expiresAt) || options.expiresAt <= Date.now()))
    invalidInput(context, 'Operation window has expired');
  const snapshot = copyInput(options.input, context);
  const metadata = generated ? Reflect.get(reference, Symbol.for('nds-api.operation-input/1')) : undefined;
  if (generated && typeof reference !== 'function')
    invalidInput(context, 'Operation contexts support HTTP operations, not streaming handles');
  if (generated && (!record(metadata) || typeof metadata.prepare !== 'function'))
    throw new ApiConfigError('Regenerate this API before creating its operation context', {
      errorCode: 'API_CAPABILITY_MISSING',
      context
    });
  if (state.operationContexts.size >= 128 || snapshot.bytes > 32 * 1024 * 1024 - state.operationInputBytes)
    invalidInput(context, 'Operation context snapshot capacity is full; release owned contexts');
  const entry: ContextRecord = {
    key,
    identity: Object.freeze({ ...identity }) as unknown as OperationIdentity,
    bytes: snapshot.bytes,
    snapshot: snapshot.value,
    subject: options.subject,
    target: options.target,
    prepare: record(metadata) ? (metadata.prepare as (input: unknown) => unknown) : undefined,
    expected: undefined,
    session: undefined,
    source: undefined,
    expiresAt: options.expiresAt,
    current: 'ready',
    active: 0,
    uncertain: false,
    released: false
  };
  const release = () => {
    if (entry.released) return;
    entry.released = true;
    entry.current = 'released';
    entry.snapshot = undefined;
    entry.prepare = undefined;
    entry.expected = undefined;
    if (!entry.active) {
      entry.source = undefined;
      entry.session = undefined;
    }
    state.operationContexts.delete(entry);
    state.operationInputBytes -= entry.bytes;
    state.disposables.delete(release);
  };
  const value: OperationContext<T> = Object.freeze({
    instanceId: state.id,
    key,
    get input(): T {
      if (entry.released || state.destroyed) invalidInput(context, 'Operation context was released');
      return copyInput(entry.snapshot, context).value as T;
    },
    get state() {
      return state.destroyed ? 'released' : entry.current;
    },
    get requestOptions() {
      return Object.freeze({ idempotency: value as OperationContext<unknown> });
    },
    release
  });
  state.contextRegistry.set(value, entry);
  state.operationContexts.add(entry);
  state.operationInputBytes += entry.bytes;
  state.disposables.add(release);
  return value;
}

export async function attachOperation(state: RuntimeState, prepared: PreparedRequest, signal: AbortSignal) {
  const { options, operation, context, headers } = prepared;
  if (options.idempotency === undefined) return undefined;
  if (!options.idempotency || typeof options.idempotency !== 'object') invalidInput(context);
  const entry = state.contextRegistry.get(options.idempotency);
  if (!entry || entry.released || state.destroyed || options.idempotency.instanceId !== state.id)
    invalidInput(context, 'Operation context does not belong to this live instance');
  if (
    ['succeeded', 'failed'].includes(entry.current) ||
    (entry.expiresAt !== undefined && entry.expiresAt <= Date.now())
  )
    invalidInput(context, 'Operation is terminal or outside its guarantee window');
  const actual: OperationIdentity = {
    origin: options.origin,
    method: prepared.method,
    path: operation?.path ?? context.path!,
    ...(operation ? { sourceId: operation.meta.sourceId } : {})
  };
  if (
    JSON.stringify(entry.identity) !== JSON.stringify(actual) &&
    (entry.identity.origin !== actual.origin ||
      entry.identity.method !== actual.method ||
      entry.identity.path !== actual.path ||
      entry.identity.sourceId !== actual.sourceId)
  )
    invalidInput(context, 'Operation identity changed');
  if (headers.has('Idempotency-Key') && headers.get('Idempotency-Key') !== entry.key)
    invalidInput(context, 'Explicit key conflicts with the operation context');
  const [expected, actualFingerprint] = await waitFor(
    controlled(state, context, () => {
      entry.expected ??= contextFingerprint(state, entry, context);
      return Promise.all([entry.expected, inputForContext(prepared)]);
    }),
    signal,
    context
  );
  cancelled(signal, context);
  if (entry.released || expected !== actualFingerprint) invalidInput(context, 'Operation input changed');
  headers.set('Idempotency-Key', entry.key);
  entry.active++;
  entry.current = 'inflight';
  let sent = false,
    ended = false;
  return {
    authorize(auth: ResolvedAuth) {
      if (
        auth.manual ||
        (auth.headers.has('Authorization') && !auth.snapshot) ||
        (auth.provider && (!auth.provider.context || !auth.snapshot))
      )
        invalidInput(context, 'Authenticated operation contexts need coherent provider session snapshots');
      const snapshot = auth.snapshot ?? null;
      if (entry.session === undefined) {
        entry.session = snapshot;
        entry.source = auth.provider?.context;
      } else if (
        entry.source !== auth.provider?.context ||
        (entry.session === null ? snapshot !== null : !snapshot || !sameSession(entry.session, snapshot))
      )
        invalidInput(context, 'Operation subject/session changed');
      if (entry.source && snapshot) {
        const current = readContext(state, entry.source, snapshot.id, context);
        if (!current || !sameSession(current, snapshot) || current.credentialVersion < snapshot.credentialVersion)
          invalidInput(context, 'Operation subject/session is no longer current');
      }
    },
    markSent() {
      sent = true;
    },
    finish(error?: unknown) {
      if (ended) return;
      ended = true;
      entry.active--;
      if (entry.released) {
        if (!entry.active) {
          entry.source = undefined;
          entry.session = undefined;
        }
        return;
      }
      if (error !== undefined && sent) entry.uncertain = true;
      if (ApiError.is(error, 'http') && error.code === 'IDEMPOTENCY_KEY_EXPIRED') entry.expiresAt = Date.now();
      if (error === undefined) entry.current = 'succeeded';
      else if (!['succeeded', 'failed'].includes(entry.current))
        entry.current = ApiError.is(error, 'business')
          ? 'failed'
          : entry.active
            ? 'inflight'
            : entry.uncertain
              ? 'unknown'
              : 'ready';
    },
    observe(headers: Headers) {
      const expiry = Date.parse(headers.get('Idempotency-Expires-At') ?? '');
      if (Number.isFinite(expiry)) entry.expiresAt = Math.min(entry.expiresAt ?? Infinity, expiry);
    }
  };
}
