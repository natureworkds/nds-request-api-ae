import { readdir, unlink } from 'node:fs/promises';
import { fail } from '../foundation/diagnostics.js';
import { readDataFile, projectPath, sha256, hasCode } from '../foundation/local-files.js';
import { parseDocumentBytes } from '../foundation/document-parser.js';
import { journalPath, validateJournal, validatePaths, assertReadOnly } from './transaction-journal.js';
import { observeTransaction } from './transaction.js';
import {
  installVersion,
  cleanMaterials,
  assertHash,
  removeKnown,
  saveJournal,
  assertCleanupInputs,
  fileHash
} from './transaction-files.js';
/** @param {string} root @param {import('./transaction-types.js').ProjectLock} lock */
export async function recoverTransactions(root, lock) {
  await lock.assertHeld();
  let names;
  try {
    names = await readdir(await projectPath(root, '.nds-api/transactions'));
  } catch (error) {
    if (hasCode(error, 'ENOENT')) return [];
    throw error;
  }
  const logs = names.filter(name => name.endsWith('.json')).sort();
  // New commands serialize and recover before starting another transaction.
  if (logs.length > 1)
    fail('CLI_TRANSACTION_UNKNOWN', '发现多个未完成协调记录，不能猜测提交顺序。', { stage: 'recovery' });
  const recovered = [];
  for (const name of logs) {
    const relative = `.nds-api/transactions/${name}`;
    const bytes = await readDataFile(root, relative, 2 * 1024 * 1024);
    if (!bytes) fail('CLI_TRANSACTION_UNKNOWN', '事务记录在读取中丢失。', { stage: 'recovery', pointer: relative });
    const journal = validateJournal(
      parseDocumentBytes(bytes, { sourceId: 'project', documentId: relative, jsonOnly: true })
    );
    if (journalPath(journal) !== relative)
      fail('CLI_TRANSACTION_UNKNOWN', '事务记录路径与身份不符。', { stage: 'recovery', pointer: relative });
    await validatePaths(root, journal);
    await lock.acquireSources(journal.sourceIds);
    await assertReadOnly(root, journal.readOnly);
    const observed = await observeTransaction(root, journal);
    const committed = journal.phase === 'COMMITTED' || journal.phase === 'CLEANUP';
    await assertCleanupInputs(root, journal, committed);
    if (committed && !observed.allNew)
      fail('CLI_TRANSACTION_UNKNOWN', '已提交记录与正式新状态矛盾。', { stage: 'recovery', pointer: relative });
    let digest = sha256(bytes);
    const baselines = journal.files.filter(entry => entry.role === 'baseline');
    const baselineNew =
      journal.operation === 'apply' &&
      journal.sourceIds.length === 1 &&
      baselines.length > 0 &&
      (await Promise.all(baselines.map(entry => fileHash(root, entry.path)))).every(
        (hash, index) => hash === baselines[index]?.newSha256
      );
    if (observed.allNew || baselineNew) {
      if (!observed.allNew) {
        for (const entry of journal.files)
          if (entry.newFile && entry.newSha256) await assertHash(root, entry.newFile, entry.newSha256);
        for (const entry of journal.files) {
          await lock.assertHeld();
          await assertReadOnly(root, journal.readOnly);
          await assertCleanupInputs(root, journal);
          await installVersion(root, entry, 'new');
        }
        for (const entry of journal.files) await assertHash(root, entry.path, entry.newSha256);
      }
      journal.installed = journal.files.map(entry => entry.path);
      journal.phase = 'COMMITTED';
      digest = await saveJournal(root, relative, journal, digest);
      journal.phase = 'CLEANUP';
      digest = await saveJournal(root, relative, journal, digest);
      for (const item of journal.cleanup) await removeKnown(root, item);
    } else if (!observed.allOld) {
      // Validate every required backup before restoring the first target.
      for (const entry of journal.files)
        if (entry.oldFile && entry.oldSha256) await assertHash(root, entry.oldFile, entry.oldSha256);
      for (const entry of journal.files) {
        await lock.assertHeld();
        await assertReadOnly(root, journal.readOnly);
        await installVersion(root, entry, 'old');
      }
      for (const entry of journal.files) await assertHash(root, entry.path, entry.oldSha256);
    }
    await cleanMaterials(root, journal);
    await assertHash(root, relative, digest);
    await unlink(await projectPath(root, relative));
    recovered.push({
      transactionId: journal.transactionId,
      operation: journal.operation,
      result: observed.allNew || baselineNew ? 'committed' : 'rolled-back'
    });
  }
  return recovered;
}
