import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { verifyGeneratedTree } from '../../ae/src/cli/generation-integrity.js';
import { formatDefault, defaultFormatterProfile } from '../../ae/src/cli/format-default.js';
import { inspectGeneratedSource } from '../../ae/src/cli/generated-inspection.js';
import { updateManifest, readOwnedManifest, validateManifest, manifestPath } from '../../ae/src/cli/manifest.js';
import { generationProfile } from '../../ae/src/cli/generation-profile.js';
import { createNameLock } from '../../ae/src/cli/name-lock.js';
import { generationInputs, generationInputsHash } from '../../ae/src/cli/generation-inputs.js';
import { stableJSON } from '../../ae/src/cli/source-normalize.js';
import { sha256 } from '../../ae/src/cli/local-files.js';

// Internal actual-tree harness, deliberately separate from tarball and formal CLI adoption acceptance.
export async function assertGeneratedIntegrity(project, generated, canonical) {
  const integrity = verifyGeneratedTree(project, generated);
  for (const relative of integrity.files) {
    const file = path.join(project, relative);
    const formatted = await formatDefault(relative, await readFile(file, 'utf8')).catch(error => {
      throw new Error(relative + ': ' + JSON.stringify(error.diagnostic), { cause: error });
    });
    await writeFile(file, formatted.code);
  }
  assert.equal(verifyGeneratedTree(project, generated).status, 'complete');
  for (const item of generated) {
    const clientText = await readFile(path.join(project, item.source.output, item.source.id + '.ts'), 'utf8');
    const barrelText = await readFile(path.join(project, item.source.output, 'index.ts'), 'utf8');
    const inspected = inspectGeneratedSource(
      clientText,
      barrelText + '\nthrow new Error("must never execute for inspection");',
      item.source
    );
    assert.deepEqual({ ...inspected.names }, item.names);
    assert.deepEqual({ ...inspected.exports }, item.exports);
    assert.throws(
      () =>
        inspectGeneratedSource(
          clientText,
          barrelText.replace('operations.create', 'operations.invalidCreate'),
          item.source
        ),
      error => error.diagnostic?.code === 'GENERATED_STRUCTURE_UNKNOWN'
    );
  }
  await writeFile(path.join(project, 'host-error.ts'), 'const value: string = 123;');
  assert.equal(verifyGeneratedTree(project, generated).status, 'complete');
  const wrongExports = structuredClone(generated);
  Object.values(wrongExports[0].exports)[0].flat = 'notAnActualOrvalExport';
  assert.throws(
    () => verifyGeneratedTree(project, wrongExports),
    error => error.diagnostic?.code === 'GENERATION_EXPORT_INVALID'
  );
  const generatedEntry = path.join(project, 'src/api/index.ts');
  const entryText = await readFile(generatedEntry, 'utf8');
  await writeFile(generatedEntry, entryText + '\nconst invalidGeneratedValue: string = 123;\n');
  assert.throws(
    () => verifyGeneratedTree(project, generated),
    error => error.diagnostic?.code === 'GENERATION_TYPE_INVALID'
  );
  await writeFile(generatedEntry, entryText);

  const profile = generationProfile(defaultFormatterProfile),
    profileId = sha256(stableJSON(profile));
  const sourceIds = generated.map(item => item.source.id).sort();
  const sources = Object.fromEntries(
    generated.map(item => [
      item.source.id,
      {
        output: item.source.output,
        origin: item.source.origin,
        specSha256: sha256(stableJSON(canonical[item.source.id])),
        configSha256: generationInputsHash(generationInputs(item.source, { engine: 'ae-default' })),
        namesVersion: 1,
        namesSha256: sha256(stableJSON(createNameLock(item.names)))
      }
    ])
  );
  const files = {};
  for (const relative of integrity.files) {
    const item = generated.find(item => relative.startsWith(item.source.output + '/'));
    const kind = item
      ? relative.endsWith('/index.ts')
        ? 'source-entry'
        : relative.endsWith('/mutator.ts')
          ? 'mutator'
          : 'orval-client'
      : { 'src/api/bind.ts': 'binding', 'src/api/factory.ts': 'factory', 'src/api/index.ts': 'root-entry' }[relative];
    files[relative] = {
      kind,
      sourceIds: item ? [item.source.id] : sourceIds,
      profileId,
      sha256: sha256(await readFile(path.join(project, relative)))
    };
  }
  const manifest = updateManifest(null, sources, files, [profile], profileId);
  await writeFile(path.join(project, manifestPath), (await formatDefault(manifestPath, stableJSON(manifest))).code);
  const owned = await readOwnedManifest(project, sourceIds);
  assert.deepEqual(owned.manifest, manifest);
  assert.equal(owned.contents.size, integrity.files.length);
  assert.equal(owned.manifest.profiles[profileId].orvalVersion, '8.46.0');
  await assert.rejects(
    readOwnedManifest(project, ['orders']),
    error => error.diagnostic?.code === 'MANIFEST_SOURCE_ORPHAN'
  );
  const changedProfile = structuredClone(manifest);
  changedProfile.profiles[profileId].formatter.version = '999';
  assert.throws(
    () => validateManifest(changedProfile),
    error => error.diagnostic?.code === 'MANIFEST_INVALID'
  );
  await writeFile(generatedEntry, entryText + '\n// host edit\n');
  await assert.rejects(
    readOwnedManifest(project, sourceIds),
    error => error.diagnostic?.code === 'GENERATED_FILE_CHANGED'
  );
  await writeFile(generatedEntry, entryText);
  assert.equal((await readOwnedManifest(project, sourceIds)).contents.size, integrity.files.length);
}
