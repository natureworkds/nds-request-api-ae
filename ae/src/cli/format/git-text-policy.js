import path from 'node:path';
import { tmpdir } from 'node:os';
import { mkdir, mkdtemp, writeFile, rm } from 'node:fs/promises';
import { formatDirectories } from './format-paths.js';
import { readDataFile, sha256 } from '../foundation/local-files.js';
import { stableJSON } from '../sources/source-normalize.js';
import { fail } from '../foundation/diagnostics.js';
import { resolveGit, runGit, inGitWorktree } from './git-process.js';
const conversion = ['text', 'eol', 'working-tree-encoding', 'filter', 'ident', 'crlf'];
/** @typedef {Record<string,Record<string,string>>} Attributes */

/** Use native Git for quoted patterns/macros/precedence, never an approximate
 * gitattributes parser. Unknown values are not echoed into public diagnostics.
 * @param {string} binary @param {string} cwd @param {readonly string[]} files @param {string} [isolatedConfig]
 * @returns {Promise<Attributes>}
 */
async function attributes(binary, cwd, files, isolatedConfig) {
  const result = await runGit(binary, cwd, ['check-attr', '--all', '-z', '--stdin'], files.join('\0') + '\0', {
    ...(isolatedConfig !== undefined ? { isolatedConfig } : {})
  });
  if (result.code !== 0 || result.stderr.trim())
    fail('FORMAT_GIT_QUERY_FAILED', 'Git属性查询失败、警告、超时或超限，未提交文件。', { stage: 'formatting' });
  /** @type {Attributes} */
  const values = Object.fromEntries(files.map(file => [file, Object.create(null)]));
  const tokens = result.stdout ? result.stdout.split('\0') : [];
  if ((tokens.length && tokens.pop() !== '') || tokens.length % 3)
    fail('FORMAT_GIT_QUERY_FAILED', 'Git属性输出结构无效。', { stage: 'formatting' });
  for (let index = 0; index < tokens.length; index += 3) {
    const file = tokens[index] ?? '',
      key = tokens[index + 1] ?? '',
      value = tokens[index + 2] ?? '';
    if (!Object.hasOwn(values, file) || !key || Object.hasOwn(values[file] ?? {}, key))
      fail('FORMAT_GIT_QUERY_FAILED', 'Git属性返回未知路径或重复字段。', { stage: 'formatting' });
    const row = values[file];
    if (row) row[key] = value;
  }
  return values;
}
/** @param {Attributes} values @param {'project'|'worktree'} scope */
function validate(values, scope) {
  for (const [file, attrs] of Object.entries(values)) {
    if (
      attrs.eol !== 'lf' ||
      attrs.text === 'unset' ||
      (attrs.text && !['set', 'auto', 'unspecified'].includes(attrs.text))
    )
      fail(
        'FORMAT_GIT_LF_REQUIRED',
        scope === 'project'
          ? '最终路径缺少宿主项目内可持久化的Git LF规则。'
          : '当前Git工作树的实际规则与LF文本约定冲突。',
        {
          stage: 'formatting',
          documentId: file,
          suggestion: '在宿主.gitattributes为对应受管路径配置 text eol=lf；不要只依赖本机core.autocrlf或全局规则。'
        }
      );
    // --all omits genuinely unspecified attrs. An assigned literal "unset" or
    // "unspecified" is ambiguous in check-attr, so do not treat it as disabled.
    if (
      ['filter', 'ident', 'crlf'].some(key => Object.hasOwn(attrs, key)) ||
      (Object.hasOwn(attrs, 'working-tree-encoding') && attrs['working-tree-encoding']?.toUpperCase() !== 'UTF-8')
    )
      fail('FORMAT_GIT_CONVERSION_UNSUPPORTED', '最终路径存在未受控的Git过滤、标记或编码转换。', {
        stage: 'formatting',
        documentId: file,
        suggestion:
          '为受管路径用 !filter !ident !crlf !working-tree-encoding 清除转换，保留 text eol=lf；检查更高优先级的.git/info/attributes。工具不运行转换器或修改配置。'
      });
  }
}
/** @param {Attributes} values */
const relevant = values =>
  Object.fromEntries(
    Object.entries(values).map(([file, attrs]) => [
      file,
      Object.fromEntries(conversion.filter(key => Object.hasOwn(attrs, key)).map(key => [key, attrs[key]]))
    ])
  );

/** A local proof ignores outside/personal rules; an existing worktree is checked
 * separately at its real paths. The private Git tree is removed before return.
 * Persistent project attrs become transaction read-only fences; Git is never
 * required by transaction recovery itself.
 * @param {string} root @param {readonly string[]} finalPaths @param {string} stageRoot
 */
