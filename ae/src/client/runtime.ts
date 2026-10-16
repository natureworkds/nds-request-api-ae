import { NdsAPI } from './core/api.js';
import { RequestInitializationError } from './core/errors.js';
import type { NdsRequestConfig, RequestOptions } from './core/types.js';
import { createHttp } from './http.js';
export type InitializationState = 'uninitialized' | 'initializing' | 'ready' | 'failed' | 'destroyed';
let state: InitializationState = 'uninitialized';
let config: NdsRequestConfig | undefined;
let instance: NdsAPI | undefined;
let promise: Promise<NdsAPI> | undefined;
let generation = 0;
export const getNdsRequestState = (): InitializationState => state;
export function getNdsRequest(): NdsAPI {
  if (state !== 'ready' || !instance) throw new RequestInitializationError(`NDS request is not ready (${state})`);
  return instance;
}
/** Not async: concurrent callers receive the same Promise identity. */
export function initNdsRequest(next: NdsRequestConfig): Promise<NdsAPI> {
  if (state === 'initializing' || state === 'ready') {
    if (config === next) return promise!;
    return Promise.reject(
      new RequestInitializationError('Destroy the existing instance before changing configuration')
    );
  }
  if (state === 'failed')
    return Promise.reject(new RequestInitializationError('Destroy failed initialization before retrying'));
  config = next;
  state = 'initializing';
  const current = ++generation;
  promise = Promise.resolve()
    .then(() => {
      if (current !== generation) throw new RequestInitializationError('Initialization was destroyed');
      instance = new NdsAPI(next);
      state = 'ready';
      return instance;
    })
    .catch((error: unknown) => {
      if (current === generation) state = 'failed';
      throw error;
    });
  return promise;
}
export function destroyNdsRequest(): void {
  generation++;
  instance?.destroy();
  instance = undefined;
  config = undefined;
  promise = undefined;
  state = 'destroyed';
}
const send =
  (method: 'get' | 'head' | 'post' | 'put' | 'delete' | 'patch') =>
  <T = unknown>(url: string, options?: RequestOptions): Promise<T> =>
    createHttp(getNdsRequest())[method]<T>(url, options);
export const http = {
  get: send('get'),
  head: send('head'),
  post: send('post'),
  put: send('put'),
  delete: send('delete'),
  patch: send('patch'),
  upload: <T = unknown>(url: string, form: FormData, options?: Omit<RequestOptions, 'data'>): Promise<T> =>
    createHttp(getNdsRequest()).upload<T>(url, form, options),
  cancelAllRequest: () => getNdsRequest().abort(),
  get raw(): NdsAPI {
    return getNdsRequest();
  }
};
