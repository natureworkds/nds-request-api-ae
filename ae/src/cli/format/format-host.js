import { mkdir, writeFile, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { parseSync } from 'editorconfig';
import { snapshotFormatConfig, isEngineConfig } from './format-config.js';
import { resolveFormatTool, runFormatter } from './format-process.js';
import { formatDefault, defaultFormatterProfile } from './format-default.js';
import { assertFormattingOnly } from './format-integrity.js';
import { readDataFile, sha256 } from '../foundation/local-files.js';
import { stableJSON } from '../sources/source-normalize.js';
import { fail } from '../foundation/diagnostics.js';
import { createGitTextPolicy } from './git-text-policy.js';
const require = createRequire(import.meta.url);
const editorconfigVersion = JSON.parse(readFileSync(require.resolve('editorconfig/package.json'), 'utf8')).version;

/** Freeze a bounded project-local formatting environment. It never runs fmt scripts,
 * source readers, runtime boot, dynamic config or untested plugins.
 * @param {string} root @param {readonly string[]} finalPaths @param {string} engine @param {string} stageRoot
 */
export async function createFormatter(root, finalPaths, engine, stageRoot) {
  const snapshot = await snapshotFormatConfig(root, finalPaths, engine);
  const mirror = path.join(stageRoot, '.format-' + randomUUID());
  await mkdir(mirror);
  try {
    const tool = snapshot.engine === 'ae-default' ? null : await resolveFormatTool(root, snapshot.engine);
    const gitText = await createGitTextPolicy(root, finalPaths, stageRoot);
    Object.assign(snapshot.readOnly, gitText.readOnly);
    for (const [file, text] of snapshot.contents) {
      const target = path.resolve(mirror, file);
      await mkdir(path.dirname(target), { recursive: true });
      await writeFile(target, text);
    }
    // Native formatter search must stop at the selected host root, including when it has no config.
    const rootEditor = snapshot.contents.get('.editorconfig') ?? '';
    const sections = rootEditor.search(/^[ \t]*\[/mu);
    const preamble = (sections < 0 ? rootEditor : rootEditor.slice(0, sections)).replace(/^\s*root\s*=.*$/gimu, '');
    await writeFile(
      path.join(mirror, '.editorconfig'),
      'root = true\n' + preamble + (sections < 0 ? '' : rootEditor.slice(sections))
    );
    if (!snapshot.contents.has('package.json'))
      await writeFile(path.join(mirror, 'package.json'), '{"type":"module"}\n');
    const rootConfigs = [...snapshot.contents.keys()].filter(file => !file.includes('/'));
    if (tool?.name === 'oxfmt' && !rootConfigs.some(file => file.startsWith('.oxfmtrc.')))
      await writeFile(path.join(mirror, '.oxfmtrc.json'), '{}\n');
    const rootPackage = JSON.parse(snapshot.contents.get('package.json') ?? '{}');
    if (
      tool?.name === 'prettier' &&
      rootPackage.prettier === undefined &&
      !rootConfigs.some(file => file.startsWith('.prettierrc') || file.startsWith('prettier.config.'))
    )
      await writeFile(path.join(mirror, '.prettierrc.json'), '{}\n');
    /** @param {string} file */
    const ancestors = file =>
      [...snapshot.contents.keys()]
        .filter(candidate => {
          const dir = path.posix.dirname(candidate);
          return dir === '.' || file.startsWith(dir + '/');
        })
        .sort();
    let closed = false;
    /** @param {string} file @returns {import('../snapshots/manifest-types.js').FormatterProfile} */
    const printingProfile = file => {
      if (!finalPaths.includes(file))
        fail('FORMAT_PATH_UNPLANNED', '未冻结的最终格式路径。', { stage: 'formatting', documentId: file });
      if (!tool) return defaultFormatterProfile;
      return {
        provider: 'host',
        name: tool.name,
        version: tool.version,
        configSha256: sha256(
          stableJSON({
            finalPath: file,
            rootBoundary: 1,
            files: Object.fromEntries(
              ancestors(file).map(candidate => [candidate, sha256(snapshot.contents.get(candidate) ?? '')])
            )
          })
        ),
        dependenciesSha256: sha256(
          stableJSON({ name: tool.name, version: tool.version, entryHash: tool.entryHash, editorconfigVersion })
        )
      };
    };
    /** @param {string} file */
    const profile = file => {
      const printing = printingProfile(file);
      return {
        ...printing,
        configSha256: sha256(stableJSON({ printing: printing.configSha256, gitText: gitText.profile(file) })),
        dependenciesSha256: sha256(stableJSON({ printing: printing.dependenciesSha256, gitVersion: gitText.version }))
      };
    };
    /** @param {string} file @param {string} input */
    const format = async (file, input) => {
      if (closed) fail('FORMAT_SESSION_CLOSED', '格式会话已经关闭。', { stage: 'formatting', documentId: file });
      if (!finalPaths.includes(file))
        fail('FORMAT_PATH_UNPLANNED', '只格式化本次冻结的最终路径。', { stage: 'formatting', documentId: file });
      const editor = parseSync(path.resolve(mirror, file), { root: mirror });
      if (
        (editor.end_of_line && editor.end_of_line !== 'lf' && editor.end_of_line !== 'unset') ||
        (editor.charset && editor.charset !== 'utf-8' && editor.charset !== 'unset') ||
        editor.insert_final_newline === false
      )
        fail('FORMAT_TEXT_POLICY_CONFLICT', '最终路径的 EditorConfig 与 UTF-8 无 BOM/LF/末尾换行约定冲突。', {
          stage: 'formatting',
          documentId: file,
          suggestion: '请为生成目录配置路径级例外；工具不修改宿主配置。'
        });
      if (!tool) return { code: (await formatDefault(file, input)).code, formatter: profile(file) };
      const configs = ancestors(file);
      const nearest =
        tool.name === 'oxfmt'
          ? configs
              .filter(candidate => isEngineConfig(candidate) === 'oxfmt')
              .sort((a, b) => b.split('/').length - a.split('/').length)[0]
          : undefined;
      const ignores = configs.filter(candidate =>
        ['.gitignore', '.prettierignore'].includes(path.posix.basename(candidate))
      );
      const probe = file.endsWith('.json') ? '{"__nds_format_probe__":1}' : 'const __nds_format_probe__=1;';
      if ((await runFormatter(tool, mirror, file, probe, ignores, nearest)) === probe)
        fail('FORMAT_PATH_SKIPPED', '宿主格式器跳过了最终路径或无法证明执行了打印；不能视为格式化成功。', {
          stage: 'formatting',
          documentId: file,
          suggestion: '检查 ignore/requirePragma 等规则，为生成目录提供可格式化例外或显式选择 ae-default。'
        });
      const code = await runFormatter(tool, mirror, file, input, ignores, nearest);
      if (code.startsWith('\uFEFF') || code.includes('\r') || !code.endsWith('\n') || code.endsWith('\n\n'))
        fail('FORMAT_TEXT_POLICY_CONFLICT', '宿主打印结果不满足 UTF-8 无 BOM/LF/恰好一个末尾换行。', {
          stage: 'formatting',
          documentId: file
        });
      assertFormattingOnly(file, input, code);
      return { code, formatter: profile(file) };
    };
    const assertCurrent = async () => {
      for (const [file, expected] of Object.entries(snapshot.readOnly)) {
        const bytes = await readDataFile(root, file);
        if ((bytes ? sha256(bytes) : null) !== expected)
          fail('FORMAT_INPUT_CHANGED', '格式配置在预览后发生变化，停止提交。', {
            stage: 'formatting',
            documentId: file
          });
      }
      if (tool) {
        const current = await resolveFormatTool(root, tool.name);
        if (current.packageHash !== tool.packageHash || current.entryHash !== tool.entryHash)
          fail('FORMAT_INPUT_CHANGED', '格式工具在预览后变化，停止提交。', { stage: 'formatting' });
      }
      await gitText.assertCurrent();
    };
    return {
      format,
      profile,
      readOnly: snapshot.readOnly,
      assertCurrent,
      dispose: () => {
        closed = true;
        return rm(mirror, { recursive: true, force: true });
      },
      engine: snapshot.engine
    };
  } catch (error) {
    await rm(mirror, { recursive: true, force: true });
    throw error;
  }
}
