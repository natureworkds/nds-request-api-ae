import type { ApiErrorUnion } from '../errors.js';
import type { ReceiveBufferLimits } from '../core/types.js';
import { ApiConfigError } from '../errors.js';
import { candidateProfile } from '../core/config/config.js';
import { deadlineTimer } from '../core/foundation/deadline.js';
import { resourceError, StreamBudget, StreamFrame } from './resources.js';
import { Observers } from './observers.js';

interface Consumer<T> {
  readonly id: string;
  readonly queue: StreamFrame<T>[];
  release: () => void;
  bytes: number;
  active: boolean;
  busy: boolean;
  error?: ApiErrorUnion | undefined;
  pending?: { resolve: (result: IteratorResult<T>) => void; reject: (error: unknown) => void } | undefined;
  stopTimer?: (() => void) | undefined;
}
type Limits = Required<ReceiveBufferLimits>;

/** One bounded queue per iterator. Listener registrations share the consumer quota. */
export class ReceiveHub<T> {
  private readonly consumers = new Set<Consumer<T>>();
  private readonly listeners = new Observers<ApiErrorUnion>();
  private readonly values = new Observers<T>();
  private registrations = 0;
  private used = false;
  private ended = false;
  private terminal?: ApiErrorUnion | undefined;
  private wake?: (() => void) | undefined;
  constructor(
    readonly budget: StreamBudget,
    readonly limits: Limits,
    readonly onEmpty: () => void
  ) {}
  get active(): number {
    return this.consumers.size + this.values.size;
  }
  get registered(): number {
    return this.registrations;
  }
  private register(): () => void {
    const state = this.budget.state;
    const local = state.config.resources?.streams?.maxConsumersPerConnection ?? candidateProfile.consumersPerConnection;
    const total = state.config.resources?.streams?.maxConsumers ?? candidateProfile.consumers;
    const global = state.streams.consumers >= total;
    if (global || this.registrations >= local)
      throw resourceError(this.budget.context, 'API_STREAM_CONSUMER_LIMIT', {
        resource: 'stream-consumers',
        scope: global ? 'instance' : 'connection',
        limit: global ? total : local,
        current: global ? state.streams.consumers : this.registrations,
        attempted: 1,
        unit: 'consumers'
      });
    this.registrations++;
    state.streams.consumers++;
    let held = true;
    return () => {
      if (!held) return;
      held = false;
      this.registrations--;
      state.streams.consumers--;
    };
  }
  onError(listener: (error: ApiErrorUnion) => void): () => void {
    if (typeof listener !== 'function')
      throw new ApiConfigError('An error listener must be a function', {
        errorCode: 'API_CONFIG_INVALID',
        context: this.budget.context
      });
    if (this.ended) return () => {};
    return this.listeners.add(listener, this.register());
  }
  onValue(listener: (value: T) => void): () => void {
    if (typeof listener !== 'function')
      throw new ApiConfigError('A message listener must be a function', {
        errorCode: 'API_CONFIG_INVALID',
        context: this.budget.context
      });
    if (this.ended) return () => {};
    const release = this.values.add(listener, this.register());
    this.used = true;
    return () => {
      release();
      if (this.used && !this.active && !this.ended) this.onEmpty();
    };
  }
  notify(error: ApiErrorUnion): void {
    this.listeners.notify(error);
  }
  iterator(start: () => Promise<void>): AsyncIterableIterator<T> {
    let consumer: Consumer<T> | undefined;
    let finished = false;
    const next = async (): Promise<IteratorResult<T>> => {
      if (finished) return { done: true, value: undefined };
      if (consumer?.busy)
        throw new ApiConfigError('Only one pending next is allowed per stream iterator', {
          errorCode: 'API_CONFIG_INVALID',
          context: this.budget.context
        });
      if (!consumer) {
        if (this.ended) {
          finished = true;
          if (this.terminal) throw this.terminal;
          return { done: true, value: undefined };
        }
        try {
          consumer = {
            id: crypto.randomUUID(),
            queue: [],
            bytes: 0,
            active: true,
            busy: false,
            release: this.register()
          };
        } catch (error) {
          finished = true;
          throw error;
        }
        this.used = true;
        this.consumers.add(consumer);
        this.changed();
        // Failure is delivered by the handle's terminal state, never an unobserved rejection.
        void start().catch(() => {});
      }
      const current = consumer;
      current.busy = true;
      try {
        if (current.error) {
          const error = current.error;
          current.error = undefined;
          finished = true;
          throw error;
        }
        const frame = current.queue.shift();
        if (frame) {
          current.bytes -= frame.bytes;
          const value = frame.value;
          frame.drop();
          this.progress(current);
          this.changed();
          return { done: false, value };
        }
        if (!current.active) {
          finished = true;
          return { done: true, value: undefined };
        }
        return await new Promise<IteratorResult<T>>((resolve, reject) => {
          current.pending = { resolve, reject };
        });
      } finally {
        current.busy = false;
      }
    };
    return {
      next,
      return: async () => {
        finished = true;
        if (consumer) this.remove(consumer);
        return { done: true, value: undefined };
      },
      [Symbol.asyncIterator]() {
        return this;
      }
    };
  }
  /** SSE pauses before another physical read if every consumer is full. */
  async ready(): Promise<void> {
    while (
      !this.ended &&
      (!this.active ||
        [...this.consumers].every(
          c => !c.pending && (c.queue.length >= this.limits.maxMessages || c.bytes >= this.limits.maxBufferedBytes)
        ))
    )
      await new Promise<void>(resolve => {
        this.wake = resolve;
      });
  }
  async drain(): Promise<void> {
    while (!this.ended && [...this.consumers].some(c => c.queue.length))
      await new Promise<void>(resolve => {
        this.wake = resolve;
      });
  }
  async publish(frame: StreamFrame<T>): Promise<void> {
    while (!this.ended) {
      if (this.offer(frame, true)) return;
      await new Promise<void>(resolve => {
        this.wake = resolve;
      });
    }
  }
  /** Native WS cannot pause incoming events: overflow terminates only the slow consumer. */
  publishNow(frame: StreamFrame<T>): void {
    if (this.ended) return;
    this.values.notify(frame.value);
    this.offer(frame, false);
  }
  private offer(frame: StreamFrame<T>, pause: boolean): boolean {
    if (this.ended) return true;
    const all = [...this.consumers];
    const can = (c: Consumer<T>) =>
      !!c.pending ||
      (c.queue.length < this.limits.maxMessages && frame.bytes <= this.limits.maxBufferedBytes - c.bytes);
    if (pause && !all.some(can)) return false;
    for (const c of all) {
      if (this.ended || !c.active) continue;
      if (!can(c)) {
        const count = c.queue.length >= this.limits.maxMessages;
        this.fail(
          c,
          resourceError(this.budget.context, 'API_STREAM_BUFFER_OVERFLOW', {
            resource: 'stream-receive',
            scope: 'consumer',
            consumerId: c.id,
            limit: count ? this.limits.maxMessages : this.limits.maxBufferedBytes,
            current: count ? c.queue.length : c.bytes,
            attempted: count ? 1 : frame.bytes,
            unit: count ? 'messages' : 'bytes',
            gapPossible: true
          })
        );
      } else if (c.pending) {
        const pending = c.pending;
        c.pending = undefined;
        pending.resolve({ done: false, value: frame.value });
      } else {
        c.queue.push(frame.retain());
        c.bytes += frame.bytes;
        if (!c.stopTimer) this.progress(c);
      }
    }
    return true;
  }
  end(error?: ApiErrorUnion): void {
    if (this.ended) return;
    this.ended = true;
    this.terminal = error;
    for (const c of [...this.consumers]) this.remove(c, error);
    if (error) this.notify(error);
    this.values.clear();
    this.listeners.clear();
    this.changed();
  }
  private progress(c: Consumer<T>): void {
    c.stopTimer?.();
    c.stopTimer = undefined;
    if (!c.queue.length || !c.active) return;
    const ms = this.limits.maxConsumerStallMs;
    c.stopTimer = deadlineTimer(performance.now() + ms, () =>
      this.fail(
        c,
        resourceError(this.budget.context, 'API_STREAM_CONSUMER_STALLED', {
          resource: 'stream-receive',
          scope: 'consumer',
          consumerId: c.id,
          limit: ms,
          current: ms,
          unit: 'milliseconds',
          gapPossible: true
        })
      )
    );
  }
  private fail(c: Consumer<T>, error: ApiErrorUnion): void {
    this.notify(error);
    this.remove(c, error);
  }
  private remove(c: Consumer<T>, error?: ApiErrorUnion): void {
    if (!c.active) return;
    c.active = false;
    c.error = error;
    c.stopTimer?.();
    c.stopTimer = undefined;
    for (const frame of c.queue) frame.drop();
    c.queue.length = 0;
    c.bytes = 0;
    this.consumers.delete(c);
    c.release();
    if (c.pending) {
      const pending = c.pending;
      c.pending = undefined;
      if (error) {
        c.error = undefined;
        pending.reject(error);
      } else pending.resolve({ done: true, value: undefined });
    }
    this.changed();
    if (this.used && !this.active && !this.ended) this.onEmpty();
  }
  private changed(): void {
    const wake = this.wake;
    this.wake = undefined;
    wake?.();
  }
}
