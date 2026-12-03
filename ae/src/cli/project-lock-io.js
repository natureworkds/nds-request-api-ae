import { setTimeout as delay } from 'node:timers/promises';
import { fail } from './diagnostics.js';
import { hasCode } from './local-files.js';

/** @typedef {{signal?:AbortSignal, deadline?:number, platform?:string}} LockIOOptions */

/** Retry only transient Windows lock-file conflicts, never malformed/unsafe records.
 * The acquisition deadline belongs to the caller; cleanup uses a fresh bounded budget.
 * @template T
 * @param {()=>Promise<T>} operation
 * @param {LockIOOptions} [options]
 * @returns {Promise<T>}
 */
export async function retryLockIO(operation, options = {}) {
  const check = () => {
    if (options.signal?.aborted) fail('CLI_LOCK_ABORTED', '锁等待已取消。', { stage: 'locking' });
    if (performance.now() >= (options.deadline ?? Infinity))
      fail('CLI_LOCK_TIMEOUT', '项目锁等待预算已耗尽；未抢占其他命令的锁。', { stage: 'locking' });
  };
  for (let attempt = 0; ; attempt++) {
    check();
    try {
      const value = await operation();
      check();
      return value;
    } catch (error) {
      check();
      if (
        (options.platform ?? process.platform) !== 'win32' ||
        !['EPERM', 'EACCES', 'EBUSY'].some(code => hasCode(error, code)) ||
        attempt >= 8
      )
        throw error;
      const wait = Math.min(10, Math.max(0, (options.deadline ?? Infinity) - performance.now()));
      try {
        await delay(wait, undefined, options.signal ? { signal: options.signal } : undefined);
      } catch (cause) {
        check();
        throw cause;
      }
    }
  }
}
