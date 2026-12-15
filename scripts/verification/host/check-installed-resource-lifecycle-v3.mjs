import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFile, mkdir, realpath, writeFile, symlink, copyFile } from 'node:fs/promises';
import path from 'node:path';
import { auditMatrixHost, matrixCandidateForDirectory, hash } from '../resources/resource-matrix-candidate-v3.mjs';

assert.equal(process.version, 'v22.22.2');
const host = await realpath(process.argv[2]),
  base = process.argv[3];
const { archive: tar, installed } = await auditMatrixHost(host, matrixCandidateForDirectory(base));
const output = path.join(base, 'node-lifecycle');
await mkdir(output);
await mkdir(path.join(output, 'ae/dist'), { recursive: true });
await mkdir(path.join(output, 'tests/fixtures/runtime'), { recursive: true });
await symlink(path.join(installed, 'dist/client'), path.join(output, 'ae/dist/client'), 'dir');
const suites = [
  'recovery-v3-runtime',
  'recovery-v3-lifecycle',
  'recovery-v3-boundaries',
  'recovery-v3-resource-matrix',
  'sse-v3-runtime',
  'ws-v3-consumers',
  'streams-v3-parser',
  'streams-v3-consumers'
].map(t => 'tests/runtime/' + t + '.test.mjs');
const fixtures = ['recovery-runtime', 'sse-runtime', 'ws-runtime'].map(f => 'tests/fixtures/runtime/' + f + '-v3.mjs');
const files = {};
for (const f of [...suites, ...fixtures]) {
  await mkdir(path.dirname(path.join(output, f)), { recursive: true });
  await copyFile(f, path.join(output, f));
  files[f] = hash(await readFile(f));
  assert.equal(hash(await readFile(path.join(output, f))), files[f]);
}
const args = ['--test', '--test-concurrency=1', ...suites];
let tap;
try {
  tap = execFileSync(process.execPath, args, { cwd: output, encoding: 'utf8', timeout: 120000 });
} catch (e) {
  await writeFile(path.join(output, 'failed.tap'), String(e.stdout) + String(e.stderr));
  throw e;
}
const passed = Number(/# pass (\d+)/u.exec(tap)?.[1]);
assert.ok(passed > 0 && tap.includes('# fail 0') && tap.includes('# skipped 0'));
await writeFile(path.join(output, 'passed.tap'), tap);
await writeFile(
  path.join(output, 'checked.json'),
  JSON.stringify(
    {
      version: tar.version,
      sha256: tar.sha256,
      files,
      args,
      passed,
      tapSha256: hash(tap),
      scope: 'Node HTTP loopback / component tests; window shims; installed client only'
    },
    null,
    2
  ) + '\n'
);
console.log(passed + ' passed');
