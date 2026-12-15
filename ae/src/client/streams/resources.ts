import type { RuntimeState } from '../core/state.js';
import type { ApiErrorContext, ResourceFailureDetails } from '../core/error-types.js';
import { ApiAbortError } from '../errors.js';
import { candidateProfile } from '../core/config/config.js';

export function resourceError(
  context: ApiErrorContext,
  errorCode: string,
  resource: ResourceFailureDetails
): ApiAbortError {
  return new ApiAbortError('Stream resource limit reached', {
    errorCode,
    context: { ...context, phase: resource.resource === 'stream-connections' ? 'handshake' : 'stream', resource }
  });
}

interface BackingLease {
  references: number;
  release: () => void;
}
const backingStores = new WeakMap<RuntimeState, WeakMap<ArrayBufferLike, BackingLease>>();

/** Counts retained storage, not the size of a small view into its backing buffer. */
export class StreamBudget {
  constructor(
    readonly state: RuntimeState,
    readonly context: ApiErrorContext
  ) {}
  add(bytes: number): void {
    const limit = this.state.config.resources?.streams?.maxBufferedBytes ?? candidateProfile.bytes;
    if (bytes > limit - this.state.streams.bytes)
      throw resourceError(this.context, 'API_STREAM_BUFFER_OVERFLOW', {
        resource: 'stream-receive',
        scope: 'instance',
        limit,
        current: this.state.streams.bytes,
        attempted: bytes,
        unit: 'bytes',
        gapPossible: true
      });
    this.state.streams.bytes += bytes;
  }
  drop(bytes: number): void {
    this.state.streams.bytes -= bytes;
  }
  take(bytes: number): () => void {
    this.add(bytes);
    let held = true;
    return () => {
      if (!held) return;
      held = false;
      this.drop(bytes);
    };
  }
  retainBacking(buffer: ArrayBufferLike): () => void {
    let stores = backingStores.get(this.state);
    if (!stores) {
      stores = new WeakMap();
      backingStores.set(this.state, stores);
    }
    let lease = stores.get(buffer);
    if (!lease) {
      lease = { references: 0, release: this.take(buffer.byteLength) };
      stores.set(buffer, lease);
    }
    lease.references++;
    let held = true;
    return () => {
      if (!held) return;
      held = false;
      if (--lease.references === 0) {
        stores.delete(buffer);
        lease.release();
      }
    };
  }
  connection(): () => void {
    const limit = this.state.config.resources?.streams?.maxConnections ?? candidateProfile.connections;
    if (this.state.streams.connections >= limit)
      throw resourceError({ ...this.context, phase: 'handshake' }, 'API_STREAM_CONNECTION_LIMIT', {
        resource: 'stream-connections',
        scope: 'instance',
        limit,
        current: this.state.streams.connections,
        attempted: 1,
        unit: 'connections'
      });
    this.state.streams.connections++;
    let held = true;
    return () => {
      if (!held) return;
      held = false;
      this.state.streams.connections--;
    };
  }
}

/** One physical content allocation may be referenced by several logical queues. */
export class StreamFrame<T> {
  private references = 1;
  constructor(
    readonly value: T,
    readonly bytes: number,
    private readonly release: () => void
  ) {}
  retain(): this {
    this.references++;
    return this;
  }
  drop(): void {
    if (--this.references === 0) this.release();
  }
}

export const textBytes = (text: string): number => new TextEncoder().encode(text).byteLength;
