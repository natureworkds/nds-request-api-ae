import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readdir, readFile, writeFile, access } from 'node:fs/promises';
import { createWriteStream } from 'node:fs';
import path from 'node:path';
import { root, pnpm, run, pm, cli, start, stop, waitReady } from './distribution/process.mjs';
import { createFixture, hashes } from './distribution/fixture.mjs';
import { auditTarball } from './distribution/audit.mjs';
if (process.versions.node !== '22.22.2') throw new Error('Use verified Node 22.22.2');
assert.equal(run(pnpm, ['--version'], root, true), '10.29.2');
const evidence = path.resolve(root, '../.workbuddy');
await mkdir(evidence, { recursive: true });
const owned = await mkdtemp(path.join(evidence, 'ae-distribution-'));
const artifacts = path.join(owned, 'artifacts');
await mkdir(artifacts);
let artifact;
if (process.argv[2]) {
  artifact = await auditTarball(path.resolve(process.argv[2]));
} else {
  pm(['build:client']);
  pm(['--dir', 'ae', 'pack', '--pack-destination', artifacts]);
  const packages = (await readdir(artifacts)).filter(file => file.endsWith('.tgz'));
  assert.equal(packages.length, 1);
  artifact = await auditTarball(path.join(artifacts, packages[0]));
}
const host = path.join(owned, 'isolated host with spaces');
await createFixture(host, artifact.file, artifact.version);
pm(['install', '--no-frozen-lockfile'], host);
pm(['install', '--frozen-lockfile'], host);
run(path.join(host, 'scripts/verify-runtime.mjs'), [], host);
pm(['typecheck'], host);
pm(['build'], host);
cli(host, ['ext', 'invoke', 'nds-request-api']);
const once = JSON.parse(await readFile(path.join(host, 'quasar.extensions.json'), 'utf8'));
cli(host, ['ext', 'invoke', 'nds-request-api']);
assert.deepEqual(JSON.parse(await readFile(path.join(host, 'quasar.extensions.json'), 'utf8')), once);
pm(['build'], host);
try {
  await fetch('http://127.0.0.1:9530');
  throw new Error('Port 9530 is already in use');
} catch (error) {
  if (error.message === 'Port 9530 is already in use') throw error;
}
const log = createWriteStream(path.join(owned, 'dev.log'));
const child = start(host, log);
try {
  await waitReady('http://127.0.0.1:9530', child);
  run(path.join(root, 'tests/browser-runtime.mjs'), ['http://127.0.0.1:9530', host], root);
} finally {
  await stop(child);
  log.end();
}
cli(host, ['ext', 'uninvoke', 'nds-request-api']);
await access(path.join(host, 'node_modules/quasar-app-extension-nds-request-api/package.json'));
pm(['build'], host);
await writeFile(
  path.join(host, 'src/pages/index/(index).vue'),
  '<template><main>Host after explicit consumer migration</main></template>\n'
);
await writeFile(path.join(host, 'public/user-kept.txt'), 'User-owned content must survive remove.\n');
const before = await hashes(host);
cli(host, ['ext', 'remove', 'nds-request-api']);
await assert.rejects(access(path.join(host, 'node_modules/quasar-app-extension-nds-request-api/package.json')));
assert.deepEqual(await hashes(host), before);
for (const name of ['quasar', 'vue', '@quasar/app-vite'])
  await access(path.join(host, 'node_modules', name, 'package.json'));
pm(['build'], host);
const result = {
  platform: process.platform,
  node: process.version,
  artifact,
  host,
  install: true,
  types: true,
  exports: true,
  invokeIdempotent: true,
  browserProtocols: true,
  hmr: true,
  uninvokeKeepsPackage: true,
  removalKeepsUserFiles: true,
  removalKeepsFramework: true,
  postRemoveBuild: true
};
await mkdir(path.join(root, '.workbuddy/verification'), { recursive: true });
await writeFile(path.join(root, '.workbuddy/verification/distribution.json'), JSON.stringify(result, null, 2) + '\n');
console.log(JSON.stringify(result));
