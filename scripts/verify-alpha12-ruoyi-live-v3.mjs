import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { once } from 'node:events';
import { copyFile, mkdir, readFile, readdir, realpath, symlink, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createRuoyiProxy } from './alpha12-ruoyi-live-proxy-v3.mjs';
import { auditClientTarball } from './distribution/audit.mjs';
import { localGitEnvironment } from './distribution/local-git-environment.mjs';
import {
  loadRuoyiConfig,
  freshRun,
  pnpmRun,
  readLaunchJarSha256,
  resolveRuoyiCandidate
} from './ruoyi-live-config-v3.mjs';
import { startRuoyi } from './ruoyi-live-backend-v3.mjs';
import { nativeIframeReporter, runReportedChrome } from './verification/host/native-iframe-browser-v3.mjs';

assert.equal(process.version, 'v22.22.2');
const runtime = await loadRuoyiConfig();
const candidate = resolveRuoyiCandidate(runtime);
const SOYBEAN_ENV_DEV = runtime.clientEnv;
const hash = bytes => createHash('sha256').update(bytes).digest('hex');

const installedHost = await realpath(runtime.installedHost);
assert.equal(hash(await readFile(candidate.tarballPath)), candidate.sha256);
const archive = await auditClientTarball(candidate.tarballPath, ['src/cli/bin.js', 'src/cli/generator.js']);
assert.equal(archive.sha256, candidate.sha256);
if (candidate.version) assert.equal(archive.version, candidate.version);
const installedPkg = await realpath(path.join(installedHost, 'node_modules/quasar-app-extension-nds-request-api'));
for (const [file, sha] of Object.entries(archive.hashes))
  assert.equal(hash(await readFile(path.join(installedPkg, file))), sha);

const base = await freshRun(runtime, 'api');
await mkdir(path.join(base, 'logs'));
const jarSha256 = await readLaunchJarSha256(runtime);
const backend = await startRuoyi(runtime, base);
let chrome;
let server;

