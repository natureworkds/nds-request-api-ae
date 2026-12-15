import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdtemp, writeFile, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { resolveBinary } from '@oasdiff-js/oasdiff-js';
import { fail, isRecord } from '../foundation/diagnostics.js';
import { sha256 } from '../foundation/local-files.js';
import { stableJSON } from '../sources/source-normalize.js';
const execute = promisify(execFile);

/** A technical engine failure is never an empty successful diff. No severity exit gate.
 * @param {Record<string,unknown>} before @param {Record<string,unknown>} after
 */
export async function compareContracts(before, after) {
  let binary;
  try {
    binary = await resolveBinary();
  } catch {
    fail('COMPARISON_ENGINE_UNAVAILABLE', '当前平台没有可用的锁定比较引擎。', { stage: 'comparison' });
  }
  try {
    const version = await execute(binary, ['--version'], { timeout: 5000, maxBuffer: 4096 });
    const match = /^oasdiff version (\d+\.\d+\.\d+)\s*$/u.exec(version.stdout);
    const engineVersion = match?.[1];
    if (!engineVersion)
      fail('COMPARISON_ENGINE_INVALID', '比较引擎没有提供可识别的实际版本。', { stage: 'comparison' });
    const profile = { name: 'oasdiff', version: engineVersion, artifactSha256: sha256(await readFile(binary)) };
    const directory = await mkdtemp(path.join(tmpdir(), 'nds-api-compare-'));
    try {
      const baseline = path.join(directory, 'baseline.json');
      const candidate = path.join(directory, 'candidate.json');
      await writeFile(baseline, stableJSON(before), { mode: 0o600 });
      await writeFile(candidate, stableJSON(after), { mode: 0o600 });
      const result = await execute(
        binary,
        ['changelog', baseline, candidate, '--format', 'json', '--level', 'INFO', '--allow-external-refs=false'],
        {
          timeout: 30000,
          killSignal: 'SIGKILL',
          maxBuffer: 8 * 1024 * 1024
        }
      );
      const changes = /** @type {unknown} */ (JSON.parse(result.stdout || '[]'));
      if (
        !Array.isArray(changes) ||
        changes.length > 20000 ||
        changes.some(change => !isRecord(change) || typeof change.id !== 'string')
      )
        fail('COMPARISON_ENGINE_INVALID', '比较引擎返回了不可识别或超出预算的结果。', { stage: 'comparison' });
      return { profile, changes: /** @type {Record<string,unknown>[]} */ (changes) };
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  } catch (error) {
    if (error instanceof Error && error.name === 'CliError') throw error;
    fail('COMPARISON_ENGINE_FAILED', '比较引擎运行失败、超时或输出不可解析；不能视为没有变化。', {
      stage: 'comparison',
      suggestion: '检查当前平台的比较引擎和冻结规范；未采用候选，不将底层临时路径或原文写入诊断。'
    });
  }
}
