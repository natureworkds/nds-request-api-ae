import assert from 'node:assert/strict';
import { readFile, writeFile, access, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { auditTarball } from '../../../distribution/audit.mjs';

assert.equal(process.versions.node, '22.22.2');
const root = path.resolve(import.meta.dirname, '../../../..');
const json = async f => JSON.parse(await readFile(f, 'utf8'));
const digest = async f =>
  createHash('sha256')
    .update(await readFile(f))
    .digest('hex');
const tag = process.argv.slice(2).find(arg => arg !== '--') ?? 'alpha8';
assert.match(tag, /^alpha[0-9]+$/u);
const pointer = await json(`.workbuddy/${tag}-lifecycle-result.json`),
  r = await json(pointer.result);
assert.ok(r.completed && r.stopped);
assert.equal(r.session.phase, 'finished');
assert.equal(r.candidate.version, `3.0.0-alpha.${tag.slice(5)}`);
const expectedSha =
  tag === 'alpha8'
    ? '64d10ecb4776d363a10308613d741537810850e276d4b5a92689400e597e1499'
    : (await json(`.workbuddy/platform-${tag}-installed-20261116/prepare.json`)).artifact.sha256;
assert.equal(r.candidate.sha256, expectedSha);
const archive = await auditTarball(r.candidate.file, Object.keys(r.candidate.hashes));
assert.deepEqual(archive.hashes, r.candidate.hashes);
assert.equal(archive.sha256, r.candidate.sha256);
assert.equal(r.observations.length, 2);
for (const o of r.observations) {
  assert.notEqual(o.initial, o.v2);
  assert.notEqual(o.v2, o.v3);
  assert.equal(o.manual, o.manualTouchInstance);
  for (const field of [
    'oldDestroyed',
    'pagePreserved',
    'slowReplaced',
    'lateStayedV3',
    'destroyNoRequest',
    'isolatedSurvived'
  ])
    assert.equal(o[field], true);
  assert.ok(o.configurationLoads.some(u => u.includes('nds-request.config.' + o.kind + '?t=')));
}
const expected = [
  '/v1/read',
  '/isolated/read',
  '/v2/read',
  '/v3/read',
  '/v3/read',
  '/isolated/read',
  '/manual/read',
  '/manual/read'
];
assert.deepEqual(
  r.requests.map(row => row.path),
  [...expected, ...expected]
);
assert.ok(r.requests.every(row => row.method === 'GET'));
assert.equal(r.finish.code, 0);
const hosts = [];
for (const host of r.session.hosts) {
  for (const flag of [
    'firstPrepare',
    'missingStageCheck',
    'invokePreserves',
    'generatedTypesAndBuild',
    'uninvokePreserves',
    'removePreserves',
    'postRemoveBuild'
  ])
    assert.equal(host.checks[flag], true);
  assert.equal(await digest(path.join(host.root, 'vendor/request.tgz')), archive.sha256);
  await assert.rejects(access(path.join(host.root, 'node_modules/quasar-app-extension-nds-request-api/package.json')));
  const pkg = await json(path.join(host.root, 'package.json'));
  for (const section of ['dependencies', 'devDependencies'])
    assert.equal(pkg[section]?.['quasar-app-extension-nds-request-api'], undefined);
  for (const name of ['quasar', 'vue', '@quasar/app-vite'])
    await access(path.join(host.root, 'node_modules', name, 'package.json'));
  for (const [file, hash] of Object.entries(host.protectedHashes))
    assert.equal(await digest(path.join(host.root, file)), hash);
  const logs = [];
  for (const file of (await readdir(host.logs)).filter(f => f.endsWith('.txt')).sort())
    logs.push({ file, sha256: await digest(path.join(host.logs, file)) });
  hosts.push({
    kind: host.ts ? 'ts' : 'js',
    checks: host.checks,
    protectedHashes: host.protectedHashes,
    logs,
    packageRemoved: true
  });
}
for (const h of r.hosts) assert.deepEqual(h.criticalHashes, archive.hashes);
const previous = await json(`.workbuddy/install-v3/session-before-${tag}-lifecycle-20261116.json`);
assert.equal(previous.version, '3.0.0-alpha.8');
assert.notEqual(previous.directory, r.session.directory);
for (const host of previous.hosts) {
  if (previous.phase === 'finished') {
    for (const [file, hash] of Object.entries(host.protectedHashes))
      assert.equal(await digest(path.join(host.root, file)), hash);
  } else await access(path.join(host.root, 'node_modules/quasar-app-extension-nds-request-api/package.json'));
}
const sources = [
  'scripts/verification/browser/lifecycle-browser-v3.mjs',
  'scripts/verify-installed-lifecycle-v3.mjs',
  'scripts/verification/records/host/record-installed-lifecycle-v3.mjs',
  'scripts/verify-install-v3.mjs',
  'scripts/finish-install-v3.mjs',
  'scripts/change-install-v3.mjs',
  'scripts/serve-install-v3.mjs',
  'scripts/distribution/rebuild-host.mjs',
  'scripts/cdp-profile-v3.mjs'
];
const record = {
  version: 1,
  date: '2026-11-16',
  candidate: r.candidate,
  environment: { node: process.version, platform: process.platform, arch: process.arch, browser: r.browser },
  observations: r.observations,
  requests: r.requests,
  installation: r.hosts,
  hosts,
  phase: r.session.phase,
  previousSessionPreserved: true,
  sourceResultSha256: await digest(pointer.result),
  finishLogSha256: await digest(r.finish.log),
  pending: [
    'Post-remove build requires explicit migration of Home/boot consumers; retained API/config files may still import removed SDK, no post-remove full typecheck',
    'Only synthetic installed JS/TS Quasar clients on local Chrome; no new templ, SSR, Windows or other-browser acceptance',
    'No new SSE/WS lifecycle/long stress/heap or console-zero assertion in this run'
  ],
  hashes: Object.fromEntries(await Promise.all(sources.map(async f => [f, await digest(f)])))
};
function sanitize(v) {
  if (typeof v === 'string') return v.replaceAll(root, '<AE>');
  if (Array.isArray(v)) return v.map(sanitize);
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, sanitize(x)]));
  return v;
}
await writeFile(
  `docs/verification/dev16-${tag}-lifecycle-20261116.json`,
  JSON.stringify(sanitize(record), null, 2) + '\n'
);
console.log(
  JSON.stringify({
    hosts: 2,
    http: 16,
    HMR: true,
    manual: true,
    uninvoke: true,
    remove: true,
    protectedFiles: hosts.map(h => Object.keys(h.protectedHashes).length),
    previousSessionPreserved: true
  })
);
