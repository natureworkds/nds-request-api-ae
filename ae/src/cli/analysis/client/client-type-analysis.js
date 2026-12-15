import { Worker } from 'node:worker_threads';
import { isRecord } from '../../foundation/diagnostics.js';
/** @typedef {import('./client-type-types.js').ClientTypeResult} Result */
/** @param {string} reason @param {readonly import('./client-type-types.js').ClientTypeSource[]} sources @returns {Result} */
export function unavailableClientTypes(reason, sources) {
  return {
    version: 1,
    status: 'partial',
    basis: 'actual-formal-to-proposed/current-dependencies',
    typescriptVersion: '',
    optionsSha256: '',
    dependencySha256: '',
    inputSha256: '',
    sourceStatus: Object.fromEntries(sources.map(source => [source.id, 'partial'])),
    counts: { operations: 0, models: 0 },
    facts: [],
    issues: [
      { code: reason, message: '实际正式产物与候选产物的类型比较未完成；不代替生成物硬检查，也不阻断合法采用。' }
    ]
  };
}
/** @param {unknown} value @returns {value is Result} */
function valid(value) {
  if (
    !isRecord(value) ||
    value.version !== 1 ||
    !['complete', 'partial'].includes(String(value.status)) ||
    value.basis !== 'actual-formal-to-proposed/current-dependencies' ||
    !isRecord(value.sourceStatus) ||
    !isRecord(value.counts) ||
    !Array.isArray(value.facts) ||
    value.facts.length > 30000 ||
    !Array.isArray(value.issues) ||
    value.issues.length > 2000
  )
    return false;
  if (
    ![value.optionsSha256, value.dependencySha256, value.inputSha256].every(
      hash => typeof hash === 'string' && /^[a-f0-9]{64}$/u.test(hash)
    )
  )
    return false;
  return value.facts.every(
    fact =>
      isRecord(fact) &&
      typeof fact.sourceId === 'string' &&
      typeof fact.facet === 'string' &&
      typeof fact.ruleId === 'string' &&
      Array.isArray(fact.operationKeys) &&
      Array.isArray(fact.generatedSymbols) &&
      ['BREAKING', 'REVIEW', 'INFO'].includes(String(fact.severity)) &&
      ['breaking', 'unknown', 'compatible', 'not-applicable'].includes(String(fact.compatibility)) &&
      isRecord(fact.evidence) &&
      typeof fact.reasonCode === 'string'
  );
}
/** Isolated worker owns all TypeScript graph/probe work; failure/timeout remains explicit partial.
 * @param {import('./client-type-types.js').ClientTypeInput} input @param {number} [timeoutMs] @param {URL} [entry]
 * @returns {Promise<Result>}
 */
export async function runClientTypeWorker(
  input,
  timeoutMs = 15000,
  entry = new URL('./client-type-worker.js', import.meta.url)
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
    return await new Promise(resolve => {
      const timer = setTimeout(() => resolve(unavailableClientTypes('CLIENT_TYPE_TIMEOUT', input.sources)), timeoutMs);
      const finish = (/** @type {Result} */ result) => {
        clearTimeout(timer);
        resolve(result);
      };
      worker?.once('message', value =>
        finish(
          valid(value)
            ? value
            : unavailableClientTypes(
                isRecord(value) &&
                  typeof value.unavailable === 'string' &&
                  /^CLIENT_TYPE_[A-Z_]+$/u.test(value.unavailable)
                  ? value.unavailable
                  : 'CLIENT_TYPE_RESULT_INVALID',
                input.sources
              )
        )
      );
      worker?.once('error', () => finish(unavailableClientTypes('CLIENT_TYPE_WORKER_FAILED', input.sources)));
      worker?.once('exit', () => finish(unavailableClientTypes('CLIENT_TYPE_WORKER_EXITED', input.sources)));
    });
  } catch {
    return unavailableClientTypes('CLIENT_TYPE_WORKER_FAILED', input.sources);
  } finally {
    if (worker) await worker.terminate().catch(() => {});
  }
}
/** @param {string} root @param {{manifest:import('../../snapshots/manifest-types.js').Manifest|null,contents:Map<string,Buffer>}} before
 * @param {ReadonlyMap<string,string|Uint8Array>} after @param {readonly {source:{id:string,output:string,origin:string}}[]} updated */
export async function analyzeClientTypes(root, before, after, updated) {
  const sources = updated.map(({ source }) => {
    const previous = before.manifest?.sources[source.id];
    return {
      id: source.id,
      before: previous ? { output: previous.output, origin: previous.origin } : null,
      after: { output: source.output, origin: source.origin }
    };
  });
  try {
    const views = [];
    let bytes = 0;
    for (const contents of [before.contents, after]) {
      /** @type {Record<string,string>} */
      const view = Object.create(null);
      for (const [file, content] of contents)
        if (file.endsWith('.ts')) {
          bytes += typeof content === 'string' ? Buffer.byteLength(content) : content.byteLength;
          if (bytes > 16 * 1024 * 1024 || Object.keys(view).length >= 10000)
            return unavailableClientTypes('CLIENT_TYPE_INPUT_LIMIT', sources);
          view[file] =
            typeof content === 'string' ? content : new TextDecoder('utf-8', { fatal: true }).decode(content);
        }
      views.push(view);
    }
    return runClientTypeWorker({ root, before: views[0] ?? {}, after: views[1] ?? {}, sources });
  } catch {
    return unavailableClientTypes('CLIENT_TYPE_INPUT_UNAVAILABLE', sources);
  }
}
