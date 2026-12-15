import { appendFile } from 'node:fs/promises';
import path from 'node:path';
import { acquireProjectLock } from '../../../../ae/src/cli/transaction/project-lock.js';
const [root, mode, count = '1'] = process.argv.slice(2);
if (!root) throw new Error('Expected fixture project root');
for (let index = 0; index < Number(count); index++) {
  const lock = await acquireProjectLock(root);
  try {
    await lock.acquireSources(['orders']);
    await lock.assertHeld();
    if (mode === 'hold') {
      process.stdout.write('LOCK_READY\n');
      await new Promise(() => {
        setInterval(() => {}, 1000);
      });
    }
    await appendFile(path.join(root, 'critical.log'), `enter ${process.pid} ${index}\n`);
    await new Promise(resolve => setTimeout(resolve, 2));
    await appendFile(path.join(root, 'critical.log'), `exit ${process.pid} ${index}\n`);
  } finally {
    await lock.release();
  }
}
