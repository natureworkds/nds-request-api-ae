import { fail } from '../foundation/diagnostics.js';
import { loadSource, stableJSON } from '../sources/source-normalize.js';
import { parseDocumentBytes } from '../foundation/document-parser.js';
import { prepareSnapshot, readSnapshot, snapshotPaths } from '../snapshots/source-snapshot.js';
import { candidateInventory, candidateWrites, discardWrites, verifyCandidateFiles } from '../snapshots/candidate-store.js';
import { generationInputsHash, generationInputs } from '../snapshots/generation-inputs.js';
import { sourceSuggestions, suggestionWrites } from './source-suggestions.js';

/** @param {ReturnType<typeof generationInputs>} input */
const namingDeclaration = input => ({ grouping: input.grouping, operationAliases: input.operationAliases });
/** @param {string} root @param {string} id */
async function baselineInput(root, id) {
  const baseline = await readSnapshot(root, id, 'baseline');
  return {
    baseline,
    readOnly:
      baseline?.readOnly ??
      Object.fromEntries(
        Object.values(snapshotPaths('baseline', id))
          .filter(path => path !== undefined)
          .map(path => [path, null])
      )
  };
}

/** The read-current-source capability exists only in this explicit check/pull preparation.
 * No formal files are written and no runtime module is evaluated here.
 * @param {string} root @param {ReturnType<import('../sources/source-config.js').validateRootConfig>} config
 * @param {readonly string[]} ids @param {'check'|'pull'} command @param {NodeJS.ProcessEnv} [environment]
 */
export async function prepareCurrentSources(root, config, ids, command, environment = process.env) {
  /** @type {import('../transaction/transaction-types.js').Write[]} */
  const writes = [];
  /** @type {Record<string,string|null>} */
  const readOnly = Object.create(null);
  const results = [];
  // Bounded sequential preparation; no source is published before all selected sources succeed.
  for (const id of ids) {
    const source = config.sources.find(item => item.id === id);
    if (!source)
      fail('CLI_SOURCE_UNKNOWN', '准备阶段遇到未配置 source。', { sourceId: id, stage: 'planning', exitCode: 2 });
    const input = await baselineInput(root, id);
    Object.assign(readOnly, input.readOnly);
    const loaded = await loadSource(root, source, environment);
    const subject = prepareSnapshot(loaded, source, config.formatting);
    const specChanged = !input.baseline || input.baseline.specSha256 !== subject.specSha256;
    const generationInputsMissing = !!input.baseline && !input.baseline.generationInputs;
    const namingChanged =
      !input.baseline ||
      (!!input.baseline.generationInputs &&
        stableJSON(namingDeclaration(input.baseline.generationInputs)) !==
          stableJSON(namingDeclaration(subject.generationInputs)));
    const changed = specChanged || namingChanged || generationInputsMissing;
    // check is a lightweight fact comparison, never a full compatibility analysis.
    const report =
      command === 'pull'
        ? await (await import('../reports/change-report.js')).createChangeReport(input.baseline, subject, source)
        : null;
    results.push({
      sourceId: id,
      changed,
      report,
      adopted: !!input.baseline,
      specChanged,
      namingChanged,
      generationInputsMissing,
      generationConfigChanged: generationInputsMissing
        ? null
        : input.baseline?.generationInputsSha256 !== subject.generationInputsSha256
    });
    if (command === 'pull') {
      if (!report) fail('CHANGE_REPORT_INVALID', 'pull 缺少必要变化报告。', { sourceId: id, stage: 'reporting' });
      const old = await readSnapshot(root, id, 'candidates');
      const inventory = old
        ? await verifyCandidateFiles(root, id, old.metadata, old.readOnly)
        : await candidateInventory(root, id);
      if (!old && Object.values(inventory).some(hash => hash !== null))
        fail('CANDIDATE_INVALID', '候选目录有附属文件但缺少完整快照。', { sourceId: id, stage: 'snapshot' });
      const stateWrites = changed
        ? candidateWrites(subject, parseDocumentBytes(loaded.raw, { sourceId: id }), report, inventory)
        : discardWrites(inventory);
      writes.push(...stateWrites);
      writes.push(...(await suggestionWrites(root, id, sourceSuggestions(subject, source, input.baseline?.names))));
    }
  }
  return { results, writes, readOnly };
}

/** diff/apply only consume the frozen candidate. This cannot fetch a current source.
 * @param {string} root @param {import('../sources/source-config.js').SourceConfig} source @param {{engine:string}} formatting
 */
export async function reviewingInput(root, source, formatting) {
  const candidate = await readSnapshot(root, source.id, 'candidates');
  if (!candidate) fail('CLI_SOURCE_STATE_INVALID', '没有待审候选。', { sourceId: source.id, stage: 'planning' });
  const inventory = await verifyCandidateFiles(root, source.id, candidate.metadata, candidate.readOnly);
  if (candidate.generationInputsSha256 !== generationInputsHash(generationInputs(source, formatting)))
    fail('CANDIDATE_STALE', '候选生成输入与当前配置不一致，请重新 pull。', {
      sourceId: source.id,
      stage: 'planning',
      suggestion: '候选保持原样；重新 pull 后再查看 diff/apply，不会将新配置悄悄混入旧候选。'
    });
  const { baseline, readOnly } = await baselineInput(root, source.id);
  return { candidate, baseline, inventory, readOnly: { ...readOnly, ...candidate.readOnly, ...inventory } };
}

/** Discard does not require the host's naming configuration to match a stale candidate.
 * @param {string} root @param {readonly string[]} ids
 */
export async function prepareDiscardCandidates(root, ids) {
  /** @type {import('../transaction/transaction-types.js').Write[]} */
  const writes = [];
  for (const id of ids) {
    const candidate = await readSnapshot(root, id, 'candidates');
    if (!candidate) fail('CLI_SOURCE_STATE_INVALID', '没有可丢弃的候选。', { sourceId: id, stage: 'planning' });
    const inventory = await verifyCandidateFiles(root, id, candidate.metadata, candidate.readOnly);
    writes.push(...discardWrites(inventory));
  }
  return { writes };
}
