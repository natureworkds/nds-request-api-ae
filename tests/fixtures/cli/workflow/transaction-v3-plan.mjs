import { mkdir, writeFile, readFile } from 'node:fs/promises';
import path from 'node:path';
import { sha256 } from '../../../../ae/src/cli/foundation/local-files.js';
export const code = 'src/api/orders/orders.ts';
export const factory = 'src/api/factory.ts';
export const manifest = 'src/api/nds-api.manifest.json';
export const baseline = '.nds-api/baseline/orders/openapi.json';
export const candidate = '.nds-api/candidates/orders/meta.json';
export const previous = {
  [code]: 'old-code',
  [factory]: 'old-factory',
  [manifest]: 'old-manifest',
  [baseline]: 'old-baseline',
  [candidate]: 'frozen-candidate'
};
export async function setup(root) {
  for (const [file, value] of Object.entries(previous)) {
    await mkdir(path.dirname(path.join(root, file)), { recursive: true });
    await writeFile(path.join(root, file), value);
  }
}
export function plan(operation = 'apply') {
  return {
    operation,
    sourceIds: ['orders'],
    outputRoots: ['src/api/orders'],
    writes: [code, factory, manifest, ...(operation === 'apply' ? [baseline] : [])].map(file => ({
      path: file,
      role: file === baseline ? 'baseline' : 'output',
      expectedSha256: sha256(previous[file]),
      content: 'new-' + file
    })),
    readOnly: operation === 'generate' ? { [baseline]: sha256(previous[baseline]) } : {},
    cleanup: operation === 'apply' ? [{ path: candidate, expectedSha256: sha256(previous[candidate]) }] : []
  };
}
export async function contents(root, file) {
  try {
    return await readFile(path.join(root, file), 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
}
