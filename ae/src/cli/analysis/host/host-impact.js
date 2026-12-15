import { Worker } from 'node:worker_threads';
import { rm } from 'node:fs/promises';
import path from 'node:path';
import { readDataFile } from '../../foundation/local-files.js';
import { isRecord } from '../../foundation/diagnostics.js';
/** @typedef {import('./host-impact-types.js').HostImpact} HostImpact */

/** @param {string} reason @returns {HostImpact} */
export function unavailableHostImpact(reason) {
  return {
    scope: 'project',
    status: 'unavailable',
    engine: 'typescript',
    counts: { existing: 0, incompatible: 0, unattributed: 0 },
    shown: 1,
    issues: [
      {
        scope: 'client',
        code: 'HOST_TYPECHECK_UNAVAILABLE',
        level: 'warning',
        message: `${reason}：宿主类型影响检查未完成；不代表调用兼容，不阻断合法生成物的采用。`
      }
    ]
  };
}

/** Defensive boundary for an isolated analysis process, not a new public report schema.
 * @param {unknown} value @returns {value is HostImpact}
 */
function validResult(value) {
  if (
    !isRecord(value) ||
    value.scope !== 'project' ||
    value.engine !== 'typescript' ||
    !['complete', 'partial', 'unavailable'].includes(String(value.status)) ||
    !isRecord(value.counts) ||
    !Array.isArray(value.issues) ||
    value.issues.length > 102 ||
    value.shown !== value.issues.length
  )
    return false;
  const counts = value.counts;
  if (
    !['existing', 'incompatible', 'unattributed'].every(
      key => Number.isSafeInteger(counts[key]) && Number(counts[key]) >= 0
    )
  )
    return false;
  return value.issues.every(
    issue =>
      isRecord(issue) &&
      issue.scope === 'client' &&
      issue.level === 'warning' &&
      [
        'HOST_CALL_INCOMPATIBLE',
        'HOST_TYPES_EXISTING',
        'HOST_TYPES_UNATTRIBUTED',
        'HOST_TYPECHECK_UNAVAILABLE'
      ].includes(String(issue.code)) &&
      typeof issue.message === 'string' &&
      issue.message.length <= 2048
  );
}

/** Internal worker seam for timeout/crash tests; the CLI never accepts a worker path or deadline flag.
 * @param {import('./host-impact-types.js').HostWorkerInput} input @param {number} [timeoutMs] @param {URL} [entry]
 * @returns {Promise<HostImpact>}
 */
export async function runHostWorker(
  input,
  timeoutMs = 10000,
  entry = new URL('./host-impact-worker.js', import.meta.url)
) {
  /** @type {Worker|undefined} */
  let worker;
  try {
    worker = new Worker(entry, {
      workerData: input,
      env: {},
      execArgv: [],
      stdout: true,
      stderr: true,
      resourceLimits: { maxOldGenerationSizeMb: 512 }
    });
    worker.stdout?.resume();
    worker.stderr?.resume();
    return await new Promise(
      /** @param {(value:HostImpact)=>void} resolve */ resolve => {
        const timer = setTimeout(() => resolve(unavailableHostImpact('HOST_CHECK_TIMEOUT')), timeoutMs);
        const finish = (/** @type {HostImpact} */ value) => {
          clearTimeout(timer);
          resolve(value);
        };
        worker?.once('message', (/** @type {unknown} */ value) => {
          if (isRecord(value) && typeof value.unavailable === 'string' && /^HOST_[A-Z_]+$/u.test(value.unavailable))
            finish(unavailableHostImpact(value.unavailable));
          else finish(validResult(value) ? value : unavailableHostImpact('HOST_CHECK_RESULT_INVALID'));
        });
        worker?.once('error', () => finish(unavailableHostImpact('HOST_CHECK_FAILED')));
        worker?.once('exit', () => finish(unavailableHostImpact('HOST_CHECK_EXITED')));
      }
    );
  } catch {
    return unavailableHostImpact('HOST_CHECK_FAILED');
  } finally {
    if (worker) await worker.terminate().catch(() => {});
  }
}

/** A separate bounded worker cannot alter the mandatory generated-tree result.
 * @param {string} root @param {string} stageRoot
 * @param {{contents:Map<string,Buffer>}} previous @param {ReadonlyMap<string,string|Uint8Array>} next
 * @returns {Promise<HostImpact>}
 */
export async function analyzeHostImpact(root, stageRoot, previous, next) {
  const mirror = path.join(stageRoot, '.host-input');
  try {
    const config =
      (await readDataFile(root, 'tsconfig.json', 4 * 1024 * 1024)) !== null
        ? 'tsconfig.json'
        : (await readDataFile(root, 'jsconfig.json', 4 * 1024 * 1024)) !== null
          ? 'jsconfig.json'
          : null;
    if (!config) return unavailableHostImpact('HOST_CONFIG_MISSING');
    /** @type {Record<string,string>[]} */
    const views = [];
    let bytes = 0;
    // The exact frozen proposed bytes are authoritative; do not re-read a
    // mutable preview directory after preparing a different commit plan.
    for (const contents of [previous.contents, next]) {
      /** @type {Record<string,string>} */
      const view = Object.create(null);
      for (const [file, text] of contents)
        if (file.endsWith('.ts')) {
          bytes += typeof text === 'string' ? Buffer.byteLength(text) : text.byteLength;
          if (bytes > 16 * 1024 * 1024) return unavailableHostImpact('HOST_GENERATED_VIEW_LIMIT');
          view[file] = typeof text === 'string' ? text : new TextDecoder('utf-8', { fatal: true }).decode(text);
        }
      views.push(view);
    }
    const [before = {}, after = {}] = views;
    return await runHostWorker({ root, mirror, config, before, after });
  } catch {
    return unavailableHostImpact('HOST_CHECK_FAILED');
  } finally {
    // This private preview scratch area is not part of an adoption transaction.
    await rm(mirror, { recursive: true, force: true }).catch(() => {});
  }
}
