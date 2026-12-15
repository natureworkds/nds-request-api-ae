import path from 'node:path';
import { access, realpath, lstat } from 'node:fs/promises';
import { constants } from 'node:fs';
import { execFile } from 'node:child_process';
import { fail } from '../foundation/diagnostics.js';
import { hasCode } from '../foundation/local-files.js';
const overrides =
  /^(?:GIT_CONFIG.*|GIT_DIR|GIT_COMMON_DIR|GIT_WORK_TREE|GIT_INDEX_FILE|GIT_ATTR_SOURCE|GIT_ATTR_NOSYSTEM|GIT_CEILING_DIRECTORIES|GIT_DISCOVERY_ACROSS_FILESYSTEM)$/u;
/** Resolve a developer tool, excluding project/npm shims. Never inherit Git
 * directory/index/config injection or execute a shell, filter or host script.
 * @param {string} root
 */
export async function resolveGit(root) {
  if (Object.keys(process.env).some(key => overrides.test(key) && process.env[key] !== undefined))
    fail('FORMAT_GIT_ENV_UNSUPPORTED', '当前Git目录/索引/配置环境覆盖不能可靠冻结，请在普通开发终端重试。', {
      stage: 'formatting'
    });
  const boundary = await realpath(root);
  for (const entry of (process.env.PATH ?? '').split(path.delimiter)) {
    if (!entry || !path.isAbsolute(entry)) continue;
    try {
      const file = await realpath(path.join(entry, process.platform === 'win32' ? 'git.exe' : 'git'));
      const relative = path.relative(boundary, file);
      if (
        (!relative.startsWith('..' + path.sep) && relative !== '..' && !path.isAbsolute(relative)) ||
        file.split(path.sep).some(part => ['node_modules', '.nds-api'].includes(part.toLowerCase()))
      )
        continue;
      await access(file, process.platform === 'win32' ? constants.F_OK : constants.X_OK);
      if ((await lstat(file)).isFile()) return file;
    } catch (error) {
      if (
        !hasCode(error, 'ENOENT') &&
        !hasCode(error, 'EACCES') &&
        !hasCode(error, 'EPERM') &&
        !hasCode(error, 'ENOTDIR')
      )
        throw error;
    }
  }
  fail('FORMAT_GIT_UNAVAILABLE', '代码生成需要可运行的Git检查持久化文本规则，未找到工程外的Git。', {
    stage: 'formatting',
    suggestion: '安装Git并确认git --version可运行；check/pull和普通diff无需此检查。'
  });
}

/** @param {string} binary @param {string} cwd @param {readonly string[]} args @param {string} [input]
 * @param {{isolatedConfig?:string,timeoutMs?:number,maxBytes?:number}} [options]
 * @returns {Promise<{code:number,stdout:string,stderr:string}>}
 */
export function runGit(binary, cwd, args, input = '', options = {}) {
  /** @type {NodeJS.ProcessEnv} */
  const env = {};
  for (const key of [
    'PATH',
    'SystemRoot',
    'WINDIR',
    'HOME',
    'USERPROFILE',
    'HOMEDRIVE',
    'HOMEPATH',
    'XDG_CONFIG_HOME',
    'APPDATA',
    'LOCALAPPDATA',
    'TMPDIR',
    'TEMP',
    'TMP'
  ])
    if (process.env[key] !== undefined) env[key] = process.env[key];
  Object.assign(env, { GIT_OPTIONAL_LOCKS: '0', GIT_TERMINAL_PROMPT: '0', LC_ALL: 'C', LANG: 'C' });
  const isolated = options.isolatedConfig;
  if (isolated) Object.assign(env, { GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: isolated, GIT_ATTR_NOSYSTEM: '1' });
  return new Promise(resolve => {
    const child = execFile(
      binary,
      [
        '--no-pager',
        '--no-optional-locks',
        '-c',
        'core.fsmonitor=false',
        ...(process.platform === 'win32' ? ['-c', 'core.longpaths=true'] : []),
        ...(isolated ? ['-c', 'core.attributesFile=' + isolated, '-c', 'init.defaultBranch=nds-api'] : []),
        ...args
      ],
      {
        cwd,
        env,
        encoding: 'utf8',
        timeout: options.timeoutMs ?? 10000,
        killSignal: 'SIGKILL',
        maxBuffer: options.maxBytes ?? 8 * 1024 * 1024
      },
      (error, stdout, stderr) =>
        resolve({ code: error ? (typeof error.code === 'number' ? error.code : -1) : 0, stdout, stderr })
    );
    child.stdin?.on('error', () => {});
    child.stdin?.end(input);
  });
}

/** Distinguish a missing repository from broken/unsafe Git metadata. Only inspect
 * ancestor marker existence; never enumerate another project's contents.
 * @param {string} root @param {string} binary
 */
export async function inGitWorktree(root, binary) {
  let current = path.resolve(root),
    marker = false;
  for (;;) {
    try {
      await lstat(path.join(current, '.git'));
      marker = true;
      break;
    } catch (error) {
      if (!hasCode(error, 'ENOENT')) throw error;
    }
    const parent = path.dirname(current);
    if (parent === current) break;
    current = parent;
  }
  const result = await runGit(binary, root, ['rev-parse', '--is-inside-work-tree']);
  if (result.code === 0 && !result.stderr.trim() && /^(true|false)\s*$/u.test(result.stdout))
    return result.stdout.trim() === 'true';
  if (result.code === 128 && !marker) return false;
  fail('FORMAT_GIT_UNAVAILABLE', '当前Git工作树不可查询，不能把损坏或不可访问的仓库当成未初始化。', {
    stage: 'formatting'
  });
}
