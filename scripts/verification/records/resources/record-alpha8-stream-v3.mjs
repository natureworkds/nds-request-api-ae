import assert from 'node:assert/strict';
import { readFile, realpath, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { auditTarball } from '../../../distribution/audit.mjs';
import { verifyCycles } from '../../resources/stream-cycle-evidence-v3.mjs';

assert.equal(process.versions.node, '22.22.2');
const root = path.resolve(import.meta.dirname, '../../../..');
const json = async file => JSON.parse(await readFile(file, 'utf8'));
const digest = async file =>
  createHash('sha256')
    .update(await readFile(file))
    .digest('hex');
const profileFile = process.argv[2] ?? 'tests/fixtures/resources/profiles/entry-alpha8-stream-profile-v3.json';
const profile = await json(profileFile),
  base = path.join(root, profile.output);
const capture = await json(path.join(base, 'capture.json')),
  prepare = await json(path.join(base, 'prepare.json'));
assert.ok(capture.completed && capture.stopped);
assert.equal(capture.cycles.length, 5);
verifyCycles({ cycles: capture.cycles.map(c => ({ ...c, cycle: c.index })) });
const host = path.dirname(await realpath(path.join(base, 'node_modules')));
const critical = [
  'dist/client/streams/consumers.js',
  'dist/client/streams/sse-parser.js',
  'dist/client/streams/ws-connection.js',
  'dist/client/streams/ws-messages.js'
];
const archive = await auditTarball(path.join(host, profile.candidate.tarball), critical);
assert.equal(archive.sha256, profile.candidate.sha256);
assert.equal(prepare.sha256, archive.sha256);
assert.equal(prepare.node, 'v22.22.2');
assert.ok(prepare.logs.every(l => l.exitCode === 0));
for (const [file, hash] of Object.entries(archive.hashes))
  assert.equal(await digest(path.join(prepare.candidate.installed, file)), hash);
for (const [file, hash] of Object.entries(prepare.fixtures)) assert.equal(await digest('tests/fixtures/resources/cases/' + file), hash);
for (const [id, hash] of Object.entries(prepare.generated))
  assert.equal(await digest(path.join(base, 'src/api', id, id + '.ts')), hash);
assert.equal(await digest(path.join(base, 'spec.json')), prepare.source);
let binary = 0;
for (const [index, c] of capture.cycles.entries()) {
  const n = c.network;
  assert.equal(n.activeHttp + n.activeSse + n.activeWs, 0);
  assert.equal(n.requests.length, 38);
  assert.equal(n.upgrades, (index + 1) * 26);
  for (const [route, count] of Object.entries({
    '/runtime/events': 6,
    '/runtime/ticket': 24,
    '/recovery/events': 2,
    '/recovery/denied': 2,
    '/recovery/ticket': 4
  }))
    assert.equal(n.requests.filter(r => r.path === route).length, count);
  binary += c.result.send.accepted;
  assert.equal(n.pressure.receivedBinary, binary);
  assert.equal(n.pressure.sentFrames, (index + 1) * 140);
  assert.equal(n.pressure.sseEmissions, (index + 1) * 7);
  assert.equal(n.pressure.pauseAcks, index + 1);
  assert.equal(n.pressure.canaries, index + 1);
}
const finalNetwork = await json(path.join(base, 'network.json'));
assert.equal(finalNetwork.totalProtocolHttp, 190);
assert.equal(finalNetwork.upgrades, 130);
assert.equal(finalNetwork.requests.length, 0);
assert.equal(finalNetwork.activeHttp + finalNetwork.activeSse + finalNetwork.activeWs, 0);
const files = [
  profileFile,
  'scripts/verification/records/resources/record-alpha8-stream-v3.mjs',
  'scripts/verification/resources/stream-cycle-evidence-v3.mjs',
  'scripts/verification/resources/run-alpha8-total-v3.mjs',
  'scripts/cdp-profile-v3.mjs',
  'scripts/serve-entry-runtime-v3.mjs',
  'scripts/verification/resources/stream-profile-server-v3.mjs',
  'scripts/prepare-entry-runtime-v3.mjs',
  ...Object.values(profile.fixtures).map(f => 'tests/fixtures/resources/cases/' + f)
];
const record = {
  version: 1,
  date: '2026-11-16',
  candidate: { ...prepare.candidate, streamHashes: archive.hashes },
  node: prepare.node,
  prepare: { logs: prepare.logs, source: prepare.source, generated: prepare.generated, fixtures: prepare.fixtures },
  capture,
  finalNetwork,
  pending: [
    'SSE stall explicitly150ms, auth refresh5000ms and reconnect false; not all-default profile',
    '32MiB total reception and default30s stall have separate same-candidate evidence; not this 150ms mixed case',
    'Five foreground explicit-GC cycles do not establish heap plateau, RSS, natural GC or overnight stability',
    'Native WS accepted send is not business ACK; real backend and full platform pending; other host cases have separate evidence'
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
  profile.recordOutput ?? 'docs/verification/dev16-alpha8-stream-20261116.json',
  JSON.stringify(sanitize(record), null, 2) + '\n'
);
console.log(
  JSON.stringify({
    cycles: 5,
    http: 190,
    ws: 130,
    binaryAccepted: binary,
    send: capture.cycles.map(c => [c.result.send.accepted, c.result.send.refused]),
    heapDelta: capture.cycles.map(c => c.heap.usedSize - capture.before.usedSize)
  })
);
