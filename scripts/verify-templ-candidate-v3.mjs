import assert from 'node:assert/strict';
import { readFile, writeFile, realpath, cp } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { root } from './distribution/process.mjs';
import { command } from './distribution/rebuild-process.mjs';
import { auditTarball } from './distribution/audit.mjs';
assert.equal(process.versions.node, '22.22.2');
const templ = path.resolve(process.argv[2] ?? '../nds-web-templ');
const json = async p => JSON.parse(await readFile(p, 'utf8'));
const hash = async p =>
  createHash('sha256')
    .update(await readFile(p))
    .digest('hex');
const profile = await json(path.join(root, 'tests/fixtures/candidate-alpha9-browser-profile-v3.json'));
const base = path.join(templ, profile.templBuildDirectory);
const before = await json(path.join(base, 'baseline-before.json'));
assert.equal(Object.keys(before).length, 6);
const artifact = await auditTarball(path.join(templ, 'vendor/nds-request-api-' + profile.version + '.tgz'), [
  'dist/client/core/capabilities.js',
  'dist/client/core/state.js',
  'dist/client/core/request-input.js',
  'dist/client/runtime.js',
  'dist/client/quasar-owner.js',
  'dist/client/quasar-boot.js',
  'dist/client/streams/sse-config.js',
  'dist/client/streams/ws-config.js'
]);
assert.equal(artifact.sha256, profile.sha256);
assert.equal(artifact.version, profile.version);
const installed = await realpath(path.join(templ, 'node_modules/quasar-app-extension-nds-request-api'));
assert.ok(installed.startsWith(path.join(templ, 'node_modules') + path.sep));
for (const [file, digest] of Object.entries(artifact.hashes))
  assert.equal(await hash(path.join(installed, file)), digest);
const record = {
  date: profile.date,
  version: profile.version,
  sha256: artifact.sha256,
  installed,
  criticalHashes: artifact.hashes,
  commands: [],
  completed: false
};
async function run(args) {
  const r = await command(templ, args, path.join(base, 'commands'));
  record.commands.push({ args, code: r.code, file: r.file, sha256: await hash(r.file) });
}
try {
  await run(['install', '--frozen-lockfile']);
  for (const source of ['demo', 'ruoyi']) await run(['exec', 'nds-api', 'generate', '--source', source]);
  await run(['typecheck']);
  await run(['typecheck:api']);
  for (const ui of ['naive', 'antd']) {
    await run(['build:' + ui]);
    await cp(path.join(templ, 'dist/spa'), path.join(base, 'dist-' + ui), { recursive: true });
  }
  await run(['test:generator']);
  const after = {};
  for (const file of Object.keys(before)) after[file] = await hash(path.join(templ, file));
  assert.deepEqual(after, before);
  record.baselineHashes = after;
  record.lockSha256 = await hash(path.join(templ, 'pnpm-lock.yaml'));
  record.generatedHashes = {};
  async function visit(dir) {
    for (const e of await readdir(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) await visit(p);
      else record.generatedHashes[path.relative(templ, p)] = await hash(p);
    }
  }
  await visit(path.join(templ, 'src/api'));
  record.completed = true;
} catch (error) {
  record.failure = { message: error.message, stack: error.stack };
  throw error;
} finally {
  await writeFile(path.join(base, 'prepare.json'), JSON.stringify(record, null, 2) + '\n');
}
console.log(
  JSON.stringify({
    version: record.version,
    sha256: record.sha256,
    commands: record.commands.length,
    baselines: Object.keys(record.baselineHashes).length,
    completed: true
  })
);
