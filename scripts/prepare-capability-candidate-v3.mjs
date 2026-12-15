import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile, readdir, realpath, copyFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { root } from './distribution/process.mjs';
import { command } from './distribution/rebuild-process.mjs';
import { createRebuildHost } from './distribution/rebuild-host.mjs';
import { auditTarball } from './distribution/audit.mjs';
import { entryRuntimeSpec } from '../tests/fixtures/resources/cases/entry-runtime-spec-v3.mjs';
assert.equal(process.versions.node, '22.22.2');
const metadata = JSON.parse(await readFile(path.join(root, 'ae/package.json'), 'utf8'));
assert.equal(metadata.version, '3.0.0-alpha.9');
const resume = process.argv.includes('--resume-after-typecheck');
const base = path.join(root, '.workbuddy/platform-alpha9-installed-20261116');
if (!resume) await mkdir(base);
const artifacts = path.join(base, 'artifacts'),
  logs = path.join(base, 'logs');
if (!resume) await mkdir(artifacts);
const commands = [];
const run = async (cwd, args) => {
  const r = await command(cwd, args, logs);
  commands.push({ args, code: r.code, file: r.file });
};
const baseline = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
if (!resume) {
  await run(root, ['build:client']);
  await run(root, ['--dir', 'ae', 'pack', '--pack-destination', artifacts]);
}
const archives = (await readdir(artifacts)).filter(f => f.endsWith('.tgz'));
assert.equal(archives.length, 1);
const artifact = await auditTarball(path.join(artifacts, archives[0]), [
  'dist/client/core/capabilities.js',
  'dist/client/core/state.js',
  'dist/client/core/request-input.js',
  'dist/client/runtime.js',
  'dist/client/quasar-owner.js',
  'dist/client/streams/sse-config.js',
  'dist/client/streams/ws-config.js'
]);
assert.equal(artifact.version, metadata.version);
const host = path.join(base, 'TS capability host with spaces');
if (!resume) await createRebuildHost(host, artifact.file, true, 9570, 9560);
await run(host, ['install', '--no-frozen-lockfile']);
await run(host, ['exec', 'quasar', 'ext', 'invoke', 'nds-request-api']);
await writeFile(path.join(host, 'api-spec.json'), JSON.stringify(entryRuntimeSpec(), null, 2) + '\n');
await writeFile(
  path.join(host, 'src/nds-request.config.ts'),
  "import {defineNdsRequestConfig} from 'quasar-app-extension-nds-request-api/quasar';\nexport default defineNdsRequestConfig({mode:'manual'});\n"
);
await writeFile(path.join(host, 'src/pages/Home.vue'), '<template><main>Candidate capability host</main></template>\n');
await run(host, ['exec', 'nds-api', 'pull']);
await run(host, ['exec', 'nds-api', 'apply']);
await copyFile(
  path.join(root, 'tests/fixtures/platform/platform-capability-client-v3.ts.txt'),
  path.join(host, 'capability-probe.ts')
);
await writeFile(
  path.join(host, 'tsconfig.capability.json'),
  JSON.stringify(
    {
      compilerOptions: {
        noEmit: true,
        strict: true,
        skipLibCheck: true,
        target: 'ES2022',
        module: 'ESNext',
        moduleResolution: 'Bundler',
        lib: ['ES2022', 'DOM', 'DOM.Iterable']
      },
      files: ['capability-probe.ts']
    },
    null,
    2
  ) + '\n'
);
await run(host, ['exec', 'tsc', '--project', 'tsconfig.capability.json']);
await run(host, ['typecheck']);
await run(host, ['build']);
const installed = await realpath(path.join(host, 'node_modules/quasar-app-extension-nds-request-api'));
assert.ok(installed.startsWith(host + path.sep));
const hash = b => createHash('sha256').update(b).digest('hex');
for (const [f, h] of Object.entries(artifact.hashes)) assert.equal(hash(await readFile(path.join(installed, f))), h);
await writeFile(
  path.join(base, 'protocol.json'),
  JSON.stringify(
    {
      output: '.workbuddy/platform-alpha9-installed-20261116',
      controlPort: 9561,
      streamPressure: true,
      clientOrigin: 'http://127.0.0.1:9570'
    },
    null,
    2
  ) + '\n'
);
await writeFile(
  path.join(base, 'prepare.json'),
  JSON.stringify(
    {
      date: '2026-11-16',
      node: process.version,
      sourceBaseline: baseline,
      resumedAfterTypecheck: resume,
      artifact,
      host,
      installed,
      commands,
      lock: hash(await readFile(path.join(host, 'pnpm-lock.yaml')))
    },
    null,
    2
  ) + '\n'
);
console.log(
  JSON.stringify({
    version: artifact.version,
    sha256: artifact.sha256,
    sourceBaseline: baseline,
    host,
    commands: commands.length
  })
);
