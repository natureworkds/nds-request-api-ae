import { reviewingInput } from './candidate-plan.js';
import { prepareGeneration } from './generation-plan.js';
import { operations } from '../model/api-model.js';
import { resolveNames } from '../model/api-names.js';
import { createNameLock } from '../snapshots/name-lock.js';
import { readSnapshot, snapshotPaths } from '../snapshots/source-snapshot.js';
import { generationInputs, generationInputsHash } from '../snapshots/generation-inputs.js';
import { stableJSON } from '../sources/source-normalize.js';
import { generatedReport } from '../reports/client-report.js';
import { readDataFile, sha256 } from '../foundation/local-files.js';
import { fail } from '../foundation/diagnostics.js';
import { toolVersion, orvalVersion } from '../profiles/generation-profile.js';
import { createGitTextPolicy } from '../format/git-text-policy.js';
/** @typedef {ReturnType<import('../sources/source-config.js').validateRootConfig>} Config */

/** Content-addressed reports cannot overwrite an unknown archive file.
 * @param {string} root @param {import('../reports/report-types.js').ChangeReport} report
 * @returns {Promise<import('../transaction/transaction-types.js').Write>}
 */
async function reportWrite(root, report) {
  const content = stableJSON(report),
    hash = sha256(content),
    path = `.nds-api/reports/${report.sourceId}/${hash}.json`;
  const old = await readDataFile(root, path);
  if (old && sha256(old) !== hash)
    fail('REPORT_FILE_CHANGED', '归档报告与内容地址不符，保留原文件。', { stage: 'ownership', documentId: path });
  return { path, role: 'report', content, expectedSha256: old ? hash : null };
}

/** Code formatting and state serialization differ; both require persistent LF.
 * @param {string} root @param {{stageRoot:string,assertEnvironment:()=>Promise<void>}} generation
 * @param {Record<string,string|null>} readOnly @param {readonly string[]} files
 */
async function stateTextPolicy(root, generation, readOnly, files) {
  const text = await createGitTextPolicy(root, files, generation.stageRoot);
  const combined = { ...readOnly };
  for (const [file, hash] of Object.entries(text.readOnly)) {
    if (Object.hasOwn(combined, file) && combined[file] !== hash)
      fail('FORMAT_INPUT_CHANGED', '代码与状态文本规则在同一预演中变化。', { stage: 'formatting', documentId: file });
    combined[file] = hash;
  }
  return {
    readOnly: combined,
    assertEnvironment: async () => {
      await generation.assertEnvironment();
      await text.assertCurrent();
    }
  };
}

/** One complete batch prepares code, report, baseline and cleanup before the first formal write.
 * @param {string} root @param {Config} config @param {readonly string[]} ids
 * @param {{acceptRenames?:boolean,acceptMoves?:boolean}} [accept]
 * @param {'adoption'|'candidate-diff'} [kind]
 */
export async function prepareAdoption(root, config, ids, accept = {}, kind = 'adoption') {
  const inputs = [];
  for (const id of ids) {
    const source = config.sources.find(source => source.id === id);
    if (!source) fail('CLI_SOURCE_UNKNOWN', '没有配置所选 source。', { sourceId: id, stage: 'planning', exitCode: 2 });
    const input = await reviewingInput(root, source, config.formatting);
    const naming = resolveNames(operations(input.candidate.canonical, id), source, input.baseline?.names, accept);
    inputs.push({ source, ...input, naming });
  }
  const generation = await prepareGeneration(
    root,
    config,
    inputs.map(input => ({ source: input.source, snapshot: input.candidate, adoptedNames: input.naming.effective }))
  );
  const readOnly = { ...generation.readOnly };
  const writes = [...generation.writes];
  /** @type {import('../transaction/transaction-types.js').Cleanup[]} */
  const cleanup = [];
  const reports = [];
  for (const input of inputs) {
    Object.assign(readOnly, input.readOnly);
    const actual = generation.updated.find(item => item.source.id === input.source.id);
    if (!actual || stableJSON(actual.names) !== stableJSON(input.naming.effective))
      fail('GENERATION_NAMES_MISMATCH', '实际生成映射与拟采用的名字不同，停止提交。', {
        sourceId: input.source.id,
        stage: 'naming'
      });
    const names = createNameLock(input.naming.effective),
      namesSha256 = sha256(stableJSON(names));
    const report = await generatedReport(
      input.baseline,
      { ...input.candidate, namesSha256 },
      generation,
      input.source.id,
      kind,
      {
        before: input.baseline?.names ?? {},
        after: input.naming.effective,
        suggestions: input.naming.suggestions,
        ...accept
      }
    );
    reports.push(report);
    if (kind !== 'adoption') continue;
    const { candidateFiles: _, ...candidateMetadata } = input.candidate.metadata;
    const metadata = {
      ...candidateMetadata,
      namesSha256,
      toolVersion,
      orvalVersion,
      appliedAt: new Date().toISOString(),
      analysisProfile: report.profile,
      upstream: {
        documentId: `source:${input.source.id}`,
        credentialVariables: Object.values(input.source.spec.headersEnv).sort()
      }
    };
    const paths = snapshotPaths('baseline', input.source.id);
    for (const [path, content] of Object.entries({
      [paths.spec]: stableJSON(input.candidate.canonical),
      [paths.names ?? '']: stableJSON(names),
      [paths.meta]: stableJSON(metadata)
    })) {
      writes.push({ path, role: 'baseline', expectedSha256: input.baseline?.readOnly[path] ?? null, content });
      delete readOnly[path];
    }
    for (const [path, expectedSha256] of Object.entries(input.inventory))
      if (expectedSha256 !== null) {
        cleanup.push({ path, expectedSha256 });
        delete readOnly[path];
      }
    writes.push(await reportWrite(root, report));
  }
  const text = await stateTextPolicy(root, generation, readOnly, [
    ...ids.flatMap(id => Object.values(snapshotPaths('baseline', id))),
    ...writes.filter(write => write.role === 'report').map(write => write.path)
  ]);
  return { ...generation, writes, ...text, cleanup, reports };
}

/** Generate is a current-code operation; adopted spec/names/meta remain immutable.
 * @param {string} root @param {Config} config @param {readonly string[]} ids
 */
export async function prepareRegeneration(root, config, ids) {
  const inputs = [];
  for (const id of ids) {
    const source = config.sources.find(source => source.id === id),
      snapshot = await readSnapshot(root, id, 'baseline');
    if (!source || !snapshot)
      fail('CLI_SOURCE_STATE_INVALID', '没有可重生成的已采用快照。', { sourceId: id, stage: 'planning' });
    inputs.push({ source, snapshot, adoptedNames: snapshot.names });
  }
  const generation = await prepareGeneration(root, config, inputs);
  const reports = [];
  for (const input of inputs) {
    const updated = generation.updated.find(item => item.source.id === input.source.id);
    if (!updated) fail('GENERATION_PLAN_INVALID', '生成结果缺少所选 source。', { stage: 'planning' });
    const subject = {
      ...input.snapshot,
      namesSha256: sha256(stableJSON(createNameLock(updated.names))),
      generationInputsSha256: generationInputsHash(generationInputs(input.source, config.formatting))
    };
    reports.push(
      await generatedReport(input.snapshot, subject, generation, input.source.id, 'baseline-generation', {
        before: input.snapshot.names,
        after: input.snapshot.names
      })
    );
  }
  const text = await stateTextPolicy(
    root,
    generation,
    generation.readOnly,
    ids.flatMap(id => Object.values(snapshotPaths('baseline', id)))
  );
  return { ...generation, ...text, reports };
}
