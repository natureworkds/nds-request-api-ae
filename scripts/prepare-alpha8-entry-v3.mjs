import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile, copyFile, symlink, realpath } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { auditTarball } from './distribution/audit.mjs';

assert.equal(process.versions.node, '22.22.2');
const root = path.resolve(import.meta.dirname, '..');
const profile = process.argv[3] ? JSON.parse(await readFile(process.argv[3], 'utf8')) : {};
const host = path.resolve(root, profile.hostOutput ?? '.workbuddy/dev16-alpha8-entry-host-20261116');
assert.ok(host.startsWith(path.join(root, '.workbuddy') + path.sep));
const templ = path.resolve(process.argv[2]);
const candidate = profile.candidate ?? {
  tarball: 'vendor/nds-request-api-3.0.0-alpha.8.tgz',
  sha256: '64d10ecb4776d363a10308613d741537810850e276d4b5a92689400e597e1499'
};
assert.match(candidate.tarball, /^vendor\/[a-zA-Z0-9._-]+\.tgz$/u);
const modules = candidate.auditAllClientModules
  ? (await auditTarball(path.join(templ, candidate.tarball))).files
      .filter(f => /^package\/dist\/client\/.*\.js$/u.test(f))
      .map(f => f.slice(8))
  : ['dist/client/core/request.js', 'dist/client/core/response.js', 'dist/client/version.js'];
const archive = await auditTarball(path.join(templ, candidate.tarball), modules);
assert.equal(archive.sha256, candidate.sha256);
const installed = await realpath(path.join(templ, 'node_modules/quasar-app-extension-nds-request-api'));
assert.ok(installed.startsWith((await realpath(templ)) + path.sep));
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
for (const [f, h] of Object.entries(archive.hashes)) assert.equal(hash(await readFile(path.join(installed, f))), h);
await mkdir(host);
await mkdir(path.join(host, 'vendor'));
await copyFile(archive.file, path.join(host, candidate.tarball));
await symlink(path.join(templ, 'node_modules'), path.join(host, 'node_modules'), 'dir');
await writeFile(path.join(host, 'package.json'), '{"type":"module"}\n');
await writeFile(path.join(host, '.gitattributes'), '*.ts text eol=lf\n*.json text eol=lf\n');
const input = {};
for (const f of ['openapi.json', 'demo.openapi.json', 'nds-api.config.json']) {
  const bytes = await readFile(path.join(root, profile.inputDirectory ?? '.workbuddy/dev16-large-20261109', f));
  await writeFile(path.join(host, f), bytes);
  input[f] = hash(bytes);
}
const spec = JSON.parse(await readFile(path.join(host, 'openapi.json'), 'utf8'));
assert.equal(Object.keys(spec.paths).length, 288);
assert.equal(
  Object.values(spec.paths).reduce(
    (n, p) =>
      n +
      Object.keys(p).filter(k => ['get', 'post', 'put', 'patch', 'delete', 'head', 'options', 'trace'].includes(k))
        .length,
    0
  ),
  313
);
const commands = [];
for (const mode of ['pull', 'apply']) {
  const args = ['node_modules/quasar-app-extension-nds-request-api/src/cli/bin.js', mode];
  const stdout = execFileSync(process.execPath, args, {
    cwd: host,
    encoding: 'utf8',
    timeout: 180000,
    maxBuffer: 8 * 1024 * 1024
  });
  commands.push({ args, stdout, exitCode: 0 });
}
await copyFile(path.join(root, 'tests/fixtures/profile-entry-full-types-v3.ts.txt'), path.join(host, 'consumer.ts'));
const args = [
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
  'consumer.ts'
];
commands.push({
  args,
  stdout: execFileSync(process.execPath, args, { cwd: host, encoding: 'utf8', timeout: 180000 }),
  exitCode: 0
});
await writeFile(
  path.join(host, 'prepare.json'),
  JSON.stringify(
    {
      date: profile.date ?? '2026-11-16',
      sha256: archive.sha256,
      installed,
      criticalHashes: archive.hashes,
      input,
      commands
    },
    null,
    2
  ) + '\n'
);
console.log(JSON.stringify({ host, sha256: archive.sha256, paths: 288, operations: 313, commands: commands.length }));
