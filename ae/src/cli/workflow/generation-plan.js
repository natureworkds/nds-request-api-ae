import { randomUUID } from 'node:crypto';
import { mkdir, writeFile, readFile, rm } from 'node:fs/promises';
import path from 'node:path';
import { fail } from '../foundation/diagnostics.js';
import { prepareGeneratedTree } from '../generation/generator.js';
import { writeSharedEntries } from '../generation/generator-shared.js';
import { verifyGeneratedTree } from '../generation/generation-integrity.js';
import { inspectGeneratedSource } from '../generation/generated-inspection.js';
import { readOwnedManifest, updateManifest } from '../snapshots/manifest.js';
import { sourceFileKinds, sharedFileKinds, manifestPath } from '../model/generated-layout.js';
import { createFormatter } from '../format/format-host.js';
import { generationProfile } from '../profiles/generation-profile.js';
import { generationInputs, generationInputsHash } from '../snapshots/generation-inputs.js';
import { createNameLock } from '../snapshots/name-lock.js';
import { readSnapshot } from '../snapshots/source-snapshot.js';
import { projectPath, readDataFile, sha256 } from '../foundation/local-files.js';
import { stableJSON } from '../sources/source-normalize.js';
import { analyzeHostImpact } from '../analysis/host/host-impact.js';
import { analyzeClientTypes } from '../analysis/client/client-type-analysis.js';
/** @typedef {import('../generation/generation-types.js').GeneratedSourceFacts} Facts */
/** @typedef {{source:import('../sources/source-config.js').SourceConfig,snapshot:import('../reports/report-types.js').Snapshot & {readOnly?:Record<string,string|null>},adoptedNames?:Record<string,import('../model/api-names.js').OperationName>}} Selection */

/** Internal generation preparation, not a public command. Host formatter selection is frozen
 * with the final-path environment; the final coordinator must assertEnvironment before commit.
 * It prepares a complete future tree; only selected source files and shared entries become writes.
 * @param {string} root @param {ReturnType<import('../sources/source-config.js').validateRootConfig>} config
 * @param {readonly Selection[]} selections
 */
