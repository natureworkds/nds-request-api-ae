import type {
  NdsAPI,
  NdsRequestConfig,
  InitializationOptions,
  InitializationState,
  HttpClient,
  HttpShortcut,
  HttpRequestOptions
} from './core/types.js';
import { ApiConfigError, ApiAbortError } from './errors.js';
import { createState, getState } from './core/state.js';
import { request } from './core/http/request.js';
import { waitFor } from './core/foundation/guards.js';
import { assertCapabilities } from './core/capabilities.js';

let state: InitializationState = 'uninitialized';
let instance: NdsAPI | undefined;
let input: NdsRequestConfig | undefined;
let preparing: Promise<NdsAPI> | undefined;
let generation = 0;
let initialization: AbortController | undefined;

export async function createNdsAPI(config: NdsRequestConfig, options: InitializationOptions = {}): Promise<NdsAPI> {
  if (options.signal?.aborted)
    throw new ApiAbortError('Initialization cancelled', {
      errorCode: 'API_ABORTED',
      context: { phase: 'init' },
      cause: options.signal.reason
    });
  const result = createState(config, request).instance;
  await Promise.resolve();
  if (options.signal?.aborted) {
    result.destroy();
    throw new ApiAbortError('Initialization cancelled', {
      errorCode: 'API_ABORTED',
      context: { phase: 'init' },
      cause: options.signal.reason
    });
  }
  return result;
}
export function initNdsRequest(config: NdsRequestConfig, options: InitializationOptions = {}): Promise<NdsAPI> {
  try {
    assertCapabilities('http');
  } catch (error) {
    return Promise.reject(error);
  }
  if (state === 'ready' || state === 'initializing') {
    if (config !== input)
      return Promise.reject(
        new ApiConfigError('Default instance is already initialized with another configuration', {
          errorCode: 'API_ALREADY_INITIALIZED',
          context: { phase: 'init' }
        })
      );
    const result = preparing ?? Promise.resolve(instance!);
    return options.signal ? waitFor(result, options.signal, { phase: 'init' }) : result;
  }
  state = 'initializing';
  input = config;
  const token = ++generation;
  const controller = new AbortController();
  initialization = controller;
  const abort = () => controller.abort(options.signal?.reason);
  options.signal?.addEventListener('abort', abort, { once: true });
  if (options.signal?.aborted) abort();
  preparing = createNdsAPI(config, { signal: controller.signal })
    .then(result => {
      if (token !== generation || controller.signal.aborted) {
        result.destroy();
        throw new ApiConfigError('Initialization was superseded', {
          errorCode: 'API_INSTANCE_DESTROYED',
          context: { phase: 'init' }
        });
      }
      instance = result;
      state = 'ready';
      return result;
    })
    .catch(error => {
      if (token === generation) {
        state = 'failed';
        instance = undefined;
      }
      throw error;
    })
    .finally(() => {
      options.signal?.removeEventListener('abort', abort);
      if (initialization === controller) initialization = undefined;
    });
  return preparing;
}
export function getNdsRequest(): NdsAPI {
  if (state !== 'ready' || !instance || instance.state !== 'ready')
    throw new ApiConfigError('Default request instance is not ready', {
      errorCode: 'API_DEFAULT_NOT_READY',
      context: { phase: 'init' }
    });
  return instance;
}
export function getNdsRequestState(): InitializationState {
  return state;
}
export function destroyNdsRequest(): void {
  generation++;
  initialization?.abort();
  initialization = undefined;
  instance?.destroy();
  instance = undefined;
  input = undefined;
  preparing = undefined;
  state = 'destroyed';
}
/** Private boot lease: synchronously reserve default ownership; never borrow it. */
export function ownDefaultInitialization(config: NdsRequestConfig, options: InitializationOptions) {
  if (state === 'ready' || state === 'initializing')
    throw new ApiConfigError('Default already has an owner; choose automatic boot or manual mode', {
      errorCode: 'API_ALREADY_INITIALIZED',
      context: { phase: 'init' }
    });
  const promise = initNdsRequest(config, options),
    token = generation;
  let disposed = false;
  return {
    promise,
    dispose() {
      if (disposed) return;
      disposed = true;
      if (generation === token) destroyNdsRequest();
      else
        void promise.then(
          owned => owned.destroy(),
          () => {}
        );
    }
  };
}
function client(select: () => NdsAPI): HttpClient {
  const call = (path: string, options: HttpRequestOptions): Promise<unknown> => {
    try {
      const selected = select();
      getState(selected);
      return selected.request(path, { ...options, withResponse: options.withResponse ?? false });
    } catch (error) {
      return Promise.reject(error);
    }
  };
  const shortcut = (method: import('./core/types.js').HttpMethod): HttpShortcut =>
    ((path, options) => call(path, { ...options, method })) as HttpShortcut;
  return Object.freeze({
    request: call as import('./core/types.js').HttpRequest,
    get: shortcut('GET'),
    head: shortcut('HEAD'),
    post: shortcut('POST'),
    put: shortcut('PUT'),
    patch: shortcut('PATCH'),
    delete: shortcut('DELETE'),
    options: shortcut('OPTIONS')
  });
}
export function createHttp(selected: NdsAPI): HttpClient {
  getState(selected);
  return client(() => selected);
}
export const http: HttpClient = client(getNdsRequest);
