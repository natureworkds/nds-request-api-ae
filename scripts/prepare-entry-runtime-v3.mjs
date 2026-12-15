import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile, symlink, copyFile, realpath } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
import path from 'node:path';
import { entryRuntimeSpec } from '../tests/fixtures/resources/cases/entry-runtime-spec-v3.mjs';
import { auditTarball } from './distribution/audit.mjs';

assert.equal(process.versions.node, '22.22.2');
const root = path.resolve(import.meta.dirname, '..');
const profile = process.argv[3]
  ? JSON.parse(await readFile(path.resolve(process.argv[3]), 'utf8'))
  : {
      output: '.workbuddy/dev16-runtime-20261109',
      sources: [{ id: 'sample', origin: 'backend' }],
      fixtures: { 'entry.ts': 'entry-runtime-browser-v3.ts.txt', 'resources.ts': 'entry-runtime-resources-v3.ts.txt' }
    };
const base = path.resolve(root, profile.output);
assert.ok(base.startsWith(path.join(root, '.workbuddy') + path.sep));
assert.ok(profile.sources.length > 0);
for (const source of profile.sources)
  for (const key of ['id', 'origin']) assert.match(source[key], /^[a-z][a-z0-9]*$/u);
for (const [file, fixture] of Object.entries(profile.fixtures)) {
  assert.match(file, /^[a-z-]+\.ts$/u);
  assert.match(fixture, /^[a-z0-9-]+\.ts\.txt$/u);
}
const host = path.resolve(process.argv[2]);
const hash = value => createHash('sha256').update(value).digest('hex');
const candidate = profile.candidate ?? {
  version: '3.0.0-alpha.7',
  sha256: 'bcb193e88e369fad6a0bce87ea2ba466a6c74c7270926b0c5cc521efba0a5328',
  tarball: 'vendor/nds-request-api-3.0.0-alpha.7.tgz'
};
assert.match(candidate.tarball, /^vendor\/[a-zA-Z0-9._-]+\.tgz$/u);
assert.match(candidate.sha256, /^[a-f0-9]{64}$/u);
const critical = candidate.auditAllClientModules
  ? (await auditTarball(path.join(host, candidate.tarball))).files
      .filter(file => /^package\/dist\/client\/.*\.js$/u.test(file))
      .map(file => file.slice('package/'.length))
  : ['dist/client/core/response.js', 'dist/client/core/request.js', 'dist/client/version.js'];
const artifact = await auditTarball(path.join(host, candidate.tarball), critical);
const { sha256 } = artifact;
assert.equal(sha256, candidate.sha256);
assert.equal(artifact.version, candidate.version);
const installed = await realpath(path.join(host, 'node_modules/quasar-app-extension-nds-request-api'));
assert.ok(installed.startsWith((await realpath(host)) + path.sep));
assert.equal(JSON.parse(await readFile(path.join(installed, 'package.json'), 'utf8')).version, candidate.version);
for (const [file, expected] of Object.entries(artifact.hashes))
  assert.equal(hash(await readFile(path.join(installed, file))), expected, 'Installed/tarball mismatch: ' + file);
await mkdir(base, { recursive: true });
await symlink(path.join(host, 'node_modules'), path.join(base, 'node_modules'), 'dir').catch(error => {
  if (error.code !== 'EEXIST') throw error;
});
assert.equal(await realpath(path.join(base, 'node_modules')), await realpath(path.join(host, 'node_modules')));
await writeFile(path.join(base, 'package.json'), '{"type":"module"}\n');
await writeFile(path.join(base, '.gitattributes'), '*.ts text eol=lf\n*.json text eol=lf\n');
await writeFile(
  path.join(base, 'spec.json'),
  JSON.stringify(entryRuntimeSpec({ retryState: profile.retryState === true }), null, 2) + '\n'
);
await writeFile(
  path.join(base, 'nds-api.config.json'),
  JSON.stringify(
    {
      version: 1,
      sources: profile.sources.map(source => ({
        ...source,
        output: 'src/api/' + source.id,
        spec: { type: 'file', path: 'spec.json' }
      }))
    },
    null,
    2
  ) + '\n'
);
const logs = [];
const bin = 'node_modules/quasar-app-extension-nds-request-api/src/cli/bin.js';
for (const command of ['pull', 'apply']) {
  const stdout = execFileSync(process.execPath, [bin, command], { cwd: base, encoding: 'utf8', timeout: 90000 });
  logs.push({ command: ['node', bin, command], exitCode: 0, stdout });
}
for (const [file, fixture] of Object.entries(profile.fixtures))
  await copyFile(path.join(root, 'tests/fixtures/resources/cases', fixture), path.join(base, file));
const typeArgs = [
  'node_modules/typescript/bin/tsc',
  '--noEmit',
  '--strict',
  '--skipLibCheck',
  '--target',
  'ES2022',
  '--module',
  'ESNext',
  '--moduleResolution',
  'Bundler',
  '--lib',
  'ES2022,DOM,DOM.Iterable',
  ...Object.keys(profile.fixtures)
];
logs.push({
  command: ['node', ...typeArgs],
  exitCode: 0,
  stdout: execFileSync(process.execPath, typeArgs, { cwd: base, encoding: 'utf8' })
});
await writeFile(
  path.join(base, 'index.html'),
  '<html><body><p id="status">loading</p><button id="run">Run checks</button><pre id="result"></pre><script type="module" src="/entry.ts"></script></body></html>'
);
let viteEntry = path.join(host, 'node_modules/vite/dist/node/index.js');
try {
  viteEntry = await realpath(viteEntry);
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
  const quasarPackage = await realpath(path.join(host, 'node_modules/@quasar/app-vite/package.json'));
  viteEntry = createRequire(quasarPackage).resolve('vite');
}
assert.ok(viteEntry.startsWith((await realpath(host)) + path.sep));
const { build } = await import(pathToFileURL(viteEntry).href);
await build({
  root: base,
  configFile: false,
  logLevel: 'warn',
  build: { target: 'es2022', minify: true, manifest: true }
});
await writeFile(
  path.join(base, 'prepare.json'),
  JSON.stringify(
    {
      version: 2,
      date: profile.date ?? '2026-11-09',
      sha256,
      candidate: { ...candidate, installed, criticalHashes: artifact.hashes },
      buildTool: { entry: path.relative(host, viteEntry) },
      node: process.version,
      profile,
      logs,
      source: hash(await readFile(path.join(base, 'spec.json'))),
      generated: Object.fromEntries(
        await Promise.all(
          profile.sources.map(async source => [
            source.id,
            hash(await readFile(path.join(base, 'src/api', source.id, source.id + '.ts')))
          ])
        )
      ),
      fixtures: Object.fromEntries(
        await Promise.all(
          Object.values(profile.fixtures).map(async file => [
            file,
            hash(await readFile(path.join(root, 'tests/fixtures/resources/cases', file)))
          ])
        )
      )
    },
    null,
    2
  ) + '\n'
);
console.log(JSON.stringify({ base, sha256, commands: logs.length, production: true }));
