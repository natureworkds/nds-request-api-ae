import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { run, root } from './distribution/process.mjs';
const report = JSON.parse(await readFile('.workbuddy/ci-artifacts/sha256.json', 'utf8'));
if (path.basename(report.file) !== report.file) throw new Error('Invalid artifact basename');
run(path.join(root, 'scripts/verify-distribution.mjs'), [path.resolve('.workbuddy/ci-artifacts', report.file)]);
