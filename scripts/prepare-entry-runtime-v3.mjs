import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile, symlink, copyFile, realpath } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import { entryRuntimeSpec } from '../tests/fixtures/entry-runtime-spec-v3.mjs';
import { auditTarball } from './distribution/audit.mjs';

assert.equal(process.versions.node, '22.22.2');
const root = path.resolve(import.meta.dirname, '..');
const base = path.join(root, '.workbuddy/dev16-runtime-20261109');
const host = path.resolve(process.argv[2]);
const hash = value => createHash('sha256').update(value).digest('hex');
const { sha256 } = await auditTarball(path.join(host, 'vendor/nds-request-api-3.0.0-alpha.7.tgz'));
assert.equal(sha256, 'bcb193e88e369fad6a0bce87ea2ba466a6c74c7270926b0c5cc521efba0a5328');
await mkdir(base, { recursive: true });
await symlink(path.join(host, 'node_modules'), path.join(base, 'node_modules'), 'dir').catch(error => {
  if (error.code !== 'EEXIST') throw error;
});
assert.equal(await realpath(path.join(base, 'node_modules')), await realpath(path.join(host, 'node_modules')));
await writeFile(path.join(base, 'package.json'), '{"type":"module"}\n');
await writeFile(path.join(base, '.gitattributes'), '*.ts text eol=lf\n*.json text eol=lf\n');
await writeFile(path.join(base, 'spec.json'), JSON.stringify(entryRuntimeSpec(), null, 2) + '\n');
await writeFile(
  path.join(base, 'nds-api.config.json'),
  JSON.stringify(
    {
      version: 1,
      sources: [
        { id: 'sample', origin: 'backend', output: 'src/api/sample', spec: { type: 'file', path: 'spec.json' } }
      ]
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
for (const file of ['entry-runtime-browser-v3.ts.txt', 'entry-runtime-resources-v3.ts.txt'])
  await copyFile(
    path.join(root, 'tests/fixtures', file),
    path.join(base, file.includes('resources') ? 'resources.ts' : 'entry.ts')
  );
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
  'entry.ts',
  'resources.ts'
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
const { build } = await import(pathToFileURL(path.join(host, 'node_modules/vite/dist/node/index.js')).href);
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
      version: 1,
      date: '2026-11-09',
      sha256,
      node: process.version,
      logs,
      source: hash(await readFile(path.join(base, 'spec.json'))),
      generated: hash(await readFile(path.join(base, 'src/api/sample/sample.ts'))),
      fixtures: Object.fromEntries(
        await Promise.all(
          ['entry-runtime-browser-v3.ts.txt', 'entry-runtime-resources-v3.ts.txt'].map(async file => [
            file,
            hash(await readFile(path.join(root, 'tests/fixtures', file)))
          ])
        )
      )
    },
    null,
    2
  ) + '\n'
);
console.log(JSON.stringify({ base, sha256, commands: logs.length, production: true }));
