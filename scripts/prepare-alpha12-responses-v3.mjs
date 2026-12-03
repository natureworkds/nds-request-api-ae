import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFile, mkdir, readFile, readdir, realpath, symlink, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { auditClientTarball } from './distribution/audit.mjs';
import { localGitEnvironment } from './distribution/local-git-environment.mjs';
import { selectMatrixCandidate } from './resource-matrix-candidate-v3.mjs';

assert.equal(process.version, 'v22.22.2');
const preparedSsr = JSON.parse(
  await readFile(process.argv[2] ?? '.workbuddy/platform-alpha12-ssr-20261126/prepare.json', 'utf8')
);
const candidate = selectMatrixCandidate(preparedSsr.artifact.version.replace('3.0.0-', ''));
const installedHost = await realpath(preparedSsr.host);
const hash = bytes => createHash('sha256').update(bytes).digest('hex');

const vendorArchive = preparedSsr.artifact.file;
assert.equal(hash(await readFile(vendorArchive)), candidate.sha256);

const archive = await auditClientTarball(path.join(installedHost, 'vendor/request.tgz'), [
  'src/cli/bin.js',
  'src/cli/generator.js'
]);
assert.equal(archive.sha256, candidate.sha256);
for (const [file, sha] of Object.entries(archive.hashes))
  assert.equal(
    hash(await readFile(path.join(installedHost, 'node_modules/quasar-app-extension-nds-request-api', file))),
    sha
  );

const base = path.resolve(process.argv[3] ?? '.workbuddy/platform-alpha12-responses-20261201');
assert.ok(base.startsWith(path.resolve('.workbuddy') + path.sep));
await mkdir(base);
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
  assert.ok(process.env.npm_execpath?.endsWith('pnpm.cjs'), 'Run with pnpm');
  const res = spawnSync(process.execPath, [process.env.npm_execpath, ...args], {
    cwd,
    env,
    encoding: 'utf8',
    timeout: 180000
  });
  const text = String(res.stdout ?? '') + String(res.stderr ?? '');
  await writeFile(file, text);
  if (res.status !== 0) {
    throw new Error('Command failed ' + args.join(' ') + ' (exit ' + res.status + '): ' + text);
  }
  return { code: 0, file };
}

const record = {
  version: '1.0',
  date: new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Shanghai' }).format(new Date()),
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
