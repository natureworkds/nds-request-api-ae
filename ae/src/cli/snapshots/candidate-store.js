import { readdir } from 'node:fs/promises';
import { readDataFile, projectPath, sha256, hasCode } from '../foundation/local-files.js';
import { fail, isRecord } from '../foundation/diagnostics.js';
import { stableJSON } from '../sources/source-normalize.js';
import { snapshotPaths, candidateFileNames as filenames } from './source-snapshot.js';

/** @param {string} root @param {string} sourceId */
export async function candidateInventory(root, sourceId) {
  const directory = `.nds-api/candidates/${sourceId}`;
  let entries;
  try {
    entries = await readdir(await projectPath(root, directory));
  } catch (error) {
    if (hasCode(error, 'ENOENT')) return {};
    throw error;
  }
  if (entries.some(entry => !filenames.includes(entry)))
    fail('CANDIDATE_FILE_UNKNOWN', '候选目录含未登记文件，保留现场；不会递归覆盖或删除。', {
      sourceId,
      stage: 'snapshot',
      pointer: directory
    });
  /** @type {Record<string,string|null>} */
  const hashes = Object.create(null);
  for (const name of filenames) {
    const file = `${directory}/${name}`;
    const bytes = await readDataFile(root, file);
    hashes[file] = bytes === null ? null : sha256(bytes);
  }
  return hashes;
}

/** Raw syntax and report are bound to the candidate metadata; changed bytes are not silently accepted.
 * @param {string} root @param {string} sourceId @param {Record<string,unknown>} metadata @param {Record<string,string|null>} expected
 */
export async function verifyCandidateFiles(root, sourceId, metadata, expected) {
  const inventory = await candidateInventory(root, sourceId);
  for (const [path, hash] of Object.entries(expected))
    if (inventory[path] !== hash)
      fail('CLI_INPUT_CHANGED', '候选在读取与清单核对之间发生变化，停止准备。', {
        sourceId,
        stage: 'snapshot',
        pointer: path
      });
  const files = metadata.candidateFiles;
  if (
    !isRecord(files) ||
    Object.keys(files).length !== 2 ||
    Object.keys(files).some(name => !['openapi.raw.json', 'changes.json'].includes(name))
  )
    fail('CANDIDATE_INVALID', '候选没有可校验的附属文件清单。', { sourceId, stage: 'snapshot' });
  for (const [name, hash] of Object.entries(files)) {
    const actual = inventory[`.nds-api/candidates/${sourceId}/${name}`];
    if (typeof hash !== 'string' || actual !== hash)
      fail('CANDIDATE_FILE_CHANGED', '候选原始语法或报告已变化，不能继续采用/丢弃。', {
        sourceId,
        stage: 'snapshot',
        pointer: `.nds-api/candidates/${sourceId}/${name}`
      });
  }
  return inventory;
}

/** Only produce a plan: caller must freeze inputs and commit the entire batch once.
 * @param {ReturnType<import('./source-snapshot.js').prepareSnapshot>} snapshot
 * @param {unknown} raw @param {Awaited<ReturnType<import('../reports/change-report.js').createChangeReport>>} report
 * @param {Record<string,string|null>} previous
 * @returns {import('../transaction/transaction-types.js').Write[]}
 */
export function candidateWrites(snapshot, raw, report, previous) {
  const id = snapshot.metadata.sourceId;
  const paths = snapshotPaths('candidates', id);
  const directory = `.nds-api/candidates/${id}`;
  const rawText = stableJSON(raw),
    reportText = stableJSON(report);
  const metadata = {
    ...snapshot.metadata,
    candidateFiles: { 'openapi.raw.json': sha256(rawText), 'changes.json': sha256(reportText) }
  };
  return Object.entries({
    [paths.spec]: stableJSON(snapshot.canonical),
    [paths.meta]: stableJSON(metadata),
    [`${directory}/openapi.raw.json`]: rawText,
    [`${directory}/changes.json`]: reportText
  }).map(([path, content]) => ({ path, role: 'state', expectedSha256: previous[path] ?? null, content }));
}

/** @param {Record<string,string|null>} inventory @returns {import('../transaction/transaction-types.js').Write[]} */
export const discardWrites = inventory =>
  Object.entries(inventory)
    .filter(([, hash]) => hash !== null)
    .map(([path, expectedSha256]) => ({ path, role: 'state', expectedSha256, content: null }));
