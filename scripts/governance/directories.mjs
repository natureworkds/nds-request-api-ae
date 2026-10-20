import { access, readdir } from 'node:fs/promises';
import path from 'node:path';

const isMap = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const relativePath = value =>
  typeof value === 'string' &&
  /^(?!\/)[a-zA-Z0-9_.-]+(?:\/[a-zA-Z0-9_.-]+)*$/u.test(value) &&
  value.split('/').every(part => part !== '.' && part !== '..');

export async function checkDirectories(root, policy) {
  const failures = [];
  if (policy?.schemaVersion !== 1 || !isMap(policy.boundaries) || !isMap(policy.boundaries['.']))
    return ['目录政策无效：需要 schemaVersion=1 和 boundaries["."]'];
  if (!relativePath(policy.guide)) return ['目录政策 guide 必须是仓库内相对路径'];
  await access(path.join(root, policy.guide)).catch(() => failures.push(`目录说明不存在：${policy.guide}`));
  for (const [parent, registered] of Object.entries(policy.boundaries)) {
    if ((parent !== '.' && !relativePath(parent)) || !isMap(registered)) {
      failures.push(`目录政策边界无效：${parent}`);
      continue;
    }
    if (
      Object.entries(registered).some(
        ([name, purpose]) => !relativePath(name) || name.includes('/') || typeof purpose !== 'string' || !purpose.trim()
      )
    ) {
      failures.push(`目录政策 ${parent} 的子目录必须有单层名称和职责描述`);
      continue;
    }
    let entries;
    try {
      entries = await readdir(path.join(root, parent), { withFileTypes: true });
    } catch (error) {
      if (error.code === 'ENOENT') continue; // 注册扩展点可以尚未创建。
      throw error;
    }
    for (const entry of entries) {
      if (!entry.isDirectory() && !entry.isSymbolicLink()) continue;
      if (!Object.hasOwn(registered, entry.name))
        failures.push(
          `目录未登记：${parent === '.' ? '' : parent + '/'}${entry.name}；先阅读 ${policy.guide}，优先复用既有目录；新边界须同步职责与目录政策`
        );
    }
  }
  return failures;
}
