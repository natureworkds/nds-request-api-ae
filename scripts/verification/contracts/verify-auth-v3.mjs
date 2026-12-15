import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { authCliEvidence } from '../../../tests/fixtures/runtime/auth-cli-v3.mjs';
import { sha256 } from '../../../ae/src/cli/foundation/local-files.js';
import { stableJSON } from '../../../ae/src/cli/sources/source-normalize.js';
import { templateVersion, normalizerVersion, orvalVersion } from '../../../ae/src/cli/profiles/generation-profile.js';
const root = fileURLToPath(new URL('../../../', import.meta.url)),
  execute = promisify(execFile);
assert.equal(process.versions.node, '22.22.2');
const pnpm = (await execute('pnpm', ['--version'], { cwd: root })).stdout.trim();
assert.equal(pnpm, '10.29.2');
const logs = {};
for (const [name, total] of [
  ['rebuild-auth-20261107.txt', 386],
  ['rebuild-auth-20261107-focused.txt', 31]
]) {
  const bytes = await readFile(path.join(root, 'docs/verification', name));
  assert.ok(
    bytes.toString().includes(`# tests ${total}\n`) &&
      bytes.toString().includes(`# pass ${total}\n`) &&
      bytes.toString().includes('# fail 0\n')
  );
  logs[name] = { sha256: sha256(bytes), total, pass: total, fail: 0 };
}
const actual = await authCliEvidence();
assert.equal(actual.requests.length, 24);
assert.equal(actual.restrictedOriginBlocked, true);
assert.match(actual.externalScheme.documentId, /^ref:/u);
assert.equal(actual.localScheme.documentId, 'source:reports');
const sourceSha256 = {};
const paths = (
  await execute(
    'git',
    [
      'ls-files',
      '-z',
      '--cached',
      '--others',
      '--exclude-standard',
      '--',
      'ae/src',
      'ae/package.json',
      'package.json',
      'pnpm-lock.yaml',
      'tests',
      'scripts'
    ],
    { cwd: root }
  )
).stdout;
for (const file of [...new Set(paths.split('\0').filter(Boolean))].sort())
  sourceSha256[file] = sha256(await readFile(path.join(root, file)));
const record = {
  recordVersion: '1.0',
  date: '2026-11-07',
  baseCommit: (await execute('git', ['rev-parse', 'HEAD'], { cwd: root })).stdout.trim(),
  environment: { node: process.versions.node, pnpm, platform: process.platform, arch: process.arch },
  profile: { templateVersion, normalizerVersion, orvalVersion },
  scope:
    'DEV-09 known HTTP authentication chain and adapters; actual source-linked two-source/two-origin CLI/Orval/strict-host/24 HTTP calls. No new tarball/browser cookie/recovery/templ/platform acceptance.',
  logs,
  actual,
  boundaries: [
    {
      status: 'not-implemented',
      item: 'DEV-10 refresh/single-flight/replay and full context invalidation fencing, DEV-11 install/automatic boot and DEV-12 streams; no successful acceptance claimed.'
    },
    {
      status: 'unverified',
      item: 'Browser cookie jar/HttpOnly/CORS/cross-site credentials and minimum browser versions; Node Request.credentials forwarding is the scoped local check.'
    },
    {
      status: 'unverified',
      item: 'Real backend credentials, OAuth/OIDC authorization/discovery, mutual TLS, multi-round HTTP authentication; only host-provided token/explicit one-shot adapter is supported.'
    },
    {
      status: 'unverified',
      item: 'Windows/new SDK tarball lifecycle, SSR client hosting and templ integration; source links/Node location shim do not replace these.'
    },
    {
      status: 'host-responsibility',
      item: 'Custom adapter validates its opaque credential value and required scopes; no arbitrary signing, hidden token acquisition, or sandbox against malicious host callbacks is promised.'
    }
  ],
  sourceSha256
};
await writeFile(path.join(root, 'docs/verification/rebuild-auth-20261107.json'), stableJSON(record));
console.log(
  JSON.stringify({
    tests: 386,
    authCases: 31,
    sources: 2,
    origins: 2,
    requests: actual.requests.length,
    externalScheme: actual.externalScheme.documentId,
    sourceFiles: Object.keys(sourceSha256).length
  })
);