export async function prepareGeneration(root, config, selections) {
  if (!selections.length || new Set(selections.map(input => input.source.id)).size !== selections.length)
    fail('GENERATION_PLAN_INVALID', '生成准备需要非空、不重复的 source 集合。', { stage: 'planning' });
  const owned = await readOwnedManifest(
    root,
    config.sources.map(source => source.id)
  );
  /** @type {Record<string,string|null>} */
  const readOnly = { ...owned.readOnly };
  const selected = new Set(selections.map(input => input.source.id));
  /** @type {Facts[]} */
  const retained = [];
  for (const [id, source] of Object.entries(owned.manifest?.sources ?? {})) {
    if (selected.has(id)) continue;
    const baseline = await readSnapshot(root, id, 'baseline');
    if (!baseline || baseline.specSha256 !== source.specSha256)
      fail('GENERATED_BASELINE_MISMATCH', '未选 source 的正式产物来源与已采用规范不一致，不能自动重建共享入口。', {
        sourceId: id,
        stage: 'ownership'
      });
    Object.assign(readOnly, baseline.readOnly);
    const client = owned.contents.get(`${source.output}/${id}.ts`),
      barrel = owned.contents.get(`${source.output}/index.ts`);
    if (!client || !barrel)
      fail('GENERATED_STRUCTURE_UNKNOWN', '未选 source 缺少实际门面或原始 client。', {
        sourceId: id,
        stage: 'inspection'
      });
    const entry = owned.manifest?.files[`${source.output}/index.ts`];
    const profile = entry ? owned.manifest?.profiles[entry.profileId] : undefined;
    if (!profile || !/^ae-template\/1\.0\.0\+[a-f0-9]{16}$/u.test(profile.templateVersion))
      fail(
        'GENERATED_TEMPLATE_UNSUPPORTED',
        '未选 source 的模板版本无法确认；请选择该 source 重新生成后再做局部更新。',
        { sourceId: id, stage: 'inspection' }
      );
    const facts = inspectGeneratedSource(client.toString('utf8'), barrel.toString('utf8'), {
      id,
      origin: source.origin
    });
    if (sha256(stableJSON(createNameLock(facts.names))) !== source.namesSha256)
      fail('GENERATED_NAMES_MISMATCH', '实际门面映射与 manifest 摘要不一致；不使用基线 N 代替实际 G。', {
        sourceId: id,
        stage: 'inspection'
      });
    retained.push({ ...facts, source: { id, output: source.output, origin: source.origin } });
  }
  for (const selection of selections) {
    if (
      !config.sources.some(source => source.id === selection.source.id) ||
      sha256(stableJSON(selection.snapshot.canonical)) !== selection.snapshot.specSha256
    )
      fail('GENERATION_INPUT_CHANGED', '所选规范/配置与冻结计划不一致。', {
        sourceId: selection.source.id,
        stage: 'planning'
      });
    Object.assign(readOnly, selection.snapshot.readOnly);
  }
  const relative = `.nds-api/preview/${randomUUID()}`;
  const stageRoot = await projectPath(root, relative);
  await mkdir(path.dirname(stageRoot), { recursive: true });
  await mkdir(stageRoot);
  /** @type {Awaited<ReturnType<typeof createFormatter>>|undefined} */
  let formatter;
  try {
    // Copy only verified retained source bytes, never their current config, candidate or naming lock.
    for (const [file, record] of Object.entries(owned.manifest?.files ?? {})) {
      if (record.sourceIds.some(id => selected.has(id)) || Object.hasOwn(sharedFileKinds, file)) continue;
      const content = owned.contents.get(file);
      if (!content) fail('GENERATION_PLAN_INVALID', '缺少已校验的保留产物。', { stage: 'planning', documentId: file });
      const target = await projectPath(stageRoot, file);
      await mkdir(path.dirname(target), { recursive: true });
      await writeFile(target, content);
    }
    const updated = await prepareGeneratedTree(
      selections.map(input => ({
        source: input.source,
        canonical: input.snapshot.canonical,
        ...(input.snapshot.locations !== undefined ? { locations: input.snapshot.locations } : {}),
        ...(input.adoptedNames !== undefined ? { adoptedNames: input.adoptedNames } : {})
      })),
      stageRoot
    );
    const facts = [...updated, ...retained].sort((a, b) => (a.source.id < b.source.id ? -1 : 1));
    await writeSharedEntries(facts, stageRoot);
    /** @type {Record<string,string>} */
    const generatedPaths = {
      ...sharedFileKinds,
      ...Object.assign({}, ...updated.map(item => sourceFileKinds(item.source)))
    };
    /** @type {Record<string,string>} */
    const formatted = Object.create(null);
    formatter = await createFormatter(
      root,
      [...Object.keys(generatedPaths), manifestPath],
      config.formatting.engine,
      stageRoot
    );
    Object.assign(readOnly, formatter.readOnly);
    /** @type {Map<string,import('../snapshots/manifest-types.js').GenerationProfile>} */
    const profiles = new Map();
    /** @param {import('../snapshots/manifest-types.js').FormatterProfile} printing */
    const register = printing => {
      const profile = generationProfile(printing),
        id = sha256(stableJSON(profile));
      profiles.set(id, profile);
      return id;
    };
    const fileProfiles = new Map();
    for (const file of Object.keys(generatedPaths).sort()) {
      const target = await projectPath(stageRoot, file);
      const result = await formatter.format(file, await readFile(target, 'utf8'));
      formatted[file] = result.code;
      fileProfiles.set(file, register(result.formatter));
      await writeFile(target, result.code);
    }
    const integrity = verifyGeneratedTree(stageRoot, facts);
    const manifestProfileId = register(formatter.profile(manifestPath));
    /** @type {Record<string,import('../snapshots/manifest-types.js').SourceInputs>} */
    const sources = Object.create(null);
    /** @type {Record<string,import('../snapshots/manifest-types.js').GeneratedFile|null>} */
    const files = Object.create(null);
    for (const item of updated) {
      const selection = selections.find(input => input.source.id === item.source.id);
      if (!selection) fail('GENERATION_PLAN_INVALID', '缺少所选 source 的快照。', { stage: 'planning' });
      sources[item.source.id] = {
        output: item.source.output,
        origin: item.source.origin,
        specSha256: selection.snapshot.specSha256,
        configSha256: generationInputsHash(generationInputs(item.source, config.formatting)),
        namesVersion: 1,
        namesSha256: sha256(stableJSON(createNameLock(item.names)))
      };
    }
    for (const [file, kind] of Object.entries(generatedPaths)) {
      const sourceIds = Object.hasOwn(sharedFileKinds, file)
        ? facts.map(item => item.source.id)
        : updated.filter(item => Object.hasOwn(sourceFileKinds(item.source), file)).map(item => item.source.id);
      files[file] = {
        kind: /** @type {import('../snapshots/manifest-types.js').GeneratedFile['kind']} */ (kind),
        sourceIds,
        profileId:
          fileProfiles.get(file) ?? fail('GENERATION_PLAN_INVALID', '缺少最终文件格式来源。', { stage: 'planning' }),
        sha256: sha256(formatted[file] ?? '')
      };
    }
    for (const [file, record] of Object.entries(owned.manifest?.files ?? {}))
      if (!Object.hasOwn(files, file) && record.sourceIds.some(id => selected.has(id))) files[file] = null;
    const manifest = updateManifest(owned.manifest, sources, files, [...profiles.values()], manifestProfileId);
    const manifestText = (await formatter.format(manifestPath, stableJSON(manifest))).code;
    await writeFile(await projectPath(stageRoot, manifestPath), manifestText);
    /** @type {import('../transaction/transaction-types.js').Write[]} */
    const writes = [];
    /** @type {Record<string,string>} */
    const content = { ...formatted, [manifestPath]: manifestText };
    for (const file of new Set([...Object.keys(files), manifestPath])) {
      const expected = owned.readOnly[file] ?? null;
      const next = content[file] ?? null;
      const actual = await readDataFile(root, file);
      if ((actual === null ? null : sha256(actual)) !== expected)
        fail('GENERATED_TARGET_CONFLICT', '目标文件无所有权或在准备期间被改写；未开始提交。', {
          stage: 'ownership',
          documentId: file
        });
      writes.push({ path: file, role: 'output', expectedSha256: expected, content: next });
      if (expected !== (next === null ? null : sha256(next))) delete readOnly[file];
    }
    const outputRoots = [
      ...new Set([
        ...updated.map(item => item.source.output),
        ...Object.entries(owned.manifest?.sources ?? {})
          .filter(([id]) => selected.has(id))
          .map(([, source]) => source.output)
      ])
    ].sort();
    await formatter.assertCurrent();
    /** @type {Map<string,string|Uint8Array>} */
    const nextContents = new Map(owned.contents);
    for (const write of writes) {
      if (write.content === null) nextContents.delete(write.path);
      else nextContents.set(write.path, write.content);
    }
    const hostImpact = await analyzeHostImpact(root, stageRoot, owned, nextContents);
    const clientTypes = await analyzeClientTypes(root, owned, nextContents, updated);
    return {
      stageRoot,
      stageRelative: relative,
      facts,
      updated,
      manifest,
      writes,
      readOnly,
      outputRoots,
      integrity,
      hostImpact,
      clientTypes,
      assertEnvironment: formatter.assertCurrent,
      previous: owned
    };
  } catch (error) {
    await rm(stageRoot, { recursive: true, force: true });
    throw error;
  } finally {
    await formatter?.dispose();
  }
}
