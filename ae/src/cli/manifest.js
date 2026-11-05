import { fail, isRecord } from './diagnostics.js';
import { readDataFile, sha256, projectPath } from './local-files.js';
import { parseDocumentBytes } from './document-parser.js';
import { stableJSON } from './source-normalize.js';
import { validateRootConfig } from './source-config.js';
/** @typedef {import('./manifest-types.js').Manifest} Manifest */
export const manifestPath = 'src/api/nds-api.manifest.json';
const hashPattern = /^[a-f0-9]{64}$/u;
/** @param {unknown} value */
const hash = value => typeof value === 'string' && hashPattern.test(value);
/** @param {unknown} value @param {readonly string[]} fields @returns {value is Record<string,unknown>} */
const shape = (value, fields) =>
  isRecord(value) && Object.keys(value).length === fields.length && fields.every(key => Object.hasOwn(value, key));
/** @returns {never} */
const invalid = () =>
  fail('MANIFEST_INVALID', 'manifest 版本、字段、profile 或文件归属无法确认；保留正式文件。', {
    stage: 'ownership',
    documentId: manifestPath
  });
/** @param {unknown} value */
const text = value => typeof value === 'string' && value.length > 0 && !/[\x00-\x1f\x7f]/u.test(value);

/** @param {unknown} value @returns {Manifest} */
export function validateManifest(value) {
  if (
    !shape(value, ['manifestVersion', 'manifestProfileId', 'profiles', 'sources', 'files']) ||
    value.manifestVersion !== 1 ||
    !hash(value.manifestProfileId) ||
    !isRecord(value.profiles) ||
    !isRecord(value.sources) ||
    !isRecord(value.files)
  )
    invalid();
  for (const [id, profile] of Object.entries(value.profiles)) {
    if (
      !hash(id) ||
      !shape(profile, ['toolVersion', 'orvalVersion', 'templateVersion', 'normalizerVersion', 'formatter']) ||
      ![profile.toolVersion, profile.orvalVersion, profile.templateVersion, profile.normalizerVersion].every(text) ||
      !shape(profile.formatter, ['provider', 'name', 'version', 'configSha256', 'dependenciesSha256']) ||
      !['host', 'ae'].includes(String(profile.formatter.provider)) ||
      !['oxfmt', 'prettier'].includes(String(profile.formatter.name)) ||
      !text(profile.formatter.version) ||
      !hash(profile.formatter.configSha256) ||
      !hash(profile.formatter.dependenciesSha256) ||
      sha256(stableJSON(profile)) !== id
    )
      invalid();
  }
  if (!Object.hasOwn(value.profiles, String(value.manifestProfileId))) invalid();
  for (const [id, source] of Object.entries(value.sources)) {
    if (
      !/^[a-z][a-z0-9-]*$/u.test(id) ||
      !shape(source, ['output', 'origin', 'specSha256', 'configSha256', 'namesVersion', 'namesSha256']) ||
      !text(source.output) ||
      !text(source.origin) ||
      source.namesVersion !== 1 ||
      !hash(source.specSha256) ||
      !hash(source.configSha256) ||
      !hash(source.namesSha256)
    )
      invalid();
  }
  try {
    validateRootConfig(
      {
        version: 1,
        sources: Object.entries(value.sources).map(([id, source]) => ({
          id,
          origin: /** @type {Record<string,unknown>} */ (source).origin,
          output: /** @type {Record<string,unknown>} */ (source).output,
          spec: { type: 'file', path: 'frozen.json' }
        }))
      },
      '/project'
    );
  } catch {
    invalid();
  }
  const sourceKeys = new Set(Object.keys(value.sources));
  const seen = new Set();
  const requiredFiles = [
    'src/api/index.ts',
    'src/api/bind.ts',
    'src/api/factory.ts',
    ...Object.entries(value.sources).flatMap(([id, source]) => [
      `${/** @type {Record<string,unknown>} */ (source).output}/${id}.ts`,
      `${/** @type {Record<string,unknown>} */ (source).output}/mutator.ts`,
      `${/** @type {Record<string,unknown>} */ (source).output}/index.ts`
    ])
  ];
  if (requiredFiles.some(file => !Object.hasOwn(/** @type {Record<string,unknown>} */ (value.files), file))) invalid();
  for (const [file, entry] of Object.entries(value.files)) {
    if (
      file === manifestPath ||
      seen.has(file.toLowerCase()) ||
      !shape(entry, ['kind', 'sourceIds', 'profileId', 'sha256']) ||
      !['orval-client', 'model', 'mutator', 'source-entry', 'factory', 'binding', 'root-entry', 'lazy-entry'].includes(
        String(entry.kind)
      ) ||
      !Array.isArray(entry.sourceIds) ||
      !entry.sourceIds.length ||
      !hash(entry.profileId) ||
      !hash(entry.sha256) ||
      !Object.hasOwn(value.profiles, String(entry.profileId))
    )
      invalid();
    const ids = /** @type {unknown[]} */ (entry.sourceIds);
    if (
      ids.some(id => typeof id !== 'string' || !sourceKeys.has(id)) ||
      stableJSON([...new Set(ids)].sort()) !== stableJSON(ids)
    )
      invalid();
    seen.add(file.toLowerCase());
  }
  return /** @type {Manifest} */ (/** @type {unknown} */ (value));
}

