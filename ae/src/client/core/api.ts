import { validateOrigins } from './config.js';
import { abortError, isAbortError, RequestInitializationError } from './errors.js';
import { abortable, RequestQueue } from './lifecycle.js';
import { unwrapBusiness } from './response.js';
import { transport } from './transport.js';
import type {
  AuthConfig,
  AuthProvider,
  NdsRequestConfig,
  OriginConfig,
  RequestContext,
  RequestEvents,
  RequestOptions,
  RequestScheme,
  TransportOptions
} from './types.js';

export class NdsAPI {
  private readonly origins: Map<string, Readonly<OriginConfig>>;
  private readonly aliases = new Map<string, string>();
  private readonly queues = new Map<string, RequestQueue>();
  private readonly schemes = new Map<string, Promise<RequestScheme>>();
  private readonly disposedSchemes = new WeakSet<RequestScheme>();
  private readonly active = new Map<symbol, AbortController>();
  private readonly listeners = new Map<keyof RequestEvents, Set<(payload: never) => void>>();
  private readonly disposables = new Set<() => void>();
  private readonly factories: NdsRequestConfig['customSchemes'];
  private readonly onError: NdsRequestConfig['onError'];
  private readonly auth: AuthConfig;
  private readonly defaultOrigin: string;
  private destroyed = false;

  constructor(config: NdsRequestConfig) {
    this.origins = validateOrigins(config);
    this.factories = { ...config.customSchemes };
    this.onError = config.onError;
    this.auth = config.auth ?? {};
    for (const [tag, origin] of this.origins) {
      for (const name of [tag, ...(origin.name ? [origin.name] : []), ...(origin.aliases ?? [])])
        this.aliases.set(name, tag);
      this.queues.set(tag, new RequestQueue(origin.concurrency));
      if (origin.scheme && !this.factories?.[origin.scheme])
        throw new RequestInitializationError(`Unknown scheme for origin ${tag}`);
    }
    this.defaultOrigin = config.defaultOrigin ?? this.origins.keys().next().value!;
    if (!this.aliases.has(this.defaultOrigin)) throw new RequestInitializationError('Unknown defaultOrigin');
  }

  private getScheme(origin: Readonly<OriginConfig>): Promise<RequestScheme> {
    let cached = this.schemes.get(origin.tag);
    if (!cached) {
      cached = Promise.resolve().then(() => (origin.scheme ? this.factories![origin.scheme]!(origin) : {}));
      this.schemes.set(origin.tag, cached);
      // A late async factory cannot resurrect a destroyed instance.
      void cached.then(
        scheme => {
          if (this.destroyed) this.disposeScheme(scheme);
        },
        () => {}
      );
    }
    return cached;
  }

  private disposeScheme(scheme: RequestScheme): void {
    if (this.disposedSchemes.has(scheme)) return;
    this.disposedSchemes.add(scheme);
    try {
      scheme.dispose?.();
    } catch {
      /* Continue releasing other resources. */
    }
  }

