import { constants } from 'node:fs';
import { open, lstat, realpath, mkdir, rename, unlink, link } from 'node:fs/promises';
import path from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import { fail } from './diagnostics.js';
import { parseDocumentBytes } from './document-parser.js';

/** @param {Uint8Array|string} bytes */
export const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
/** @param {unknown} error @param {string} code */
export const hasCode = (error, code) =>
  error !== null && typeof error === 'object' && 'code' in error && error.code === code;

/** Retry transient Windows NTFS sharing/delete-pending errors.
 * @template T
 * @param {() => Promise<T>} action
 * @returns {Promise<T>}
 */
export async function retryWin32Fs(action) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await action();
    } catch (error) {
      if (
        process.platform !== 'win32' ||
        attempt >= 12 ||
        (!hasCode(error, 'EPERM') && !hasCode(error, 'EACCES') && !hasCode(error, 'EBUSY'))
      )
        throw error;
      await new Promise(resolve => setTimeout(resolve, attempt * 5));
    }
  }
}

/** Resolve an owned project path without following an existing symlink component.
 * @param {string} root @param {string} relative
 */
export async function projectPath(root, relative) {
  const parts = relative.split('/');
  if (
    !relative ||
    path.isAbsolute(relative) ||
    /[\\\x00-\x1f\x7f:]/u.test(relative) ||
    parts.some(part => !part || ['.', '..', '.git', 'node_modules'].includes(part.toLowerCase()))
  )
    fail('CLI_PATH_UNSAFE', '路径必须为工程内的规范相对路径。', { stage: 'filesystem', pointer: relative });
  const actualRoot = await realpath(root);
  let current = actualRoot;
  let missing = false;
  for (let index = 0; index < parts.length; index++) {
    current = path.join(current, parts[index] ?? '');
    if (missing) continue;
    let stat;
    try {
      stat = await lstat(current);
    } catch (error) {
      if (hasCode(error, 'ENOENT')) {
        missing = true;
        continue;
      }
      throw error;
    }
    if (stat.isSymbolicLink() || (index < parts.length - 1 && !stat.isDirectory()))
      fail('CLI_PATH_UNSAFE', '受管路径包含符号链接或非目录祖先。', { stage: 'filesystem', pointer: relative });
  }
  return current;
}

/** @param {string} root @param {string} relative @param {number} [limit] @returns {Promise<Buffer|null>} */
export async function readDataFile(root, relative, limit = 32 * 1024 * 1024) {
  const target = await projectPath(root, relative);
  let handle;
  try {
    // stat before open avoids device/FIFO side effects; NONBLOCK also closes the
    // regular-file -> FIFO swap window without changing regular-file reads.
    handle = await retryWin32Fs(async () => {
      if (!(await lstat(target)).isFile())
        fail('CLI_FILE_INVALID', '状态文件必须为普通文件。', { stage: 'filesystem', pointer: relative });
      return open(target, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0) | (constants.O_NONBLOCK ?? 0));
    });
  } catch (error) {
    if (hasCode(error, 'ENOENT')) return null;
    throw error;
  }
  try {
    const stat = await handle.stat();
    if (!stat.isFile() || stat.size > limit)
      fail('CLI_FILE_INVALID', '状态文件不是普通文件或超过读取预算。', { stage: 'filesystem', pointer: relative });
    const bytes = Buffer.alloc(Math.min(stat.size + 1, limit + 1));
    let offset = 0;
    while (offset < bytes.length) {
      const read = await handle.read(bytes, offset, bytes.length - offset, null);
      if (!read.bytesRead) break;
      offset += read.bytesRead;
    }
    if (offset > stat.size)
      fail('CLI_INPUT_CHANGED', '读取期间文件变大，请重试当前命令。', { stage: 'filesystem', pointer: relative });
    return bytes.subarray(0, offset);
  } finally {
    await handle.close();
  }
}

/** @param {string} root @param {string} relative @param {number} [limit] */
export async function readJSONFile(root, relative, limit = 2 * 1024 * 1024) {
  const bytes = await readDataFile(root, relative, limit);
  if (bytes === null) return null;
  return parseDocumentBytes(bytes, { sourceId: 'project', documentId: relative, jsonOnly: true });
}

/** Persist before atomic rename; all journal paths remain on the project filesystem.
 * @param {string} root @param {string} relative @param {Uint8Array|string} content @param {number} [mode] @param {()=>void|Promise<void>} [beforeRename]
 */
export async function atomicFile(root, relative, content, mode = 0o600, beforeRename) {
  const target = await projectPath(root, relative);
  await mkdir(path.dirname(target), { recursive: true });
  const temporary = relative + '.tmp-' + randomUUID();
  const temporaryPath = await projectPath(root, temporary);
  const handle = await open(temporaryPath, 'wx', mode);
  try {
    await handle.writeFile(content);
    await handle.sync();
  } finally {
    await handle.close();
  }
  try {
    const checked = await projectPath(root, relative);
    if (beforeRename) await beforeRename();
    await retryWin32Fs(() => rename(temporaryPath, checked));
  } catch (error) {
    await unlink(temporaryPath).catch(() => {});
    throw error;
  }
}

/** @param {string} root @param {string} relative @param {unknown} value @param {()=>void|Promise<void>} [beforeRename] */
export const atomicJSON = (root, relative, value, beforeRename) =>
  atomicFile(root, relative, JSON.stringify(value) + '\n', 0o600, beforeRename);

/** Atomically publish a complete new record with exclusive creation semantics.
 * @param {string} root @param {string} relative @param {Uint8Array|string} content @param {number} [mode]
 */
export async function createDataFile(root, relative, content, mode = 0o600) {
  const target = await projectPath(root, relative);
  await mkdir(path.dirname(target), { recursive: true });
  const temporary = await projectPath(root, relative + '.tmp-' + randomUUID());
  const handle = await open(temporary, 'wx', mode);
  try {
    await handle.writeFile(content);
    await handle.sync();
  } finally {
    await handle.close();
  }
  try {
    await link(temporary, await projectPath(root, relative));
  } finally {
    await unlink(temporary);
  }
}

/** @param {string} root @param {string} relative @param {unknown} value */
export const createJSONFile = (root, relative, value) => createDataFile(root, relative, JSON.stringify(value) + '\n');