export async function createGitTextPolicy(root, finalPaths, stageRoot) {
  const files = [...new Set(finalPaths)].sort();
  if (!files.length || files.length > 4096 || Buffer.byteLength(files.join('\0')) + 1 > 1024 * 1024)
    fail('FORMAT_GIT_LIMIT', 'Git文本检查路径为空或超过预算。', { stage: 'formatting' });
  const directories = await formatDirectories(root, files);
  /** @type {Map<string,string>} */
  const contents = new Map();
  /** @type {Record<string,string|null>} */
  const readOnly = Object.create(null);
  let bytes = 0;
  for (const dir of directories) {
    const file = dir ? dir + '/.gitattributes' : '.gitattributes';
    const value = await readDataFile(root, file, 2 * 1024 * 1024);
    readOnly[file] = value ? sha256(value) : null;
    if (!value) continue;
    bytes += value.length;
    if (bytes > 8 * 1024 * 1024) fail('FORMAT_GIT_LIMIT', '项目Git属性文件总字节超限。', { stage: 'formatting' });
    try {
      contents.set(file, new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(value));
    } catch {
      fail('FORMAT_GIT_ENCODING', '项目Git属性文件必须为有效UTF-8。', { stage: 'formatting', documentId: file });
    }
  }
  const binary = await resolveGit(root);
  const versionResult = await runGit(binary, root, ['--version']);
  if (
    versionResult.code !== 0 ||
    versionResult.stderr.trim() ||
    !/^git version [\d.]+[^\r\n]{0,128}\s*$/u.test(versionResult.stdout)
  )
    fail('FORMAT_GIT_UNAVAILABLE', '无法确认Git版本。', { stage: 'formatting' });
  const version = versionResult.stdout.trim();
  const mirror = await mkdtemp(path.join(tmpdir(), 'nds-git-'));
  /** @type {Attributes} */
  let local;
  try {
    const empty = path.join(mirror, '.empty-config');
    await writeFile(empty, '');
    for (const [file, text] of contents) {
      const target = path.join(mirror, file);
      await mkdir(path.dirname(target), { recursive: true });
      await writeFile(target, text);
    }
    const init = await runGit(binary, mirror, ['init', '--quiet', '--template='], '', { isolatedConfig: empty });
    if (init.code !== 0 || init.stderr.trim())
      fail('FORMAT_GIT_UNAVAILABLE', '无法建立隔离Git属性检查环境。', { stage: 'formatting' });
    local = await attributes(binary, mirror, files, empty);
    validate(local, 'project');
  } finally {
    await rm(mirror, { recursive: true, force: true });
  }
  const active = await inGitWorktree(root, binary);
  const actual = active ? await attributes(binary, root, files) : local;
  validate(actual, 'worktree');
  const projectValues = relevant(local),
    effectiveValues = relevant(actual);
  const expected = stableJSON(effectiveValues);
  /** @param {string} file */
  const profile = file => {
    if (!files.includes(file))
      fail('FORMAT_PATH_UNPLANNED', '没有冻结此路径的Git属性。', { stage: 'formatting', documentId: file });
    return {
      policy: 'git-text/1',
      gitVersion: version,
      project: projectValues[file],
      effective: effectiveValues[file],
      files: Object.fromEntries(
        [...contents]
          .filter(([name]) => path.posix.dirname(name) === '.' || file.startsWith(path.posix.dirname(name) + '/'))
          .map(([name, text]) => [name, sha256(text.replace(/\r\n?/gu, '\n'))])
      )
    };
  };
  const assertCurrent = async () => {
    for (const [file, expectedHash] of Object.entries(readOnly)) {
      const value = await readDataFile(root, file, 2 * 1024 * 1024);
      if ((value ? sha256(value) : null) !== expectedHash)
        fail('FORMAT_INPUT_CHANGED', 'Git属性在预览后变化，停止提交。', { stage: 'formatting', documentId: file });
    }
    const now = await resolveGit(root),
      currentVersion = await runGit(now, root, ['--version']);
    if (
      now !== binary ||
      currentVersion.code !== 0 ||
      currentVersion.stderr.trim() ||
      currentVersion.stdout.trim() !== version ||
      (await inGitWorktree(root, now)) !== active
    )
      fail('FORMAT_INPUT_CHANGED', 'Git工具或工作树在预览后变化，停止提交。', { stage: 'formatting' });
    if (active) {
      const current = await attributes(now, root, files);
      validate(current, 'worktree');
      if (stableJSON(relevant(current)) !== expected)
        fail('FORMAT_INPUT_CHANGED', '当前工作树的有效Git文本属性在预览后变化。', { stage: 'formatting' });
    }
  };
  return { readOnly, profile, assertCurrent, version, mode: active ? 'worktree' : 'project-only' };
}
