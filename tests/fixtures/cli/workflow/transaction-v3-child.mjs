import { acquireProjectLock } from '../../../../ae/src/cli/transaction/project-lock.js';
import { commitTransaction } from '../../../../ae/src/cli/transaction/transaction.js';
import { plan } from './transaction-v3-plan.mjs';
const [root, point, operation = 'apply'] = process.argv.slice(2);
if (!root) throw new Error('Expected fixture root');
const lock = await acquireProjectLock(root);
try {
  await commitTransaction(root, lock, plan(operation), current => {
    if (current === point) process.kill(process.pid, 'SIGKILL');
  });
} finally {
  await lock.release();
}
