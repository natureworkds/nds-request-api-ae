// Shared fingerprint for the frozen SDK heap probes, not a universal object classifier.
export const authHeapFields = Object.freeze({
  state: ['recoveryTasks', 'operationContexts', 'streams', 'disposables'],
  queue: ['active', 'waiting', 'concurrency', 'maxWait'],
  call: ['signal', 'context', 'elapsed', 'sent'],
  task: ['promise', 'invalidate', 'current', 'retain', 'contextReadBlocked', 'retainInvalidContext'],
  record: ['key', 'source', 'snapshot', 'highWater', 'valid']
});
