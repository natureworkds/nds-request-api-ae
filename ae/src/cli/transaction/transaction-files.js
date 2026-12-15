import { unlink, rmdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { fail } from '../foundation/diagnostics.js';
import { projectPath, readDataFile, atomicFile, atomicJSON, createDataFile, sha256, hasCode } from '../foundation/local-files.js';
/** @typedef {import('./transaction-types.js').Entry} Entry */
/** @typedef {import('./transaction-types.js').Journal} Journal */

/** @param {string} root @param {string} relative */
export async function fileHash(root, relative) {
  const bytes = await readDataFile(root, relative);
  return bytes === null ? null : sha256(bytes);
}
/** @param {string} root @param {string} relative @param {string|null} expected */
export async function assertHash(root, relative, expected) {
  const actual = await fileHash(root, relative);
  if (actual !== expected)
    fail('CLI_FILE_CONFLICT', '文件内容与已核对版本不符；保留未知内容。', {
      stage: 'transaction',
      pointer: relative,
      hashes: { expected: [expected], actual }
    });
}
/** @param {string} root @param {string} relative */
export async function assertFilesystem(root, relative) {
  const rootDevice = (await stat(root)).dev;
  let parent = path.dirname(await projectPath(root, relative));
  for (;;) {
    try {
      if ((await stat(parent)).dev !== rootDevice)
        fail('CLI_FILESYSTEM_UNSUPPORTED', '事务暂存与目标不在同一文件系统；未修改正式文件。', {
          stage: 'transaction',
          pointer: relative
        });
      break;
    } catch (error) {
      if (!hasCode(error, 'ENOENT')) throw error;
      parent = path.dirname(parent);
    }
  }
}
/** @param {string} root @param {Entry} entry @param {'old'|'new'} version */
export async function installVersion(root, entry, version) {
  const current = await fileHash(root, entry.path);
  if (current !== entry.oldSha256 && current !== entry.newSha256)
    fail('CLI_TRANSACTION_UNKNOWN', '正式文件不是已记录的旧版或新版；停止恢复。', {
      stage: 'recovery',
      pointer: entry.path
    });
  const expected = version === 'old' ? entry.oldSha256 : entry.newSha256;
  if (current === expected) return;
  const material = version === 'old' ? entry.oldFile : entry.newFile;
  if (expected === null) {
    await unlink(await projectPath(root, entry.path));
    return;
  }
  if (!material)
    fail('CLI_TRANSACTION_UNKNOWN', '缺少必需的恢复材料引用。', { stage: 'recovery', pointer: entry.path });
  const bytes = await readDataFile(root, material);
  if (bytes === null || sha256(bytes) !== expected)
    fail('CLI_TRANSACTION_UNKNOWN', '恢复材料缺失或摘要不符；不会猜测内容。', { stage: 'recovery', pointer: material });
  if (current === null) {
    await createDataFile(root, entry.path, bytes, 0o644);
    return;
  }
  await atomicFile(root, entry.path, bytes, 0o644, async () => {
    const latest = await fileHash(root, entry.path);
    if (latest !== current)
      fail('CLI_FILE_CONFLICT', '替换前文件已再次变化；保留新内容。', { stage: 'transaction', pointer: entry.path });
  });
}

/** Cleanup targets are also frozen candidate inputs until commit, and are not
 * included in readOnly because a completed cleanup may legitimately remove them.
 * @param {string} root @param {Journal} journal @param {boolean} [committed]
 */
export async function assertCleanupInputs(root, journal, committed = false) {
  for (const item of journal.cleanup) {
    const actual = await fileHash(root, item.path);
    if (committed && actual === null) continue;
    if (actual !== item.expectedSha256)
      fail('CLI_INPUT_CHANGED', '候选输入已改变；停止提交或恢复。', {
        stage: 'recovery',
        pointer: item.path,
        hashes: { expected: [item.expectedSha256], actual }
      });
  }
}
/** @param {string} root @param {{path:string,expectedSha256:string}} item */
export async function removeKnown(root, item) {
  const actual = await fileHash(root, item.path);
  if (actual === null) return;
  if (actual !== item.expectedSha256)
    fail('CLI_TRANSACTION_UNKNOWN', '清理路径内容已改变；保留现场。', { stage: 'recovery', pointer: item.path });
  await unlink(await projectPath(root, item.path));
}
/** @param {string} root @param {string} relative @param {Journal} journal @param {string} expected */
export async function saveJournal(root, relative, journal, expected) {
  await assertHash(root, relative, expected);
  await atomicJSON(root, relative, journal, () => assertHash(root, relative, expected));
  return sha256(JSON.stringify(journal) + '\n');
}
/** Idempotent cleanup; unknown material is preserved, never recursively erased.
 * @param {string} root @param {Journal} journal
 */
export async function cleanMaterials(root, journal) {
  for (const entry of journal.files)
    for (const version of ['old', 'new']) {
      const relative = version === 'old' ? entry.oldFile : entry.newFile;
      const expected = version === 'old' ? entry.oldSha256 : entry.newSha256;
      if (relative && expected) await removeKnown(root, { path: relative, expectedSha256: expected });
    }
  for (const relative of [
    `data/${journal.transactionId}/old`,
    `data/${journal.transactionId}/new`,
    `data/${journal.transactionId}`
  ]) {
    try {
      await rmdir(await projectPath(root, `.nds-api/transactions/${relative}`));
    } catch (error) {
      if (!hasCode(error, 'ENOENT'))
        fail('CLI_TRANSACTION_UNKNOWN', '事务材料目录仍含未知内容；保留记录。', {
          stage: 'recovery',
          pointer: relative
        });
    }
  }
}