/** Read and verify actual installed bytes. Unknown local edits cannot become the next expected hash.
 * @param {string} root @param {readonly string[]} configuredSourceIds
 */
export async function readOwnedManifest(root, configuredSourceIds) {
  const bytes = await readDataFile(root, manifestPath);
  if (bytes === null) return { manifest: null, readOnly: { [manifestPath]: null }, contents: new Map() };
  const manifest = validateManifest(
    parseDocumentBytes(bytes, { sourceId: 'project', documentId: manifestPath, jsonOnly: true })
  );
  const sourceIds = Object.keys(manifest.sources).sort();
  if (sourceIds.some(id => !configuredSourceIds.includes(id)))
    fail('MANIFEST_SOURCE_ORPHAN', 'manifest 中有未配置的 source，不能自动删除或冒名接管。', {
      stage: 'ownership',
      documentId: manifestPath
    });
  for (const source of Object.values(manifest.sources)) await projectPath(root, source.output);
  /** @type {Record<string,string|null>} */
  const readOnly = { [manifestPath]: sha256(bytes) };
  /** @type {Map<string,Buffer>} */
  const contents = new Map();
  let total = 0;
  const entries = Object.entries(manifest.files);
  if (entries.length > 10000) fail('MANIFEST_LIMIT', '生成文件数量超出检查预算。', { stage: 'ownership' });
  for (const [file, record] of entries) {
    const shared = { 'src/api/index.ts': 'root-entry', 'src/api/bind.ts': 'binding', 'src/api/factory.ts': 'factory' }[
      file
    ];
    if (
      shared
        ? record.kind !== shared || stableJSON(record.sourceIds) !== stableJSON(sourceIds)
        : record.sourceIds.length !== 1 ||
          !file.startsWith((manifest.sources[record.sourceIds[0] ?? '']?.output ?? invalid()) + '/')
    )
      invalid();
    if (!shared) {
      const id = record.sourceIds[0] ?? invalid(),
        output = manifest.sources[id]?.output ?? invalid();
      if (
        record.kind === 'model'
          ? !file.startsWith(`${output}/model/`)
          : file !==
            `${output}/${record.kind === 'orval-client' ? id + '.ts' : record.kind === 'mutator' ? 'mutator.ts' : record.kind === 'source-entry' ? 'index.ts' : invalid()}`
      )
        invalid();
    }
    const content = await readDataFile(root, file);
    if (content === null || sha256(content) !== record.sha256)
      fail('GENERATED_FILE_CHANGED', '正式生成文件缺失或与 manifest 字节摘要不一致，停止覆盖。', {
        stage: 'ownership',
        documentId: file
      });
    total += content.byteLength;
    if (total > 64 * 1024 * 1024) fail('MANIFEST_LIMIT', '生成文件总字节超出本次检查预算。', { stage: 'ownership' });
    contents.set(file, content);
    readOnly[file] = record.sha256;
  }
  return { manifest, readOnly, contents };
}

/** @param {Manifest|null} previous @param {Record<string,import('./manifest-types.js').SourceInputs>} sources @param {Record<string,import('./manifest-types.js').GeneratedFile|null>} files @param {import('./manifest-types.js').GenerationProfile[]} profiles @param {string} manifestProfileId */
export function updateManifest(previous, sources, files, profiles, manifestProfileId) {
  const nextSources = { ...previous?.sources, ...sources };
  const nextFiles = { ...previous?.files };
  for (const [file, value] of Object.entries(files)) {
    if (value) nextFiles[file] = value;
    else delete nextFiles[file];
  }
  const nextProfiles = {
    ...previous?.profiles,
    ...Object.fromEntries(profiles.map(profile => [sha256(stableJSON(profile)), profile]))
  };
  const used = new Set([manifestProfileId, ...Object.values(nextFiles).map(file => file.profileId)]);
  return validateManifest({
    manifestVersion: 1,
    manifestProfileId,
    profiles: Object.fromEntries(Object.entries(nextProfiles).filter(([id]) => used.has(id))),
    sources: nextSources,
    files: nextFiles
  });
}
