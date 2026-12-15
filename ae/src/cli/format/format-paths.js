import path from 'node:path';
import { projectPath } from '../foundation/local-files.js';
import { fail } from '../foundation/diagnostics.js';
/** Final-path ancestors, without searching above the host boundary.
 * @param {string} root @param {readonly string[]} files
 */
export async function formatDirectories(root, files) {
  const dirs = new Set(['']);
  for (const file of files) {
    await projectPath(root, file);
    let dir = path.posix.dirname(file);
    while (dir !== '.') {
      dirs.add(dir);
      if (dirs.size > 4096) fail('FORMAT_CONFIG_LIMIT', '最终路径的配置目录超过预算。', { stage: 'formatting' });
      dir = path.posix.dirname(dir);
    }
  }
  return [...dirs].sort();
}
