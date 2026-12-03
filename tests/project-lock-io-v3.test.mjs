import test from 'node:test';
import assert from 'node:assert/strict';
import { retryLockIO } from '../ae/src/cli/project-lock-io.js';
import { CliError } from '../ae/src/cli/diagnostics.js';

const denied = code => Object.assign(new Error('synthetic lock I/O'), { code });
const diagnostic = code => error => error.diagnostic?.code === code;

test('Windows transient read/rename conflicts settle; persistent denial is bounded and retains the original error', async () => {
  for (const code of ['EPERM', 'EACCES', 'EBUSY']) {
    let attempts = 0;
    const error = denied(code);
    assert.equal(
      await retryLockIO(
        async () => {
          if (++attempts < 3) throw error;
          return 'complete';
        },
        { platform: 'win32' }
      ),
      'complete'
    );
    attempts = 0;
    await assert.rejects(
      retryLockIO(
        async () => {
          attempts++;
          throw error;
        },
        { platform: 'win32' }
      ),
      actual => actual === error
    );
    assert.equal(attempts, 9);
  }
});

test('unsafe records, malformed input and non-Windows errors are never retried', async () => {
  for (const [error, platform] of [
    [new CliError('CLI_PATH_UNSAFE', 'unsafe'), 'win32'],
    [new SyntaxError('invalid JSON'), 'win32'],
    [denied('EIO'), 'win32'],
    [denied('EPERM'), 'linux']
  ]) {
    let attempts = 0;
    await assert.rejects(
      retryLockIO(
        async () => {
          attempts++;
          throw error;
        },
        { platform }
      ),
      actual => actual === error
    );
    assert.equal(attempts, 1);
  }
});

test('one original deadline bounds all retries and a cancelled waiter stops without another filesystem attempt', async () => {
  let attempts = 0;
  await assert.rejects(
    retryLockIO(
      async () => {
        attempts++;
        throw denied('EPERM');
      },
      {
        platform: 'win32',
        deadline: performance.now() + 15
      }
    ),
    diagnostic('CLI_LOCK_TIMEOUT')
  );
  assert.ok(attempts > 0 && attempts < 9);
  const controller = new AbortController();
  attempts = 0;
  const pending = retryLockIO(
    async () => {
      attempts++;
      throw denied('EPERM');
    },
    { platform: 'win32', signal: controller.signal }
  );
  controller.abort();
  await assert.rejects(pending, diagnostic('CLI_LOCK_ABORTED'));
  assert.equal(attempts, 1);
  await assert.rejects(
    retryLockIO(
      async () => {
        throw new Error('must not run');
      },
      {
        platform: 'win32',
        deadline: performance.now() - 1
      }
    ),
    diagnostic('CLI_LOCK_TIMEOUT')
  );
});