  on<K extends keyof RequestEvents>(event: K, listener: (payload: RequestEvents[K]) => void): () => void {
    this.assertAlive();
    let listeners = this.listeners.get(event);
    if (!listeners) {
      listeners = new Set();
      this.listeners.set(event, listeners);
    }
    const callback = listener as (payload: never) => void;
    listeners.add(callback);
    return () => {
      listeners.delete(callback);
    };
  }
  private emit<K extends keyof RequestEvents>(event: K, value: RequestEvents[K]): void {
    for (const listener of this.listeners.get(event) ?? []) {
      try {
        listener(value as never);
      } catch {
        /* Observers cannot change request completion. */
      }
    }
  }
  private assertAlive(): void {
    if (this.destroyed) throw new RequestInitializationError('NdsAPI has been destroyed');
  }
  registerDisposable(dispose: () => void): () => void {
    this.assertAlive();
    this.disposables.add(dispose);
    return () => {
      this.disposables.delete(dispose);
    };
  }
  getActiveCount(): number {
    return this.active.size;
  }
  abort(): void {
    for (const controller of this.active.values()) controller.abort(abortError());
  }
  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.abort();
    for (const dispose of this.disposables) {
      try {
        dispose();
      } catch {
        /* Continue releasing all resources. */
      }
    }
    this.disposables.clear();
    for (const pending of this.schemes.values()) {
      // getScheme owns late completion cleanup; resolved schemes also run through it exactly once.
      void pending.then(
        scheme => this.disposeScheme(scheme),
        () => {}
      );
    }
    this.schemes.clear();
    this.listeners.clear();
    this.queues.clear();
  }

  async request<T = unknown>(
    url: string,
    options: TransportOptions & Pick<RequestOptions, 'securityContext'> = {},
    originName?: string,
    inter?: string
  ): Promise<T> {
    this.assertAlive();
    const tag = this.aliases.get(originName ?? this.defaultOrigin);
    const origin = tag ? this.origins.get(tag) : undefined;
    if (!origin) throw new RequestInitializationError('Unknown request origin');
    const queue = this.queues.get(origin.tag)!;
    const controller = new AbortController();
    const signal = options.signal ? AbortSignal.any([controller.signal, options.signal]) : controller.signal;
    const context: RequestContext = {
      id: Symbol('http'),
      origin: origin.tag,
      inter: inter ?? origin.defaultInterface ?? 'default',
      url,
      method: (options.method ?? 'GET').toUpperCase(),
      ...(options.securityContext ? { security: options.securityContext } : {})
    };
    this.active.set(context.id, controller);
    let release: (() => void) | undefined;
    this.emit('start', context);
    try {
      release = await queue.acquire(signal);
      signal.throwIfAborted();
      const scheme = await abortable(this.getScheme(origin), signal);
      const { auth: requestAuth, securityContext: _securityContext, ...transportOptions } = options;
      const requestOptions = { ...transportOptions, headers: new Headers(transportOptions.headers) };
      let provider: AuthProvider | undefined;
      if (requestAuth === 'none') provider = undefined;
      else if (typeof requestAuth === 'function') provider = requestAuth;
      else if (Object.hasOwn(this.auth.origins ?? {}, origin.tag)) {
        const override = this.auth.origins?.[origin.tag];
        provider = override === 'none' ? undefined : override;
      } else if (this.auth.inheritOrigins?.includes(origin.tag)) provider = this.auth.provider;
      if (provider) {
        const providerHeaders = await abortable(Promise.resolve(provider(context)), signal);
        const headers = new Headers(providerHeaders ?? undefined);
        new Headers(transportOptions.headers).forEach((value, key) => headers.set(key, value));
        requestOptions.headers = headers;
      }
      if (scheme.beforeRequest) await abortable(Promise.resolve(scheme.beforeRequest(requestOptions, context)), signal);
      signal.throwIfAborted();
      const target = new URL(url.replace(/^\//, ''), origin.baseURL.replace(/\/?$/, '/')).href;
      const payload = await transport(target, requestOptions, origin, signal);
      const json = (requestOptions.responseType ?? 'json') === 'json' || requestOptions.responseType === 'auto';
      const transformed = json
        ? scheme.transform
          ? await abortable(Promise.resolve(scheme.transform(payload, context)), signal)
          : unwrapBusiness(payload, origin.successCode)
        : payload;
      signal.throwIfAborted();
      return transformed as T;
    } catch (error) {
      if (signal.aborted || isAbortError(error)) {
        this.emit('abort', context);
        throw signal.aborted ? signal.reason : error;
      }
      this.emit('error', { context, error });
      // Feedback failure must not replace the original request error.
      try {
        if (this.onError) await abortable(Promise.resolve(this.onError(error, context)), signal);
      } catch {
        signal.throwIfAborted();
        /* Host hook failure is isolated. */
      }
      throw error;
    } finally {
      release?.();
      this.active.delete(context.id);
      this.emit('finish', context);
    }
  }
}
export const createNdsAPI = (config: NdsRequestConfig): NdsAPI => new NdsAPI(config);
