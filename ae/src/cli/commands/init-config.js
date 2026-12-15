import { open } from 'node:fs/promises';
import path from 'node:path';
import { fail } from '../foundation/diagnostics.js';

/** Called only after the coordinator has handled historical recovery.
 * @param {string} root
 */
export async function initConfig(root) {
  let handle;
  try {
    handle = await open(path.join(root, 'nds-api.config.json'), 'wx');
  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error && error.code === 'EEXIST') return { created: false };
    fail('CONFIG_CREATE_FAILED', '无法在宿主根目录创建配置模板。', { stage: 'configuration' });
  }
  const template = {
    version: 1,
    sources: [
      { id: 'backend', origin: 'backend', output: 'src/api/backend', spec: { type: 'file', path: 'openapi.json' } }
    ]
  };
  try {
    await handle.writeFile(JSON.stringify(template, null, 2) + '\n');
    await handle.sync();
  } finally {
    await handle.close();
  }
  return { created: true };
}
