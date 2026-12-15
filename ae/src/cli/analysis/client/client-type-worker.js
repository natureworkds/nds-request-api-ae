import { parentPort, workerData } from 'node:worker_threads';
import ts from 'typescript';
import { clientTypeProgram, compilerOptions, ClientTypeUnavailable } from './client-type-program.js';
import { compareTypeSurfaces } from './client-type-compare.js';
import { sha256 } from '../../foundation/local-files.js';
import { stableJSON } from '../../sources/source-normalize.js';
/** @param {import('./client-type-types.js').ClientTypeInput} input @returns {import('./client-type-types.js').ClientTypeResult} */
export function inspectClientTypes(input) {
  const context = clientTypeProgram(input);
  const result = compareTypeSurfaces(context, input);
  return {
    version: 1,
    status: result.issues.length ? 'partial' : 'complete',
    basis: 'actual-formal-to-proposed/current-dependencies',
    typescriptVersion: ts.version,
    optionsSha256: sha256(stableJSON(compilerOptions)),
    dependencySha256: context.digest(),
    inputSha256: sha256(stableJSON({ before: input.before, after: input.after, sources: input.sources })),
    ...result
  };
}
if (parentPort) {
  try {
    parentPort.postMessage(
      inspectClientTypes(/** @type {import('./client-type-types.js').ClientTypeInput} */ (workerData))
    );
  } catch (error) {
    parentPort.postMessage({
      unavailable: error instanceof ClientTypeUnavailable ? error.message : 'CLIENT_TYPE_CHECK_FAILED'
    });
  }
}
