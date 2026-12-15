import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const base = '.workbuddy/windows-migration';
const json = async p => JSON.parse(await readFile(p, 'utf8'));
const digest = async p =>
  createHash('sha256')
    .update(await readFile(p))
    .digest('hex');
const pkg = await json(base + '/final-package.json');
assert.equal(await digest(pkg.archive), pkg.sha256);
const pointers = await json(base + '/final-test-pointer.json');
const privateProfile = await json(pointers.config);
const java = spawnSync(privateProfile.java, ['-version'], { encoding: 'utf8' });
assert.equal(java.status, 0);
const javaVersion = (java.stderr + java.stdout).split(/\r?\n/u)[0];
const api = await json(path.join(pointers.api, 'result.json'));
const templ = await json(path.join(pointers.templ, 'result.json'));
const database = await json(base + '/database-validation.private.json');
const candidate = 'f612f3387fc3ec71e0f019d378a65e4eb35a06ca20f58908b4354fd931826590';
for (const record of [api, templ]) {
  assert.equal(record.completed, true);
  assert.equal(record.archiveSha256, candidate);
  assert.ok(!/eyJ[A-Za-z0-9_-]{10,}\./u.test(JSON.stringify(record)));
}
assert.equal(api.backend.jarSha256, pkg.jarSha256);
assert.equal(templ.jarSha256, pkg.jarSha256);
assert.equal(api.result.redactionVerified, true);
assert.equal(api.result.userName, 'admin');
assert.equal(api.result.revokedErr.errorCode, 'AUTH_REJECTED');
assert.ok(database.coreAndUtf8Equal && database.duplicateRestoreRejected);
const ui = {};
for (const [name, record] of Object.entries(templ.uis)) {
  assert.equal(record.validWire.businessCode, 200);
  assert.equal(record.revokedJson.errorCode, 'AUTH_REJECTED');
  ui[name] = { http: record.wireRequests.length, validBusinessCode: 200, revoked: 'AUTH_REJECTED' };
}
const files = {};
for (const file of [
  'scripts/ruoyi-live-config-v3.mjs',
  'scripts/cdp-profile-v3.mjs',
  'scripts/ruoyi-live-backend-v3.mjs',
  'scripts/verify-alpha12-ruoyi-live-v3.mjs',
  'scripts/verify-alpha12-templ-ruoyi-live-v3.mjs',
  'scripts/alpha12-templ-ruoyi-helper-v3.mjs',
  'scripts/alpha12-ruoyi-live-proxy-v3.mjs',
  'scripts/build-ruoyi-windows-handoff-v3.mjs',
  'scripts/restore-ruoyi-database-v3.mjs',
  'scripts/ruoyi-windows-setup.ps1',
  'scripts/ruoyi-windows-verify.ps1',
  'scripts/ruoyi-windows-start.ps1',
  'tests/integration/ruoyi-handoff-v3.test.mjs',
  'docs/development/ruoyi-live-config.example.json',
  'docs/verification/ruoyi-windows-migration.md'
])
  files[file] = await digest(file);
const record = {
  version: '1.0',
  date: '2026-12-01',
  candidate,
  package: {
    name: path.basename(pkg.archive),
    sha256: pkg.sha256,
    bytes: (await readFile(pkg.archive)).length,
    payloadFiles: pkg.files,
    zipEntries: pkg.zipEntries,
    jarSha256: pkg.jarSha256,
    databaseSha256: pkg.databaseSha256,
    encrypted: false,
    gitIgnored: true
  },
  local: {
    platform: process.platform,
    arch: process.arch,
    node: process.version,
    browser: api.browser,
    java: javaVersion,
    database,
    api: {
      http: api.wireRequests.length,
      modules: api.modules,
      redactionVerified: api.result.redactionVerified,
      missing: api.result.missingErr.errorCode,
      revoked: api.result.revokedErr.errorCode
    },
    templ: { ui, isolatedBuild: true, templHead: templ.templHead },
    unitTests: 3
  },
  files,
  retainedFailures: [
    'Source YAML contained Maven placeholders and multiple documents; source inspection failed, no SDK execution.',
    'Initial Java version regex failed syntax checking; corrected before runtime.',
    'Sandbox Docker socket refused export; retried with approved local Docker access.',
    'First API attempt used obsolete SSR vendor/request.tgz path; failed before Java start, corrected to frozen templ archive.',
    'Repeated in-place templ build generated components.d.ts; retained patch, restored only generated task changes, isolated build passed.'
  ],
  windows: {
    status: '未验证',
    pending: [
      'PowerShell脚本、原生JVM和数据库恢复、junction、pnpm及浏览器进程需在Windows实测。',
      '本机通过不是Windows验收，完整浏览器矩阵仍按原清单执行。'
    ]
  }
};
await writeFile('docs/verification/ruoyi-windows-migration-20261201.json', JSON.stringify(record, null, 2) + '\n');
console.log(
  JSON.stringify({
    privatePackage: record.package.name,
    sha256: pkg.sha256,
    localApiHttp: record.local.api.http,
    ui,
    windows: '未验证'
  })
);
