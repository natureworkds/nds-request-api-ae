import path from 'node:path';
import { lstat } from 'node:fs/promises';
import ts from 'typescript';
import { readDataFile, projectPath, sha256, hasCode } from './local-files.js';
import { parseDocumentBytes } from './document-parser.js';
import { fail, isRecord } from './diagnostics.js';
/** @typedef {'oxfmt'|'prettier'|'ae-default'} Engine */
const oxfmt = [
  '.oxfmtrc.json',
  '.oxfmtrc.jsonc',
  ...['js', 'mjs', 'cjs', 'ts', 'mts', 'cts'].flatMap(ext => ['.oxfmtrc.' + ext, 'oxfmt.config.' + ext])
];
const prettier = [
  '.prettierrc',
  ...['json', 'json5', 'yaml', 'yml', 'toml', 'js', 'mjs', 'cjs', 'ts', 'mts', 'cts'].map(ext => '.prettierrc.' + ext),
  ...['js', 'mjs', 'cjs', 'ts', 'mts', 'cts'].map(ext => 'prettier.config.' + ext)
];
const unknown = ['biome.json', 'biome.jsonc', 'dprint.json', '.dprint.json'];
const common = ['.editorconfig', '.gitignore', '.prettierignore'];
const vite = ['js', 'mjs', 'cjs', 'ts', 'mts', 'cts'].map(ext => 'vite.config.' + ext);
/** @param {string} file */
export const isEngineConfig = file =>
  oxfmt.includes(path.posix.basename(file))
    ? 'oxfmt'
    : prettier.includes(path.posix.basename(file))
      ? 'prettier'
      : null;
/** @param {unknown} value @param {string} file */
function controlledOptions(value, file) {
  if (Array.isArray(value)) {
    for (const item of value) controlledOptions(item, file);
    return;
  }
  if (!isRecord(value)) return;
  for (const [key, item] of Object.entries(value)) {
    if (
      (['plugins', 'pluginSearchDirs'].includes(key) && (!Array.isArray(item) || item.length)) ||
      (['sortImports', 'experimentalSortImports', 'sortTailwindcss', 'experimentalTailwindcss'].includes(key) &&
        item !== false)
    )
      fail(
        'FORMAT_EXTENSION_UNSUPPORTED',
        '首期受控格式不执行插件、import 排序或外部样式扩展。请为生成目录提供纯打印配置。',
        { stage: 'formatting', documentId: file }
      );
    controlledOptions(item, file);
  }
}
/** @param {string} text @param {string} file */
export function staticFormatConfig(text, file) {
  if (/\.(?:[cm]?[jt]s|json5|toml)$/u.test(file))
    fail('FORMAT_CONFIG_UNSUPPORTED', '此格式配置尚不能稳定解析；不执行动态配置或静默切换工具。', {
      stage: 'formatting',
      documentId: file,
      suggestion: '使用静态 JSON/JSONC/YAML 配置，或显式选择 ae-default；不修改宿主原文件。'
    });
  let value;
  if (file.endsWith('.jsonc')) {
    const parsed = ts.parseConfigFileTextToJson(file, text);
    if (parsed.error || !isRecord(parsed.config))
      fail('FORMAT_CONFIG_INVALID', 'JSONC 格式配置无效。', { stage: 'formatting', documentId: file });
    value = parsed.config;
  } else value = parseDocumentBytes(text, { sourceId: 'formatting', documentId: file });
  controlledOptions(value, file);
  return value;
}

/** Snapshot possible final-path config ancestors, bounded by the host root.
 * Only the selected engine's files are read; other engines are not evaluated.
 * @param {string} root @param {readonly string[]} finalPaths @param {string} requested
 */
