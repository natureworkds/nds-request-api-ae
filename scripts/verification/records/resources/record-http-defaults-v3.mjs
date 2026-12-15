import assert from 'node:assert/strict';
import { readFile, writeFile, realpath } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { auditTarball } from '../../../distribution/audit.mjs';

assert.equal(process.versions.node, '22.22.2');
const root = path.resolve(import.meta.dirname, '../../../..');
const profileFile = process.argv[2] ?? 'tests/fixtures/resources/profiles/entry-http-defaults-profile-v3.json';
const json = async file => JSON.parse(await readFile(file, 'utf8'));
const digest = async file =>
  createHash('sha256')
    .update(await readFile(file))
    .digest('hex');
const profile = await json(profileFile),
  base = path.join(root, profile.output);
const capture = await json(path.join(base, 'capture.json')),
  prepare = await json(path.join(base, 'prepare.json'));
const network = await json(path.join(base, 'network.json'));
assert.ok(capture.completed && capture.stopped);
assert.equal(prepare.node, 'v22.22.2');
assert.equal(prepare.sha256, profile.candidate.sha256);
assert.ok(prepare.logs.every(log => log.exitCode === 0));
const host = path.dirname(await realpath(path.join(base, 'node_modules')));
const archive = await auditTarball(
  path.join(host, profile.candidate.tarball),
  profile.candidate.auditAllClientModules
    ? Object.keys(prepare.candidate.criticalHashes)
    : ['dist/client/core/config.js', 'dist/client/core/queue.js']
);
assert.equal(archive.sha256, profile.candidate.sha256);
for (const [file, hash] of Object.entries(archive.hashes))
  assert.equal(await digest(path.join(prepare.candidate.installed, file)), hash);
assert.equal(await digest(path.join(base, 'spec.json')), prepare.source);
for (const [file, hash] of Object.entries(prepare.fixtures)) assert.equal(await digest('tests/fixtures/resources/cases/' + file), hash);
for (const [id, hash] of Object.entries(prepare.generated))
  assert.equal(await digest(path.join(base, 'src/api', id, id + '.ts')), hash);
assert.equal(capture.result.cycles.length, 3);
for (const [index, c] of capture.result.cycles.entries()) {
  assert.equal(c.index, index);
  for (const [key, expected] of Object.entries({
    admitted: 128,
    active: 8,
    waiting: 120,
    admissionRejected: 8,
    queueTimedOut: 120,
    activeCancelled: 8,
    reused: true
  }))
    assert.equal(c[key], expected);
  assert.equal(c.errors.length, 136);
  for (const [code, count] of Object.entries({ API_QUEUE_FULL: 8, API_QUEUE_TIMEOUT: 120, API_ABORTED: 8 }))
    assert.equal(c.errors.filter(e => e.code === code).length, count);
  assert.ok(c.queueMinMs >= 14900 && c.queueMaxMs < 22000);
  assert.equal(network.requests.filter(r => r.batch?.startsWith('cycle-' + index + '-call-')).length, 8);
}
assert.equal(network.requests.length, 27);
assert.equal(network.peak, 8);
assert.equal(network.active, 0);
assert.ok(network.requests.every(r => r.httpVersion === '2.0'));
const files = [
  profileFile,
  'tests/fixtures/resources/cases/entry-http-defaults-browser-v3.ts.txt',
  'scripts/verification/resources/serve-http-defaults-v3.mjs',
  'scripts/verification/resources/run-http-defaults-v3.mjs',
  'scripts/verification/records/resources/record-http-defaults-v3.mjs',
  'scripts/prepare-entry-runtime-v3.mjs',
  'scripts/cdp-profile-v3.mjs'
];
const failedRuns = [];
for (const suffix of profile.legacyFailures === false ? [] : ['', '-retry', '-distinct']) {
  const folder = path.join(root, '.workbuddy/dev16-http-defaults-20261116' + suffix);
  const previous = await json(path.join(folder, 'capture.json'));
  assert.equal(previous.completed, false);
  assert.equal(previous.stopped, true);
  failedRuns.push({
    folder: path.relative(root, folder),
    capture: previous,
    network: await json(path.join(folder, 'network.json')),
    logSha256: await digest(path.join(root, '.workbuddy/http-defaults-capture' + (suffix || '') + '-20261116.log'))
  });
}
const record = {
  version: 1,
  failedRuns,
  date: profile.date ?? '2026-11-16',
  candidate: { ...prepare.candidate, queueHashes: archive.hashes },
  node: prepare.node,
  prepare: { logs: prepare.logs, generated: prepare.generated, fixtures: prepare.fixtures },
  capture,
  network,
  limitations: [
    'Only per-origin HTTP defaults: concurrency/admission/queue deadline; total request timeout widened to60s',
    'Ephemeral local HTTP2 certificate accepted only in owned test browser; production certificate validation unchanged',
    'Before/after explicit-GC heap samples are not exact peak, RSS or long-term leak evidence',
    'Full stream/control/default-profile calibration, natural GC, overnight, background and platform matrix remain pending'
  ],
  hashes: Object.fromEntries(await Promise.all(files.map(async f => [f, await digest(f)])))
};
function sanitize(v) {
  if (typeof v === 'string') return v.replaceAll(root, '<AE>');
  if (Array.isArray(v)) return v.map(sanitize);
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, sanitize(x)]));
  return v;
}
await writeFile(
  profile.report ?? 'docs/verification/dev16-http-defaults-20261116.json',
  JSON.stringify(sanitize(record), null, 2) + '\n'
);
console.log(
  JSON.stringify({
    cycles: 3,
    http: network.requests.length,
    peak: 8,
    timing: capture.result.cycles.map(c => [c.queueMinMs, c.queueMaxMs])
  })
);
