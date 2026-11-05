import { readFile, writeFile, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import './sync-cli-schemas.mjs';
const workspace = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const metadata = JSON.parse(await readFile(path.join(workspace, 'ae/package.json'), 'utf8'));
if (!/^\d+\.\d+\.\d+(?:-[a-zA-Z0-9.-]+)?$/.test(metadata.version)) throw new Error('Invalid package version');
const versionFile = path.join(workspace, 'ae/src/client/version.ts');
const versionSource = `// Generated from ae/package.json by scripts/build-client.mjs.\nexport const runtimeVersion = '${metadata.version}' as const;\n`;
let previous = '';
try {
  previous = await readFile(versionFile, 'utf8');
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}
if (previous !== versionSource) await writeFile(versionFile, versionSource);
const output = path.resolve(workspace, 'ae/dist/client');
if (!output.startsWith(path.join(workspace, 'ae') + path.sep)) throw new Error('Output outside AE');
await rm(output, { recursive: true, force: true });
const result = spawnSync(
  process.execPath,
  [path.join(workspace, 'node_modules/typescript/bin/tsc'), '-p', 'ae/tsconfig.build.json'],
  { cwd: workspace, shell: false, windowsHide: true, stdio: 'inherit' }
);
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
