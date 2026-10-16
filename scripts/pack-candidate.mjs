import { mkdir, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pm, root } from './distribution/process.mjs';
import { auditTarball } from './distribution/audit.mjs';
const output = path.join(root, '.workbuddy/ci-artifacts');
await mkdir(output, { recursive: true });
pm(['build:client']);
pm(['--dir', 'ae', 'pack', '--pack-destination', output]);
const archives = (await readdir(output)).filter(file => file.endsWith('.tgz'));
if (archives.length !== 1) throw new Error('Use an empty artifact directory for a version change');
const result = await auditTarball(path.join(output, archives[0]));
await writeFile(
  path.join(output, 'sha256.json'),
  JSON.stringify({ version: result.version, sha256: result.sha256, file: path.basename(result.file) }, null, 2) + '\n'
);
console.log(JSON.stringify(result));
