import { createChangeReport, finalizeReport } from './change-report.js';
import { inspectGeneratedSource } from '../generation/generated-inspection.js';
import { sha256 } from '../foundation/local-files.js';
import { stableJSON } from '../sources/source-normalize.js';
import { orvalVersion, templateVersion } from '../profiles/generation-profile.js';
import { namespace } from '../model/api-names.js';
import { CliError } from '../foundation/diagnostics.js';
import { addClientTypes } from './client-type-report.js';
import { addProjectionReport } from './projection-report.js';
/** @typedef {Awaited<ReturnType<import('../workflow/generation-plan.js').prepareGeneration>>} Generation */

/** @param {Generation} generation @param {string} sourceId */
function installedNames(generation, sourceId) {
  const source = generation.previous.manifest?.sources[sourceId];
  if (!source) return {};
  const client = generation.previous.contents.get(`${source.output}/${sourceId}.ts`),
    barrel = generation.previous.contents.get(`${source.output}/index.ts`);
  if (!client || !barrel) return null;
  const record = generation.previous.manifest?.files[`${source.output}/index.ts`];
  const profile = record ? generation.previous.manifest?.profiles[record.profileId] : undefined;
  if (!profile || !/^ae-template\/1\.0\.0\+[a-f0-9]{16}$/u.test(profile.templateVersion)) return null;
  try {
    return inspectGeneratedSource(client.toString('utf8'), barrel.toString('utf8'), {
      id: sourceId,
      origin: source.origin
    }).names;
  } catch (error) {
    if (error instanceof CliError && error.diagnostic.code === 'GENERATED_STRUCTURE_UNKNOWN') return null;
    throw error;
  }
}
/** @param {Generation} generation @param {string} sourceId @returns {import('./report-types.js').CodePreview} */
function codePreview(generation, sourceId) {
  const files = generation.writes
    .filter(write => {
      const before = generation.previous.manifest?.files[write.path],
        after = generation.manifest.files[write.path];
      return (
        write.path.endsWith('/nds-api.manifest.json') ||
        before?.sourceIds.includes(sourceId) ||
        after?.sourceIds.includes(sourceId)
      );
    })
    .map(write => ({
      path: write.path,
      kind: /** @type {'added'|'removed'|'modified'} */ (
        write.expectedSha256 === null ? 'added' : write.content === null ? 'removed' : 'modified'
      ),
      beforeSha256: write.expectedSha256,
      afterSha256: write.content === null ? null : sha256(write.content)
    }))
    .filter(file => file.beforeSha256 !== file.afterSha256)
    .sort((a, b) => (a.path < b.path ? -1 : 1));
  const profiles = (manifest = generation.manifest) => ({
    profiles: manifest.profiles,
    files: Object.fromEntries(Object.entries(manifest.files).map(([file, record]) => [file, record.profileId]))
  });
  return {
    classification: !files.length
      ? null
      : files.every(file => file.path.endsWith('/nds-api.manifest.json'))
        ? 'METADATA_ONLY'
        : 'CODE_REVIEW',
    beforeProfileSha256: generation.previous.manifest
      ? sha256(stableJSON(profiles(generation.previous.manifest)))
      : null,
    afterProfileSha256: sha256(stableJSON(profiles())),
    files
  };
}

/** Add actual installed-G -> proposed-G findings separately from adopted-N history.
 * @param {import('./report-types.js').Snapshot|null} baseline @param {import('./report-types.js').Snapshot} subject
 * @param {Generation} generation @param {string} sourceId
 * @param {'candidate-diff'|'adoption'|'baseline-generation'} kind
 * @param {{before:Record<string,import('../model/api-names.js').OperationName>,after:Record<string,import('../model/api-names.js').OperationName>,suggestions?:unknown,acceptRenames?:boolean,acceptMoves?:boolean}} history
 */
