import { acquireProjectLock } from '../../ae/src/cli/project-lock.js';
import { commitTransaction } from '../../ae/src/cli/transaction.js';
import { plan } from './transaction-v3-plan.mjs';
const [root, point, operation = 'apply'] = process.argv.slice(2);
if (!root) throw new Error('Expected fixture root');
const lock = await acquireProjectLock(root);
try {
  await commitTransaction(root, lock, plan(operation), async current => {
    if (current === point) {
      process.send('crash-ready');
      await new Promise(() => {});
    }
  });
} finally {
  await lock.release();
}
