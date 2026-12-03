import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { readRootConfigSnapshot } from '../../ae/src/cli/source-config.js';
import { acquireProjectLock } from '../../ae/src/cli/project-lock.js';
import { recoverTransactions } from '../../ae/src/cli/transaction-recovery.js';
import { prepareAdoption } from '../../ae/src/cli/adoption-plan.js';
import { commitTransaction } from '../../ae/src/cli/transaction.js';
import { sha256 } from '../../ae/src/cli/local-files.js';
const [root, point] = process.argv.slice(2);
const snapshot = await readRootConfigSnapshot(root);
const lock = await acquireProjectLock(root);
try {
  await recoverTransactions(root, lock);
  const ids = snapshot.config.sources.map(source => source.id).sort();
  const prepared = await prepareAdoption(root, snapshot.config, ids);
  await prepared.assertEnvironment();
  await writeFile(
    path.join(root, 'test-next-hashes.json'),
    JSON.stringify({
      writes: prepared.writes.map(write => ({
        path: write.path,
        hash: write.content === null ? null : sha256(write.content)
      })),
      cleanup: prepared.cleanup.map(item => item.path)
    })
  );
  await commitTransaction(
    root,
    lock,
    {
      operation: 'apply',
      sourceIds: ids,
      outputRoots: prepared.outputRoots,
      writes: prepared.writes,
      readOnly: { ...snapshot.readOnly, ...prepared.readOnly },
      cleanup: prepared.cleanup
    },
    async current => {
      if (current === point) {
        process.send('crash-ready');
        await new Promise(() => {});
      }
    }
  );
  throw new Error('Requested crash point was not reached');
} finally {
  await lock.release();
}
