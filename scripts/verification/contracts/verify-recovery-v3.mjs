import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { recoveryCliEvidence } from '../../../tests/fixtures/runtime/recovery-cli-v3.mjs';
import { sha256 } from '../../../ae/src/cli/foundation/local-files.js';
import { stableJSON } from '../../../ae/src/cli/sources/source-normalize.js';
import { templateVersion, normalizerVersion, orvalVersion } from '../../../ae/src/cli/profiles/generation-profile.js';
const root = fileURLToPath(new URL('../../../', import.meta.url)),
  execute = promisify(execFile);
assert.equal(process.versions.node, '22.22.2');
const pnpm = (await execute('pnpm', ['--version'], { cwd: root })).stdout.trim();
assert.equal(pnpm, '10.29.2');
const logs = {};
for (const [name, count] of [
  ['rebuild-recovery-20261107.txt', 428],
  ['rebuild-recovery-20261107-focused.txt', 42]
]) {
  const bytes = await readFile(path.join(root, 'docs/verification', name)),
    text = bytes.toString();
  assert.ok(text.includes(`# tests ${count}\n`) && text.includes(`# pass ${count}\n`) && text.includes('# fail 0\n'));
  logs[name] = { sha256: sha256(bytes), tests: count, pass: count, fail: 0 };
}
const counterexamples = {};
for (const [name, fail] of [
  ['rebuild-recovery-20261107-before.txt', 3],
  ['rebuild-recovery-20261107-context-before.txt', 1]
]) {
  const bytes = await readFile(path.join(root, 'docs/verification', name));
  assert.ok(bytes.toString().includes(`# fail ${fail}\n`));
  counterexamples[name] = { sha256: sha256(bytes), status: 'before-fix-only', fail };
}
const actual = await recoveryCliEvidence();
assert.equal(actual.requests.length, 18);
assert.equal(actual.host.refreshes, 5);
assert.equal(actual.writes, 1);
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
    'DEV-10 HTTP recovery and safe replay. 42 focused/428 rebuild tests; actual CLI/Orval/strict generated host, two sources/two origins, 13 business plus 5 independent refresh HTTP requests, one authorized write. No new tarball/browser/templ/stream acceptance.',
  logs,
  counterexamples,
  actual,
  boundaries: [
    {
      status: 'unverified',
      item: 'New SDK tarball/automatic boot/templ, minimum browser and Windows matrix, real backend credentials and refresh protocol; source-linked Node location and streaming-upload duplex shims do not replace these.'
    },
    {
      status: 'not-implemented',
      item: 'DEV-12 SSE/WS/ticket participation, DEV-13 operation helper/server idempotency integration; current explicit header/permission does not create backend guarantees.'
    },
    {
      status: 'host-responsibility',
      item: 'Actual refresh Promise covers its lifetime; independent nonrecursive bounded control path; synchronous isCurrent/signal plus session/version compare-and-publish; honest context identity/scope and monotonically advancing versions, nonreused epochs.'
    },
    {
      status: 'local-only',
      item: 'Candidate capacities are exercised for semantic limits, not production load calibrated. Stream-body test uses Node-only Request duplex shim; no cross-tab refresh coordination or browser cookie jar guarantee.'
    }
  ],
  sourceSha256
};
await writeFile(path.join(root, 'docs/verification/rebuild-recovery-20261107.json'), stableJSON(record));
console.log(
  JSON.stringify({
    tests: 428,
    focused: 42,
    sources: 2,
    origins: 2,
    requests: 18,
    refreshes: 5,
    writes: 1,
    sourceFiles: Object.keys(sourceSha256).length
  })
);
