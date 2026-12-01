import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { copyFile, mkdir, readFile, readdir, realpath, rm, symlink, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createRuoyiProxy } from './alpha12-ruoyi-live-proxy-v3.mjs';
import { auditClientTarball } from './distribution/audit.mjs';
import { localGitEnvironment } from './distribution/local-git-environment.mjs';
import { nativeIframeReporter, runReportedChrome } from './native-iframe-browser-v3.mjs';

assert.equal(process.version, 'v22.22.2');
const ALPHA12_SHA = 'f612f3387fc3ec71e0f019d378a65e4eb35a06ca20f58908b4354fd931826590';
const RUOYI_JAR = '/Users/bobliuhuan/coding/ruoyi-migrate-study/RuoYi-Vue-Plus/ruoyi-admin/target/ruoyi-admin.jar';
const JAVA_BIN = '/Users/bobliuhuan/.sdkman/candidates/java/21.0.10-tem/bin/java';
const SOYBEAN_ENV_DEV = '/Users/bobliuhuan/coding/ruoyi-migrate-study/ruoyi-plus-soybean/.env.dev';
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

const base = path.resolve('.workbuddy/alpha12-ruoyi-live-20261201');
await rm(base, { recursive: true, force: true });
await mkdir(path.join(base, 'logs'), { recursive: true });
const backendLog = path.join(base, 'ruoyi-backend.log');
const backendOut = await import('node:fs').then(fs => fs.createWriteStream(backendLog));
const jarSha256 = hash(await readFile(RUOYI_JAR));

const backend = spawn(JAVA_BIN, ['-jar', RUOYI_JAR, '--spring.profiles.active=dev', '--captcha.enable=false'], {
  cwd: path.dirname(RUOYI_JAR),
  stdio: ['ignore', backendOut, backendOut]
});
let chrome;
let server;

try {
  let apiDocsText = '';
  for (let i = 0; i < 90; i++) {
    if (backend.exitCode !== null) throw new Error('RuoYi backend exited early with code ' + backend.exitCode);
    try {
      const res = await fetch('http://127.0.0.1:8080/v3/api-docs');
      if (res.ok) {
        apiDocsText = await res.text();
        break;
      }
    } catch {}
    await new Promise(r => setTimeout(r, 1000));
  }
  assert.ok(apiDocsText, 'Timed out waiting for http://127.0.0.1:8080/v3/api-docs');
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
  await symlink(path.join(installedHost, 'node_modules'), path.join(host, 'node_modules'), 'dir');
  await writeFile(path.join(host, 'package.json'), JSON.stringify({ type: 'module', private: true }));
  await writeFile(
    path.join(host, 'nds-api.config.json'),
    JSON.stringify({
      version: 1,
      sources: [
        {
          id: 'ruoyi',
          origin: 'ruoyi',
          spec: { type: 'url', url: 'http://127.0.0.1:8080/v3/api-docs' },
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
    const r = spawnSync('pnpm', args, { cwd: host, env, encoding: 'utf8', timeout: 180000 });
    await writeFile(file, String(r.stdout ?? '') + String(r.stderr ?? ''));
    assert.equal(r.status, 0, 'Command failed ' + args.join(' ') + ': ' + String(r.stderr ?? r.stdout ?? ''));
    cmds.push({ args, code: 0, file });
  }
  await copyFile('tests/fixtures/alpha12-ruoyi-live-client-v3.ts.txt', path.join(host, 'probe.ts'));
  const tscLog = path.join(base, 'logs', '3.log');
  const tsc = spawnSync(
    'pnpm',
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
  const proxy = await createRuoyiProxy(SOYBEAN_ENV_DEV, bundle, reporter);
  server = proxy.server;
  const wireRequests = proxy.wireRequests;

  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const url = 'http://127.0.0.1:' + server.address().port + '/';
  const browserRes = await runReportedChrome(base, url, reporter);
  const liveToken = proxy.getToken();
  const record = {
    version: '1.0',
    date: '2026-12-01',
    node: process.version,
    archiveSha256: archive.sha256,
    modules: Object.keys(archive.hashes).length,
    backend: { jarSha256, profile: 'dev', operationIds: opIds, specSha256: hash(Buffer.from(apiDocsText)) },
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
      `browser=${record.browser} jarSha256=${jarSha256} wireRequests=${wireRequests.length}`,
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
  if (backend.exitCode === null) {
    backend.kill('SIGTERM');
    await Promise.race([once(backend, 'close'), new Promise(r => setTimeout(r, 10000))]);
    if (backend.exitCode === null) backend.kill('SIGKILL');
  }
  backendOut.end();
}
