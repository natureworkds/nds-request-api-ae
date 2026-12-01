import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { copyFile, mkdir, readFile, readdir, realpath, rm, symlink, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createBehaviorServer } from './alpha12-runtime-behavior-server-v3.mjs';
import { auditClientTarball } from './distribution/audit.mjs';
import { localGitEnvironment } from './distribution/local-git-environment.mjs';
import { nativeIframeReporter, runReportedChrome } from './native-iframe-browser-v3.mjs';

assert.equal(process.version, 'v22.22.2');
const ALPHA12_SHA = 'f612f3387fc3ec71e0f019d378a65e4eb35a06ca20f58908b4354fd931826590';
const hash = bytes => createHash('sha256').update(bytes).digest('hex');

const preparedSsr = JSON.parse(await readFile('.workbuddy/platform-alpha12-ssr-20261126/prepare.json', 'utf8'));
assert.equal(preparedSsr.artifact.version, '3.0.0-alpha.12');
const installedHost = await realpath(preparedSsr.host);
assert.equal(
  hash(await readFile(path.resolve('../nds-web-templ/vendor/nds-request-api-3.0.0-alpha.12.tgz'))),
  ALPHA12_SHA
);

const archive = await auditClientTarball(path.join(installedHost, 'vendor/request.tgz'), [
  'src/cli/bin.js',
  'src/cli/generator.js'
]);
assert.equal(archive.sha256, ALPHA12_SHA);
const installedPkg = await realpath(path.join(installedHost, 'node_modules/quasar-app-extension-nds-request-api'));
for (const [file, sha] of Object.entries(archive.hashes))
  assert.equal(hash(await readFile(path.join(installedPkg, file))), sha);

const base = path.resolve('.workbuddy/alpha12-runtime-behavior-20261201');
await rm(base, { recursive: true, force: true });
await mkdir(path.join(base, 'logs'), { recursive: true });
const host = path.join(base, 'Behavior host with spaces');
await mkdir(host);
await copyFile(path.join(installedHost, '.gitattributes'), path.join(host, '.gitattributes'));
await symlink(path.join(installedHost, 'node_modules'), path.join(host, 'node_modules'), 'dir');
await writeFile(path.join(host, 'package.json'), JSON.stringify({ type: 'module', private: true }));
await copyFile('tests/fixtures/alpha12-runtime-behavior-openapi-v3.json', path.join(host, 'api-spec.json'));
await writeFile(
  path.join(host, 'nds-api.config.json'),
  JSON.stringify({
    version: 1,
    sources: [
      {
        id: 'behavior',
        origin: 'backend',
        spec: { type: 'file', path: 'api-spec.json' },
        output: 'src/api/behavior',
        grouping: { by: 'single' },
        response: { unwrap: [{ when: { hasProperties: ['code', 'data'] }, path: '/data' }] }
      }
    ]
  })
);
execFileSync('git', ['init', '--initial-branch=acceptance'], { cwd: host, stdio: 'ignore' });
const { env, removedSitesConfigCount } = localGitEnvironment();

let step = 0;
async function command(args) {
  const file = path.join(base, 'logs', String(++step) + '.log');
  const res = spawnSync('pnpm', args, { cwd: host, env, encoding: 'utf8', timeout: 180000 });
  const text = String(res.stdout ?? '') + String(res.stderr ?? '');
  await writeFile(file, text);
  if (res.status !== 0) throw new Error('Command failed ' + args.join(' ') + ': ' + text);
  return { args, code: 0, file };
}

const record = {
  version: '1.0',
  date: '2026-12-01',
  node: process.version,
  archiveSha256: archive.sha256,
  modules: Object.keys(archive.hashes).length,
  removedSitesConfigCount,
  commands: [],
  generated: {}
};

for (const args of [
  ['exec', 'nds-api', 'pull'],
  ['exec', 'nds-api', 'apply']
])
  record.commands.push(await command(args));

await copyFile(
  'tests/fixtures/alpha12-runtime-behavior-auth-v3.ts.txt',
  path.join(host, 'alpha12-runtime-behavior-auth-v3.ts')
);
await copyFile('tests/fixtures/alpha12-runtime-behavior-client-v3.ts.txt', path.join(host, 'probe.ts'));
record.commands.push(
  await command([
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
  ])
);

const req = createRequire(await realpath(path.join(installedHost, 'node_modules/@quasar/app-vite/package.json')));
const { build } = await import(pathToFileURL(req.resolve('vite')).href);
await build({
  root: host,
  configFile: false,
  logLevel: 'error',
  build: {
    target: 'es2022',
    lib: { entry: path.join(host, 'probe.ts'), formats: ['es'], fileName: () => 'probe.js' },
    rollupOptions: { output: { inlineDynamicImports: true } }
  }
});

const bundle = await readFile(path.join(host, 'dist/probe.js'));
record.bundleSha256 = hash(bundle);
async function walk(dir) {
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) await walk(full);
    else record.generated[path.relative(host, full)] = hash(await readFile(full));
  }
}
await walk(path.join(host, 'src/api'));

const reporter = nativeIframeReporter();
const fixture = createBehaviorServer(bundle, reporter);
const server = createServer(fixture.handle);
server.on('upgrade', fixture.upgrade);

try {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const url = 'http://127.0.0.1:' + server.address().port + '/';
  Object.assign(record, await runReportedChrome(base, url, reporter));
  assert.ok(!record.failure, record.failure);
  assert.equal(record.completed, true);
  assert.equal(record.result.projectedId, 'a/b');
  assert.deepEqual(
    record.result.sseEvents.map(e => e.data),
    ['event-1', 'event-2']
  );
  assert.deepEqual(record.result.wsMessages, ['echo:hello-ws']);
} catch (error) {
  record.failure = record.failure ?? String(error);
  throw error;
} finally {
  record.wire = fixture.snapshot();
  fixture.close();
  server.closeAllConnections();
  if (server.listening) await new Promise(r => server.close(r));
  await writeFile(path.join(base, 'result.json'), JSON.stringify(record, null, 2) + '\n');
  const summaryLines = [
    `date=${record.date} node=${record.node} archiveSha256=${record.archiveSha256}`,
    `browser=${record.browser ?? 'unknown'} modules=${record.modules} bundleSha256=${record.bundleSha256}`,
    `totalHttp=${record.wire.totalHttp} sse=${record.wire.sseConnections} wsTickets=${record.wire.wsTickets} wsUpgrades=${record.wire.wsUpgrades}`,
    `activeHttp=${record.wire.activeHttp} activeSse=${record.wire.activeSse} activeWs=${record.wire.activeWs}`
  ];
  await writeFile(path.join(base, 'summary.txt'), summaryLines.join('\n') + '\n');
}
assert.equal(record.wire.activeHttp, 0);
assert.equal(record.wire.activeSse, 0);
assert.equal(record.wire.activeWs, 0);
console.log(JSON.stringify({ browser: record.browser, wire: record.wire }));
