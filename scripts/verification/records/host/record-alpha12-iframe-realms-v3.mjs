import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { auditClientTarball } from '../../../distribution/audit.mjs';

assert.equal(process.version, 'v22.22.2');
const ALPHA12_SHA = 'f612f3387fc3ec71e0f019d378a65e4eb35a06ca20f58908b4354fd931826590';
const digest = async file =>
  createHash('sha256')
    .update(await readFile(file))
    .digest('hex');

const preparedSsr = JSON.parse(await readFile('.workbuddy/platform-alpha12-ssr-20261126/prepare.json', 'utf8'));
assert.equal(preparedSsr.artifact.version, '3.0.0-alpha.12');
const artifact = await auditClientTarball(path.join(preparedSsr.host, 'vendor/request.tgz'));
assert.equal(artifact.sha256, ALPHA12_SHA);

const dirs = [
  '.workbuddy/iframe-alpha12-FRO9YQ',
  '.workbuddy/iframe-alpha12-eMSlZ4',
  '.workbuddy/iframe-alpha12-AcHabU',
  '.workbuddy/iframe-alpha12-0rZNOD',
  '.workbuddy/iframe-alpha12-OfeZxd'
];

const runs = [];
for (const dir of dirs) {
  const resultPath = path.join(dir, 'result.json');
  const rawSha256 = await digest(resultPath);
  const record = JSON.parse(await readFile(resultPath, 'utf8'));
  assert.equal(record.archiveSha256, ALPHA12_SHA);
  assert.equal(record.modules, 69);
  assert.equal(record.strictTypes, true);
  assert.ok(!record.failure, record.failure);
  assert.ok(record.result && record.streams && record.httpDom && record.reconnect);
  assert.equal(record.wire.requests.length, 19);
  assert.deepEqual(record.wire.active, []);
  assert.ok(record.streamWire.eventGets >= 10 && record.streamWire.eventGets <= 11);
  assert.equal(record.streamWire.ticketPosts, 11);
  assert.equal(record.streamWire.upgrades, 9);
  assert.equal(record.streamWire.sseSent.length, 14);
  assert.equal(record.streamWire.wsReceived.length, 14);
  assert.equal(record.streamWire.active.sse, 0);
  assert.equal(record.streamWire.active.ws, 0);
  assert.equal(record.streamWire.pendingTickets, 0);
  runs.push({ dir, rawSha256, record });
}

const out = {
  version: '1.0',
  date: '2026-12-01',
  candidate: { version: artifact.version, sha256: artifact.sha256 },
  environment: { node: process.version, platform: process.platform, arch: process.arch },
  host: '.workbuddy/platform-alpha12-ssr-20261126/SSR host with spaces',
  browserRuns: runs.length,
  totalHttpRequests: runs.reduce((sum, r) => sum + r.record.wire.requests.length, 0),
  totalEventGets: runs.reduce((sum, r) => sum + r.record.streamWire.eventGets, 0),
  totalTicketPosts: runs.reduce((sum, r) => sum + r.record.streamWire.ticketPosts, 0),
  totalWsUpgrades: runs.reduce((sum, r) => sum + r.record.streamWire.upgrades, 0),
  runs
};

await writeFile(
  'docs/verification/dev17-alpha12-iframe-realms-20261201.json',
  JSON.stringify(out, null, 2).replaceAll(process.cwd(), '<AE>') + '\n'
);
console.log(
  JSON.stringify({
    browserRuns: out.browserRuns,
    totalHttpRequests: out.totalHttpRequests,
    totalEventGets: out.totalEventGets,
    totalTicketPosts: out.totalTicketPosts,
    totalWsUpgrades: out.totalWsUpgrades
  })
);
