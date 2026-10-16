import type { NdsAPI } from '../core/api.js';
export interface DisposableStream {
  destroy(): void;
}
/** No-key clients always receive distinct Symbols; pools never use a shared null sentinel. */
export class StreamPool<T extends DisposableStream, O> {
  private readonly clients = new Map<string | symbol, T>();
  private disposed = false;
  private readonly unregister: () => void;
  constructor(
    owner: NdsAPI,
    private readonly factory: (options: O) => T
  ) {
    this.unregister = owner.registerDisposable(() => this.disposeAll());
  }
  create(options: O, key: string | symbol = Symbol('stream')): T {
    if (this.disposed) throw new Error('Stream pool has been destroyed');
    if (this.clients.has(key)) throw new Error('Stream key already exists; use reconfigure');
    const client = this.factory(options);
    this.clients.set(key, client);
    return client;
  }
  reconfigure(key: string | symbol, options: O): T {
    this.clients.get(key)?.destroy();
    this.clients.delete(key);
    return this.create(options, key);
  }
  remove(key: string | symbol): void {
    this.clients.get(key)?.destroy();
    this.clients.delete(key);
  }
  get size(): number {
    return this.clients.size;
  }
  disposeAll(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const client of this.clients.values()) client.destroy();
    this.clients.clear();
    this.unregister();
  }
}
