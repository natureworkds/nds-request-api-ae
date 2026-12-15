import { lstat } from 'node:fs/promises';
import { fail, isRecord } from '../foundation/diagnostics.js';
import { readDataFile, projectPath, sha256, hasCode } from '../foundation/local-files.js';
import { parseDocumentBytes } from '../foundation/document-parser.js';
import { stableJSON } from '../sources/source-normalize.js';
import { readNameLock } from './name-lock.js';
import { generationInputs, generationInputsHash, validateGenerationInputs } from './generation-inputs.js';
/** @typedef {'baseline'|'candidates'} Area */
const pattern = /^[a-f0-9]{64}$/u;
export const candidateFileNames = Object.freeze(['openapi.json', 'meta.json', 'openapi.raw.json', 'changes.json']);
/** @param {Area} area @param {string} id */
export const snapshotPaths = (area, id) => ({
  spec: `.nds-api/${area}/${id}/openapi.json`,
  meta: `.nds-api/${area}/${id}/meta.json`,
  ...(area === 'baseline' ? { names: `.nds-api/${area}/${id}/names.json` } : {})
});

/** Only observe existence while planning; generate must not read candidate contents.
 * @param {string} root @param {readonly string[]} ids
 */
export async function sourceStates(root, ids) {
  /** @type {Record<string,import('../commands/source-plan.js').SourceState>} */
  const states = Object.create(null);
  for (const id of ids) {
    const present = [];
    for (const area of /** @type {const} */ (['baseline', 'candidates'])) {
      const paths =
        area === 'candidates'
          ? candidateFileNames.map(name => `.nds-api/candidates/${id}/${name}`)
          : Object.values(snapshotPaths(area, id));
      const found = [];
      for (const relative of paths) {
        try {
          const stat = await lstat(await projectPath(root, relative));
          if (!stat.isFile())
            fail('SNAPSHOT_INVALID', '快照条目不是普通文件。', { sourceId: id, pointer: relative, stage: 'snapshot' });
          found.push(relative);
        } catch (error) {
          if (!hasCode(error, 'ENOENT')) throw error;
        }
      }
      if (found.length && found.length !== paths.length)
        fail('SNAPSHOT_INCOMPLETE', '快照文件不完整，不能猜测或自动修补。', { sourceId: id, stage: 'snapshot' });
      present.push(found.length > 0);
    }
    states[id] = present[1] ? 'reviewing' : present[0] ? 'synced' : 'empty';
  }
  return states;
}

/** @param {Awaited<ReturnType<import('../sources/source-normalize.js').loadSource>>} loaded @param {import('../sources/source-config.js').SourceConfig} source @param {{engine:string}} formatting */
export function prepareSnapshot(loaded, source, formatting) {
  const inputs = generationInputs(source, formatting);
  const metadata = {
    snapshotVersion: 1,
    sourceId: source.id,
    specSha256: loaded.specSha256,
    generationInputs: inputs,
    generationInputsSha256: generationInputsHash(inputs),
    locations: loaded.locations,
    adapter: loaded.adapter,
    dependencies: loaded.dependencies,
    sourceSha256: loaded.sourceSha256,
    referenceProfile: loaded.referenceProfile,
    canonicalization: loaded.canonicalization,
    operationIds: loaded.operationIds
  };
  return {
    ...loaded,
    generationInputs: inputs,
    generationInputsSha256: metadata.generationInputsSha256,
    namesSha256: null,
    names: {},
    metadata
  };
}

/** Verify the whole selected immutable snapshot before planning with it.
 * @param {string} root @param {string} id @param {Area} area
 */
export async function readSnapshot(root, id, area) {
  const paths = snapshotPaths(area, id);
  /** @type {Record<string,string|null>} */
  const readOnly = Object.create(null);
  /** @type {Record<string,Record<string,unknown>>} */
  const values = Object.create(null);
  for (const [key, relative] of Object.entries(paths)) {
    if (!relative) continue;
    const bytes = await readDataFile(root, relative);
    readOnly[relative] = bytes === null ? null : sha256(bytes);
    if (bytes) values[key] = parseDocumentBytes(bytes, { sourceId: id, documentId: relative, jsonOnly: true });
  }
  if (!Object.keys(values).length) return null;
  const meta = values.meta,
    canonical = values.spec;
  /** @returns {never} */
  const invalid = () =>
    fail('SNAPSHOT_INVALID', '快照结构、版本、来源或摘要不匹配；不会静默重建基线。', {
      sourceId: id,
      stage: 'snapshot'
    });
  if (
    !meta ||
    !canonical ||
    meta.snapshotVersion !== 1 ||
    meta.sourceId !== id ||
    typeof meta.specSha256 !== 'string' ||
    !pattern.test(meta.specSha256) ||
    meta.specSha256 !== sha256(stableJSON(canonical)) ||
    !isRecord(meta.locations)
  )
    invalid();
  /** @type {Record<string,import('../reports/report-types.js').Location>} */
  const locations = Object.create(null);
  for (const [pointer, location] of Object.entries(meta.locations)) {
    if (
      !/^(?:\/(?:[^~]|~[01])*)*$/u.test(pointer) ||
      !isRecord(location) ||
      typeof location.documentId !== 'string' ||
      !/^[A-Za-z0-9:_-]+$/u.test(location.documentId) ||
      typeof location.pointer !== 'string' ||
      !/^(?:\/(?:[^~]|~[01])*)*$/u.test(location.pointer)
    )
      invalid();
    locations[pointer] = { documentId: location.documentId, pointer: location.pointer };
  }
  // Only a paired absence in an adopted baseline is historical unknown state.
  // Candidates and partial/tampered pairs still require the complete validated snapshot.
  const historyMissing =
    area === 'baseline' && !Object.hasOwn(meta, 'generationInputs') && !Object.hasOwn(meta, 'generationInputsSha256');
  const inputs = historyMissing ? null : validateGenerationInputs(meta.generationInputs, id);
  const inputHash = inputs ? generationInputsHash(inputs) : null;
  if (!historyMissing && meta.generationInputsSha256 !== inputHash) invalid();
  const names = area === 'baseline' ? readNameLock(values.names, id) : {};
  const namesSha256 = area === 'baseline' ? sha256(stableJSON(values.names)) : null;
  if (area === 'baseline' && meta.namesSha256 !== namesSha256) invalid();
  return {
    canonical,
    specSha256: /** @type {string} */ (meta.specSha256),
    generationInputs: inputs,
    generationInputsSha256: inputHash,
    locations,
    names,
    namesSha256,
    metadata: meta,
    readOnly
  };
}
