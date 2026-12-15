import assert from 'node:assert/strict';
import { readFile, writeFile, readdir, access } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

// Registered alpha.7 run only. No installer/browser or automatic adjacent-repository scan.
const root = fileURLToPath(new URL('../../../', import.meta.url));
assert.equal(process.versions.node, '22.22.2');
const base = path.join(root, '.workbuddy/alpha7-browser-20261109');
const output = path.join(root, 'docs/verification/rebuild-alpha7-browser-templ-20261109');
const json = async file => JSON.parse(await readFile(file, 'utf8'));
const hash = async file =>
  createHash('sha256')
    .update(await readFile(file))
    .digest('hex');
const state = await json(path.join(root, '.workbuddy/install-v3/session.json'));
assert.equal(state.version, '3.0.0-alpha.7');
assert.equal(state.phase, 'finished');
assert.equal(await hash(state.artifact.file), 'bcb193e88e369fad6a0bce87ea2ba466a6c74c7270926b0c5cc521efba0a5328');
const observations = {};
for (const label of ['ts-hmr-dom', 'ts-slow', 'ts-late', 'ts-destroy', 'js-auto', 'js-manual', 'js-manual-hmr']) {
  const raw = await readFile(path.join(base, label + '.cli.txt'), 'utf8');
  assert.ok(!raw.includes('### Error'));
  const match = /### Result\n([\s\S]*?)\n### Ran Playwright code/u.exec(raw);
  assert.ok(match, label);
  observations[label] = JSON.parse(match[1]);
}
assert.equal(observations['ts-hmr-dom'].result, 'v1');
assert.equal(observations['ts-hmr-dom'].previous, 'destroyed');
assert.equal(observations['ts-slow'], 'slow');
assert.equal(observations['ts-late'].result, 'v3');
assert.equal(observations['ts-late'].configuring, 'v3');
assert.notEqual(observations['ts-late'].instance, observations['ts-hmr-dom'].instance);
for (const key of ['ts-hmr-dom', 'ts-late', 'ts-destroy']) assert.equal(observations[key].isolated, 'isolated');
assert.equal(observations['ts-destroy'].instance, 'none');
assert.equal(observations['ts-destroy'].error, 'API_DEFAULT_NOT_READY');
assert.equal(observations['js-auto'].result, 'v1');
assert.equal(observations['js-manual'].result, 'manual');
assert.equal(observations['js-manual-hmr'].result, 'manual');
assert.equal(observations['js-manual-hmr'].instance, observations['js-manual'].instance);
assert.ok(observations['js-manual-hmr'].configurationLoads.some(url => url.includes('nds-request.config.js?t=')));
for (const kind of ['ts', 'js'])
  assert.match(await readFile(path.join(base, kind + '-console.cli.txt'), 'utf8'), /Errors: 0, Warnings: 0/u);
const requests = await json(path.join(state.directory, 'requests.json'));
assert.deepEqual(
  requests.map(item => item.path),
  [
    '/v2/read',
    '/isolated/read',
    '/v1/read',
    '/v3/read',
    '/v3/read',
    '/isolated/read',
    '/v1/read',
    '/manual/read',
    '/manual/read'
  ]
);
assert.ok(requests.every(item => item.method === 'GET'));
const hosts = [],
  logs = [];
for (const host of state.hosts) {
  for (const key of ['uninvokePreserves', 'removePreserves', 'postRemoveBuild']) assert.equal(host.checks[key], true);
  await assert.rejects(access(path.join(host.root, 'node_modules/quasar-app-extension-nds-request-api/package.json')));
  for (const [file, expected] of Object.entries(host.protectedHashes))
    assert.equal(await hash(path.join(host.root, file)), expected, file);
  for (const file of (await readdir(host.logs)).filter(name => name.endsWith('.txt')).sort())
    logs.push(
      'HOST ' + (host.ts ? 'TS' : 'JS') + ' ' + file + '\n' + (await readFile(path.join(host.logs, file), 'utf8'))
    );
  hosts.push({
    language: host.ts ? 'TS' : 'JS',
    checks: host.checks,
    protectedHashes: host.protectedHashes,
    packageRemoved: true
  });
}
for (const file of (await readdir(base)).filter(name => /\.(?:cli\.txt|log)$/u.test(name)).sort())
  logs.push('BROWSER/LIFECYCLE ' + file + '\n' + (await readFile(path.join(base, file), 'utf8')));
let templ;
if (process.argv[2]) {
  const file = path.resolve(process.argv[2]),
    record = await json(file);
  assert.equal(record.artifact.sha256, state.artifact.sha256);
  assert.equal(record.suites.naive.passed, 8);
  assert.equal(record.suites.antd.passed, 8);
  templ = {
    record: 'docs/verification/request-api-alpha7-20261109.json',
    recordSha256: await hash(file),
    artifactSha256: record.artifact.sha256,
    browserRequests: 8,
    uiTests: { naive: 8, antd: 8 },
    baselineUnchanged: record.baselineUnchangedFrom
  };
  templ.implementationCommit = execFileSync('git', ['rev-parse', 'HEAD'], {
    cwd: path.resolve(path.dirname(file), '../..'),
    encoding: 'utf8'
  }).trim();
}
const record = {
  schemaVersion: 1,
  recordVersion: '1.0',
  date: '2026-11-09',
  branch: 'feat/nds-api-rebuild',
  baselineCommit: '1ebd3f5',
  artifact: { version: state.version, sha256: state.artifact.sha256, sourceCommit: 'ed21845' },
  environment: {
    node: '22.22.2',
    pnpm: '10.29.2',
    os: process.platform,
    arch: process.arch,
    browserUserAgent: observations['ts-hmr-dom'].ua
  },
  observations,
  requests,
  hosts,
  templ,
  phase: state.phase,
  scope:
    'Same archive actual Chrome HTTP and install lifecycle. Previous installed Node SSE/WS/helpers remains separate; no new browser stream claim.',
  notVerified: [
    'Minimum/stable browser and Windows',
    'SSR-client and independent multi-app bundles',
    'Browser stream/advanced projection matrix and resource profile',
    'Real backend authentication/ticket/durable idempotency'
  ],
  evidenceTransform:
    'Synthetic fixtures only; root/host/user paths and ANSI removed; line and final whitespace normalized. No credential reads or external messages.'
};
const clean = text => {
  for (const host of state.hosts) text = text.replaceAll(host.root, host.ts ? '<TS_HOST>' : '<JS_HOST>');
  return text
    .replaceAll(root.replace(/\/$/u, ''), '<AE>')
    .replace(/\/Users\/[^/]+\//gu, '<USER_HOME>/')
    .replace(/\u001b\[[0-9;]*[A-Za-z]/gu, '')
    .split('\n')
    .map(line => line.trimEnd())
    .join('\n')
    .trimEnd();
};
await writeFile(output + '.json', JSON.stringify(record, null, 2) + '\n');
await writeFile(output + '.txt', clean(logs.join('\n\n')) + '\n');
console.log(
  JSON.stringify({ record: path.relative(root, output), browserRequests: requests.length, hosts: hosts.length, templ })
);
