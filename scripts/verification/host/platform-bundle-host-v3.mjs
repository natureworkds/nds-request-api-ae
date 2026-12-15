import assert from 'node:assert/strict';
import { mkdir, writeFile, readFile, copyFile, cp, realpath, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import path from 'node:path';
import { command } from '../../distribution/rebuild-process.mjs';
export async function installBundleHost(folder, prep, logs, options = {}) {
  const hash = b => createHash('sha256').update(b).digest('hex');
  await mkdir(path.join(folder, 'vendor'));
  await copyFile(prep.artifact.file, path.join(folder, 'vendor/request.tgz'));
  const pkg = JSON.parse(await readFile(path.join(prep.host, 'package.json'), 'utf8'));
  pkg.name = path.basename(folder);
  delete pkg.scripts;
  await writeFile(path.join(folder, 'package.json'), JSON.stringify(pkg, null, 2) + '\n');
  await copyFile(path.join(prep.host, 'pnpm-lock.yaml'), path.join(folder, 'pnpm-lock.yaml'));
  await cp(path.join(prep.host, 'patches'), path.join(folder, 'patches'), { recursive: true });
  await copyFile(path.join(prep.host, 'pnpm-workspace.yaml'), path.join(folder, 'pnpm-workspace.yaml'));
  await copyFile(path.join(prep.host, 'api-spec.json'), path.join(folder, 'api-spec.json'));
  await copyFile(path.join(prep.host, 'nds-api.config.json'), path.join(folder, 'nds-api.config.json'));
  await copyFile(path.join(prep.host, '.gitattributes'), path.join(folder, '.gitattributes'));
  const commands = [];
  for (const args of [
    [
      'install',
      options.frozenLockfile === false ? '--no-frozen-lockfile' : '--frozen-lockfile',
      ...(options.offline ? ['--offline'] : [])
    ],
    ['exec', 'nds-api', 'pull'],
    ['exec', 'nds-api', 'apply']
  ]) {
    const r = await command(folder, args, logs);
    commands.push({ args, code: r.code, file: r.file });
  }
  const installed = await realpath(path.join(folder, 'node_modules/quasar-app-extension-nds-request-api'));
  assert.ok(installed.startsWith(path.join(folder, 'node_modules') + path.sep));
  for (const [file, digest] of Object.entries(prep.artifact.hashes))
    assert.equal(hash(await readFile(path.join(installed, file))), digest);
  assert.equal(hash(await readFile(path.join(folder, 'vendor/request.tgz'))), prep.artifact.sha256);
  const generated = {};
  async function visit(dir) {
    for (const item of await readdir(dir, { withFileTypes: true })) {
      const p = path.join(dir, item.name);
      if (item.isDirectory()) await visit(p);
      else generated[path.relative(folder, p)] = hash(await readFile(p));
    }
  }
  await visit(path.join(folder, 'src/api'));
  const q = await realpath(path.join(folder, 'node_modules/@quasar/app-vite/package.json'));
  const viteEntry = createRequire(q).resolve('vite');
  const vite = JSON.parse(await readFile(createRequire(q).resolve('vite/package.json'), 'utf8')).version;
  return {
    folder,
    installed,
    commands,
    generated,
    viteEntry,
    inputSha256: hash(await readFile(path.join(folder, 'api-spec.json'))),
    lockSha256: hash(await readFile(path.join(folder, 'pnpm-lock.yaml'))),
    vite
  };
}
