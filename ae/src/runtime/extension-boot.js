import { fileURLToPath } from 'node:url';

export const bootPath = '~quasar-app-extension-nds-request-api/quasar/boot';
/** @param {string} value */
const normalized = value =>
  value
    .replaceAll('\\', '/')
    .replace(/^~\/?(?=[A-Za-z]:\/)/u, '')
    .replace(/^~/u, '')
    .replace(/^([A-Za-z]):\//u, (_, drive) => `${drive.toLowerCase()}:/`)
    .replace(/\.(?:[cm]?[jt]s)$/u, '');
const aliases = new Set([
  normalized(bootPath),
  normalized(fileURLToPath(new URL('../../dist/client/quasar-boot.js', import.meta.url)))
]);
/** Normalize all representations before removing duplicates; never move another boot.
 * @param {Parameters<Parameters<import('@quasar/app-vite').IndexAPI['extendQuasarConf']>[0]>[0]} conf */
export function registerBoot(conf) {
  const entries = conf.boot ?? [];
  if (!Array.isArray(entries)) throw new Error('[nds-api] boot必须是数组。');
  let registered = false;
  /** @type {NonNullable<typeof conf.boot>} */
  const result = [];
  for (const entry of entries) {
    const name = typeof entry === 'string' ? entry : entry.path;
    if (!aliases.has(normalized(name))) {
      result.push(entry);
      continue;
    }
    if (typeof entry !== 'string' && ((entry.server !== undefined && entry.server !== false) || entry.client === false))
      throw new Error('[nds-api] AE boot必须仅在客户端运行；请删除server:true/client:false冲突配置。');
    if (!registered) result.push({ ...(typeof entry === 'object' ? entry : {}), path: bootPath, server: false });
    registered = true;
  }
  if (!registered) result.push({ path: bootPath, server: false });
  conf.boot = result;
}
