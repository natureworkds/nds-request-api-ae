import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFile, mkdir, readFile, readdir, realpath, rm, symlink, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { auditClientTarball } from './distribution/audit.mjs';
import { localGitEnvironment } from './distribution/local-git-environment.mjs';

assert.equal(process.version, 'v22.22.2');
const ALPHA12_SHA = 'f612f3387fc3ec71e0f019d378a65e4eb35a06ca20f58908b4354fd931826590';
const preparedSsr = JSON.parse(await readFile('.workbuddy/platform-alpha12-ssr-20261126/prepare.json', 'utf8'));
assert.equal(preparedSsr.artifact.version, '3.0.0-alpha.12');
const installedHost = await realpath(preparedSsr.host);
const hash = bytes => createHash('sha256').update(bytes).digest('hex');

const vendorArchive = path.resolve('../nds-web-templ/vendor/nds-request-api-3.0.0-alpha.12.tgz');
assert.equal(hash(await readFile(vendorArchive)), ALPHA12_SHA);

const archive = await auditClientTarball(path.join(installedHost, 'vendor/request.tgz'), [
  'src/cli/bin.js',
  'src/cli/generator.js'
]);
assert.equal(archive.sha256, ALPHA12_SHA);
for (const [file, sha] of Object.entries(archive.hashes))
  assert.equal(
    hash(await readFile(path.join(installedHost, 'node_modules/quasar-app-extension-nds-request-api', file))),
    sha
  );

const base = path.resolve('.workbuddy/platform-alpha12-responses-20261201');
await rm(base, { recursive: true, force: true });
await mkdir(base, { recursive: true });
const host = path.join(base, 'Response host with spaces');
await mkdir(host);
await copyFile(path.join(installedHost, '.gitattributes'), path.join(host, '.gitattributes'));
await symlink(path.join(installedHost, 'node_modules'), path.join(host, 'node_modules'), 'dir');
await writeFile(path.join(host, 'package.json'), JSON.stringify({ type: 'module', private: true }));
await copyFile('tests/fixtures/platform-responses-openapi-v3.json', path.join(host, 'api-spec.json'));
await writeFile(
  path.join(host, 'nds-api.config.json'),
  JSON.stringify({
    version: 1,
    sources: [
      {
        id: 'responses',
        origin: 'backend',
        spec: { type: 'file', path: 'api-spec.json' },
        output: 'src/api/responses',
        grouping: { by: 'single' }
      }
    ]
  })
);
execFileSync('git', ['init', '--initial-branch=acceptance'], { cwd: host, stdio: 'ignore' });
const { env, removedSitesConfigCount } = localGitEnvironment();
await mkdir(path.join(base, 'logs'));
let commandNumber = 0;

async function command(cwd, args) {
  const file = path.join(base, 'logs', String(++commandNumber) + '.log');
  const res = spawnSync('pnpm', args, { cwd, env, encoding: 'utf8', timeout: 180000 });
  const text = String(res.stdout ?? '') + String(res.stderr ?? '');
  await writeFile(file, text);
  if (res.status !== 0) {
    throw new Error('Command failed ' + args.join(' ') + ' (exit ' + res.status + '): ' + text);
  }
  return { code: 0, file };
}

const record = {
  version: '1.0',
  date: '2026-12-01',
  archiveSha256: archive.sha256,
  removedSitesConfigCount,
  installedHost,
  host,
  commands: []
};

try {
  for (const args of [
    ['exec', 'nds-api', 'pull'],
    ['exec', 'nds-api', 'apply']
  ]) {
    const result = await command(host, args);
    record.commands.push({ args, code: result.code, log: result.file });
  }
  await copyFile('tests/fixtures/platform-responses-client-v3.ts.txt', path.join(host, 'probe.ts'));
  const result = await command(host, [
    'exec',
    'tsc',
    '--noEmit',
    '--strict',
    '--target',
    'ES2022',
    '--module',
    'ESNext',
    '--moduleResolution',
    'Bundler',
    '--lib',
    'ES2022,DOM,DOM.Iterable',
    'probe.ts'
  ]);
  record.commands.push({ args: ['tsc strict (skipLibCheck:false)'], code: result.code, log: result.file });

  const req = createRequire(await realpath(path.join(installedHost, 'node_modules/@quasar/app-vite/package.json')));
  const { build } = await import(pathToFileURL(req.resolve('vite')).href);
  await build({
    root: host,
    configFile: false,
    logLevel: 'warn',
    build: {
      target: 'es2022',
      lib: { entry: path.join(host, 'probe.ts'), formats: ['es'], fileName: () => 'probe.js' },
      rollupOptions: { output: { inlineDynamicImports: true } }
    }
  });

  record.bundleSha256 = hash(await readFile(path.join(host, 'dist/probe.js')));
  record.specSha256 = hash(await readFile(path.join(host, 'api-spec.json')));
  record.generated = {};
  async function visit(dir) {
    for (const file of await readdir(dir, { withFileTypes: true })) {
      const full = path.join(dir, file.name);
      if (file.isDirectory()) await visit(full);
      else record.generated[path.relative(host, full)] = hash(await readFile(full));
    }
  }
  await visit(path.join(host, 'src/api'));
  record.completed = true;
} catch (error) {
  record.failure = String(error);
  throw error;
} finally {
  await writeFile(path.join(base, 'prepare.json'), JSON.stringify(record, null, 2) + '\n');
}
console.log(JSON.stringify({ prepare: path.join(base, 'prepare.json'), bundleSha256: record.bundleSha256 }));
