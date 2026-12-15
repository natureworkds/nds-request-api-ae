import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtemp, mkdir, readFile, writeFile, copyFile, symlink, realpath, readdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import { localGitEnvironment } from './distribution/local-git-environment.mjs';
import { pnpm } from './distribution/process.mjs';
import { auditClientTarball } from './distribution/audit.mjs';

assert.equal(process.version, 'v22.22.2');
const installedHost = await realpath(process.argv[2]);
const archive = await auditClientTarball(path.join(installedHost, 'vendor/request.tgz'), [
  'src/cli/bin.js',
  'src/cli/generator.js'
]);
const candidate = process.argv[3] ?? 'alpha.11';
const { selectMatrixCandidate } = await import('./verification/resources/resource-matrix-candidate-v3.mjs');
assert.equal(archive.sha256, selectMatrixCandidate(candidate).sha256);
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
for (const [file, sha] of Object.entries(archive.hashes))
  assert.equal(
    hash(await readFile(path.join(installedHost, 'node_modules/quasar-app-extension-nds-request-api', file))),
    sha
  );
const base = await mkdtemp(path.resolve('.workbuddy/platform-responses-'));
console.log(base);
const host = path.join(base, 'Response host with spaces');
await mkdir(host);
await copyFile(path.join(installedHost, '.gitattributes'), path.join(host, '.gitattributes'));
await symlink(
  path.join(installedHost, 'node_modules'),
  path.join(host, 'node_modules'),
  process.platform === 'win32' ? 'junction' : 'dir'
);
await writeFile(path.join(host, 'package.json'), JSON.stringify({ type: 'module', private: true }));
await copyFile('tests/fixtures/platform/platform-responses-openapi-v3.json', path.join(host, 'api-spec.json'));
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
const { env, removedSitesConfigCount: injected } = localGitEnvironment();
await mkdir(path.join(base, 'logs'));
let commandNumber = 0;
async function command(cwd, args) {
  const file = path.join(base, 'logs', String(++commandNumber) + '.log');
  try {
    const text = execFileSync(process.execPath, [pnpm, ...args], { cwd, env, encoding: 'utf8', timeout: 180000 });
    await writeFile(file, text);
    return { code: 0, file };
  } catch (error) {
    await writeFile(file, String(error.stdout ?? '') + String(error.stderr ?? ''));
    throw new Error(
      'Command failed ' + args.join(' ') + ': ' + String(error.stdout ?? '') + String(error.stderr ?? '')
    );
  }
}
const record = {
  version: '1.0',
  date: new Date().toISOString().slice(0, 10),
  archiveSha256: archive.sha256,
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
  await copyFile('tests/fixtures/platform/platform-responses-client-v3.ts.txt', path.join(host, 'probe.ts'));
  const result = await command(
    host,
    [
      'exec',
      'tsc',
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
      'probe.ts'
    ],
    path.join(base, 'logs')
  );
  record.commands.push({ args: ['tsc strict'], code: result.code, log: result.file });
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
console.log('Generated, strict types and production build complete');