export async function snapshotFormatConfig(root, finalPaths, requested) {
  const dirs = new Set(['']);
  for (const file of finalPaths) {
    await projectPath(root, file);
    let dir = path.posix.dirname(file);
    while (dir !== '.') {
      dirs.add(dir);
      dir = path.posix.dirname(dir);
    }
  }
  const candidates = [...dirs]
    .sort()
    .flatMap(dir =>
      [...oxfmt, ...prettier, ...unknown, ...common, ...vite, 'package.json'].map(name =>
        dir ? `${dir}/${name}` : name
      )
    );
  if (candidates.length > 4096) fail('FORMAT_CONFIG_LIMIT', '格式配置候选路径超过本批预算。', { stage: 'formatting' });
  const present = new Set();
  for (const file of candidates) {
    try {
      await lstat(path.resolve(root, file));
      present.add(file);
    } catch (error) {
      if (!hasCode(error, 'ENOENT')) throw error;
    }
  }
  const rootPackage = await readDataFile(root, 'package.json', 2 * 1024 * 1024);
  const manifest = rootPackage
    ? parseDocumentBytes(rootPackage, { sourceId: 'formatting', documentId: 'package.json', jsonOnly: true })
    : {};
  const dependencies = {
    ...(isRecord(manifest.dependencies) ? manifest.dependencies : {}),
    ...(isRecord(manifest.devDependencies) ? manifest.devDependencies : {}),
    ...(isRecord(manifest.peerDependencies) ? manifest.peerDependencies : {})
  };
  const identified = new Set([...present].map(isEngineConfig).filter(engine => engine !== null));
  for (const name of ['oxfmt', 'prettier'])
    if (Object.hasOwn(dependencies, name)) identified.add(/** @type {'oxfmt'|'prettier'} */ (name));
  if (manifest.prettier !== undefined) identified.add('prettier');
  const unsupported =
    [...present].some(file => unknown.includes(path.posix.basename(file))) ||
    ['@biomejs/biome', 'dprint'].some(name => Object.hasOwn(dependencies, name));
  if (requested === 'auto' && (identified.size > 1 || unsupported))
    fail('FORMAT_ENGINE_AMBIGUOUS', '宿主有多个或未支持的格式体系，请在 formatting.engine 显式选择。', {
      stage: 'formatting'
    });
  const engine = /** @type {Engine} */ (requested === 'auto' ? ([...identified][0] ?? 'ae-default') : requested);
  if (!['oxfmt', 'prettier', 'ae-default'].includes(engine))
    fail('FORMAT_ENGINE_INVALID', '未识别的格式器。', { stage: 'formatting' });
  if (
    engine === 'oxfmt' &&
    vite.some(file => present.has(file)) &&
    !['.oxfmtrc.json', '.oxfmtrc.jsonc'].some(file => present.has(file))
  )
    fail('FORMAT_CONFIG_UNSUPPORTED', '宿主可能通过动态 Vite fmt 配置格式器，尚不能证明可重现；不悄悄忽略。', {
      stage: 'formatting',
      suggestion: '请提供独立的静态 Oxfmt 根配置，或显式选择 ae-default。'
    });
  if (engine === 'oxfmt')
    for (const dir of dirs) {
      const prefix = dir ? dir + '/' : '';
      if (oxfmt.filter(name => present.has(prefix + name)).length > 1)
        fail('FORMAT_CONFIG_AMBIGUOUS', '同一目录不能同时存在多个 Oxfmt 配置。', {
          stage: 'formatting',
          documentId: dir || '.'
        });
    }
  /** @type {Map<string,string>} */
  const contents = new Map();
  /** @type {Record<string,string|null>} */
  const readOnly = { 'package.json': rootPackage ? sha256(rootPackage) : null };
  let total = 0;
  for (const file of candidates) {
    const name = path.posix.basename(file);
    if (
      !(common.includes(name) || isEngineConfig(file) === engine || (name === 'package.json' && engine === 'prettier'))
    )
      continue;
    const bytes = await readDataFile(root, file, 2 * 1024 * 1024);
    readOnly[file] = bytes ? sha256(bytes) : null;
    if (!bytes) continue;
    total += bytes.length;
    if (total > 8 * 1024 * 1024) fail('FORMAT_CONFIG_LIMIT', '格式配置总字节超出本批预算。', { stage: 'formatting' });
    let text;
    try {
      text = new TextDecoder('utf-8', { fatal: true }).decode(bytes).replace(/\r\n?/gu, '\n');
    } catch {
      fail('FORMAT_CONFIG_ENCODING', '格式配置必须是有效 UTF-8。', { stage: 'formatting', documentId: file });
    }
    if (name === 'package.json') {
      const json = parseDocumentBytes(text, { sourceId: 'formatting', documentId: file, jsonOnly: true });
      if (json.prettier !== undefined) {
        if (!isRecord(json.prettier))
          fail('FORMAT_CONFIG_UNSUPPORTED', 'package.json prettier 只能是静态对象。', {
            stage: 'formatting',
            documentId: file
          });
        controlledOptions(json.prettier, file);
      }
      text =
        JSON.stringify({ type: 'module', ...(json.prettier === undefined ? {} : { prettier: json.prettier }) }) + '\n';
    } else if (isEngineConfig(file)) staticFormatConfig(text, file);
    contents.set(file, text);
  }
  return { engine, contents, readOnly };
}
