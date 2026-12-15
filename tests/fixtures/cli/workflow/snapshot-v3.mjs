import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { loadSource, stableJSON } from '../../../../ae/src/cli/sources/source-normalize.js';
import { prepareSnapshot } from '../../../../ae/src/cli/snapshots/source-snapshot.js';
import { createNameLock } from '../../../../ae/src/cli/snapshots/name-lock.js';
import { sha256 } from '../../../../ae/src/cli/foundation/local-files.js';
// Test setup only: this does not substitute for SDK/CLI apply acceptance.
export async function seedAdoptedFixture(root, source, formatting, names) {
  const snapshot = prepareSnapshot(await loadSource(root, source), source, formatting);
  const lock = createNameLock(names);
  const directory = path.join(root, '.nds-api/baseline', source.id);
  await mkdir(directory, { recursive: true });
  await writeFile(path.join(directory, 'openapi.json'), stableJSON(snapshot.canonical));
  await writeFile(path.join(directory, 'names.json'), stableJSON(lock));
  await writeFile(
    path.join(directory, 'meta.json'),
    stableJSON({ ...snapshot.metadata, namesSha256: sha256(stableJSON(lock)) })
  );
  return snapshot;
}
