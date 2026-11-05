import { ApiTimeoutError } from '../errors.js';
import type { ApiErrorContext } from './error-types.js';

export interface QueueCall {
  readonly signal: AbortSignal;
  readonly context: ApiErrorContext;
  elapsed: number;
  sent: boolean;
}
interface Waiting {
  start(): void;
}
export class RequestQueue {
  private active = 0;
  private readonly waiting: Waiting[] = [];
  constructor(
    private readonly concurrency: number,
    private readonly maxWait: number
  ) {}
  acquire(call: QueueCall): Promise<() => void> {
    if (call.signal.aborted) return Promise.reject(call.signal.reason);
    if (this.active < this.concurrency && !this.waiting.length) {
      this.active++;
      return Promise.resolve(this.release());
    }
    return new Promise((resolve, reject) => {
      const started = performance.now();
      let settled = false;
      let timer: ReturnType<typeof setTimeout>;
      const remove = () => {
        clearTimeout(timer);
        call.signal.removeEventListener('abort', abort);
        const index = this.waiting.indexOf(entry);
        if (index >= 0) this.waiting.splice(index, 1);
        call.elapsed += performance.now() - started;
      };
      const abort = () => {
        if (settled) return;
        settled = true;
        remove();
        reject(call.signal.reason);
      };
      const entry = {
        start: () => {
          if (settled) return;
          settled = true;
          remove();
          this.active++;
          resolve(this.release());
        }
      };
      timer = setTimeout(
        () => {
          if (settled) return;
          settled = true;
          remove();
          reject(
            new ApiTimeoutError('Request exceeded cumulative queue wait', {
              errorCode: 'API_QUEUE_TIMEOUT',
              context: {
                ...call.context,
                phase: 'queue',
                resource: {
                  resource: 'http-queue-wait',
                  scope: 'origin',
                  limit: this.maxWait,
                  current: call.elapsed,
                  unit: 'milliseconds',
                  requestState: call.sent ? 'may-have-executed' : 'not-sent'
                }
              }
            })
          );
        },
        Math.max(0, this.maxWait - call.elapsed)
      );
      call.signal.addEventListener('abort', abort, { once: true });
      this.waiting.push(entry);
    });
  }
  private release(): () => void {
    let released = false;
    return () => {
      if (released) return;
      released = true;
      this.active--;
      while (this.active < this.concurrency && this.waiting.length) this.waiting[0]!.start();
    };
  }
}