try {
  let apiDocsText = '';
  for (let i = 0; i < 90; i++) {
    try {
      const res = await fetch(runtime.baseURL + '/v3/api-docs');
      if (res.ok) {
        apiDocsText = await res.text();
        break;
      }
    } catch {}
    await new Promise(r => setTimeout(r, 1000));
  }
  assert.ok(apiDocsText, 'Timed out waiting for ' + runtime.baseURL + '/v3/api-docs');
  const apiDocs = JSON.parse(apiDocsText);
  const opId = (p, m) => apiDocs.paths?.[p]?.[m]?.operationId;
  const opIds = [
    opId('/auth/code', 'get'),
    opId('/system/user/getInfo', 'get'),
    opId('/system/menu/getRouters', 'get'),
    opId('/auth/logout', 'post')
  ];
  assert.ok(opIds.every(Boolean), 'Missing expected RuoYi operationIds: ' + JSON.stringify(opIds));

  const host = path.join(base, 'Ruoyi live host with spaces');
  await mkdir(host);
  await copyFile(path.join(installedHost, '.gitattributes'), path.join(host, '.gitattributes'));
  await symlink(
    path.join(installedHost, 'node_modules'),
    path.join(host, 'node_modules'),
    process.platform === 'win32' ? 'junction' : 'dir'
  );
  await writeFile(path.join(host, 'package.json'), JSON.stringify({ type: 'module', private: true }));
  await writeFile(
    path.join(host, 'nds-api.config.json'),
    JSON.stringify({
      version: 1,
      sources: [
        {
          id: 'ruoyi',
          origin: 'ruoyi',
          spec: { type: 'url', url: runtime.baseURL + '/v3/api-docs' },
          output: 'src/api/ruoyi',
          include: { operationIds: opIds },
          grouping: { by: 'single' },
          operationAliases: {
            'GET /auth/code': 'getCaptcha',
            'GET /system/user/getInfo': 'getCurrentUser',
            'GET /system/menu/getRouters': 'getUserRouters',
            'POST /auth/logout': 'logoutUser'
          },
          operationPolicy: {
            'GET /auth/code': { auth: 'none', reason: 'Live verified public captcha endpoint' }
          }
        }
      ]
    })
  );
  execFileSync('git', ['init', '--initial-branch=acceptance'], { cwd: host, stdio: 'ignore' });
  const { env } = localGitEnvironment();
  const cmds = [];
  for (const args of [
    ['exec', 'nds-api', 'pull'],
    ['exec', 'nds-api', 'apply']
  ]) {
    const file = path.join(base, 'logs', String(cmds.length + 1) + '.log');
    const r = pnpmRun(args, { cwd: host, env, encoding: 'utf8', timeout: 180000 });
    await writeFile(file, String(r.stdout ?? '') + String(r.stderr ?? ''));
    assert.equal(r.status, 0, 'Command failed ' + args.join(' ') + ': ' + String(r.stderr ?? r.stdout ?? ''));
    cmds.push({ args, code: 0, file });
  }
  await copyFile('tests/fixtures/host/alpha12-ruoyi-live-client-v3.ts.txt', path.join(host, 'probe.ts'));
  const tscLog = path.join(base, 'logs', '3.log');
  const tsc = pnpmRun(
    [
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
    ],
    { cwd: host, env, encoding: 'utf8', timeout: 120000 }
  );
  await writeFile(tscLog, String(tsc.stdout ?? '') + String(tsc.stderr ?? ''));
  assert.equal(tsc.status, 0, 'tsc failed: ' + String(tsc.stdout ?? '') + String(tsc.stderr ?? ''));
  cmds.push({ args: ['tsc strict (skipLibCheck:false)'], code: 0, file: tscLog });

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
  const generated = {};
  async function walk(dir) {
    for (const e of await readdir(dir, { withFileTypes: true })) {
      const f = path.join(dir, e.name);
      if (e.isDirectory()) await walk(f);
      else generated[path.relative(host, f)] = hash(await readFile(f));
    }
  }
  await walk(path.join(host, 'src/api'));

  const reporter = nativeIframeReporter();
  const proxy = await createRuoyiProxy(SOYBEAN_ENV_DEV, bundle, reporter, runtime);
  server = proxy.server;
  const wireRequests = proxy.wireRequests;

  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const url = 'http://127.0.0.1:' + server.address().port + '/';
  const browserRes = await runReportedChrome(base, url, reporter, runtime.browser);
  const liveToken = proxy.getToken();
  const record = {
    version: '1.0',
    date: runtime.date ?? new Date().toISOString().slice(0, 10),
    platform: process.platform,
    arch: process.arch,
    node: process.version,
    candidateVersion: archive.version,
    archiveSha256: archive.sha256,
    modules: Object.keys(archive.hashes).length,
    backend: {
      mode: runtime.backendMode,
      jarSha256,
      owned: backend.owned,
      profile: runtime.backendMode === 'spawn' ? 'dev' : 'external-unverified',
      operationIds: opIds,
      specSha256: hash(Buffer.from(apiDocsText))
    },
    commands: cmds,
    generated,
    bundleSha256: hash(bundle),
    wireRequests,
    ...browserRes
  };
  assert.ok(!record.failure, record.failure);
  assert.equal(record.completed, true);
  assert.ok(!liveToken || !JSON.stringify(record).includes(liveToken), 'Raw token leaked into record!');
  await writeFile(path.join(base, 'result.json'), JSON.stringify(record, null, 2) + '\n');
  await writeFile(
    path.join(base, 'summary.txt'),
    [
      `date=${record.date} node=${record.node} archiveSha256=${record.archiveSha256}`,
      `browser=${record.browser} backendMode=${runtime.backendMode} jarSha256=${jarSha256 ?? 'unverified-external'} wireRequests=${wireRequests.length}`,
      `userName=${record.result.userName} roles=${record.result.rolesCount} perms=${record.result.permissionsCount} routers=${record.result.routersCount}`,
      `errors=${record.result.missingErr.errorCode},${record.result.badClientErr.errorCode},${record.result.revokedErr.errorCode} redaction=${record.result.redactionVerified}`
    ].join('\n') + '\n'
  );
  console.log(JSON.stringify({ browser: record.browser, wireRequests: wireRequests.length, result: record.result }));
} finally {
  await chrome?.stop();
  if (server?.listening) {
    server.closeAllConnections();
    await new Promise(r => server.close(r));
  }
  await backend.stop();
}
