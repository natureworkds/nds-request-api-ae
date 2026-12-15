import type { RuntimeState } from '../state.js';
import type { InternalOptions } from '../operations/operation.js';
import type { ApiErrorContext } from '../error-types.js';
import type { ReplayPermission } from '../../auth-types.js';
import { controlledSync } from '../scheduling/control-work.js';
import { ApiConfigError, ApiError } from '../../errors.js';
import { checkKeys, configError, record } from '../foundation/guards.js';

export function validateReplay(
  value: unknown,
  context?: ApiErrorContext
): asserts value is false | ReplayPermission | undefined {
  if (value === undefined || value === false) return;
  if (!record(value)) configError('Invalid authentication replay permission', 'API_CONFIG_INVALID', context);
  checkKeys(value, ['basis', 'reason'], context);
  if (
    !['rejected-before-side-effect', 'semantic-idempotency', 'server-idempotency'].includes(String(value.basis)) ||
    typeof value.reason !== 'string' ||
    !value.reason.trim() ||
    value.reason.length > 1024
  )
    configError('Replay permission requires an explicit safety basis', 'API_CONFIG_INVALID', context);
}
export function replayAllowed(
  state: RuntimeState,
  options: InternalOptions,
  headers: Headers,
  context: ApiErrorContext
): boolean {
  let permission = options.authReplay;
  if (permission === undefined && state.config.auth?.recovery && state.config.auth.recovery.replay) {
    try {
      permission = controlledSync(
        state,
        context,
        () =>
          state.config.auth!.recovery &&
          state.config.auth!.recovery.replay!(
            Object.freeze({
              originTag: options.origin,
              ...(context.sourceId ? { sourceId: context.sourceId } : {}),
              operation: Object.freeze({ method: options.method ?? 'GET', path: context.path! })
            })
          )
      );
    } catch (cause) {
      if (ApiError.is(cause, 'abort') || ApiError.is(cause, 'config')) throw cause;
      throw new ApiConfigError('Authentication replay policy failed', {
        errorCode: 'API_CONFIG_INVALID',
        context,
        cause
      });
    }
    validateReplay(permission, context);
    if (permission === undefined)
      configError('Replay policy must explicitly return a permission or false', 'API_CONFIG_INVALID', context);
  }
  if (permission === false) return false;
  if (!permission) return ['GET', 'HEAD'].includes(options.method ?? 'GET');
  return permission.basis !== 'server-idempotency' || !!headers.get('Idempotency-Key')?.trim();
}
export interface ReplayBody {
  readonly replayable: boolean;
  create(): BodyInit | null | undefined;
}
/** Snapshot once before the first attempt; never buffer a stream or retain an extra file copy. */
export function snapshotBody(body: BodyInit | null | undefined): ReplayBody {
  if (body == null || typeof body === 'string') return { replayable: true, create: () => body };
  if (body instanceof URLSearchParams) {
    const encoded = body.toString();
    return { replayable: true, create: () => new URLSearchParams(encoded) };
  }
  if (body instanceof Blob) return { replayable: true, create: () => body };
  if (body instanceof FormData) {
    const entries = [...body.entries()];
    return {
      replayable: true,
      create() {
        const copy = new FormData();
        for (const [key, value] of entries) copy.append(key, value);
        return copy;
      }
    };
  }
  if (body instanceof ArrayBuffer || ArrayBuffer.isView(body)) {
    const bytes =
      body instanceof ArrayBuffer
        ? new Uint8Array(body).slice()
        : new Uint8Array(body.buffer, body.byteOffset, body.byteLength).slice();
    return { replayable: true, create: () => bytes.slice() };
  }
  return { replayable: false, create: () => body };
}
