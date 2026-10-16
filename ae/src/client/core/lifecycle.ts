import { abortError } from './errors.js';
/** Each waiter owns its abort listener; cancelling one never broadcasts to the pool. */
export function abortable<T>(work: Promise<T>, signal: AbortSignal): Promise<T> {
  if (signal.aborted) return Promise.reject(signal.reason ?? abortError());
  return new Promise((resolve, reject) => {
    const cancel = () => {
      signal.removeEventListener('abort', cancel);
      reject(signal.reason ?? abortError());
    };
    signal.addEventListener('abort', cancel, { once: true });
    work.then(resolve, reject).finally(() => signal.removeEventListener('abort', cancel));
  });
}
export class RequestQueue {
  private running = 0;
  private waiters = new Set<() => void>();
  constructor(private readonly limit = Infinity) {}
  async acquire(signal: AbortSignal): Promise<() => void> {
    signal.throwIfAborted();
    while (this.running >= this.limit) {
      let wake!: () => void;
      const available = new Promise<void>(resolve => {
        wake = resolve;
        this.waiters.add(wake);
      });
      try {
        await abortable(available, signal);
      } finally {
        this.waiters.delete(wake);
      }
      signal.throwIfAborted();
    }
    this.running++;
    let released = false;
    return () => {
      if (released) return;
      released = true;
      this.running--;
      // Woken tasks recheck capacity, including synchronous newcomers.
      for (const wake of this.waiters) wake();
      this.waiters.clear();
    };
  }
}
