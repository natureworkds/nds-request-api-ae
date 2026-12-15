import { createRequire } from 'node:module';
import { open } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import path from 'node:path';
import { tmpdir } from 'node:os';
import { sha256 } from '../foundation/local-files.js';
import { fail, isRecord } from '../foundation/diagnostics.js';
/** @param {string} file */
async function readToolFile(file) {
  const handle = await open(file, 'r');
  try {
    const stat = await handle.stat();
    if (!stat.isFile() || stat.size > 4 * 1024 * 1024)
      fail('FORMAT_TOOL_INVALID', '格式工具元数据或入口超过读取预算。', { stage: 'formatting' });
    const bytes = Buffer.alloc(stat.size + 1);
    let offset = 0;
    while (offset < bytes.length) {
      const read = await handle.read(bytes, offset, bytes.length - offset, null);
      if (!read.bytesRead) break;
      offset += read.bytesRead;
    }
    if (offset !== stat.size) fail('FORMAT_INPUT_CHANGED', '格式工具文件在读取期间变化。', { stage: 'formatting' });
    return bytes.subarray(0, offset);
  } finally {
    await handle.close();
  }
}
/** @param {string} root @param {'oxfmt'|'prettier'} name */
export async function resolveFormatTool(root, name) {
  let packageFile;
  try {
    packageFile = createRequire(path.join(root, 'package.json')).resolve(name + '/package.json');
  } catch {
    fail('FORMAT_TOOL_MISSING', '宿主声明/选择的格式器没有本地安装；不使用全局工具或 AE 依赖替代。', {
      stage: 'formatting'
    });
  }
  const bytes = await readToolFile(packageFile);
  const value = /** @type {unknown} */ (JSON.parse(bytes.toString('utf8')));
  if (
    !isRecord(value) ||
    value.name !== name ||
    typeof value.version !== 'string' ||
    !/^\d+\.\d+\.\d+(?:[-+].*)?$/u.test(value.version)
  )
    fail('FORMAT_TOOL_INVALID', '无法确认宿主格式器版本。', { stage: 'formatting' });
  const bin = typeof value.bin === 'string' ? value.bin : isRecord(value.bin) ? value.bin[name] : undefined;
  if (typeof bin !== 'string') fail('FORMAT_TOOL_INVALID', '宿主格式器没有已识别的 CLI。', { stage: 'formatting' });
  const binPath = path.resolve(path.dirname(packageFile), bin);
  if (!binPath.startsWith(path.dirname(packageFile) + path.sep))
    fail('FORMAT_TOOL_INVALID', '格式器 CLI 超出其包目录。', { stage: 'formatting' });
  const entryHash = sha256((await readToolFile(binPath)).toString('utf8').replace(/\r\n?/gu, '\n'));
  return { name, version: value.version, packageFile, binPath, packageHash: sha256(bytes), entryHash };
}
/** @param {Awaited<ReturnType<typeof resolveFormatTool>>} tool @param {string} mirror @param {string} finalPath @param {string} input @param {readonly string[]} ignores @param {string} [config] */
export function runFormatter(tool, mirror, finalPath, input, ignores, config) {
  const args = [
    tool.binPath,
    '--stdin-filepath',
    path.resolve(mirror, finalPath),
    ...ignores.flatMap(file => ['--ignore-path', path.resolve(mirror, file)]),
    ...(tool.name === 'oxfmt' ? ['--threads', '1', '--config', path.resolve(mirror, config ?? '.oxfmtrc.json')] : [])
  ];
  /** @type {Promise<string>} */
  const result = new Promise((resolve, reject) => {
    const child = execFile(
      process.execPath,
      args,
      {
        cwd: mirror,
        timeout: 15000,
        killSignal: 'SIGKILL',
        maxBuffer: 16 * 1024 * 1024,
        encoding: 'utf8',
        env: {
          PATH: process.env.PATH,
          SystemRoot: process.env.SystemRoot,
          WINDIR: process.env.WINDIR,
          TMPDIR: tmpdir(),
          TEMP: tmpdir(),
          TMP: tmpdir(),
          NO_COLOR: '1'
        }
      },
      (error, stdout, stderr) => {
        if (error || stderr.trim()) {
          try {
            fail(
              error ? 'FORMAT_TOOL_FAILED' : 'FORMAT_TOOL_DIAGNOSTIC',
              '格式器失败、输出诊断、超时或超限；未提交生成文件。',
              {
                stage: 'formatting',
                documentId: finalPath,
                suggestion: '请用宿主本地格式器核对配置；未知选项的警告也不能当作完整配置已生效。'
              }
            );
          } catch (diagnostic) {
            reject(diagnostic);
          }
        } else resolve(stdout);
      }
    );
    child.stdin?.on('error', () => {});
    child.stdin?.end(input);
  });
  return result;
}
