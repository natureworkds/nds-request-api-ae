import type { NdsAPI, NdsRequestConfig, OriginConfig } from './types.js';
import type { ApiErrorContext } from './error-types.js';
import { ApiAbortError, ApiConfigError } from '../errors.js';
import { RequestQueue } from './queue.js';
import { candidateProfile, validateConfig } from './config.js';
import type { RecoveryRecord } from './recovery-context.js';
import type { RecoveryTask } from './recovery-task.js';
import type { ContextRecord } from './idempotency.js';

const stateKey = Symbol.for('nds-api.instance-state/1');
export interface OriginState {
  readonly config: OriginConfig;
  readonly queue: RequestQueue;
  outstanding: number;
  controlOutstanding: number;
}
export interface RuntimeState {
  readonly id: string;
  readonly instance: NdsAPI;
  readonly config: NdsRequestConfig;
  readonly controller: AbortController;
  readonly origins: ReadonlyMap<string, OriginState>;
  readonly active: Set<AbortController>;
  readonly disposables: Set<() => void>;
  readonly streams: { connections: number; consumers: number; bytes: number };
  readonly dedupe: Map<string, unknown>;
  readonly contextRegistry: WeakMap<object, ContextRecord>;
  readonly operationContexts: Set<ContextRecord>;
  operationInputBytes: number;
  readonly recovery: Map<string, RecoveryRecord>;
  readonly recoveryTasks: Map<string, RecoveryTask>;
  readonly policyIds: WeakMap<object, number>;
  sharedWork: number;
  nextPolicyId: number;
  outstanding: number;
  destroyed: boolean;
}
export function createState(
  input: NdsRequestConfig,
  request: (state: RuntimeState, path: string, options: import('./types.js').HttpRequestOptions) => Promise<unknown>
): RuntimeState {
  if (typeof window === 'undefined' || typeof fetch !== 'function' || typeof AbortController !== 'function')
    throw new ApiConfigError('HTTP runtime requires a supported browser client', {
      errorCode: 'API_PLATFORM_UNSUPPORTED',
      context: { phase: 'init' }
    });
  const config = validateConfig(input);
  const id = `nds-${crypto.randomUUID()}`;
  const controller = new AbortController();
  const origins = new Map(
    config.origins.map(origin => [
      origin.tag,
      {
        config: origin,
        queue: new RequestQueue(
          origin.concurrency ?? candidateProfile.concurrency,
          origin.queue?.maxQueueWaitMs ?? candidateProfile.queueMs
        ),
        outstanding: 0,
        controlOutstanding: 0
      }
    ])
  );
  const state: RuntimeState = {
    id,
    config,
    controller,
    origins,
    active: new Set(),
    disposables: new Set(),
    streams: { connections: 0, consumers: 0, bytes: 0 },
    dedupe: new Map(),
    contextRegistry: new WeakMap(),
    operationContexts: new Set(),
    operationInputBytes: 0,
    recovery: new Map(),
    recoveryTasks: new Map(),
    policyIds: new WeakMap(),
    sharedWork: 0,
    nextPolicyId: 1,
    outstanding: 0,
    destroyed: false,
    instance: {
      id,
      runtimeProtocol: 1,
      get state() {
        return state.destroyed ? 'destroyed' : 'ready';
      },
      request: ((path, options) => request(state, path, options)) as import('./types.js').HttpRequest,
      destroy() {
        destroyState(state);
      }
    }
  };
  Object.defineProperty(state.instance, stateKey, { value: state });
  Object.freeze(state.instance);
  return state;
}
export function getState(instance: NdsAPI): RuntimeState {
  const value =
    instance && typeof instance === 'object'
      ? (Reflect.get(instance, stateKey) as RuntimeState | undefined)
      : undefined;
  if (!value || value.instance !== instance || instance.runtimeProtocol !== 1)
    throw new ApiConfigError('Invalid or incompatible instance', {
      errorCode: 'API_INSTANCE_INVALID',
      context: { phase: 'init' }
    });
  if (value.destroyed)
    throw new ApiConfigError('Instance has been destroyed', {
      errorCode: 'API_INSTANCE_DESTROYED',
      context: { phase: 'init', instanceId: value.id }
    });
  return value;
}
export function originFor(state: RuntimeState, tag: string, context: ApiErrorContext): OriginState {
  const origin = state.origins.get(tag);
  if (!origin)
    throw new ApiConfigError('Origin is not configured', { errorCode: 'API_ORIGIN_NOT_CONFIGURED', context });
  return origin;
}
export function retainCall(state: RuntimeState, origin: OriginState, context: ApiErrorContext): () => void {
  if (state.destroyed)
    throw new ApiConfigError('Instance has been destroyed', { errorCode: 'API_INSTANCE_DESTROYED', context });
  const total = state.config.resources?.http?.maxOutstanding ?? candidateProfile.calls;
  const local = origin.config.queue?.maxOutstanding ?? candidateProfile.originCalls;
  if (state.outstanding >= total || origin.outstanding >= local) {
    const global = state.outstanding >= total;
    throw new ApiAbortError('Request retention capacity exceeded', {
      errorCode: 'API_QUEUE_FULL',
      context: {
        ...context,
        phase: 'queue',
        stage: 'queued',
        resource: {
          resource: 'http-retained',
          scope: global ? 'instance' : 'origin',
          limit: global ? total : local,
          current: global ? state.outstanding : origin.outstanding,
          attempted: 1,
          unit: 'calls',
          requestState: 'not-sent'
        }
      }
    });
  }
  state.outstanding++;
  origin.outstanding++;
  let released = false;
  return () => {
    if (!released) {
      released = true;
      state.outstanding--;
      origin.outstanding--;
    }
  };
}
function destroyState(state: RuntimeState): void {
  if (state.destroyed) return;
  state.destroyed = true;
  const error = new ApiAbortError('Instance destroyed', {
    errorCode: 'API_ABORTED',
    context: { phase: 'request', instanceId: state.id }
  });
  state.controller.abort(error);
  for (const controller of state.active) controller.abort(error);
  for (const dispose of [...state.disposables]) {
    try {
      dispose();
    } catch {
      /* release independent owners */
    }
  }
  state.disposables.clear();
  state.dedupe.clear();
  // Running refresh records are retained until their actual callbacks settle.
}