export async function generatedReport(baseline, subject, generation, sourceId, kind, history) {
  const updated = generation.updated.find(item => item.source.id === sourceId);
  if (!updated) throw new Error('Missing generated source');
  const report = await createChangeReport(baseline, subject, updated.source, kind);
  const { analysisProfileSha256: _, ...base } = report.profile;
  const profile = {
    ...base,
    generator: { orvalVersion, aeTemplateVersion: templateVersion },
    clientTypes: {
      version: 1,
      typescriptVersion: generation.clientTypes.typescriptVersion,
      optionsSha256: generation.clientTypes.optionsSha256,
      dependencySha256: generation.clientTypes.dependencySha256
    }
  };
  report.profile = { ...profile, analysisProfileSha256: sha256(stableJSON(profile)) };
  for (const finding of report.findings) finding.id = sha256(finding.id + report.profile.analysisProfileSha256);
  const before = installedNames(generation, sourceId),
    after = updated.names;
  const sourceKey = namespace(sourceId);
  /** @param {import('../model/api-names.js').OperationName} name */
  const symbol = name => `api.${sourceKey}.${name.group}.${name.operation}`;
  for (const finding of report.findings)
    finding.generatedSymbols = [
      ...new Set(
        finding.operationKeys.flatMap(identity => {
          const old = before?.[identity],
            next = after[identity];
          return [...(old ? [symbol(old)] : []), ...(next ? [symbol(next)] : [])];
        })
      )
    ].sort();
  if (before !== null)
    for (const identity of [...new Set([...Object.keys(before), ...Object.keys(after)])].sort()) {
      const old = before[identity],
        next = after[identity];
      if (old && next && symbol(old) === symbol(next)) continue;
      const ruleId = old ? 'CLIENT_EXPORT_REMOVED' : 'CLIENT_EXPORT_ADDED';
      const generatedSymbols = [...new Set([...(old ? [symbol(old)] : []), ...(next ? [symbol(next)] : [])])].sort();
      const locations = { before: null, after: null };
      report.findings.push({
        id: sha256(
          stableJSON({
            inputs: report.inputs,
            profile: report.profile.analysisProfileSha256,
            ruleId,
            identity,
            generatedSymbols,
            locations
          })
        ),
        ruleId,
        severity: old ? 'BREAKING' : 'INFO',
        scope: 'client',
        direction: 'none',
        compatibility: old ? 'breaking' : 'compatible',
        operationKeys: [identity],
        generatedSymbols,
        locations,
        reasonCode: old ? 'FORMAL_EXPORT_WITHDRAWN' : 'FORMAL_EXPORT_ADDED',
        message: old ? '当前正式客户端导出将被删除或改名。' : '生成客户端新增导出。',
        impact: old
          ? '使用旧导出路径的宿主调用需要调整；这不代表服务端 method/path 同时改变。'
          : '新增导出可按需使用。',
        actions: [
          { code: 'REVIEW_HOST_CALLS', message: '核对实际调用点后自主决定采用；严重度不构成自动采用或强制阻断。' }
        ]
      });
    }
  report.codePreview = codePreview(generation, sourceId);
  report.naming = {
    adoptedBefore: history.before,
    adoptedAfter: history.after,
    formalBefore: before,
    formalAfter: after,
    suggestions: history.suggestions ?? {},
    acceptRenames: history.acceptRenames ?? false,
    acceptMoves: history.acceptMoves ?? false
  };
  addClientTypes(report, generation, sourceId, baseline);
  addProjectionReport(report, updated);
  report.hostImpact = generation.hostImpact;
  report.analysis.issues.push(...generation.hostImpact.issues);
  if (before === null)
    report.analysis.issues.push({
      scope: 'client',
      code: 'FORMAL_NAMES_UNKNOWN',
      level: 'warning',
      message: '旧正式模板无法可靠提取 G，不使用 baseline N 猜测实际导出。'
    });
  return finalizeReport(report);
}
