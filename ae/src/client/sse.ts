import type { NdsAPI } from './core/api.js';
import { abortError } from './core/errors.js';
import { SseParser } from './streams/sse-parser.js';
import type { SseMessage } from './streams/sse-parser.js';
import { StreamPool } from './streams/pool.js';
import { notify } from './streams/notify.js';
export type { SseMessage } from './streams/sse-parser.js';
export interface SseOptions {
  url: string;
  headers?: HeadersInit;
  credentials?: RequestCredentials;
  retryDelay?: number;
  retryLimit?: number;
  onMessage?: (event: SseMessage) => void;
  onOpen?: () => void;
  onError?: (error: unknown) => void;
  onFailed?: (error: unknown) => void;
}
export class SseClient {
  private controller: AbortController | undefined;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private disposed = false;
  private started = false;
  private id = '';
  private delay: number;
  private attempts = 0;
  private unregister: (() => void) | undefined;
  private status: 'idle' | 'connecting' | 'open' | 'closed' = 'idle';
  private readonly options: SseOptions;
  constructor(options: SseOptions, owner?: NdsAPI) {
    const url = new URL(options.url);
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password)
      throw new TypeError('Invalid SSE URL');
    if (
      !Number.isFinite(options.retryDelay ?? 1000) ||
      (options.retryDelay ?? 1000) < 0 ||
      !Number.isInteger(options.retryLimit ?? 3) ||
      (options.retryLimit ?? 3) < 0
    )
      throw new TypeError('Invalid SSE retry');
    this.options = { ...options, headers: new Headers(options.headers) };
    this.delay = options.retryDelay ?? 1000;
    this.unregister = owner?.registerDisposable(() => this.destroy());
  }
  get state(): string {
    return this.status;
  }
  get pendingTimers(): number {
    return this.timer ? 1 : 0;
  }
  connect(): void {
    if (this.disposed) throw new Error('SSE client has been destroyed');
    if (this.started) return;
    this.started = true;
    void this.open();
  }
  private async open(): Promise<void> {
    if (this.disposed) return;
    this.status = 'connecting';
    const controller = new AbortController();
    this.controller = controller;
    try {
      const headers = new Headers(this.options.headers);
      headers.set('accept', 'text/event-stream');
      if (this.id) headers.set('last-event-id', this.id);
      const response = await fetch(this.options.url, {
        headers,
        signal: controller.signal,
        cache: 'no-store',
        ...(this.options.credentials ? { credentials: this.options.credentials } : {})
      });
      if (response.status === 204) {
        await response.body?.cancel();
        this.started = false;
        this.status = 'closed';
        return;
      }
      if (
        response.status !== 200 ||
        !response.headers.get('content-type')?.toLowerCase().startsWith('text/event-stream') ||
        !response.body
      ) {
        await response.body?.cancel();
        throw new Error(`Invalid SSE response (${response.status})`);
      }
      this.status = 'open';
      notify(() => this.options.onOpen?.());
      const parser = new SseParser(
        this.id,
        event => {
          if (this.disposed) return;
          this.attempts = 0;
          notify(() => this.options.onMessage?.(event));
        },
        id => {
          this.id = id;
        },
        delay => {
          this.delay = delay;
        }
      );
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      try {
        while (!this.disposed) {
          const { value, done } = await reader.read();
          if (done) break;
          parser.feed(decoder.decode(value, { stream: true }));
        }
      } finally {
        await reader.cancel().catch(() => {});
        reader.releaseLock();
      }
      if (!this.disposed) this.retry(new Error('SSE stream closed'));
    } catch (error) {
      if (!this.disposed && !controller.signal.aborted) this.retry(error);
    } finally {
      if (this.controller === controller) this.controller = undefined;
    }
  }
  private retry(error: unknown): void {
    if (this.disposed) return;
    this.status = 'connecting';
    notify(() => this.options.onError?.(error));
    if (this.disposed) return;
    if (this.attempts++ >= (this.options.retryLimit ?? 3)) {
      this.status = 'closed';
      this.started = false;
      notify(() => this.options.onFailed?.(error));
      return;
    }
    this.timer = setTimeout(
      () => {
        this.timer = undefined;
        void this.open();
      },
      Math.min(this.delay, 2147483647)
    );
  }
  destroy(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.started = false;
    this.status = 'closed';
    if (this.timer) clearTimeout(this.timer);
    this.timer = undefined;
    this.controller?.abort(abortError());
    this.controller = undefined;
    this.unregister?.();
    this.unregister = undefined;
  }
}
export const createSsePool = (owner: NdsAPI): StreamPool<SseClient, SseOptions> =>
  new StreamPool(owner, options => new SseClient(options, owner));
