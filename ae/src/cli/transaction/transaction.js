import { randomUUID } from 'node:crypto';
import { unlink } from 'node:fs/promises';
import { fail } from '../foundation/diagnostics.js';
import { readDataFile, atomicFile, createJSONFile, projectPath, sha256 } from '../foundation/local-files.js';
import { validateJournal, validatePaths, journalPath, assertReadOnly } from './transaction-journal.js';
import {
  fileHash,
  assertHash,
  assertFilesystem,
  installVersion,
  removeKnown,
  saveJournal,
  cleanMaterials,
  assertCleanupInputs
} from './transaction-files.js';
/** @typedef {import('./transaction-types.js').Journal} Journal */
/** @typedef {import('./transaction-types.js').Plan} Plan */
/** @typedef {import('./transaction-types.js').ProjectLock} ProjectLock */

/** Fully prepare all materials before the first formal write. The coordinator
 * must have completed generation/format/type/ownership checks beforehand.
 * @param {string} root @param {ProjectLock} lock @param {Plan} plan @param {import('./transaction-types.js').Fault} [fault]
 */
export async function commitTransaction(root, lock, plan, fault) {
  await lock.assertHeld();
  await lock.acquireSources(plan.sourceIds);
  const id = randomUUID();
  /** @type {Journal} */
  const journal = {
    batchVersion: 1,
    operation: plan.operation,
    transactionId: id,
    sourceIds: [...new Set(plan.sourceIds)].sort(),
    outputRoots: [...plan.outputRoots],
    phase: 'PREPARED',
    files: [],
    readOnly: { ...plan.readOnly },
    cleanup: [...(plan.cleanup ?? [])],
    installed: []
  };
  /** @type {{old:Buffer|null,next:Uint8Array|string|null}[]} */
  const material = [];
  const seen = new Set();
  const ordered = [...plan.writes].sort(
    (a, b) =>
      Number(a.role === 'baseline') - Number(b.role === 'baseline') || (a.path < b.path ? -1 : a.path > b.path ? 1 : 0)
  );
  for (const write of ordered) {
    if (seen.has(write.path.toLowerCase()))
      fail('CLI_TRANSACTION_PLAN_INVALID', '事务包含重复路径。', { stage: 'transaction', pointer: write.path });
    seen.add(write.path.toLowerCase());
    const old = await readDataFile(root, write.path);
    const oldHash = old === null ? null : sha256(old);
    if (oldHash !== write.expectedSha256)
      fail('CLI_FILE_CONFLICT', '正式文件与所有权/输入快照不符；未开始提交。', {
        stage: 'transaction',
        pointer: write.path
      });
    const nextHash = write.content === null ? null : sha256(write.content);
    if (oldHash === nextHash) {
      journal.readOnly[write.path] = oldHash;
      continue;
    }
    const index = journal.files.length;
    journal.files.push({
      path: write.path,
      role: write.role,
      oldSha256: oldHash,
      newSha256: nextHash,
      oldFile: oldHash === null ? null : `.nds-api/transactions/data/${id}/old/${index}`,
      newFile: nextHash === null ? null : `.nds-api/transactions/data/${id}/new/${index}`
    });
    material.push({ old, next: write.content });
  }
  validateJournal(journal);
  await validatePaths(root, journal);
  if (Buffer.byteLength(JSON.stringify({ ...journal, installed: journal.files.map(file => file.path) })) > 1024 * 1024)
    fail('CLI_TRANSACTION_LIMIT', '事务记录超过安全预算；未开始提交。', { stage: 'transaction' });
  await assertReadOnly(root, journal.readOnly);
  await assertCleanupInputs(root, journal);
  if (!journal.files.length && !journal.cleanup.length) return { changed: false, transactionId: null };
  for (const entry of journal.files) await assertFilesystem(root, entry.path);
  for (let index = 0; index < journal.files.length; index++) {
    const entry = journal.files[index];
    const content = material[index];
    if (!entry || !content) fail('CLI_TRANSACTION_PLAN_INVALID', '事务材料与计划不完整。', { stage: 'transaction' });
    if (entry.oldFile && content.old !== null) await atomicFile(root, entry.oldFile, content.old);
    if (entry.newFile && content.next !== null) await atomicFile(root, entry.newFile, content.next);
  }
  await lock.assertHeld();
  await assertReadOnly(root, journal.readOnly);
  for (const entry of journal.files) await assertHash(root, entry.path, entry.oldSha256);
  const relative = journalPath(journal);
  await createJSONFile(root, relative, journal);
  let digest = sha256(JSON.stringify(journal) + '\n');
  /** @param {string} point */
  const inject = async point => {
    if (fault) await fault(point, Object.freeze(structuredClone(journal)));
  };
  await inject('PREPARED');
  journal.phase = 'INSTALLING';
  digest = await saveJournal(root, relative, journal, digest);
  for (const entry of journal.files) {
    await lock.assertHeld();
    await assertReadOnly(root, journal.readOnly);
    await assertCleanupInputs(root, journal);
    if (entry.role === 'baseline' && journal.phase !== 'BASELINE_COMMITTING') {
      journal.phase = 'BASELINE_COMMITTING';
      digest = await saveJournal(root, relative, journal, digest);
    }
    await assertHash(root, entry.path, entry.oldSha256);
    await installVersion(root, entry, 'new');
    await inject(`INSTALLED:${entry.path}`);
    journal.installed.push(entry.path);
    digest = await saveJournal(root, relative, journal, digest);
  }
  for (const entry of journal.files) await assertHash(root, entry.path, entry.newSha256);
  await assertReadOnly(root, journal.readOnly);
  await assertCleanupInputs(root, journal);
  await lock.assertHeld();
  journal.phase = 'COMMITTED';
  digest = await saveJournal(root, relative, journal, digest);
  await inject('COMMITTED');
  journal.phase = 'CLEANUP';
  digest = await saveJournal(root, relative, journal, digest);
  for (const item of journal.cleanup) await removeKnown(root, item);
  await cleanMaterials(root, journal);
  await assertHash(root, relative, digest);
  await unlink(await projectPath(root, relative));
  return { changed: true, transactionId: id };
}

/** @param {string} root @param {Journal} journal */
export async function observeTransaction(root, journal) {
  /** @type {(string|null)[]} */
  const observed = [];
  for (const entry of journal.files) observed.push(await fileHash(root, entry.path));
  for (let index = 0; index < observed.length; index++) {
    const entry = journal.files[index];
    if (!entry || (observed[index] !== entry.oldSha256 && observed[index] !== entry.newSha256))
      fail('CLI_TRANSACTION_UNKNOWN', '正式路径出现未知摘要；保留事务与备份。', {
        stage: 'recovery',
        pointer: entry?.path ?? '',
        hashes: { expected: entry ? [entry.oldSha256, entry.newSha256] : [], actual: observed[index] ?? null },
        materials: entry ? [entry.oldFile, entry.newFile].filter(path => path !== null) : []
      });
  }
  return {
    allOld: observed.every((hash, index) => hash === journal.files[index]?.oldSha256),
    allNew: observed.every((hash, index) => hash === journal.files[index]?.newSha256)
  };
}
