/** Immediate observers never become an unbounded pool of awaited host callbacks. */
export class Observers<T> {
  private readonly listeners = new Map<(value: T) => unknown, () => void>();
  get size(): number {
    return this.listeners.size;
  }
  add(listener: (value: T) => unknown, release: () => void): () => void {
    const wrapped = (value: T) => listener(value);
    this.listeners.set(wrapped, release);
    return () => {
      this.listeners.delete(wrapped);
      release();
    };
  }
  notify(value: T): void {
    for (const listener of [...this.listeners.keys()]) {
      if (!this.listeners.has(listener)) continue;
      try {
        const returned = listener(value);
        if (returned && typeof Reflect.get(Object(returned), 'then') === 'function')
          void Promise.resolve(returned).catch(() => {});
      } catch {
        /* An observer cannot block other observers or cleanup. */
      }
    }
  }
  clear(): void {
    for (const release of this.listeners.values()) release();
    this.listeners.clear();
  }
}
