import { lstat, mkdir, open, realpath } from 'node:fs/promises';
import path from 'node:path';

/** @param {string} code @param {string} message @returns {never} */
function invalid(code, message) {
  throw Object.assign(new Error(`[nds-api] ${message}`), { code });
}
/** @param {string} file */
async function exists(file) {
  try {
    return await lstat(file);
  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error && error.code === 'ENOENT') return null;
    throw error;
  }
}
/** @typedef {Pick<import('@quasar/app-vite').InstallAPI, 'appDir'|'resolve'|'hasTypescript'>} HostAPI */
/** @param {HostAPI} api */
async function paths(api) {
  const root = path.resolve(api.appDir),
    src = path.resolve(api.resolve.src(''));
  const relative = path.relative(root, src);
  if (relative.startsWith('..' + path.sep) || relative === '..' || path.isAbsolute(relative))
    invalid('NDS_RUNTIME_CONFIG_OUTSIDE_HOST', '运行期配置必须位于宿主目录内。');
  const realRoot = await realpath(root);
  let parent = src;
  while (!(await exists(parent))) parent = path.dirname(parent);
  const resolved = path.relative(realRoot, await realpath(parent));
  if (resolved.startsWith('..' + path.sep) || resolved === '..' || path.isAbsolute(resolved))
    invalid('NDS_RUNTIME_CONFIG_OUTSIDE_HOST', 'src目录不能通过链接指向宿主之外。');
  return { src, ts: path.join(src, 'nds-request.config.ts'), js: path.join(src, 'nds-request.config.js') };
}
/** Only inspect names/types; never import a host runtime/auth module in Node.
 * @param {HostAPI} api @param {boolean} [required] */
export async function inspectHostConfig(api, required = true) {
  const files = await paths(api),
    ts = await exists(files.ts),
    js = await exists(files.js);
  if (ts && js)
    invalid('NDS_RUNTIME_CONFIG_AMBIGUOUS', 'src/nds-request.config.ts与.js同时存在；保留文件，请明确选择一个后缀。');
  if ((ts && !ts.isFile()) || (js && !js.isFile()))
    invalid('NDS_RUNTIME_CONFIG_INVALID', '运行期配置必须是普通文件，不自动替换目录或链接。');
  const file = ts ? files.ts : js ? files.js : null;
  if (!file && required)
    invalid(
      'NDS_RUNTIME_CONFIG_MISSING',
      '缺少src/nds-request.config.ts或.js。请运行quasar ext invoke nds-request-api，或按宿主指南创建配置。'
    );
  return { ...files, file };
}
/** Shared install/invoke action: exclusive creation only, no generation or source reads.
 * @param {HostAPI} api */
export async function ensureHostConfig(api) {
  const previous = await inspectHostConfig(api, false);
  if (previous.file) return { file: previous.file, created: false };
  const file = (await api.hasTypescript()) ? previous.ts : previous.js;
  await mkdir(previous.src, { recursive: true });
  const concurrent = await inspectHostConfig(api, false);
  if (concurrent.file) return { file: concurrent.file, created: false };
  let handle;
  try {
    handle = await open(file, 'wx');
  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error && error.code === 'EEXIST') {
      const kept = await inspectHostConfig(api);
      return { file: kept.file, created: false };
    }
    throw error;
  }
  try {
    await handle.writeFile(runtimeTemplate, 'utf8');
  } finally {
    await handle.close();
  }
  await inspectHostConfig(api);
  return { file, created: true };
}
const runtimeTemplate = `import { defineNdsRequestConfig } from 'quasar-app-extension-nds-request-api/quasar';

// 请填写宿主实际origin及运行时地址（可用宿主代理），在configure中读取认证store。
// 空origins有意不能启动：安装不猜地址、不读取token，也不生成业务API。
// 开发期规范配置另用nds-api init；高级自行管理实例时改为{ mode: 'manual' }。
export default defineNdsRequestConfig({
  configure() {
    return { origins: [] };
  }
});
`;
